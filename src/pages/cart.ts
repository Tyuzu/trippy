import { cartApi, productsApi } from '../api';
import { createElement } from '../dom';
import { Button } from '../components/Button';
import { Card, StatCard } from '../components/Card';
import { field } from '../components/Field';
import { Badge } from '../components/Badge';
import { pageHeader, emptyState } from './shared';
import { toastError, toastSuccess } from '../components/Toast';
import { money } from '../format';
import type { PageContext, CartItem, Product } from '../types';

export async function renderCart(ctx: PageContext): Promise<HTMLElement> {
  const cart = await cartApi.get().catch(() => ({ user_id: 0, items: [] as CartItem[] }));
  const products = await productsApi.list().catch(() => []);
  const wrap = createElement('div', { className: 'stack' });
  wrap.append(pageHeader('Cart', 'Client and server cart state are synchronized through the backend.'));

  const subtotal = cart.items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
  wrap.append(createElement('div', { className: 'stats-grid' }, StatCard('Items', cart.items.length), StatCard('Subtotal', money(subtotal))));

  const toolbar = Card('Cart actions');
  toolbar.append(
    createElement('div', { className: 'button-row' },
      Button({ label: 'Checkout', onClick: () => ctx.navigate('/checkout') }),
      Button({ variant: 'secondary', label: 'Clear cart', onClick: async () => {
        try {
          const cleared = await cartApi.clear();
          if ('queued' in cleared) {
            toastSuccess('Cart clear queued.');
          } else {
            toastSuccess('Cart cleared');
          }
          ctx.navigate('/cart', true);
        } catch (error) {
          toastError(error instanceof Error ? error.message : 'Clear failed');
        }
      } })
    )
  );
  wrap.append(toolbar);

  const itemsCard = Card('Items');
  if (cart.items.length === 0) {
    itemsCard.append(emptyState('Your cart is empty', 'Add products from the catalog.'));
    wrap.append(itemsCard);
    return wrap;
  }

  const list = createElement('div', { className: 'stack' });
  for (const item of cart.items) {
    const row = createElement('div', { className: 'cart-row' });
    const product = products.find((entry) => entry.id === item.product_id);
    const qtyField = field({ label: 'Qty', name: `qty-${item.product_id}`, kind: 'number', value: item.quantity, min: 1, step: '1' });

    const updateBtn = Button({ size: 'sm', label: 'Update' });
    const removeBtn = Button({ size: 'sm', variant: 'danger', label: 'Remove' });
    updateBtn.addEventListener('click', async () => {
      try {
        await cartApi.removeItem(item.product_id).catch(() => null);
        const response = await cartApi.addItem({ product_id: item.product_id, quantity: Number(qtyField.control.value) });
        if ('queued' in response) {
          toastSuccess('Cart update queued.');
        } else {
          toastSuccess('Cart updated');
        }
        ctx.navigate('/cart', true);
      } catch (error) {
        toastError(error instanceof Error ? error.message : 'Update failed');
      }
    });
    removeBtn.addEventListener('click', async () => {
      try {
        const response = await cartApi.removeItem(item.product_id);
        if ('queued' in response) {
          toastSuccess('Remove queued.');
        } else {
          toastSuccess('Item removed');
        }
        ctx.navigate('/cart', true);
      } catch (error) {
        toastError(error instanceof Error ? error.message : 'Remove failed');
      }
    });

    row.append(
      createElement('div', { className: 'cart-main' },
        createElement('strong', {}, item.product_name),
        createElement('p', { className: 'muted' }, product ? `Current catalog: ${money(product.price)}` : `Farm #${item.farm_id}`),
        Badge(`Product #${item.product_id}`, 'neutral')
      ),
      createElement('div', { className: 'cart-meta' },
        createElement('span', {}, money(item.unit_price)),
        qtyField.root,
        createElement('span', {}, `Line: ${money(item.unit_price * item.quantity)}`)
      ),
      createElement('div', { className: 'button-row' }, updateBtn, removeBtn)
    );
    list.append(row);
  }
  itemsCard.append(list);
  wrap.append(itemsCard);
  return wrap;
}
