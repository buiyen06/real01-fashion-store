import type { Env } from './types';
import { SupabaseClient } from './supabase';

interface OutboxRow {
  id: string;
  order_id: string | null;
  channel: 'owner' | 'packer';
  event_type: string;
  dedupe_key: string;
  message_text: string;
  status: string;
  attempts: number;
  max_attempts: number;
  is_retry: boolean;
}

export async function dispatchTelegramOutbox(env: Env, db: SupabaseClient, limit = 10): Promise<{ processed: number; sent: number; failed: number }> {
  const claimed = await db.rpc<OutboxRow[]>('claim_telegram_notifications', { p_limit: limit });
  if (!claimed || claimed.length === 0) {
    return { processed: 0, sent: 0, failed: 0 };
  }

  let sent = 0;
  let failed = 0;

  for (const row of claimed) {
    const chatId = row.channel === 'owner' ? env.TELEGRAM_OWNER_CHAT_ID : env.TELEGRAM_PACKER_CHAT_ID;
    const token = env.TELEGRAM_BOT_TOKEN;

    if (!token || !chatId) {
      failed += 1;
      const backoffMinutes = Math.min(30, row.attempts * 5);
      await db.rest(`telegram_notifications?id=eq.${row.id}`, {
        method: 'PATCH',
        body: {
          status: 'failed',
          locked_at: null,
          last_error: 'Chưa cấu hình TELEGRAM_BOT_TOKEN hoặc Chat ID tương ứng trong Workers Secrets',
          next_retry_at: new Date(Date.now() + backoffMinutes * 60_000).toISOString(),
          updated_at: new Date().toISOString(),
        },
      });
      continue;
    }

    const finalText = row.is_retry ? `[Gửi lại]\n${row.message_text}` : row.message_text;

    try {
      const tgRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: finalText,
          disable_web_page_preview: true,
        }),
      });

      const tgBody = (await tgRes.json()) as { ok?: boolean; description?: string; parameters?: { retry_after?: number } };

      if (tgRes.ok && tgBody.ok) {
        sent += 1;
        await db.rest(`telegram_notifications?id=eq.${row.id}`, {
          method: 'PATCH',
          body: {
            status: 'sent',
            locked_at: null,
            last_error: null,
            sent_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        });
      } else {
        failed += 1;
        const retrySec = tgBody.parameters?.retry_after || row.attempts * 60;
        await db.rest(`telegram_notifications?id=eq.${row.id}`, {
          method: 'PATCH',
          body: {
            status: 'failed',
            locked_at: null,
            last_error: `HTTP ${tgRes.status}: ${tgBody.description || 'Telegram API error'}`,
            next_retry_at: new Date(Date.now() + retrySec * 1000).toISOString(),
            updated_at: new Date().toISOString(),
          },
        });
      }
    } catch (err) {
      failed += 1;
      const backoffSec = row.attempts * 60;
      await db.rest(`telegram_notifications?id=eq.${row.id}`, {
        method: 'PATCH',
        body: {
          status: 'failed',
          locked_at: null,
          last_error: err instanceof Error ? err.message : 'Network error',
          next_retry_at: new Date(Date.now() + backoffSec * 1000).toISOString(),
          updated_at: new Date().toISOString(),
        },
      });
    }
  }

  return { processed: claimed.length, sent, failed };
}
