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
  telegram_message_id?: number | null;
}

interface TelegramSendResponse {
  ok?: boolean;
  description?: string;
  result?: { message_id?: number };
  parameters?: { retry_after?: number };
}

export interface DispatchOutboxResult {
  processed: number;
  sent: number;
  failed: number;
  uncertain: number;
}

const TELEGRAM_FETCH_TIMEOUT_MS = 10_000;
const SENT_PERSIST_DELAYS_MS = [0, 50, 150];

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function patchOutboxRow(
  db: SupabaseClient,
  row: OutboxRow,
  body: Record<string, unknown>,
): Promise<void> {
  // Path keeps `id=eq.${row.id}` at the end while guarding status=eq.processing to prevent stale overwrites
  const path = `telegram_notifications?status=eq.processing&id=eq.${row.id}`;
  const currentBody: Record<string, unknown> = { ...body };

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await db.rest(path, { method: 'PATCH', body: currentBody });
      return;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      // Backward compatibility with Old DB before 0006 (no telegram_message_id column or no 'uncertain' status)
      const missingCol =
        'telegram_message_id' in currentBody &&
        (msg.includes('PGRST204') || msg.includes('telegram_message_id'));
      const unsupportedUncertain =
        currentBody.status === 'uncertain' &&
        (msg.includes('23514') || msg.includes('status_check') || msg.includes('check constraint'));

      if (!missingCol && !unsupportedUncertain) {
        throw err;
      }
      if (missingCol) {
        delete currentBody.telegram_message_id;
      }
      if (unsupportedUncertain) {
        // On pre-0006 DB, cap attempts at max_attempts so claim_telegram_notifications never auto-resends
        currentBody.status = 'failed';
        currentBody.attempts = Math.max(row.attempts, row.max_attempts || 3);
      }
    }
  }
}

