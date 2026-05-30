const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000";

export type JsonRecord = Record<string, unknown>;

export class ApiError extends Error {
  code: string;
  status: number;
  constructor(message: string, code: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function request<T>(path: string, options: { method?: "GET" | "POST"; body?: unknown } = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "content-type": "application/json",
      "x-user-id": h5UserId()
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof data.message === "string" ? data.message : `HTTP ${response.status}`;
    const code = typeof data.code === "string" ? data.code : `HTTP_${response.status}`;
    throw new ApiError(message, code, response.status);
  }
  return data as T;
}

function h5UserId(): string {
  const existing = localStorage.getItem("tosell_h5_user_id");
  if (existing) return existing;
  const generated = `guest-${crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`}`;
  localStorage.setItem("tosell_h5_user_id", generated);
  return generated;
}

export function getH5UserId(): string {
  return h5UserId();
}

export function getH5Email(): string {
  return localStorage.getItem("tosell_h5_email") ?? "";
}

export function clearH5UserId() {
  localStorage.removeItem("tosell_h5_user_id");
  localStorage.removeItem("tosell_h5_email");
}

export function isH5Member(): boolean {
  return h5UserId().startsWith("member-");
}

export function setH5Member(enabled: boolean): string {
  const current = h5UserId();
  if (enabled && !current.startsWith("member-")) {
    const next = current.replace(/^guest-/, "member-");
    localStorage.setItem("tosell_h5_user_id", next);
    return next;
  }
  if (!enabled && !current.startsWith("guest-")) {
    const next = current.replace(/^member-/, "guest-");
    localStorage.setItem("tosell_h5_user_id", next);
    return next;
  }
  return current;
}

export function setH5AuthenticatedUser(user: { userId?: unknown; email?: unknown }): string {
  const userId = text(user.userId, "");
  const email = text(user.email, "");
  if (!userId || !email) throw new Error("登录响应缺少用户信息");
  localStorage.setItem("tosell_h5_user_id", userId);
  localStorage.setItem("tosell_h5_email", email);
  return userId;
}

export const api = {
  baseUrl: API_BASE_URL,
  sendEmailVerification: (email: string) => request<JsonRecord>("/api/auth/email-verification", {
    method: "POST",
    body: { email }
  }),
  emailLogin: (email: string, verificationCode: string) => request<JsonRecord>("/api/auth/email-login", {
    method: "POST",
    body: { email, verificationCode }
  }),
  shopAccess: () => request<JsonRecord>("/api/user/shop-access"),
  shop: (shopId: string) => request<JsonRecord>(`/api/user/shops/${encodeURIComponent(shopId)}`),
  products: (shopId: string) => request<JsonRecord[]>(`/api/user/shops/${encodeURIComponent(shopId)}/products`),
  product: (agentProductId: string) => request<JsonRecord>(`/api/user/products/${encodeURIComponent(agentProductId)}`),
  quote: (shopId: string, productId: string, quantity = 1) => request<JsonRecord>("/api/user/orders/quote", {
    method: "POST",
    body: { shopId, agentProductId: productId, quantity }
  }),
  createOrder: (shopId: string, productId: string, clientPaidAmountCents: string, quantity = 1) =>
    request<JsonRecord>("/api/user/orders", {
      method: "POST",
      body: { shopId, agentProductId: productId, quantity, clientPaidAmountCents }
    }),
  createMockPaymentSession: (orderNo: string, amountCents: string) => request<JsonRecord>("/api/user/payments/mock/session", {
    method: "POST",
    body: { orderNo, amountCents }
  }),
  markMockPaymentSessionPaid: (sessionId: string) => request<JsonRecord>(`/api/user/payments/mock/session/${encodeURIComponent(sessionId)}/paid`, {
    method: "POST"
  }),
  mockPayment: (orderNo: string, amountCents: string, channelTradeNo: string) => request<JsonRecord>("/api/callbacks/payments/mock", {
    method: "POST",
    body: {
      channel: "mock",
      channelTradeNo,
      orderNo,
      amountCents
    }
  }),
  createAfterSale: (orderNo: string, requestedRefundCents: string, reasonCode = "fulfillment_issue", description = "H5 用户售后申请") =>
    request<JsonRecord>("/api/user/after-sales", {
      method: "POST",
      body: { orderNo, reasonCode, requestedRefundCents, description }
    }),
  orders: () => request<JsonRecord[]>("/api/user/orders"),
  order: (orderNo: string) => request<JsonRecord>(`/api/user/orders/${encodeURIComponent(orderNo)}`),
  publicOrder: (orderNo: string) => request<JsonRecord>(`/api/public/orders/${encodeURIComponent(orderNo)}`)
};

export function cents(value: unknown): string {
  return `¥${(Number(value ?? 0) / 100).toFixed(2)}`;
}

export function text(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.length > 0 ? value : fallback;
}

export function num(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}
