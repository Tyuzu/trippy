import { cacheJson, getCachedJson, enqueueMutation } from './offline';
import type {
  AuditLog,
  Cart,
  Coupon,
  DashboardStats,
  Farm,
  Order,
  MutationResult,
  OrderItem,
  Product,
  QueuedMutation,
  Review,
  Shipment,
  User
} from './types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() ?? '';
const DEFAULT_TIMEOUT = 20000;

export class ApiError extends Error {
  status: number;
  payload: unknown;

  constructor(status: number, message: string, payload: unknown = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

function buildUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  return `${API_BASE}${path}`;
}

function isObjectBody(body: unknown): body is Record<string, unknown> {
  return typeof body === 'object' && body !== null && !(body instanceof FormData) && !(body instanceof URLSearchParams);
}

function extractErrorMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    if (typeof record.error === 'string' && record.error.trim()) {
      return record.error;
    }
    if (typeof record.message === 'string' && record.message.trim()) {
      return record.message;
    }
  }
  return fallback;
}

async function parseResponse<T>(response: Response): Promise<T> {
  const contentType = response.headers.get('content-type') ?? '';
  const payload = contentType.includes('application/json') ? await response.json() : await response.text();
  if (!response.ok) {
    throw new ApiError(response.status, extractErrorMessage(payload, response.statusText), payload);
  }
  return payload as T;
}

export function isQueued<T>(value: T | QueuedMutation): value is QueuedMutation {
  return Boolean(value && typeof value === 'object' && 'queued' in value && (value as QueuedMutation).queued === true);
}

interface RequestOptions extends Omit<RequestInit, 'body' | 'method'> {
  body?: unknown;
  method?: string;
  cacheKey?: string;
  queueWhenOffline?: boolean;
  cacheWhenOnline?: boolean;
  timeoutMs?: number;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T | QueuedMutation> {
  const method = (options.method ?? 'GET').toUpperCase();
  const queueWhenOffline = options.queueWhenOffline ?? method !== 'GET';
  const cacheWhenOnline = options.cacheWhenOnline ?? method === 'GET';
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT;
  const url = buildUrl(path);

  const headers = new Headers(options.headers ?? {});
  const body = options.body;

  if (isObjectBody(body) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      method,
      credentials: 'include',
      headers,
      body: isObjectBody(body) ? JSON.stringify(body) : (body as BodyInit | null | undefined),
      signal: controller.signal
    });

    window.clearTimeout(timeout);

    const data = await parseResponse<T>(response);
    if (cacheWhenOnline && method === 'GET') {
      await cacheJson(options.cacheKey ?? path, data);
    }
    return data;
  } catch (error) {
    window.clearTimeout(timeout);

    const offline = !navigator.onLine || error instanceof TypeError || error instanceof DOMException;
    if (offline && method === 'GET') {
      const cached = await getCachedJson<T>(options.cacheKey ?? path);
      if (cached !== undefined) {
        return cached;
      }
    }

    if (offline && queueWhenOffline && method !== 'GET') {
      const queued = await enqueueMutation({
        path,
        method,
        body: isObjectBody(body) ? body : body instanceof URLSearchParams ? Object.fromEntries(body.entries()) : body,
        headers: Object.fromEntries([...headers.entries()]),
      });
      return { queued: true, id: String(queued) };
    }

    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(0, offline ? 'offline' : 'request failed', error);
  }
}

/* Auth */

export type RegisterPayload = { email: string; password: string; name: string; role?: 'customer' | 'farmer' | 'admin' };
export type LoginPayload = { email: string; password: string };

export const authApi = {
  register(payload: RegisterPayload) {
    return request<User>('/auth/register', { method: 'POST', body: payload, queueWhenOffline: false }) as Promise<User>;
  },
  login(payload: LoginPayload) {
    return request<User>('/auth/login', { method: 'POST', body: payload, queueWhenOffline: false }) as Promise<User>;
  },
  logout() {
    return request<{ ok: true }>('/auth/logout', { method: 'POST', queueWhenOffline: false }) as Promise<{ ok: true }>;
  },
  me() {
    return request<User>('/me') as Promise<User>;
  }
};

export const usersApi = {
  updateMe(payload: { email: string; name: string }) {
    return request<{ ok: true }>('/me', { method: 'PUT', body: payload });
  },
  deleteMe() {
    return request<{ ok: true }>('/me', { method: 'DELETE' });
  },
  list() {
    return request<User[]>('/users') as Promise<User[]>;
  }
};

export const farmsApi = {
  list() {
    return request<Farm[]>('/farms') as Promise<Farm[]>;
  },
  mine() {
    return request<Farm[]>('/farmer/farms') as Promise<Farm[]>;
  },
  get(id: number) {
    return request<Farm>(`/farms/${id}`) as Promise<Farm>;
  },
  create(payload: { name: string; address: string; description: string }) {
    return request<Farm>('/farms', { method: 'POST', body: payload }) as Promise<MutationResult<Farm>>;
  },
  update(id: number, payload: { name: string; address: string; description: string }) {
    return request<{ ok: true }>(`/farms/${id}`, { method: 'PUT', body: payload }) as Promise<MutationResult<{ ok: true }>>;
  },
  remove(id: number) {
    return request<{ ok: true }>(`/farms/${id}`, { method: 'DELETE' }) as Promise<MutationResult<{ ok: true }>>;
  }
};