async function persistSentWithRetries(
  db: SupabaseClient,
  row: OutboxRow,
  messageId: number | null,
): Promise<{ saved: boolean; lastError: string | null }> {
  let lastError: string | null = null;
  for (const delayMs of SENT_PERSIST_DELAYS_MS) {
    await sleep(delayMs);
    try {
      const body: Record<string, unknown> = {
        status: 'sent',
        locked_at: null,
        last_error: null,
        sent_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      if (messageId !== null) {
        body.telegram_message_id = messageId;
      }
      await patchOutboxRow(db, row, body);
      return { saved: true, lastError: null };
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'DB persist error';
    }
  }
  return { saved: false, lastError };
}

export async function dispatchTelegramOutbox(
  env: Env,
  db: SupabaseClient,
  limit = 10,
): Promise<DispatchOutboxResult> {
  const claimed = await db.rpc<OutboxRow[]>('claim_telegram_notifications', { p_limit: limit });
  if (!claimed || claimed.length === 0) {
    return { processed: 0, sent: 0, failed: 0, uncertain: 0 };
  }

  let sent = 0;
  let failed = 0;
  let uncertain = 0;

  for (const row of claimed) {
    const chatId = row.channel === 'owner' ? env.TELEGRAM_OWNER_CHAT_ID : env.TELEGRAM_PACKER_CHAT_ID;
    const token = env.TELEGRAM_BOT_TOKEN;

    // 1. Definite pre-send failure: missing configuration -> safe to mark 'failed' and auto-retry later
    if (!token || !chatId) {
      failed += 1;
      const backoffMinutes = Math.min(30, row.attempts * 5);
      await patchOutboxRow(db, row, {
        status: 'failed',
        locked_at: null,
        last_error: 'Chưa cấu hình TELEGRAM_BOT_TOKEN hoặc Chat ID tương ứng trong Workers Secrets',
        next_retry_at: new Date(Date.now() + backoffMinutes * 60_000).toISOString(),
        updated_at: new Date().toISOString(),
      }).catch(() => {});
      continue;
    }

    const finalText = row.is_retry ? `[Gửi lại]\n${row.message_text}` : row.message_text;

    // 2. Call Telegram API in its own isolated try/catch (separate from DB persistence!)
    let tgRes: Response;
    let tgBody: TelegramSendResponse = {};
    let bodyParseError = false;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), TELEGRAM_FETCH_TIMEOUT_MS) : null;

    try {
      tgRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller?.signal,
        body: JSON.stringify({
          chat_id: chatId,
          text: finalText,
          disable_web_page_preview: true,
        }),
      });
      try {
        tgBody = (await tgRes.json()) as TelegramSendResponse;
      } catch {
        bodyParseError = true;
        tgBody = {};
      }
    } catch (netErr) {
      // Ambiguous outcome (timeout / network drop mid-flight): Telegram may or may not have delivered it.
      // Do NOT auto-resend; mark 'uncertain' so Owner can verify in Telegram and retry manually if needed.
      uncertain += 1;
      const errMsg = netErr instanceof Error ? netErr.message : 'Network error or timeout';
      await patchOutboxRow(db, row, {
        status: 'uncertain',
        locked_at: null,
        last_error: `[CHƯA XÁC NHẬN GIAO TIN - KHÔNG TỰ GỬI LẠI] Lỗi mạng/timeout khi gọi Telegram: ${errMsg}`,
        updated_at: new Date().toISOString(),
      }).catch(() => {});
      continue;
    } finally {
      if (timer) clearTimeout(timer);
    }

    // 2b. HTTP 2xx but response body truncated/unparseable -> ambiguous outcome, do NOT auto-resend
    if (tgRes.ok && bodyParseError) {
      uncertain += 1;
      await patchOutboxRow(db, row, {
        status: 'uncertain',
        locked_at: null,
        last_error: `[CHƯA XÁC NHẬN GIAO TIN - KHÔNG TỰ GỬI LẠI] Telegram trả HTTP ${tgRes.status} nhưng không đọc được nội dung phản hồi`,
        updated_at: new Date().toISOString(),
      }).catch(() => {});
      continue;
    }

    // 3a. Telegram ACCEPTED the message -> persist 'sent' with retries; NEVER downgrade to 'failed' (auto-resend)!
    if (tgRes.ok && tgBody.ok) {
      const messageId = typeof tgBody.result?.message_id === 'number' ? tgBody.result.message_id : null;
      const persist = await persistSentWithRetries(db, row, messageId);
      if (persist.saved) {
        sent += 1;
      } else {
        // Persistent DB failure after Telegram already accepted the message:
        // Mark 'uncertain' (never 'failed') so Cron/dispatcher will NOT auto-resend a duplicate.
        // If even this fallback PATCH fails, stale 'processing' (>2m) transitions to 'uncertain' in DB.
        uncertain += 1;
        const msgIdNote = messageId !== null ? ` (telegram_message_id=${messageId})` : '';
        const uncertainBody: Record<string, unknown> = {
          status: 'uncertain',
          locked_at: null,
          last_error: `[ĐÃ GỬI TELEGRAM${msgIdNote} NHƯNG LỖI LƯU TRẠNG THÁI SENT - KHÔNG TỰ GỬI LẠI] ${persist.lastError || 'DB error'}`,
          updated_at: new Date().toISOString(),
        };
        if (messageId !== null) {
          uncertainBody.telegram_message_id = messageId;
        }
        await patchOutboxRow(db, row, uncertainBody).catch(() => {});
      }
      continue;
    }

    // 3b. Telegram DEFINITELY REJECTED (HTTP 4xx/5xx or ok: false) -> safe to mark 'failed' for auto-retry
    failed += 1;
    const retrySec = tgBody.parameters?.retry_after || row.attempts * 60;
    await patchOutboxRow(db, row, {
      status: 'failed',
      locked_at: null,
      last_error: `HTTP ${tgRes.status}: ${tgBody.description || 'Telegram API error'}`,
      next_retry_at: new Date(Date.now() + retrySec * 1000).toISOString(),
      updated_at: new Date().toISOString(),
    }).catch(() => {});
  }

  return { processed: claimed.length, sent, failed, uncertain };
}
