import { dashboardApi, ordersApi, usersApi } from '../api';
import { createElement } from '../dom';
import { Card, StatCard } from '../components/Card';
import { Table } from '../components/Table';
import { Badge } from '../components/Badge';
import { pageHeader, emptyState } from './shared';
import { dateTime, money, relativeStatus } from '../format';
import type { PageContext, Order, AuditLog, User } from '../types';

type Tab = 'dashboard' | 'users' | 'orders' | 'audit';

function currentTab(ctx: PageContext): Tab {
  const tab = ctx.query.get('tab') ?? (ctx.path.endsWith('/audit') ? 'audit' : 'dashboard');
  if (tab === 'users' || tab === 'orders' || tab === 'audit') {
    return tab;
  }
  return 'dashboard';
}

function tabLink(label: string, tab: Tab, ctx: PageContext): HTMLElement {
  return createElement('a', {
    href: `/admin?tab=${tab}`,
    dataset: { link: '1' },
    className: `nav-button ${currentTab(ctx) === tab ? 'nav-button-primary' : ''}`.trim()
  }, label);
}

export async function renderAdmin(ctx: PageContext): Promise<HTMLElement> {
  if (!ctx.state.auth.user || ctx.state.auth.user.role !== 'admin') {
    return createAdminDenied();
  }

  const [stats, orders, audit, users] = await Promise.all([
    dashboardApi.admin().catch(() => null),
    ordersApi.all().catch(() => [] as Order[]),
    dashboardApi.audit().catch(() => [] as AuditLog[]),
    usersApi.list().catch(() => [] as User[])
  ]);

  const tab = currentTab(ctx);
  const wrap = createElement('div', { className: 'stack' });
  wrap.append(pageHeader('Admin dashboard', 'Operational view of the marketplace.', [
    tabLink('Overview', 'dashboard', ctx),
    tabLink('Users', 'users', ctx),
    tabLink('Orders', 'orders', ctx),
    tabLink('Audit', 'audit', ctx),
    createElement('a', { href: '/admin/coupons', dataset: { link: '1' }, className: 'nav-button' }, 'Coupons')
  ]));

  wrap.append(
    createElement('div', { className: 'stats-grid' },
      StatCard('Users', stats?.users ?? users.length),
      StatCard('Farms', stats?.farms ?? 0),
      StatCard('Products', stats?.products ?? 0),
      StatCard('Revenue', money(stats?.revenue ?? 0))
    )
  );

  if (tab === 'users') {
    const card = Card('Users');
    card.append(Table([
      { header: 'ID', cell: (row) => row.id },
      { header: 'Email', cell: (row) => row.email },
      { header: 'Name', cell: (row) => row.name },
      { header: 'Role', cell: (row) => Badge(row.role, row.role === 'admin' ? 'success' : row.role === 'farmer' ? 'info' : 'neutral') }
    ], users, 'No users found'));
    wrap.append(card);
  } else if (tab === 'orders') {
    const card = Card('Orders');
    card.append(Table([
      { header: 'ID', cell: (row) => `#${row.id}` },
      { header: 'Status', cell: (row) => Badge(relativeStatus(row.status), row.status === 'paid' ? 'success' : row.status === 'cancelled' ? 'danger' : 'info') },
      { header: 'Total', cell: (row) => money(row.total) },
      { header: 'Created', cell: (row) => dateTime(row.created_at) },
      { header: 'Open', cell: (row) => createElement('button', { className: 'link-button', type: 'button', onClick: () => ctx.navigate(`/orders/${row.id}`) }, 'View') }
    ], orders, 'No orders found'));
    wrap.append(card);
  } else if (tab === 'audit') {
    const card = Card('Audit logs');
    card.append(Table([
      { header: 'ID', cell: (row) => row.id },
      { header: 'Action', cell: (row) => row.action },
      { header: 'Entity', cell: (row) => `${row.entity_type} #${row.entity_id}` },
      { header: 'Actor', cell: (row) => row.actor_id ?? '-' },
      { header: 'Time', cell: (row) => dateTime(row.created_at) }
    ], audit, 'No audit logs found'));
    wrap.append(card);
  } else {
    const overview = Card('Overview');
    overview.append(
      createElement('div', { className: 'stats-grid compact' },
        StatCard('Open orders', stats?.open_orders ?? 0),
        StatCard('Reviews', stats?.reviews ?? 0),
        StatCard('Coupons', stats?.coupons ?? 0)
      )
    );
    wrap.append(overview);
  }

  return wrap;
}

function createAdminDenied(): HTMLElement {
  const wrap = createElement('div', { className: 'stack' });
  wrap.append(pageHeader('Admin dashboard', 'Access denied'));
  wrap.append(emptyState('Admin access required', 'Sign in as an administrator.'));
  return wrap;
}
