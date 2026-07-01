export type UserRole = 'customer' | 'farmer' | 'admin';

export interface User {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  created_at?: string;
  updated_at?: string;
}

export interface Farm {
  id: number;
  owner_id: number;
  name: string;
  address: string;
  description: string;
  created_at?: string;
  updated_at?: string;
}

export interface Product {
  id: number;
  farm_id: number;
  name: string;
  description: string;
  price: number;
  rating_avg: number;
  rating_count: number;
  active: boolean;
  created_at?: string;
  updated_at?: string;
  available?: number;
  reserved?: number;
}

export interface CartItem {
  product_id: number;
  product_name: string;
  quantity: number;
  unit_price: number;
  farm_id: number;
}

export interface Cart {
  user_id: number;
  items: CartItem[];
}

export interface Coupon {
  id: number;
  code: string;
  discount_type: 'fixed' | 'percent' | string;
  discount_value: number;
  usage_limit: number;
  used_count: number;
  active: boolean;
  expires_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface Order {
  id: number;
  user_id: number;
  coupon_code: string;
  subtotal: number;
  discount: number;
  shipping_fee: number;
  total: number;
  status: string;
  payment_ref: string;
  shipping_status: string;
  created_at?: string;
  updated_at?: string;
}

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  farm_id: number;
  product_name: string;
  quantity: number;
  unit_price: number;
  created_at?: string;
}

export interface Shipment {
  id: number;
  order_id: number;
  carrier: string;
  tracking_number: string;
  status: string;
  created_at?: string;
  updated_at?: string;
}

export interface Review {
  id: number;
  user_id: number;
  product_id: number;
  rating: number;
  comment: string;
  created_at?: string;
  updated_at?: string;
}

export interface AuditLog {
  id: number;
  actor_id?: number | null;
  action: string;
  entity_type: string;
  entity_id: number;
  metadata: string;
  created_at: string;
}

export interface DashboardStats {
  users: number;
  farms: number;
  products: number;
  orders: number;
  revenue: number;
  open_orders: number;
  reviews: number;
  coupons: number;
}

export interface ApiErrorPayload {
  error?: string;
  message?: string;
}

export interface QueuedMutation {
  queued: true;
  id: string;
}

export type MutationResult<T> = T | QueuedMutation;

export interface ToastMessage {
  id: string;
  kind: 'success' | 'error' | 'info' | 'warning';
  message: string;
  timeoutMs?: number;
}

export interface AppState {
  auth: {
    ready: boolean;
    user: User | null;
  };
  ui: {
    online: boolean;
    theme: 'light' | 'dark';
    toasts: ToastMessage[];
  };
  offline: {
    queueCount: number;
  };
}

export interface PageContext {
  path: string;
  params: Record<string, string>;
  query: URLSearchParams;
  navigate: (to: string, replace?: boolean) => void;
  state: AppState;
}
