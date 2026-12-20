/**
 * LINH STUDIO — End-to-End Verification Suite (Real API + Real Supabase DB)
 * Run with:
 *   BASE_URL=https://linh-studio.<subdomain>.workers.dev \
 *   SUPABASE_URL=https://<ref>.supabase.co \
 *   SUPABASE_ANON_KEY=... \
 *   SUPABASE_SERVICE_ROLE_KEY=... \
 *   OWNER_EMAIL=... OWNER_PASSWORD=... \
 *   PACKER_EMAIL=... PACKER_PASSWORD=... \
 *   node tests/api.test.mjs
 */

const BASE_URL = (process.env.BASE_URL || '').replace(/\/$/, '');
const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const OWNER_EMAIL = process.env.OWNER_EMAIL || '';
const OWNER_PASSWORD = process.env.OWNER_PASSWORD || '';
const PACKER_EMAIL = process.env.PACKER_EMAIL || '';
const PACKER_PASSWORD = process.env.PACKER_PASSWORD || '';

if (!BASE_URL || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing required env vars: BASE_URL, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const results = [];

function record(id, name, status, detail) {
  results.push({ id, name, status, detail });
  console.log(`[${status}] ${id} — ${name}: ${detail}`);
}

async function api(path, options = {}, token = '') {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, json };
}

