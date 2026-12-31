import { timingSafeEqual } from "node:crypto";

export type PaymentKind = "qrush" | "walletpay";
type Currency = "USD" | "EUR";
type PaymentStatus = 0 | 1 | 2 | 3 | 4 | 5;
type PaymentEvent = {
  event_type: string;
  payload: Record<string, unknown>;
  created_at: string;
};
export type PaymentOrder = {
  order_id: string;
  provider: PaymentKind;
  amount: string;
  currency: Currency;
  payment_method: string | null;
  status: PaymentStatus;
  status_label: string;
  share_url: null;
  qr_code: null;
  created_at: string;
  updated_at: string;
  paid_at: null;
};

type Store = {
  orders: Map<string, PaymentOrder>;
  events: Map<string, PaymentEvent[]>;
};
type ApiError = Error & { status: number; code: string };

const statuses = ["pending", "processing", "completed_internal", "completed_external", "failed", "expired"] as const;
const allowedEurMethods = new Set(["card", "apple_pay", "google_pay", "alchemypay"]);
const globalStore = globalThis as typeof globalThis & { __paymentDemoStore?: Store };
const store = (globalStore.__paymentDemoStore ??= { orders: new Map(), events: new Map() });

function apiError(message: string, status: number, code: string): ApiError {
  return Object.assign(new Error(message), { status, code });
}

function secureCompare(left: string, right: string) {
  const leftBytes = Buffer.from(left);
  const rightBytes = Buffer.from(right);
  return leftBytes.length === rightBytes.length && timingSafeEqual(leftBytes, rightBytes);
}

export function requireAdmin(request: Request) {
  const configuredKey = process.env.ADMIN_API_KEY;
  if (!configuredKey || configuredKey.length < 32) {
    throw apiError("管理 API 尚未配置安全凭证。", 503, "ADMIN_AUTH_NOT_CONFIGURED");
  }
  const suppliedKey = request.headers.get("x-admin-api-key") ?? "";
  if (!secureCompare(suppliedKey, configuredKey)) {
    throw apiError("未授权访问。", 401, "UNAUTHORIZED");
  }
}

function normalizeAmount(value: unknown) {
  if (typeof value !== "string" && typeof value !== "number") {
    throw apiError("金额必须是正数，最多保留两位小数。", 400, "INVALID_AMOUNT");
  }
  const amount = String(value);
  if (!/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(amount)) {
    throw apiError("金额必须是正数，最多保留两位小数。", 400, "INVALID_AMOUNT");
  }
  const [whole, fraction = ""] = amount.split(".");
  const cents = BigInt(whole) * BigInt(100) + BigInt(fraction.padEnd(2, "0"));
  if (cents <= BigInt(0)) throw apiError("金额必须大于零。", 400, "INVALID_AMOUNT");
  return { amount: `${whole}.${fraction.padEnd(2, "0")}`, cents };
}

function parseCreateBody(value: unknown, kind: PaymentKind) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw apiError("请求内容格式无效。", 400, "INVALID_BODY");
  }
  const body = value as Record<string, unknown>;
  const allowedKeys = new Set(["order_id", "amount", "currency", "payment_method"]);
  if (Object.keys(body).some((key) => !allowedKeys.has(key))) {
    throw apiError("请求包含不支持的字段。", 400, "INVALID_BODY");
  }
  if (typeof body.order_id !== "string" || !body.order_id.trim() || body.order_id.trim().length > 100) {
    throw apiError("order_id 必须是 1 到 100 个字符。", 400, "INVALID_ORDER_ID");
  }
  const rawCurrency = body.currency === undefined ? "USD" : body.currency;
  if (rawCurrency !== "USD" && rawCurrency !== "EUR") {
    throw apiError("目前仅支持 USD 和 EUR。", 400, "UNSUPPORTED_CURRENCY");
  }
  const currency: Currency = rawCurrency;
  const normalized = normalizeAmount(body.amount);
  if (currency === "EUR" && normalized.cents < BigInt(1500)) {
    throw apiError("EUR 订单最低金额为 15.00。", 400, "EUR_MINIMUM");
  }
  if (kind === "walletpay" && currency !== "USD") {
    throw apiError("WalletPay 仅支持 USD。", 400, "WALLETPAY_USD_ONLY");
  }
  let paymentMethod: string | null = null;
  if (body.payment_method !== undefined) {
    if (typeof body.payment_method !== "string" || body.payment_method.trim().length > 40) {
      throw apiError("payment_method 格式无效。", 400, "INVALID_PAYMENT_METHOD");
    }
    paymentMethod = body.payment_method.trim().toLowerCase();
  }
  if (currency === "EUR" && paymentMethod && !allowedEurMethods.has(paymentMethod)) {
    throw apiError("EUR 仅支持 card、Apple Pay、Google Pay 或 AlchemyPay。", 400, "EUR_METHOD_NOT_SUPPORTED");
  }
  return { orderId: body.order_id.trim(), amount: normalized.amount, currency, paymentMethod };
}

