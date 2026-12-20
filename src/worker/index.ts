import { Hono } from 'hono';
import type { Context } from 'hono';
import type { Env, StaffUser } from './types';
import { SupabaseClient } from './supabase';
import { dispatchTelegramOutbox } from './telegram';
import { buildVietQrUrl } from './vietqr';
import { checkRateLimit, mapPgError, maskPhoneVN, normalizeVietnamPhone, sha256Hex } from './validators';

type AppVariables = {
  staff: StaffUser;
  jwt: string;
};

const app = new Hono<{ Bindings: Env; Variables: AppVariables }>();

function isMaintenanceActive(env: Env): boolean {
  return env.MAINTENANCE_MODE === '1' || env.MAINTENANCE_ISOLATE_REPORT_TRANSFER === '1';
}

const MAINTENANCE_MESSAGE =
  'Hệ thống đang bảo trì ngắn để nâng cấp đối soát đơn hàng. Vui lòng thử lại sau 2 phút hoặc nhắn trực tiếp shop kèm mã đơn và ảnh biên lai để được ghi nhận đúng thời điểm.';

async function rejectDuringMaintenance(c: Context<{ Bindings: Env; Variables: AppVariables }>, next: () => Promise<void>) {
  if (isMaintenanceActive(c.env)) {
    return c.json({ error: MAINTENANCE_MESSAGE, code: 'SERVICE_MAINTENANCE' }, 503);
  }
  await next();
}

function getBearerToken(c: Context<{ Bindings: Env; Variables: AppVariables }>): string {
  const header = c.req.header('Authorization') || '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() : '';
}

async function requireStaff(c: Context<{ Bindings: Env; Variables: AppVariables }>, next: () => Promise<void>) {
  const jwt = getBearerToken(c);
  if (!jwt) return c.json({ error: 'Vui lòng đăng nhập tài khoản quản trị.' }, 401);
  const db = new SupabaseClient(c.env);
  const staff = await db.verifyStaffToken(jwt);
  if (!staff || !staff.is_active) {
    return c.json({ error: 'Phiên đăng nhập không hợp lệ hoặc tài khoản đã bị khóa.' }, 401);
  }
  c.set('staff', staff);
  c.set('jwt', jwt);
  await next();
}

async function requireOwner(c: Context<{ Bindings: Env; Variables: AppVariables }>, next: () => Promise<void>) {
  const jwt = getBearerToken(c);
  if (!jwt) return c.json({ error: 'Vui lòng đăng nhập tài khoản quản trị.' }, 401);
  const db = new SupabaseClient(c.env);
  const staff = await db.verifyStaffToken(jwt);
  if (!staff || !staff.is_active) {
    return c.json({ error: 'Phiên đăng nhập không hợp lệ hoặc tài khoản đã bị khóa.' }, 401);
  }
  if (staff.role !== 'owner') {
    return c.json({ error: 'Chỉ Chủ shop mới có quyền thực hiện thao tác này.' }, 403);
  }
  c.set('staff', staff);
  c.set('jwt', jwt);
  await next();
}

// Health check
app.get('/api/health', (c) => c.json({ ok: true, app: 'LINH STUDIO', timestamp: new Date().toISOString() }));

// ================= PUBLIC STOREFRONT APIs =================

app.get('/api/storefront', async (c) => {
  try {
    const db = new SupabaseClient(c.env);
    const [settingsArr, categories, sizeCharts, products, variants, images] = await Promise.all([
      db.rest<Record<string, unknown>[]>('store_settings?id=eq.1&select=store_name,bank_name,bank_bin,bank_account_no,bank_account_name,is_demo_bank,shipping_fee_vnd,free_shipping_threshold_vnd'),
      db.rest<Record<string, unknown>[]>('categories?is_active=eq.true&order=sort_order.asc'),
      db.rest<Record<string, unknown>[]>('size_charts?order=sort_order.asc'),
      db.rest<Record<string, unknown>[]>('products?status=eq.active&order=code.asc&select=id,category_id,code,slug,name,material_desc,description,price_vnd,status,price_updated_at'),
      db.rest<Record<string, unknown>[]>('product_variants?is_active=eq.true&order=sku.asc&select=id,product_id,sku,color_name,color_hex,size,price_override_vnd,available_stock,is_active'),
      db.rest<Record<string, unknown>[]>('product_images?order=sort_order.asc&select=id,product_id,color_name,image_url,is_primary,sort_order'),
    ]);

    const variantsByProduct = new Map<string, Record<string, unknown>[]>();
    for (const v of variants || []) {
      const pid = String(v.product_id);
      if (!variantsByProduct.has(pid)) variantsByProduct.set(pid, []);
      variantsByProduct.get(pid)!.push(v);
    }

    const imagesByProduct = new Map<string, Record<string, unknown>[]>();
    for (const img of images || []) {
      const pid = String(img.product_id);
      if (!imagesByProduct.has(pid)) imagesByProduct.set(pid, []);
      imagesByProduct.get(pid)!.push(img);
    }

    const enrichedProducts = (products || []).map((p) => ({
      ...p,
      variants: variantsByProduct.get(String(p.id)) || [],
      images: imagesByProduct.get(String(p.id)) || [],
    }));

    return c.json({
      settings: settingsArr?.[0] || null,
      categories: categories || [],
      size_charts: sizeCharts || [],
      products: enrichedProducts,
    });
  } catch (err) {
    return c.json({ error: 'Không thể tải danh mục sản phẩm.', detail: err instanceof Error ? err.message : '' }, 500);
  }
});