export const productsApi = {
  list() {
    return request<Product[]>('/products') as Promise<Product[]>;
  },
  mine() {
    return request<Product[]>('/farmer/products') as Promise<Product[]>;
  },
  get(id: number) {
    return request<Product>(`/products/${id}`) as Promise<Product>;
  },
  create(payload: { farm_id: number; name: string; description: string; price: number; stock: number; active?: boolean }) {
    return request<Product>('/products', { method: 'POST', body: payload }) as Promise<MutationResult<Product>>;
  },
  update(id: number, payload: { farm_id: number; name: string; description: string; price: number; stock: number; active: boolean }) {
    return request<{ ok: true }>(`/products/${id}`, { method: 'PUT', body: payload }) as Promise<MutationResult<{ ok: true }>>;
  },
  remove(id: number) {
    return request<{ ok: true }>(`/products/${id}`, { method: 'DELETE' }) as Promise<MutationResult<{ ok: true }>>;
  }
};

export const cartApi = {
  get() {
    return request<Cart>('/cart') as Promise<Cart>;
  },
  addItem(payload: { product_id: number; quantity: number }) {
    return request<Cart>('/cart/items', { method: 'POST', body: payload }) as Promise<MutationResult<Cart>>;
  },
  removeItem(productId: number) {
    return request<Cart>(`/cart/items/${productId}`, { method: 'DELETE' }) as Promise<MutationResult<Cart>>;
  },
  clear() {
    return request<{ ok: true }>('/cart', { method: 'DELETE' }) as Promise<MutationResult<{ ok: true }>>;
  }
};

export const checkoutApi = {
  checkout(payload: { coupon_code?: string; currency?: string; items: Array<{ product_id: number; quantity: number }> }) {
    return request<Order>('/checkout', { method: 'POST', body: payload }) as Promise<MutationResult<Order>>;
  }
};

export const ordersApi = {
  mine() {
    return request<Order[]>('/orders') as Promise<Order[]>;
  },
  all() {
    return request<Order[]>('/admin/orders') as Promise<Order[]>;
  },
  get(id: number) {
    return request<Order>(`/orders/${id}`) as Promise<Order>;
  },
  items(id: number) {
    return request<OrderItem[]>(`/orders/${id}/items`) as Promise<OrderItem[]>;
  },
  cancel(id: number) {
    return request<{ ok: true }>(`/orders/${id}/cancel`, { method: 'POST' }) as Promise<MutationResult<{ ok: true }>>;
  }
};

export const couponsApi = {
  list() {
    return request<Coupon[]>('/coupons') as Promise<Coupon[]>;
  },
  create(payload: { code: string; discount_type: 'fixed' | 'percent' | string; discount_value: number; usage_limit: number; expires_at?: string | null }) {
    return request<Coupon>('/coupons', { method: 'POST', body: payload }) as Promise<MutationResult<Coupon>>;
  }
};

export const reviewsApi = {
  create(payload: { product_id: number; rating: number; comment: string }) {
    return request<Review>('/reviews', { method: 'POST', body: payload }) as Promise<MutationResult<Review>>;
  },
  update(id: number, payload: { product_id: number; rating: number; comment: string }) {
    return request<{ ok: true }>(`/reviews/${id}`, { method: 'PUT', body: payload }) as Promise<MutationResult<{ ok: true }>>;
  },
  remove(id: number, productId: number) {
    return request<{ ok: true }>(`/reviews/${id}?product_id=${productId}`, { method: 'DELETE' }) as Promise<MutationResult<{ ok: true }>>;
  },
  byProduct(productId: number) {
    return request<Review[]>(`/reviews/product/${productId}`) as Promise<Review[]>;
  },
  mine() {
    return request<Review[]>('/reviews/me') as Promise<Review[]>;
  }
};

export const dashboardApi = {
  admin() {
    return request<DashboardStats>('/admin/dashboard') as Promise<DashboardStats>;
  },
  farmer() {
    return request<DashboardStats>('/farmer/dashboard') as Promise<DashboardStats>;
  },
  audit() {
    return request<AuditLog[]>('/admin/audit') as Promise<AuditLog[]>;
  }
};

export const shipmentsApi = {
  get(orderId: number) {
    return request<Shipment>(`/shipments/${orderId}`) as Promise<Shipment>;
  },
  updateStatus(orderId: number, status: string) {
    return request<{ ok: true }>(`/shipments/${orderId}/status`, { method: 'PUT', body: { status } }) as Promise<MutationResult<{ ok: true }>>;
  }
};

export async function syncQueueExecutor(record: { id?: number; path: string; method: string; body?: unknown; headers?: Record<string, string> }): Promise<void> {
  const headers = new Headers(record.headers ?? {});
  const body: BodyInit | null | undefined = isObjectBody(record.body)
    ? JSON.stringify(record.body)
    : record.body instanceof URLSearchParams
      ? record.body.toString()
      : (record.body as BodyInit | null | undefined);
  if (body && isObjectBody(record.body) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(buildUrl(record.path), {
    method: record.method,
    headers,
    body,
    credentials: 'include'
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new ApiError(response.status, extractErrorMessage(payload, response.statusText), payload);
  }
}

export function unwrapQueued<T>(value: T | QueuedMutation): T | null {
  return isQueued(value) ? null : value;
}

export type { QueuedMutation };
