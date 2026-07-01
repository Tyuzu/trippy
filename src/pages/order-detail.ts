import { ordersApi, shipmentsApi } from '../api';
import { createElement } from '../dom';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { field } from '../components/Field';
import { Badge } from '../components/Badge';
import { pageHeader, emptyState } from './shared';
import { dateTime, money, relativeStatus } from '../format';
import { toastError, toastSuccess } from '../components/Toast';
import type { PageContext, Order, OrderItem, Shipment } from '../types';

export async function renderOrderDetail(ctx: PageContext): Promise<HTMLElement> {
  const orderId = Number(ctx.params.id);
  const [order, items, shipment] = await Promise.all([
    ordersApi.get(orderId),
    ordersApi.items(orderId),
    shipmentsApi.get(orderId).catch(() => null)
  ]).catch(async () => [null, [] as OrderItem[], null as Shipment | null] as const);

  const wrap = createElement('div', { className: 'stack' });
  if (!order) {
    wrap.append(pageHeader('Order', 'Not found'));
    wrap.append(emptyState('Order not found', 'The selected order does not exist.'));
    return wrap;
  }

  wrap.append(pageHeader(`Order #${order.id}`, `Placed ${dateTime(order.created_at)}`));

  const summary = Card('Summary');
  summary.append(
    createElement('p', {}, `Subtotal: ${money(order.subtotal)}`),
    createElement('p', {}, `Discount: ${money(order.discount)}`),
    createElement('p', {}, `Shipping: ${money(order.shipping_fee)}`),
    createElement('p', {}, `Total: ${money(order.total)}`),
    createElement('p', { className: 'muted' }, `Payment: ${order.payment_ref || '-'}`),
    createElement('div', { className: 'row-between' },
      Badge(relativeStatus(order.status), order.status === 'paid' ? 'success' : order.status === 'cancelled' ? 'danger' : 'info'),
      Badge(relativeStatus(order.shipping_status), order.shipping_status === 'delivered' ? 'success' : 'neutral')
    )
  );
  wrap.append(summary);

  const itemsCard = Card('Items');
  if (items.length === 0) {
    itemsCard.append(emptyState('No line items', 'The order has no items.'));
  } else {
    const stack = createElement('div', { className: 'stack' });
    for (const item of items) {
      stack.append(
        createElement('div', { className: 'list-item' },
          createElement('div', {},
            createElement('strong', {}, item.product_name),
            createElement('p', { className: 'muted' }, `Product #${item.product_id} · Farm #${item.farm_id}`)
          ),
          createElement('div', {}, `${item.quantity} × ${money(item.unit_price)}`)
        )
      );
    }
    itemsCard.append(stack);
  }
  wrap.append(itemsCard);

  const shipmentCard = Card('Shipment');
  if (!shipment) {
    shipmentCard.append(emptyState('No shipment yet', 'Shipment is created after payment.'));
  } else {
    shipmentCard.append(
      createElement('p', {}, `Carrier: ${shipment.carrier}`),
      createElement('p', {}, `Tracking: ${shipment.tracking_number}`),
      createElement('div', { className: 'row-between' },
        Badge(relativeStatus(shipment.status), shipment.status === 'delivered' ? 'success' : 'info'),
        createElement('span', { className: 'muted' }, dateTime(shipment.created_at))
      )
    );
  }
  wrap.append(shipmentCard);

  if (ctx.state.auth.user?.role === 'admin' && shipment) {
    const adminCard = Card('Update shipment status');
    const form = createElement('form', { className: 'form-grid compact' });
    const statusField = field({
      label: 'Status',
      name: 'status',
      kind: 'select',
      value: shipment.status,
      options: [
        { label: 'pending', value: 'pending' },
        { label: 'packed', value: 'packed' },
        { label: 'shipped', value: 'shipped' },
        { label: 'in_transit', value: 'in_transit' },
        { label: 'delivered', value: 'delivered' },
        { label: 'cancelled', value: 'cancelled' }
      ]
    });
    const saveBtn = Button({ label: 'Update status', type: 'submit' });
    form.append(statusField.root, saveBtn);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      saveBtn.disabled = true;
      try {
        const response = await shipmentsApi.updateStatus(order.id, String(statusField.control.value));
        if ('queued' in response) {
          toastSuccess('Shipment update queued.');
        } else {
          toastSuccess('Shipment updated');
        }
        ctx.navigate(ctx.path, true);
      } catch (error) {
        toastError(error instanceof Error ? error.message : 'Update failed');
      } finally {
        saveBtn.disabled = false;
      }
    });
    adminCard.append(form);
    wrap.append(adminCard);
  }

  return wrap;
}
