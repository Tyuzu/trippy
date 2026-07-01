import { ordersApi, shipmentsApi } from '../api';
import { createElement } from '../dom';
import { Button } from '../components/Button';
import { Card, StatCard } from '../components/Card';
import { Badge } from '../components/Badge';
import { pageHeader, emptyState } from './shared';
import { dateTime, money, relativeStatus } from '../format';
import { toastError, toastSuccess } from '../components/Toast';
import type { Order, PageContext } from '../types';

export async function renderOrders(ctx: PageContext): Promise<HTMLElement> {
  const orders = await ordersApi.mine().catch(() => [] as Order[]);
  const wrap = createElement('div', { className: 'stack' });
  wrap.append(pageHeader('Orders', 'Customer orders and shipment progress.'));

  wrap.append(createElement('div', { className: 'stats-grid' },
    StatCard('Orders', orders.length),
    StatCard('Open', orders.filter((order) => !['cancelled', 'delivered'].includes(order.status)).length)
  ));

  const list = Card('Your orders');
  if (orders.length === 0) {
    list.append(emptyState('No orders yet', 'Checkout creates new orders.'));
  } else {
    const stack = createElement('div', { className: 'stack' });
    for (const order of orders) {
      const row = createElement('div', { className: 'order-row' });
      row.append(
        createElement('div', { className: 'order-main' },
          createElement('strong', {}, `#${order.id}`),
          createElement('p', { className: 'muted' }, dateTime(order.created_at)),
          createElement('div', { className: 'row-between' },
            Badge(relativeStatus(order.status), order.status === 'paid' ? 'success' : order.status === 'cancelled' ? 'danger' : 'info'),
            Badge(relativeStatus(order.shipping_status), order.shipping_status === 'delivered' ? 'success' : 'neutral')
          )
        ),
        createElement('div', { className: 'order-meta' },
          createElement('span', {}, `Total ${money(order.total)}`),
          createElement('span', { className: 'muted' }, order.payment_ref || '-'),
          createElement('span', { className: 'muted' }, order.coupon_code || '-')
        ),
        createElement('div', { className: 'button-row' },
          Button({ size: 'sm', label: 'Open', onClick: () => ctx.navigate(`/orders/${order.id}`) }),
          order.status === 'payment_pending' || order.status === 'paid'
            ? Button({ size: 'sm', variant: 'danger', label: 'Cancel', onClick: async () => {
                try {
                  const response = await ordersApi.cancel(order.id);
                  if ('queued' in response) {
                    toastSuccess('Cancel queued.');
                  } else {
                    toastSuccess('Order cancelled');
                  }
                  ctx.navigate('/orders', true);
                } catch (error) {
                  toastError(error instanceof Error ? error.message : 'Cancel failed');
                }
              } })
            : null
        )
      );
      stack.append(row);
    }
    list.append(stack);
  }
  wrap.append(list);
  return wrap;
}