async function sbRest(path, options = {}, jwt = '') {
  const useService = !jwt;
  const apiKey = useService ? SUPABASE_SERVICE_ROLE_KEY : SUPABASE_ANON_KEY;
  const auth = useService ? SUPABASE_SERVICE_ROLE_KEY : jwt;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: apiKey,
      Authorization: `Bearer ${auth}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, ok: res.ok, json };
}

function uid(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function main() {
  // 0. Login Owner & Packer
  const ownerLogin = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: OWNER_EMAIL, password: OWNER_PASSWORD }),
  });
  if (!ownerLogin.ok) throw new Error(`Owner login failed: ${JSON.stringify(ownerLogin.json)}`);
  const ownerToken = ownerLogin.json.access_token;

  const packerLogin = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: PACKER_EMAIL, password: PACKER_PASSWORD }),
  });
  if (!packerLogin.ok) throw new Error(`Packer login failed: ${JSON.stringify(packerLogin.json)}`);
  const packerToken = packerLogin.json.access_token;

  // Fetch storefront catalog
  const sf = await api('/api/storefront');
  const products = sf.json.products || [];
  const allVariants = products.flatMap((p) => p.variants.map((v) => ({ ...v, product_price: p.price_vnd, product_name: p.name })));

  const lastItemVar = allVariants.find((v) => v.sku === 'LS-VD01-DEN-M');
  const outOfStockVar = allVariants.find((v) => v.sku === 'LS-VD01-KEM-L');
  const var498 = allVariants.find((v) => v.sku === 'LS-VD02-BE-S'); // 498,000đ
  const var499 = allVariants.find((v) => v.sku === 'LS-CV01-DEN-S'); // 499,000đ
  const var580 = allVariants.find((v) => v.sku === 'LS-VD01-DEN-S'); // 580,000đ

  // Ensure LS-VD01-DEN-M has available_stock = 1 before test
  if (lastItemVar) {
    await sbRest(`product_variants?id=eq.${lastItemVar.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ physical_stock: (lastItemVar.reserved_stock || 0) + 1 }),
    });
  }

  // ============== MANDATORY TEST 1: Concurrent last-item purchase ==============
  const t1KeyA = uid('t1a');
  const t1KeyB = uid('t1b');
  const [r1a, r1b] = await Promise.all([
    api('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        idempotency_key: t1KeyA,
        customer_name: 'Khách Test Tranh Mua A',
        customer_phone: '0911000001',
        shipping_address: '10 Test Street',
        shipping_district: 'Quận 1',
        shipping_province: 'TP.HCM',
        payment_method: 'vietqr',
        items: [{ variant_id: lastItemVar.id, quantity: 1 }],
      }),
    }),
    api('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        idempotency_key: t1KeyB,
        customer_name: 'Khách Test Tranh Mua B',
        customer_phone: '0911000002',
        shipping_address: '20 Test Street',
        shipping_district: 'Quận 1',
        shipping_province: 'TP.HCM',
        payment_method: 'vietqr',
        items: [{ variant_id: lastItemVar.id, quantity: 1 }],
      }),
    }),
  ]);
  const t1Successes = [r1a, r1b].filter((r) => r.status === 201);
  const t1Fails = [r1a, r1b].filter((r) => r.status === 409 && r.json.code === 'OUT_OF_STOCK');
  const varAfterT1 = (await sbRest(`product_variants?id=eq.${lastItemVar.id}&select=physical_stock,reserved_stock,available_stock`)).json[0];
  const t1Pass = t1Successes.length === 1 && t1Fails.length === 1 && varAfterT1.available_stock === 0;
  record(
    'M1',
    '2 yêu cầu đặt đồng thời biến thể tồn = 1',
    t1Pass ? 'PASS' : 'FAIL',
    `success=${t1Successes.length}, out_of_stock=${t1Fails.length}, available_after=${varAfterT1.available_stock}`,
  );

  // Clean up M1 winning order so stock returns to 1 for later tests
  if (t1Successes[0]?.json?.order?.order_id) {
    await api(`/api/admin/orders/${t1Successes[0].json.order.order_id}/cancel`, { method: 'POST', body: JSON.stringify({ reason: 'Cleanup M1' }) }, ownerToken);
  }

  // ============== MANDATORY TEST 2: Idempotency key replay & conflict ==============
  const t2Key = uid('t2-idem');
  const t2Payload = {
    idempotency_key: t2Key,
    customer_name: 'Khách Test Trùng',
    customer_phone: '+84911000003',
    shipping_address: '30 Test Street',
    shipping_district: 'Quận 3',
    shipping_province: 'TP.HCM',
    payment_method: 'vietqr',
    items: [{ variant_id: var499.id, quantity: 1 }],
  };
  const r2First = await api('/api/orders', { method: 'POST', body: JSON.stringify(t2Payload) });
  const r2Second = await api('/api/orders', { method: 'POST', body: JSON.stringify(t2Payload) });
  const r2Conflict = await api('/api/orders', {
    method: 'POST',
    body: JSON.stringify({ ...t2Payload, customer_name: 'Khách Khác Payload' }),
  });
  const t2Pass =
    r2First.status === 201 &&
    r2Second.status === 200 &&
    r2Second.json.order?.order_id === r2First.json.order?.order_id &&
    r2Second.json.order?.idempotent_replay === true &&
    r2Conflict.status === 409;
  record(
    'M2',
    'Đặt trùng cùng idempotency_key + từ chối khác payload',
    t2Pass ? 'PASS' : 'FAIL',
    `first=${r2First.status}, replay=${r2Second.status}(sameId=${r2Second.json.order?.order_id === r2First.json.order?.order_id}), conflict=${r2Conflict.status}`,
  );
  if (r2First.json?.order?.order_id) {
    await api(`/api/admin/orders/${r2First.json.order.order_id}/cancel`, { method: 'POST', body: JSON.stringify({ reason: 'Cleanup M2' }) }, ownerToken);
  }

  // ============== MANDATORY TEST 3: Packer privilege isolation (Worker API + direct Supabase REST) ==============
  const pRep = await api('/api/admin/reports', {}, packerToken);
  const pCust = await api('/api/admin/customers', {}, packerToken);
  const pOrders = await api('/api/admin/orders', {}, packerToken);
  const pDirectOrders = await sbRest('orders?select=id,total_vnd', {}, packerToken);
  const pDirectCustomers = await sbRest('customers?select=phone_normalized', {}, packerToken);
  const pPackerOrders = await api('/api/packer/orders', {}, packerToken);
  const packerJsonStr = JSON.stringify(pPackerOrders.json);
  const leaksFinancialField = /total_vnd|unit_price_vnd|discount_vnd|subtotal_vnd/.test(packerJsonStr);
  const t3Pass =
    pRep.status === 403 &&
    pCust.status === 403 &&
    pOrders.status === 403 &&
    Array.isArray(pDirectOrders.json) &&
    pDirectOrders.json.length === 0 &&
    Array.isArray(pDirectCustomers.json) &&
    pDirectCustomers.json.length === 0 &&
    pPackerOrders.ok &&
    !leaksFinancialField;
  record(
    'M3',
    'Phân quyền Nhân viên đóng gói (Worker API + Direct Supabase RLS + Ẩn cột giá)',
    t3Pass ? 'PASS' : 'FAIL',
    `reports=${pRep.status}, customers=${pCust.status}, adminOrders=${pOrders.status}, directOrdersRows=${pDirectOrders.json?.length}, directCustRows=${pDirectCustomers.json?.length}, leaksPrice=${leaksFinancialField}`,
  );

  // ============== MANDATORY TEST 4: Expired VietQR lazy release + coupon restore once ==============
  const couponBefore = (await sbRest(`coupons?code=eq.CHAOQUYKHACH&select=used_count`)).json[0].used_count;
  const stockBeforeM4 = (await sbRest(`product_variants?id=eq.${var580.id}&select=reserved_stock,available_stock`)).json[0];
  const r4 = await api('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      idempotency_key: uid('t4-exp'),
      customer_name: 'Khách Bỏ Dở QR',
      customer_phone: '0911000004',
      shipping_address: '40 Test Street',
      shipping_district: 'Quận 1',
      shipping_province: 'TP.HCM',
      payment_method: 'vietqr',
      coupon_code: 'CHAOQUYKHACH',
      items: [{ variant_id: var580.id, quantity: 1 }],
    }),
  });
  const m4OrderId = r4.json.order.order_id;
  // Backdate hold_expires_at to 1 minute ago to simulate 30-min expiration
  await sbRest(`orders?id=eq.${m4OrderId}`, {
    method: 'PATCH',
    body: JSON.stringify({ hold_expires_at: new Date(Date.now() - 60_000).toISOString() }),
  });
  // Trigger maintenance / release twice to prove single restoration
  const m4Rel1 = await api('/api/admin/maintenance/run', { method: 'POST' }, ownerToken);
  const m4Rel2 = await api('/api/admin/maintenance/run', { method: 'POST' }, ownerToken);
  const couponAfter = (await sbRest(`coupons?code=eq.CHAOQUYKHACH&select=used_count`)).json[0].used_count;
  const stockAfterM4 = (await sbRest(`product_variants?id=eq.${var580.id}&select=reserved_stock,available_stock`)).json[0];
  const m4OrderAfter = (await sbRest(`orders?id=eq.${m4OrderId}&select=order_status,stock_released,coupon_restored`)).json[0];
  const t4Pass =
    m4OrderAfter.order_status === 'cancelled' &&
    m4OrderAfter.stock_released === true &&
    m4OrderAfter.coupon_restored === true &&
    couponAfter === couponBefore &&
    stockAfterM4.reserved_stock === stockBeforeM4.reserved_stock &&
    m4Rel1.json.released_orders >= 1 &&
    m4Rel2.json.released_orders === 0;
  record(
    'M4',
    'Đơn VietQR bỏ dở hết hạn tự hoàn kho & hoàn lượt mã giảm giá đúng 1 lần',
    t4Pass ? 'PASS' : 'FAIL',
    `status=${m4OrderAfter.order_status}, couponBefore=${couponBefore}/after=${couponAfter}, rel1=${m4Rel1.json.released_orders}, rel2=${m4Rel2.json.released_orders}`,
  );

  // ============== GROUP B: Shipping Fee Boundaries (498k vs 499k vs 580k) ==============
  const rShip498 = await api('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      idempotency_key: uid('ship498'),
      customer_name: 'Test Ship 498k',
      customer_phone: '0911000010',
      shipping_address: '10 Test',
      shipping_district: 'Quận 1',
      shipping_province: 'TP.HCM',
      payment_method: 'cod',
      items: [{ variant_id: var498.id, quantity: 1 }],
    }),
  });
  const rShip499 = await api('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      idempotency_key: uid('ship499'),
      customer_name: 'Test Ship 499k',
      customer_phone: '0911000011',
      shipping_address: '11 Test',
      shipping_district: 'Quận 1',
      shipping_province: 'TP.HCM',
      payment_method: 'cod',
      items: [{ variant_id: var499.id, quantity: 1 }],
    }),
  });
  const shipPass = rShip498.json.order?.shipping_fee_vnd === 30000 && rShip499.json.order?.shipping_fee_vnd === 0;
  record(
    'B1',
    'Mốc phí ship 498.000đ (+30k) vs 499.000đ (0đ)',
    shipPass ? 'PASS' : 'FAIL',
    `498k->ship=${rShip498.json.order?.shipping_fee_vnd}, 499k->ship=${rShip499.json.order?.shipping_fee_vnd}`,
  );
  if (rShip498.json.order?.order_id) await api(`/api/admin/orders/${rShip498.json.order.order_id}/cancel`, { method: 'POST', body: '{}' }, ownerToken);
  if (rShip499.json.order?.order_id) await api(`/api/admin/orders/${rShip499.json.order.order_id}/cancel`, { method: 'POST', body: '{}' }, ownerToken);

  // ============== GROUP B: Returning coupon vs New customer phone ==============
  const cNew = await api('/api/coupons/preview', {
    method: 'POST',
    body: JSON.stringify({ code: 'KHACHQUEN10', phone: '0911999999', items: [{ variant_id: var580.id, quantity: 1 }] }),
  });
  const cRet = await api('/api/coupons/preview', {
    method: 'POST',
    body: JSON.stringify({ code: 'KHACHQUEN10', phone: '0900000001', items: [{ variant_id: var580.id, quantity: 1 }] }),
  });
  record(
    'B2',
    'Mã khách quen KHACHQUEN10 chặn SĐT mới & chấp nhận SĐT mẫu 0900000001',
    cNew.status === 400 && cRet.status === 200 && cRet.json.discount_vnd === 58000 ? 'PASS' : 'FAIL',
    `newStatus=${cNew.status}, returningStatus=${cRet.status}, discount=${cRet.json.discount_vnd}`,
  );

  // ============== GROUP B: Out-of-stock variant blocked & multi-item cart atomic rollback ==============
  const stockBeforeB3 = (await sbRest(`product_variants?id=eq.${var499.id}&select=reserved_stock`)).json[0].reserved_stock;
  const rMultiFail = await api('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      idempotency_key: uid('multi-fail'),
      customer_name: 'Test Multi Rollback',
      customer_phone: '0911000012',
      shipping_address: '12 Test',
      shipping_district: 'Quận 1',
      shipping_province: 'TP.HCM',
      payment_method: 'cod',
      items: [
        { variant_id: var499.id, quantity: 1 },
        { variant_id: outOfStockVar.id, quantity: 1 },
      ],
    }),
  });
  const stockAfterB3 = (await sbRest(`product_variants?id=eq.${var499.id}&select=reserved_stock`)).json[0].reserved_stock;
  record(
    'B3',
    'Giỏ hàng nhiều món có 1 món hết hàng -> rollback sạch toàn giỏ',
    rMultiFail.status === 409 && stockBeforeB3 === stockAfterB3 ? 'PASS' : 'FAIL',
    `status=${rMultiFail.status}, reservedBefore=${stockBeforeB3}, reservedAfter=${stockAfterB3}`,
  );

  // ============== GROUP B: Stocktake below reserved_stock blocked ==============
  const rHold = await api('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      idempotency_key: uid('hold-stk'),
      customer_name: 'Test Hold Stocktake',
      customer_phone: '0911000013',
      shipping_address: '13 Test',
      shipping_district: 'Quận 1',
      shipping_province: 'TP.HCM',
      payment_method: 'cod',
      items: [{ variant_id: var499.id, quantity: 2 }],
    }),
  });
  const rBadStocktake = await api(
    `/api/admin/variants/${var499.id}/stocktake`,
    { method: 'POST', body: JSON.stringify({ new_physical_stock: 1, note: 'Test below reserved' }) },
    ownerToken,
  );
  record(
    'B4',
    'Chặn kiểm kê tồn vật lý thấp hơn tồn đang giữ',
    rBadStocktake.status === 400 && rBadStocktake.json.code === 'STOCK_BELOW_RESERVED' ? 'PASS' : 'FAIL',
    `status=${rBadStocktake.status}, code=${rBadStocktake.json.code}`,
  );
  if (rHold.json.order?.order_id) await api(`/api/admin/orders/${rHold.json.order.order_id}/cancel`, { method: 'POST', body: '{}' }, ownerToken);

  // ============== GROUP B: Duplicate bank_tx_ref & refund > paid blocked ==============
  const rPayOrder = await api('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      idempotency_key: uid('pay-ref'),
      customer_name: 'Test Bank Ref',
      customer_phone: '0911000014',
      shipping_address: '14 Test',
      shipping_district: 'Quận 1',
      shipping_province: 'TP.HCM',
      payment_method: 'vietqr',
      items: [{ variant_id: var499.id, quantity: 1 }],
    }),
  });
  const payOid = rPayOrder.json.order.order_id;
  const dupRef = uid('FT-DUP');
  const p1 = await api(
    `/api/admin/orders/${payOid}/payment`,
    { method: 'POST', body: JSON.stringify({ actual_vnd: 200000, bank_tx_ref: dupRef, auto_confirm: true }) },
    ownerToken,
  );
  const p2Dup = await api(
    `/api/admin/orders/${payOid}/payment`,
    { method: 'POST', body: JSON.stringify({ actual_vnd: 299000, bank_tx_ref: dupRef, auto_confirm: true }) },
    ownerToken,
  );
  const badRefund = await api(
    `/api/admin/orders/${payOid}/refund`,
    { method: 'POST', body: JSON.stringify({ tx_type: 'refund_cancel', actual_vnd: 250000, note: 'Test over refund' }) },
    ownerToken,
  );
  record(
    'B5',
    'Thanh toán một phần + Chặn trùng mã giao dịch NH + Chặn hoàn tiền vượt thực nhận',
    p1.ok && p1.json.payment_status === 'partial_paid' && p2Dup.status === 409 && badRefund.status === 400 ? 'PASS' : 'FAIL',
    `partial=${p1.json?.payment_status}, dupRefStatus=${p2Dup.status}, overRefundStatus=${badRefund.status}`,
  );
  await api(`/api/admin/orders/${payOid}/cancel`, { method: 'POST', body: '{}' }, ownerToken);

  // ============== GROUP B: Price changed detection & Unauthenticated admin block ==============
  const rPriceWarn = await api('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      idempotency_key: uid('price-warn'),
      customer_name: 'Test Price Changed',
      customer_phone: '0911000015',
      shipping_address: '15 Test',
      shipping_district: 'Quận 1',
      shipping_province: 'TP.HCM',
      payment_method: 'cod',
      expected_subtotal_vnd: 100000, // Deliberately stale client price
      items: [{ variant_id: var499.id, quantity: 1 }],
    }),
  });
  const unauthAdmin = await api('/api/admin/orders');
  const badLookup = await api('/api/orders/lookup/DH2612010001');
  record(
    'B6',
    'Phát hiện đổi giá + Chặn chưa đăng nhập /admin + Chặn tra cứu bằng mã đơn tuần tự',
    rPriceWarn.status === 409 && rPriceWarn.json.code === 'PRICE_CHANGED' && unauthAdmin.status === 401 && badLookup.status === 404 ? 'PASS' : 'FAIL',
    `priceWarn=${rPriceWarn.status}(${rPriceWarn.json.code}), unauth=${unauthAdmin.status}, badLookup=${badLookup.status}`,
  );

  // Summary
  const failed = results.filter((r) => r.status !== 'PASS');
  console.log('\n=== SUMMARY ===');
  console.log(`Total: ${results.length}, Passed: ${results.length - failed.length}, Failed: ${failed.length}`);
  if (failed.length > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