function recordEvent(orderId: string, eventType: string, payload: Record<string, unknown>) {
  const events = store.events.get(orderId) ?? [];
  events.unshift({ event_type: eventType, payload, created_at: new Date().toISOString() });
  store.events.set(orderId, events.slice(0, 200));
}

export async function createPayment(request: Request, kind: PaymentKind) {
  requireAdmin(request);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw apiError("请求必须包含有效 JSON。", 400, "INVALID_JSON");
  }
  const input = parseCreateBody(body, kind);
  const existing = store.orders.get(input.orderId);
  if (existing) {
    if (existing.provider !== kind || existing.currency !== input.currency || existing.amount !== input.amount || existing.payment_method !== input.paymentMethod) {
      throw apiError("order_id 已被不同的付款信息使用。", 409, "ORDER_ID_CONFLICT");
    }
    return { order: existing, created: false };
  }
  const now = new Date().toISOString();
  const order: PaymentOrder = {
    order_id: input.orderId,
    provider: kind,
    amount: input.amount,
    currency: input.currency,
    payment_method: input.paymentMethod,
    status: 0,
    status_label: statuses[0],
    share_url: null,
    qr_code: null,
    created_at: now,
    updated_at: now,
    paid_at: null,
  };
  store.orders.set(input.orderId, order);
  recordEvent(input.orderId, "mock_created", { mode: "mock", provider_request_sent: false });
  return { order, created: true };
}

export async function queryPayment(request: Request, kind: PaymentKind) {
  requireAdmin(request);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw apiError("请求必须包含有效 JSON。", 400, "INVALID_JSON");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw apiError("请求内容格式无效。", 400, "INVALID_BODY");
  }
  const orderId = (body as Record<string, unknown>).order_id;
  if (typeof orderId !== "string" || !orderId.trim() || orderId.trim().length > 100) {
    throw apiError("order_id 必须是 1 到 100 个字符。", 400, "INVALID_ORDER_ID");
  }
  const order = store.orders.get(orderId.trim());
  if (!order || order.provider !== kind) throw apiError("未找到订单。", 404, "ORDER_NOT_FOUND");
  return order;
}

export async function listPayments(request: Request) {
  requireAdmin(request);
  const url = new URL(request.url);
  const rawLimit = url.searchParams.get("limit") ?? "50";
  const limit = /^\d+$/.test(rawLimit) ? Number(rawLimit) : 50;
  if (limit < 1 || limit > 200) throw apiError("limit 必须介于 1 和 200 之间。", 400, "INVALID_LIMIT");
  return [...store.orders.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit);
}

export async function getPayment(request: Request, orderId: string, kind: "order" | "events") {
  requireAdmin(request);
  if (orderId.length > 100) throw apiError("order_id 格式无效。", 400, "INVALID_ORDER_ID");
  if (kind === "events") return store.events.get(orderId) ?? [];
  const order = store.orders.get(orderId);
  if (!order) throw apiError("未找到订单。", 404, "ORDER_NOT_FOUND");
  return order;
}

export function jsonResponse(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}

export function errorResponse(error: unknown) {
  const value = error as Partial<ApiError>;
  const status = typeof value.status === "number" ? value.status : 500;
  return jsonResponse(
    { error: status >= 500 ? "服务器暂时无法处理请求。" : value.message ?? "请求失败。", code: value.code ?? "INTERNAL_ERROR" },
    status,
  );
}

export function healthResponse() {
  return jsonResponse({
    ok: true,
    service: "export-payment-api",
    mode: "mock",
    persistence: "process-memory",
    livePaymentsEnabled: false,
  });
}