// Coupon preview (rate-limited, generic error message to prevent customer phone enumeration)
app.post('/api/coupons/preview', async (c) => {
  const ip = c.req.header('CF-Connecting-IP') || 'unknown';
  if (!checkRateLimit(`coupon:${ip}`, 25, 60_000)) {
    return c.json({ error: 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.' }, 429);
  }

  try {
    const body = (await c.req.json()) as {
      code?: string;
      phone?: string;
      items?: { variant_id: string; quantity: number }[];
    };
    const code = (body.code || '').trim().toUpperCase();
    if (!code || !Array.isArray(body.items) || body.items.length === 0) {
      return c.json({ error: 'Mã giảm giá không hợp lệ hoặc chưa đủ điều kiện áp dụng.' }, 400);
    }

    const db = new SupabaseClient(c.env);
    const variantIds = body.items.map((i) => i.variant_id).filter(Boolean);
    const variants = await db.rest<
      { id: string; price_override_vnd: number | null; product: { price_vnd: number; status: string } }[]
    >(`product_variants?id=in.(${variantIds.join(',')})&select=id,price_override_vnd,product:products(price_vnd,status)`);

    let subtotal = 0;
    for (const item of body.items) {
      const found = variants.find((v) => v.id === item.variant_id);
      if (!found || found.product?.status !== 'active') continue;
      const unitPrice = found.price_override_vnd ?? found.product.price_vnd;
      subtotal += unitPrice * Math.max(1, Math.floor(item.quantity || 1));
    }

    const coupons = await db.rest<
      {
        id: string;
        code: string;
        description: string;
        discount_type: 'percent' | 'fixed';
        discount_value: number;
        max_discount_vnd: number | null;
        min_order_vnd: number;
        starts_at: string;
        ends_at: string | null;
        max_uses: number | null;
        max_uses_per_customer: number;
        returning_only: boolean;
        used_count: number;
        is_active: boolean;
      }[]
    >(`coupons?code=eq.${encodeURIComponent(code)}&limit=1`);

    const coupon = coupons?.[0];
    const now = Date.now();
    const genericErr = { error: 'Mã giảm giá không hợp lệ hoặc chưa đủ điều kiện áp dụng.' };

    if (
      !coupon ||
      !coupon.is_active ||
      new Date(coupon.starts_at).getTime() > now ||
      (coupon.ends_at && new Date(coupon.ends_at).getTime() < now) ||
      subtotal < coupon.min_order_vnd ||
      (coupon.max_uses !== null && coupon.used_count >= coupon.max_uses)
    ) {
      return c.json(genericErr, 400);
    }

    const normalizedPhone = body.phone ? normalizeVietnamPhone(body.phone) : null;
    if (coupon.returning_only) {
      if (!normalizedPhone) {
        return c.json({ error: 'Vui lòng nhập số điện thoại hợp lệ để kiểm tra ưu đãi này.' }, 400);
      }
      const customers = await db.rest<{ completed_orders_count: number }[]>(
        `customers?phone_normalized=eq.${encodeURIComponent(normalizedPhone)}&select=completed_orders_count&limit=1`,
      );
      if (!customers?.[0] || customers[0].completed_orders_count < 1) {
        return c.json(genericErr, 400);
      }
    }

    if (normalizedPhone) {
      const usages = await db.rest<{ id: string }[]>(
        `coupon_usages?coupon_id=eq.${coupon.id}&phone_normalized=eq.${encodeURIComponent(normalizedPhone)}&status=in.(reserved,confirmed)&select=id`,
      );
      if ((usages?.length || 0) >= coupon.max_uses_per_customer) {
        return c.json(genericErr, 400);
      }
    }

    let discount =
      coupon.discount_type === 'percent'
        ? Math.floor((subtotal * coupon.discount_value) / 100)
        : coupon.discount_value;
    if (coupon.discount_type === 'percent' && coupon.max_discount_vnd !== null && discount > coupon.max_discount_vnd) {
      discount = coupon.max_discount_vnd;
    }
    if (discount > subtotal) discount = subtotal;

    const settingsArr = await db.rest<{ shipping_fee_vnd: number; free_shipping_threshold_vnd: number }[]>(
      'store_settings?id=eq.1&select=shipping_fee_vnd,free_shipping_threshold_vnd',
    );
    const settings = settingsArr?.[0] || { shipping_fee_vnd: 30000, free_shipping_threshold_vnd: 499000 };
    const shipping = subtotal - discount >= settings.free_shipping_threshold_vnd ? 0 : settings.shipping_fee_vnd;

    return c.json({
      valid: true,
      code: coupon.code,
      description: coupon.description,
      subtotal_vnd: subtotal,
      discount_vnd: discount,
      shipping_fee_vnd: shipping,
      total_vnd: subtotal - discount + shipping,
    });
  } catch {
    return c.json({ error: 'Không thể kiểm tra mã giảm giá lúc này.' }, 500);
  }
});

// Create order (atomic PostgreSQL RPC + Idempotency + Lazy Release + Server Pricing + Outbox)
app.post('/api/orders', rejectDuringMaintenance, async (c) => {
  const ip = c.req.header('CF-Connecting-IP') || 'unknown';
  if (!checkRateLimit(`order:${ip}`, 15, 60_000)) {
    return c.json({ error: 'Bạn đang gửi quá nhiều yêu cầu đặt hàng. Vui lòng chờ một lát rồi thử lại.' }, 429);
  }

  try {
    const body = (await c.req.json()) as {
      idempotency_key?: string;
      customer_name?: string;
      customer_phone?: string;
      shipping_address?: string;
      shipping_district?: string;
      shipping_province?: string;
      customer_note?: string;
      payment_method?: 'cod' | 'vietqr';
      items?: { variant_id: string; quantity: number }[];
      coupon_code?: string;
      expected_subtotal_vnd?: number;
      linked_order_code?: string;
    };

    const idempotencyKey = (body.idempotency_key || c.req.header('Idempotency-Key') || '').trim();
    if (!idempotencyKey || idempotencyKey.length < 8) {
      return c.json({ error: 'Thiếu mã chống gửi trùng yêu cầu đặt hàng.' }, 400);
    }

    const customerName = (body.customer_name || '').trim();
    if (customerName.length < 2) {
      return c.json({ error: 'Vui lòng nhập họ và tên người nhận.' }, 400);
    }

    const normalizedPhone = normalizeVietnamPhone(body.customer_phone || '');
    if (!normalizedPhone) {
      return c.json({ error: 'Số điện thoại không hợp lệ. Vui lòng nhập số Việt Nam 10 chữ số (ví dụ 0901234567 hoặc +84901234567).' }, 400);
    }

    const shippingAddress = (body.shipping_address || '').trim();
    const shippingDistrict = (body.shipping_district || '').trim();
    const shippingProvince = (body.shipping_province || '').trim();
    if (shippingAddress.length < 4 || !shippingProvince) {
      return c.json({ error: 'Vui lòng nhập đầy đủ địa chỉ giao hàng và Tỉnh/Thành phố.' }, 400);
    }

    if (!Array.isArray(body.items) || body.items.length === 0) {
      return c.json({ error: 'Giỏ hàng đang trống.' }, 400);
    }

    const canonicalItems = body.items
      .map((i) => ({ variant_id: String(i.variant_id), quantity: Number(i.quantity) }))
      .sort((a, b) => a.variant_id.localeCompare(b.variant_id));

    const payloadHash = await sha256Hex(
      JSON.stringify({
        customer_name: customerName,
        customer_phone: normalizedPhone,
        shipping_address: shippingAddress,
        shipping_district: shippingDistrict,
        shipping_province: shippingProvince,
        payment_method: body.payment_method,
        coupon_code: (body.coupon_code || '').trim().toUpperCase(),
        items: canonicalItems,
      }),
    );

    const db = new SupabaseClient(c.env);
    const result = await db.rpc<Record<string, unknown>>('create_order', {
      p_idempotency_key: idempotencyKey,
      p_payload_hash: payloadHash,
      p_customer_name: customerName,
      p_customer_phone: normalizedPhone,
      p_shipping_address: shippingAddress,
      p_shipping_district: shippingDistrict,
      p_shipping_province: shippingProvince,
      p_customer_note: (body.customer_note || '').trim(),
      p_payment_method: body.payment_method,
      p_items: canonicalItems,
      p_coupon_code: (body.coupon_code || '').trim() || null,
      p_expected_subtotal_vnd: typeof body.expected_subtotal_vnd === 'number' ? body.expected_subtotal_vnd : null,
      p_linked_order_code: body.linked_order_code || null,
    });

    // Best-effort async Telegram dispatch (order is ALREADY safely persisted in DB + Outbox!)
    c.executionCtx.waitUntil(
      dispatchTelegramOutbox(c.env, db, 5).catch(() => {
        // Outbox retains failed/pending rows for Cron retry
      }),
    );

    const settingsArr = await db.rest<
      { bank_name: string; bank_bin: string; bank_account_no: string; bank_account_name: string; is_demo_bank: boolean }[]
    >('store_settings?id=eq.1&select=bank_name,bank_bin,bank_account_no,bank_account_name,is_demo_bank');
    const settings = settingsArr?.[0];

    let vietqr: Record<string, unknown> | null = null;
    if (result.payment_method === 'vietqr' && settings) {
      vietqr = {
        bank_name: settings.bank_name,
        bank_bin: settings.bank_bin,
        account_no: settings.bank_account_no,
        account_name: settings.bank_account_name,
        is_demo_bank: settings.is_demo_bank,
        amount_vnd: result.total_vnd,
        transfer_content: result.order_code,
        qr_url: buildVietQrUrl({
          bankBin: settings.bank_bin,
          accountNo: settings.bank_account_no,
          accountName: settings.bank_account_name,
          amountVnd: Number(result.total_vnd),
          orderCode: String(result.order_code),
        }),
      };
    }

    return c.json({ order: result, vietqr }, result.idempotent_replay ? 200 : 201);
  } catch (err) {
    const mapped = mapPgError(err instanceof Error ? err.message : '');
    return c.json({ error: mapped.message, code: mapped.code, ...(mapped.data || {}) }, mapped.status as 400 | 403 | 409 | 429);
  }
});

// Secure order lookup by random lookup_token (masked personal info, never exposes other orders by sequential code)
app.get('/api/orders/lookup/:token', async (c) => {
  const token = c.req.param('token').trim();
  if (!/^[a-f0-9]{24,64}$/i.test(token)) {
    return c.json({ error: 'Mã tra cứu đơn hàng không hợp lệ.' }, 404);
  }

  try {
    const db = new SupabaseClient(c.env);
    const orders = await db.rest<Record<string, unknown>[]>(
      `orders?lookup_token=eq.${encodeURIComponent(token)}&select=id,order_code,lookup_token,customer_name,customer_phone,shipping_district,shipping_province,payment_method,order_status,payment_status,subtotal_vnd,discount_vnd,shipping_fee_vnd,total_vnd,coupon_code,hold_expires_at,reconcile_due_at,transfer_reported_at,tracking_code,created_at&limit=1`,
    );
    const order = orders?.[0];
    if (!order) {
      return c.json({ error: 'Không tìm thấy đơn hàng với mã tra cứu này.' }, 404);
    }

    const [items, settingsArr] = await Promise.all([
      db.rest<Record<string, unknown>[]>(
        `order_items?order_id=eq.${order.id}&select=product_name,color_name,size,sku,unit_price_vnd,quantity,line_total_vnd`,
      ),
      db.rest<{ bank_name: string; bank_bin: string; bank_account_no: string; bank_account_name: string; is_demo_bank: boolean }[]>(
        'store_settings?id=eq.1&select=bank_name,bank_bin,bank_account_no,bank_account_name,is_demo_bank',
      ),
    ]);

    const settings = settingsArr?.[0];
    let vietqr: Record<string, unknown> | null = null;
    if (order.payment_method === 'vietqr' && settings && order.order_status === 'pending_confirmation') {
      vietqr = {
        bank_name: settings.bank_name,
        bank_bin: settings.bank_bin,
        account_no: settings.bank_account_no,
        account_name: settings.bank_account_name,
        is_demo_bank: settings.is_demo_bank,
        amount_vnd: order.total_vnd,
        transfer_content: order.order_code,
        qr_url: buildVietQrUrl({
          bankBin: settings.bank_bin,
          accountNo: settings.bank_account_no,
          accountName: settings.bank_account_name,
          amountVnd: Number(order.total_vnd),
          orderCode: String(order.order_code),
        }),
      };
    }

    return c.json({
      order: {
        order_code: order.order_code,
        lookup_token: order.lookup_token,
        customer_name: order.customer_name,
        customer_phone_masked: maskPhoneVN(String(order.customer_phone || '')),
        shipping_area: [order.shipping_district, order.shipping_province].filter(Boolean).join(', '),
        payment_method: order.payment_method,
        order_status: order.order_status,
        payment_status: order.payment_status,
        subtotal_vnd: order.subtotal_vnd,
        discount_vnd: order.discount_vnd,
        shipping_fee_vnd: order.shipping_fee_vnd,
        total_vnd: order.total_vnd,
        coupon_code: order.coupon_code,
        hold_expires_at: order.hold_expires_at,
        reconcile_due_at: order.reconcile_due_at,
        transfer_reported_at: order.transfer_reported_at,
        tracking_code: order.tracking_code,
        created_at: order.created_at,
        items: items || [],
      },
      vietqr,
    });
  } catch {
    return c.json({ error: 'Không thể tra cứu đơn hàng lúc này.' }, 500);
  }
});

// Customer clicks "Tôi đã chuyển khoản" (Expand-Contract: calls report_bank_transfer_v2 with safe fallback on Old DB)
app.post('/api/orders/lookup/:token/report-transfer', rejectDuringMaintenance, async (c) => {
  const token = (c.req.param('token') || '').trim();
  if (!/^[a-f0-9]{24,64}$/i.test(token)) {
    return c.json({ error: 'Mã tra cứu đơn hàng không hợp lệ.' }, 404);
  }

  const holdExpiredMessage =
    'Thời hạn giữ hàng 30 phút đã kết thúc và tồn kho đã được giải phóng. Nếu bạn đã chuyển khoản sau khi hết hạn, shop đã ghi nhận cảnh báo để kiểm tra sao kê và hỗ trợ tạo đơn mới (nếu còn hàng) hoặc hoàn tiền 100%.';

  try {
    const db = new SupabaseClient(c.env);
    let result: Record<string, unknown>;

    try {
      result = await db.rpc<Record<string, unknown>>('report_bank_transfer_v2', { p_lookup_token: token });
    } catch (v2Err) {
      const msg = v2Err instanceof Error ? v2Err.message : '';
      const v2Missing = msg.includes('PGRST202') || msg.includes('report_bank_transfer_v2') && (msg.includes('Could not find') || msg.includes('does not exist'));
      if (!v2Missing) throw v2Err;

      // Safe fallback when New Worker runs against Old DB (pre-0006):
      // Enforce 30-min hold expiry, trigger release_expired_orders, and queue deduped late_transfer_reported alert.
      const rows = await db.rest<
        {
          id: string;
          order_code: string;
          customer_name: string;
          customer_phone: string;
          total_vnd: number;
          payment_method: string;
          order_status: string;
          payment_status: string;
          hold_expires_at: string | null;
        }[]
      >(
        `orders?lookup_token=eq.${encodeURIComponent(token)}&select=id,order_code,customer_name,customer_phone,total_vnd,payment_method,order_status,payment_status,hold_expires_at&limit=1`,
      );
      const ord = rows?.[0];
      let isExpiredUnpaid = Boolean(
        ord &&
          ord.payment_method === 'vietqr' &&
          ord.payment_status === 'unpaid' &&
          ord.order_status === 'pending_confirmation' &&
          ord.hold_expires_at &&
          new Date(ord.hold_expires_at).getTime() <= Date.now(),
      );
      if (!isExpiredUnpaid && ord && ord.payment_method === 'vietqr' && ord.payment_status === 'unpaid' && ord.order_status === 'cancelled') {
        const expLogs = await db.rest<{ id: string }[]>(
          `inventory_logs?order_id=eq.${encodeURIComponent(ord.id)}&change_type=eq.release_expire&select=id&limit=1`,
        );
        isExpiredUnpaid = (expLogs?.length || 0) > 0;
      }

      if (isExpiredUnpaid && ord) {
        if (ord.order_status === 'pending_confirmation') {
          await db.rpc('release_expired_orders', { p_variant_ids: null });
        }
        const masked = maskPhoneVN(ord.customer_phone);
        const totalFmt = `${Math.round(ord.total_vnd).toLocaleString('en-US')}đ`;
        await db.rest('telegram_notifications', {
          method: 'POST',
          prefer: 'resolution=ignore-duplicates',
          body: {
            order_id: ord.id,
            channel: 'owner',
            event_type: 'late_transfer_reported',
            dedupe_key: `${ord.order_code}:late_transfer_reported`,
            message_text:
              `[CẢNH BÁO BÁO CHUYỂN KHOẢN SAU KHI HẾT HẠN 30P]\n` +
              `Mã đơn (đã hủy tự động): ${ord.order_code}\n` +
              `Khách: ${ord.customer_name} (${masked})\n` +
              `Số tiền đơn cũ: ${totalFmt}\n` +
              `Tồn kho đã được giải phóng. Nếu sao kê ngân hàng có tiền thật từ khách, vui lòng kiểm tra tồn kho để tạo đơn mới liên kết mã đơn cũ hoặc hoàn tiền 100%.`,
          },
        });
        c.executionCtx.waitUntil(dispatchTelegramOutbox(c.env, db, 5).catch(() => {}));
        return c.json(
          {
            order_code: ord.order_code,
            order_status: 'cancelled',
            payment_status: 'unpaid',
            already_reported: false,
            expired: true,
            code: 'HOLD_EXPIRED',
            error: holdExpiredMessage,
          },
          409,
        );
      }

      result = await db.rpc<Record<string, unknown>>('report_bank_transfer', { p_lookup_token: token });
    }

    c.executionCtx.waitUntil(dispatchTelegramOutbox(c.env, db, 5).catch(() => {}));
    if (result?.expired === true) {
      return c.json({ ...result, code: 'HOLD_EXPIRED', error: holdExpiredMessage }, 409);
    }
    return c.json(result);
  } catch (err) {
    const mapped = mapPgError(err instanceof Error ? err.message : '');
    return c.json({ error: mapped.message, code: mapped.code }, mapped.status as 400 | 409 | 503);
  }
});

// ================= AUTH APIs =================

app.post('/api/auth/login', async (c) => {
  try {
    const body = (await c.req.json()) as { email?: string; password?: string };
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';
    if (!email || !password) {
      return c.json({ error: 'Vui lòng nhập đầy đủ email và mật khẩu.' }, 400);
    }

    const db = new SupabaseClient(c.env);
    const session = await db.authSignIn(email, password);
    const staff = await db.verifyStaffToken(session.access_token);
    if (!staff || !staff.is_active) {
      return c.json({ error: 'Tài khoản này chưa được cấp quyền quản trị hoặc đã bị tạm khóa.' }, 403);
    }

    return c.json({
      access_token: session.access_token,
      user: staff,
    });
  } catch {
    return c.json({ error: 'Email hoặc mật khẩu không chính xác.' }, 401);
  }
});

app.get('/api/auth/me', requireStaff, (c) => {
  return c.json({ user: c.get('staff') });
});

// ================= PACKER APIs (Strict Row + Field Isolation) =================

app.get('/api/packer/orders', requireStaff, async (c) => {
  try {
    const db = new SupabaseClient(c.env);
    // Execute with the authenticated user's JWT so DB-level security is enforced end-to-end
    const orders = await db.rpc<Record<string, unknown>[]>('get_packer_orders', {}, { serviceRole: false, userJwt: c.get('jwt') });
    return c.json({ orders: orders || [] });
  } catch (err) {
    const mapped = mapPgError(err instanceof Error ? err.message : '');
    return c.json({ error: mapped.message }, mapped.status as 400 | 403);
  }
});

app.post('/api/packer/orders/:id/ship', rejectDuringMaintenance, requireStaff, async (c) => {
  try {
    const orderId = c.req.param('id');
    const body = (await c.req.json().catch(() => ({}))) as { tracking_code?: string };
    const db = new SupabaseClient(c.env);
    const result = await db.rpc<Record<string, unknown>>(
      'packer_mark_shipping',
      {
        p_order_id: orderId,
        p_tracking_code: (body.tracking_code || '').trim(),
        p_actor_id: c.get('staff').user_id,
      },
      { serviceRole: false, userJwt: c.get('jwt') },
    );
    return c.json(result);
  } catch (err) {
    const mapped = mapPgError(err instanceof Error ? err.message : '');
    return c.json({ error: mapped.message }, mapped.status as 400 | 403 | 409);
  }
});

// ================= OWNER-ONLY ADMIN APIs =================

app.get('/api/admin/orders', requireOwner, async (c) => {
  try {
    const status = c.req.query('status');
    const db = new SupabaseClient(c.env);
    const filter = status && status !== 'all' ? `&order_status=eq.${encodeURIComponent(status)}` : '';
    const [orders, items, txs] = await Promise.all([
      db.rest<Record<string, unknown>[]>(`orders?order=created_at.desc&limit=200${filter}`),
      db.rest<Record<string, unknown>[]>('order_items?order=sku.asc'),
      db.rest<Record<string, unknown>[]>('payment_transactions?order=created_at.asc'),
    ]);

    const itemsByOrder = new Map<string, Record<string, unknown>[]>();
    for (const it of items || []) {
      const oid = String(it.order_id);
      if (!itemsByOrder.has(oid)) itemsByOrder.set(oid, []);
      itemsByOrder.get(oid)!.push(it);
    }

    const txsByOrder = new Map<string, Record<string, unknown>[]>();
    for (const tx of txs || []) {
      const oid = String(tx.order_id);
      if (!txsByOrder.has(oid)) txsByOrder.set(oid, []);
      txsByOrder.get(oid)!.push(tx);
    }

    const enriched = (orders || []).map((o) => {
      const orderTxs = txsByOrder.get(String(o.id)) || [];
      const totalPaid = orderTxs.filter((t) => t.tx_type === 'payment').reduce((s, t) => s + Number(t.actual_vnd || 0), 0);
      const totalRefunded = orderTxs.filter((t) => t.tx_type !== 'payment').reduce((s, t) => s + Number(t.actual_vnd || 0), 0);
      return {
        ...o,
        items: itemsByOrder.get(String(o.id)) || [],
        transactions: orderTxs,
        total_paid_vnd: totalPaid,
        total_refunded_vnd: totalRefunded,
      };
    });

    return c.json({ orders: enriched });
  } catch (err) {
    return c.json({ error: 'Không thể tải danh sách đơn hàng.', detail: err instanceof Error ? err.message : '' }, 500);
  }
});

app.post('/api/admin/orders/:id/payment', rejectDuringMaintenance, requireOwner, async (c) => {
  try {
    const orderId = c.req.param('id');
    const body = (await c.req.json()) as { actual_vnd: number; bank_tx_ref?: string; note?: string; auto_confirm?: boolean };
    const db = new SupabaseClient(c.env);
    const result = await db.rpc<Record<string, unknown>>('owner_record_payment', {
      p_order_id: orderId,
      p_actual_vnd: Math.round(Number(body.actual_vnd)),
      p_bank_tx_ref: (body.bank_tx_ref || '').trim(),
      p_note: (body.note || '').trim(),
      p_auto_confirm: body.auto_confirm !== false,
      p_actor_id: c.get('staff').user_id,
    });
    c.executionCtx.waitUntil(dispatchTelegramOutbox(c.env, db, 5).catch(() => {}));
    return c.json(result);
  } catch (err) {
    const mapped = mapPgError(err instanceof Error ? err.message : '');
    return c.json({ error: mapped.message, code: mapped.code }, mapped.status as 400 | 409);
  }
});

app.post('/api/admin/orders/:id/confirm-cod', rejectDuringMaintenance, requireOwner, async (c) => {
  try {
    const orderId = c.req.param('id');
    const db = new SupabaseClient(c.env);
    const result = await db.rpc<Record<string, unknown>>('owner_confirm_cod_order', {
      p_order_id: orderId,
      p_actor_id: c.get('staff').user_id,
    });
    c.executionCtx.waitUntil(dispatchTelegramOutbox(c.env, db, 5).catch(() => {}));
    return c.json(result);
  } catch (err) {
    const mapped = mapPgError(err instanceof Error ? err.message : '');
    return c.json({ error: mapped.message }, mapped.status as 400 | 409);
  }
});

app.post('/api/admin/orders/:id/complete', rejectDuringMaintenance, requireOwner, async (c) => {
  try {
    const orderId = c.req.param('id');
    const body = (await c.req.json().catch(() => ({}))) as { cod_collected_vnd?: number; note?: string };
    const db = new SupabaseClient(c.env);
    const result = await db.rpc<Record<string, unknown>>('owner_complete_order', {
      p_order_id: orderId,
      p_actor_id: c.get('staff').user_id,
      p_cod_collected_vnd: typeof body.cod_collected_vnd === 'number' ? Math.round(body.cod_collected_vnd) : null,
      p_note: (body.note || '').trim(),
    });
    return c.json(result);
  } catch (err) {
    const mapped = mapPgError(err instanceof Error ? err.message : '');
    return c.json({ error: mapped.message }, mapped.status as 400 | 409);
  }
});

app.post('/api/admin/orders/:id/cancel', rejectDuringMaintenance, requireOwner, async (c) => {
  try {
    const orderId = c.req.param('id');
    const body = (await c.req.json().catch(() => ({}))) as { reason?: string; mark_fake_transfer?: boolean };
    const db = new SupabaseClient(c.env);
    const result = await db.rpc<Record<string, unknown>>('owner_cancel_order', {
      p_order_id: orderId,
      p_reason: (body.reason || '').trim(),
      p_mark_fake_transfer: Boolean(body.mark_fake_transfer),
      p_actor_id: c.get('staff').user_id,
    });
    return c.json(result);
  } catch (err) {
    const mapped = mapPgError(err instanceof Error ? err.message : '');
    return c.json({ error: mapped.message, code: mapped.code }, mapped.status as 400 | 409);
  }
});

app.post('/api/admin/orders/:id/failed-return', rejectDuringMaintenance, requireOwner, async (c) => {
  try {
    const orderId = c.req.param('id');
    const body = (await c.req.json().catch(() => ({}))) as { reason?: string };
    const db = new SupabaseClient(c.env);
    const result = await db.rpc<Record<string, unknown>>('owner_mark_failed_return', {
      p_order_id: orderId,
      p_reason: (body.reason || '').trim(),
      p_actor_id: c.get('staff').user_id,
    });
    return c.json(result);
  } catch (err) {
    const mapped = mapPgError(err instanceof Error ? err.message : '');
    return c.json({ error: mapped.message }, mapped.status as 400 | 409);
  }
});

app.post('/api/admin/order-items/:itemId/inspect-return', rejectDuringMaintenance, requireOwner, async (c) => {
  try {
    const itemId = c.req.param('itemId');
    const body = (await c.req.json()) as { qty: number; condition: 'resellable' | 'damaged'; note?: string };
    const db = new SupabaseClient(c.env);
    const result = await db.rpc<Record<string, unknown>>('owner_inspect_return_item', {
      p_order_item_id: itemId,
      p_qty: Math.round(Number(body.qty)),
      p_condition: body.condition,
      p_note: (body.note || '').trim(),
      p_actor_id: c.get('staff').user_id,
    });
    return c.json(result);
  } catch (err) {
    const mapped = mapPgError(err instanceof Error ? err.message : '');
    return c.json({ error: mapped.message, code: mapped.code }, mapped.status as 400 | 409);
  }
});

app.post('/api/admin/orders/:id/refund', rejectDuringMaintenance, requireOwner, async (c) => {
  try {
    const orderId = c.req.param('id');
    const body = (await c.req.json()) as {
      tx_type: 'refund_cancel' | 'refund_return' | 'refund_overpayment';
      actual_vnd: number;
      merchandise_refund_vnd?: number;
      shipping_refund_vnd?: number;
      bank_tx_ref?: string;
      note?: string;
    };
    const db = new SupabaseClient(c.env);
    const result = await db.rpc<Record<string, unknown>>('owner_record_refund', {
      p_order_id: orderId,
      p_tx_type: body.tx_type,
      p_actual_vnd: Math.round(Number(body.actual_vnd)),
      p_merchandise_refund_vnd: Math.round(Number(body.merchandise_refund_vnd ?? 0)),
      p_shipping_refund_vnd: Math.round(Number(body.shipping_refund_vnd ?? 0)),
      p_bank_tx_ref: (body.bank_tx_ref || '').trim(),
      p_note: (body.note || '').trim(),
      p_actor_id: c.get('staff').user_id,
    });
    return c.json(result);
  } catch (err) {
    const mapped = mapPgError(err instanceof Error ? err.message : '');
    return c.json({ error: mapped.message, code: mapped.code }, mapped.status as 400 | 409);
  }
});

// Products & Stocktake
app.get('/api/admin/products', requireOwner, async (c) => {
  const db = new SupabaseClient(c.env);
  const [categories, products, variants, images] = await Promise.all([
    db.rest<Record<string, unknown>[]>('categories?order=sort_order.asc'),
    db.rest<Record<string, unknown>[]>('products?order=code.asc'),
    db.rest<Record<string, unknown>[]>('product_variants?order=sku.asc'),
    db.rest<Record<string, unknown>[]>('product_images?order=sort_order.asc'),
  ]);
  const vMap = new Map<string, Record<string, unknown>[]>();
  for (const v of variants || []) {
    const pid = String(v.product_id);
    if (!vMap.has(pid)) vMap.set(pid, []);
    vMap.get(pid)!.push(v);
  }
  const iMap = new Map<string, Record<string, unknown>[]>();
  for (const im of images || []) {
    const pid = String(im.product_id);
    if (!iMap.has(pid)) iMap.set(pid, []);
    iMap.get(pid)!.push(im);
  }
  return c.json({
    categories: categories || [],
    products: (products || []).map((p) => ({
      ...p,
      variants: vMap.get(String(p.id)) || [],
      images: iMap.get(String(p.id)) || [],
    })),
  });
});

app.post('/api/admin/products', requireOwner, async (c) => {
  try {
    const body = (await c.req.json()) as {
      category_id: string;
      code: string;
      name: string;
      material_desc?: string;
      description?: string;
      price_vnd: number;
      image_url?: string;
      colors: { color_name: string; color_hex: string; stocks: { S: number; M: number; L: number } }[];
    };
    const db = new SupabaseClient(c.env);
    const slug = `${body.code.toLowerCase()}-${Date.now().toString(36)}`;
    const inserted = await db.rest<Record<string, unknown>[]>('products', {
      method: 'POST',
      prefer: 'return=representation',
      body: {
        category_id: body.category_id,
        code: body.code.trim().toUpperCase(),
        slug,
        name: body.name.trim(),
        material_desc: (body.material_desc || '').trim(),
        description: (body.description || '').trim(),
        price_vnd: Math.round(Number(body.price_vnd)),
        status: 'active',
      },
    });
    const product = inserted[0];
    if (body.image_url) {
      await db.rest('product_images', {
        method: 'POST',
        body: { product_id: product.id, image_url: body.image_url, is_primary: true, sort_order: 1 },
      });
    }
    const variantRows: Record<string, unknown>[] = [];
    for (const col of body.colors || []) {
      const colCode = col.color_name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 5) || 'COL';
      for (const sz of ['S', 'M', 'L'] as const) {
        variantRows.push({
          product_id: product.id,
          sku: `${body.code.trim().toUpperCase()}-${colCode}-${sz}`,
          color_name: col.color_name.trim(),
          color_hex: col.color_hex || '#1C1917',
          size: sz,
          physical_stock: Math.max(0, Math.round(Number(col.stocks?.[sz] ?? 0))),
        });
      }
    }
    if (variantRows.length > 0) {
      await db.rest('product_variants', { method: 'POST', body: variantRows });
    }
    return c.json({ product }, 201);
  } catch (err) {
    return c.json({ error: 'Không thể tạo sản phẩm mới.', detail: err instanceof Error ? err.message : '' }, 400);
  }
});

app.patch('/api/admin/products/:id', requireOwner, async (c) => {
  try {
    const id = c.req.param('id');
    const body = (await c.req.json()) as {
      name?: string;
      price_vnd?: number;
      status?: 'active' | 'hidden' | 'discontinued';
      material_desc?: string;
      description?: string;
      image_url?: string;
    };
    const db = new SupabaseClient(c.env);
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.name !== undefined) patch.name = body.name.trim();
    if (body.price_vnd !== undefined) {
      patch.price_vnd = Math.round(Number(body.price_vnd));
      patch.price_updated_at = new Date().toISOString();
    }
    if (body.status !== undefined) patch.status = body.status;
    if (body.material_desc !== undefined) patch.material_desc = body.material_desc.trim();
    if (body.description !== undefined) patch.description = body.description.trim();

    const updated = await db.rest<Record<string, unknown>[]>(`products?id=eq.${id}`, {
      method: 'PATCH',
      prefer: 'return=representation',
      body: patch,
    });
    if (body.image_url) {
      await db.rest(`product_images?product_id=eq.${id}&is_primary=eq.true`, {
        method: 'PATCH',
        body: { image_url: body.image_url },
      });
    }
    return c.json({ product: updated?.[0] });
  } catch (err) {
    return c.json({ error: 'Không thể cập nhật sản phẩm.', detail: err instanceof Error ? err.message : '' }, 400);
  }
});

