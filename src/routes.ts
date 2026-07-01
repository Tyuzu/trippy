import type { RouteDefinition } from './router';
import type { PageContext } from './types';

function requireAuth(ctx: PageContext): boolean | string {
  return ctx.state.auth.user ? true : `/login?next=${encodeURIComponent(ctx.path)}`;
}

function requireFarmerOrAdmin(ctx: PageContext): boolean | string {
  const user = ctx.state.auth.user;
  return user && (user.role === 'farmer' || user.role === 'admin') ? true : '/';
}

function requireAdmin(ctx: PageContext): boolean | string {
  return ctx.state.auth.user?.role === 'admin' ? true : '/';
}

export const routes: RouteDefinition[] = [
  { path: '/', render: async (ctx) => (await import('./pages/home')).renderHome(ctx) },
  {
    path: '/login',
    render: async (ctx) => (await import('./pages/login')).renderLogin(ctx),
    guard: (ctx) => (ctx.state.auth.user ? '/' : true)
  },
  {
    path: '/register',
    render: async (ctx) => (await import('./pages/register')).renderRegister(ctx),
    guard: (ctx) => (ctx.state.auth.user ? '/' : true)
  },
  {
    path: '/profile',
    render: async (ctx) => (await import('./pages/profile')).renderProfile(ctx),
    guard: requireAuth
  },
  { path: '/farms', render: async (ctx) => (await import('./pages/farms')).renderFarms(ctx) },
  { path: '/farms/:id', render: async (ctx) => (await import('./pages/farm-detail')).renderFarmDetail(ctx) },
  { path: '/products', render: async (ctx) => (await import('./pages/products')).renderProducts(ctx) },
  { path: '/products/:id', render: async (ctx) => (await import('./pages/product-detail')).renderProductDetail(ctx) },
  {
    path: '/cart',
    render: async (ctx) => (await import('./pages/cart')).renderCart(ctx),
    guard: requireAuth
  },
  {
    path: '/checkout',
    render: async (ctx) => (await import('./pages/checkout')).renderCheckout(ctx),
    guard: requireAuth
  },
  {
    path: '/orders',
    render: async (ctx) => (await import('./pages/orders')).renderOrders(ctx),
    guard: requireAuth
  },
  {
    path: '/orders/:id',
    render: async (ctx) => (await import('./pages/order-detail')).renderOrderDetail(ctx),
    guard: requireAuth
  },
  {
    path: '/farmer',
    render: async (ctx) => (await import('./pages/farmer')).renderFarmer(ctx),
    guard: requireFarmerOrAdmin
  },
  {
    path: '/admin',
    render: async (ctx) => (await import('./pages/admin')).renderAdmin(ctx),
    guard: requireAdmin
  },
  {
    path: '/admin/coupons',
    render: async (ctx) => (await import('./pages/coupons')).renderCoupons(ctx),
    guard: requireAdmin
  },
  {
    path: '/admin/audit',
    render: async (ctx) => (await import('./pages/admin')).renderAdmin(ctx),
    guard: requireAdmin
  },
  {
    path: '/reviews',
    render: async (ctx) => (await import('./pages/reviews')).renderReviews(ctx),
    guard: requireAuth
  }
];