app.post('/api/admin/variants/:id/stocktake', requireOwner, async (c) => {
  try {
    const variantId = c.req.param('id');
    const body = (await c.req.json()) as { new_physical_stock: number; note?: string };
    const db = new SupabaseClient(c.env);
    const result = await db.rpc<Record<string, unknown>>('owner_adjust_physical_stock', {
      p_variant_id: variantId,
      p_new_physical_stock: Math.round(Number(body.new_physical_stock)),
      p_note: (body.note || '').trim(),
      p_actor_id: c.get('staff').user_id,
    });
    return c.json(result);
  } catch (err) {
    const mapped = mapPgError(err instanceof Error ? err.message : '');
    return c.json({ error: mapped.message, code: mapped.code }, mapped.status as 400);
  }
});

app.post('/api/admin/upload-image', requireOwner, async (c) => {
  try {
    const formData = await c.req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return c.json({ error: 'Thiếu tệp ảnh cần tải lên.' }, 400);
    }
    if (file.size > 1_500_000) {
      return c.json({ error: 'Ảnh vượt quá 1.5MB sau nén. Vui lòng thử ảnh nhỏ hơn.' }, 400);
    }
    const ext = file.type === 'image/webp' ? 'webp' : 'jpg';
    const filePath = `uploads/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const db = new SupabaseClient(c.env);
    const url = await db.uploadStorageFile('product-images', filePath, await file.arrayBuffer(), file.type || 'image/jpeg');
    return c.json({ url });
  } catch (err) {
    return c.json({ error: 'Không thể tải ảnh lên Supabase Storage.', detail: err instanceof Error ? err.message : '' }, 500);
  }
});

// Coupons management
app.get('/api/admin/coupons', requireOwner, async (c) => {
  const db = new SupabaseClient(c.env);
  const coupons = await db.rest<Record<string, unknown>[]>('coupons?order=created_at.desc');
  return c.json({ coupons: coupons || [] });
});

app.post('/api/admin/coupons', requireOwner, async (c) => {
  try {
    const body = (await c.req.json()) as Record<string, unknown>;
    const db = new SupabaseClient(c.env);
    const created = await db.rest<Record<string, unknown>[]>('coupons', {
      method: 'POST',
      prefer: 'return=representation',
      body: {
        code: String(body.code || '').trim().toUpperCase(),
        description: String(body.description || '').trim(),
        discount_type: body.discount_type,
        discount_value: Math.round(Number(body.discount_value)),
        max_discount_vnd: body.max_discount_vnd ? Math.round(Number(body.max_discount_vnd)) : null,
        min_order_vnd: Math.round(Number(body.min_order_vnd || 0)),
        ends_at: body.ends_at || null,
        max_uses: body.max_uses ? Math.round(Number(body.max_uses)) : null,
        max_uses_per_customer: Math.round(Number(body.max_uses_per_customer || 1)),
        returning_only: Boolean(body.returning_only),
        is_active: true,
      },
    });
    return c.json({ coupon: created[0] }, 201);
  } catch (err) {
    return c.json({ error: 'Không thể tạo mã giảm giá (mã có thể đã tồn tại).', detail: err instanceof Error ? err.message : '' }, 400);
  }
});

app.patch('/api/admin/coupons/:id', requireOwner, async (c) => {
  const id = c.req.param('id');
  const body = (await c.req.json()) as { is_active?: boolean };
  const db = new SupabaseClient(c.env);
  const updated = await db.rest<Record<string, unknown>[]>(`coupons?id=eq.${id}`, {
    method: 'PATCH',
    prefer: 'return=representation',
    body: { is_active: Boolean(body.is_active), updated_at: new Date().toISOString() },
  });
  return c.json({ coupon: updated?.[0] });
});

// Customers, Staff, Settings
app.get('/api/admin/customers', requireOwner, async (c) => {
  const db = new SupabaseClient(c.env);
  const customers = await db.rest<Record<string, unknown>[]>('customers?order=updated_at.desc&limit=500');
  return c.json({ customers: customers || [] });
});

app.get('/api/admin/staff', requireOwner, async (c) => {
  const db = new SupabaseClient(c.env);
  const staff = await db.rest<Record<string, unknown>[]>('staff_profiles?order=created_at.asc');
  return c.json({ staff: staff || [] });
});

app.post('/api/admin/staff', requireOwner, async (c) => {
  try {
    const body = (await c.req.json()) as { email: string; password: string; full_name: string; role: 'owner' | 'packer' };
    const db = new SupabaseClient(c.env);
    const authUser = await db.createAuthUser(body.email.trim().toLowerCase(), body.password);
    const profile = await db.rest<Record<string, unknown>[]>('staff_profiles', {
      method: 'POST',
      prefer: 'return=representation',
      body: {
        user_id: authUser.id,
        email: authUser.email,
        full_name: body.full_name.trim(),
        role: body.role,
        is_active: true,
      },
    });
    return c.json({ staff: profile[0] }, 201);
  } catch (err) {
    return c.json({ error: 'Không thể tạo tài khoản nhân viên.', detail: err instanceof Error ? err.message : '' }, 400);
  }
});

app.patch('/api/admin/staff/:userId', requireOwner, async (c) => {
  const userId = c.req.param('userId');
  const body = (await c.req.json()) as { is_active: boolean };
  const db = new SupabaseClient(c.env);
  const updated = await db.rest<Record<string, unknown>[]>(`staff_profiles?user_id=eq.${userId}`, {
    method: 'PATCH',
    prefer: 'return=representation',
    body: { is_active: Boolean(body.is_active), updated_at: new Date().toISOString() },
  });
  return c.json({ staff: updated?.[0] });
});

app.get('/api/admin/settings', requireOwner, async (c) => {
  const db = new SupabaseClient(c.env);
  const rows = await db.rest<Record<string, unknown>[]>('store_settings?id=eq.1');
  return c.json({ settings: rows?.[0] || null });
});

app.patch('/api/admin/settings', requireOwner, async (c) => {
  const body = (await c.req.json()) as Record<string, unknown>;
  const db = new SupabaseClient(c.env);
  const updated = await db.rest<Record<string, unknown>[]>('store_settings?id=eq.1', {
    method: 'PATCH',
    prefer: 'return=representation',
    body: {
      bank_name: body.bank_name,
      bank_bin: body.bank_bin,
      bank_account_no: body.bank_account_no,
      bank_account_name: body.bank_account_name,
      is_demo_bank: Boolean(body.is_demo_bank),
      shipping_fee_vnd: Math.round(Number(body.shipping_fee_vnd ?? 30000)),
      free_shipping_threshold_vnd: Math.round(Number(body.free_shipping_threshold_vnd ?? 499000)),
      updated_at: new Date().toISOString(),
    },
  });
  return c.json({ settings: updated?.[0] });
});

// Financial Report & CSV Exports (Vietnam timezone UTC+7)
function getVietnamPeriodRange(range: string): { from: string; to: string } {
  const nowUtc = new Date();
  const vnOffsetMs = 7 * 3600 * 1000;
  const vnNow = new Date(nowUtc.getTime() + vnOffsetMs);
  const y = vnNow.getUTCFullYear();
  const m = vnNow.getUTCMonth();
  const d = vnNow.getUTCDate();

  let startVnUtcMs: number;
  if (range === 'day') {
    startVnUtcMs = Date.UTC(y, m, d) - vnOffsetMs;
  } else if (range === 'week') {
    const dow = (vnNow.getUTCDay() + 6) % 7; // Monday = 0
    startVnUtcMs = Date.UTC(y, m, d - dow) - vnOffsetMs;
  } else {
    startVnUtcMs = Date.UTC(y, m, 1) - vnOffsetMs;
  }
  const endVnUtcMs = Date.UTC(y, m, d + 1) - vnOffsetMs;
  return { from: new Date(startVnUtcMs).toISOString(), to: new Date(endVnUtcMs).toISOString() };
}

app.get('/api/admin/reports', requireOwner, async (c) => {
  const range = c.req.query('range') || 'month';
  const fromParam = c.req.query('from');
  const toParam = c.req.query('to');
  const { from, to } = fromParam && toParam ? { from: fromParam, to: toParam } : getVietnamPeriodRange(range);
  const db = new SupabaseClient(c.env);
  const report = await db.rpc<Record<string, unknown>>('get_financial_report', { p_from: from, p_to: to });
  return c.json({ range, report });
});

function csvEscape(v: unknown): string {
  const s = String(v ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

app.get('/api/admin/reports/export.csv', requireOwner, async (c) => {
  const db = new SupabaseClient(c.env);
  const orders = await db.rest<Record<string, unknown>[]>(
    'orders?order=created_at.desc&select=order_code,created_at,completed_at,customer_name,customer_phone,payment_method,order_status,payment_status,subtotal_vnd,discount_vnd,shipping_fee_vnd,total_vnd,coupon_code',
  );
  const header = ['Ma don', 'Ngay tao', 'Ngay hoan thanh', 'Khach hang', 'SDT', 'Phuong thuc', 'Trang thai don', 'Trang thai thanh toan', 'Tien hang', 'Giam gia', 'Phi ship', 'Tong don', 'Ma giam gia'];
  const lines = [
    '\uFEFF' + header.join(','),
    ...(orders || []).map((o) =>
      [o.order_code, o.created_at, o.completed_at, o.customer_name, o.customer_phone, o.payment_method, o.order_status, o.payment_status, o.subtotal_vnd, o.discount_vnd, o.shipping_fee_vnd, o.total_vnd, o.coupon_code]
        .map(csvEscape)
        .join(','),
    ),
  ];
  return new Response(lines.join('\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="linh-studio-orders.csv"',
    },
  });
});

app.get('/api/admin/customers/export.csv', requireOwner, async (c) => {
  const db = new SupabaseClient(c.env);
  const customers = await db.rest<Record<string, unknown>[]>('customers?order=updated_at.desc');
  const header = ['SDT', 'Ho ten', 'Dia chi', 'Quan/Huyen', 'Tinh/TP', 'So don hoan thanh'];
  const lines = [
    '\uFEFF' + header.join(','),
    ...(customers || []).map((cu) =>
      [cu.phone_normalized, cu.full_name, cu.last_address, cu.last_district, cu.last_province, cu.completed_orders_count].map(csvEscape).join(','),
    ),
  ];
  return new Response(lines.join('\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="linh-studio-customers.csv"',
    },
  });
});

// Telegram Outbox logs & manual retry
app.get('/api/admin/telegram-logs', requireOwner, async (c) => {
  const db = new SupabaseClient(c.env);
  const logs = await db.rest<Record<string, unknown>[]>('telegram_notifications?order=created_at.desc&limit=100');
  return c.json({ logs: logs || [] });
});

app.post('/api/admin/telegram-logs/:id/retry', requireOwner, async (c) => {
  const id = c.req.param('id');
  const db = new SupabaseClient(c.env);
  await db.rest(`telegram_notifications?id=eq.${id}&status=neq.sent`, {
    method: 'PATCH',
    body: {
      status: 'pending',
      attempts: 0,
      is_retry: true,
      next_retry_at: new Date().toISOString(),
      locked_at: null,
      updated_at: new Date().toISOString(),
    },
  });
  const dispatch = await dispatchTelegramOutbox(c.env, db, 10);
  return c.json({ ok: true, dispatch });
});

// Maintenance endpoint for Cron / Owner manual trigger (also runs in scheduled())
app.post('/api/admin/maintenance/run', rejectDuringMaintenance, requireOwner, async (c) => {
  const db = new SupabaseClient(c.env);
  const [released, overdue, telegram] = await Promise.all([
    db.rpc<number>('release_expired_orders', { p_variant_ids: null }),
    db.rpc<number>('flag_overdue_reconciliations'),
    dispatchTelegramOutbox(c.env, db, 20),
  ]);
  return c.json({ released_orders: released, overdue_flagged: overdue, telegram });
});

// Fallback to Static Assets for SPA routes
app.all('*', async (c) => {
  return c.env.ASSETS.fetch(c.req.raw);
});

export default {
  fetch: app.fetch,
  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    if (isMaintenanceActive(env)) {
      return;
    }
    const db = new SupabaseClient(env);
    ctx.waitUntil(
      (async () => {
        await db.rpc('release_expired_orders', { p_variant_ids: null });
        await db.rpc('flag_overdue_reconciliations');
        await dispatchTelegramOutbox(env, db, 20);
      })(),
    );
  },
};
