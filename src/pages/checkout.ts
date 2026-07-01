import { cartApi, checkoutApi } from '../api';
import { createElement } from '../dom';
import { Button } from '../components/Button';
import { Card, StatCard } from '../components/Card';
import { field } from '../components/Field';
import { required, validate } from '../validation';
import { clearErrors, applyErrors, valuesOf } from './form-utils';
import { pageHeader, emptyState } from './shared';
import { toastError, toastSuccess } from '../components/Toast';
import { money } from '../format';
import type { PageContext, CartItem } from '../types';

export async function renderCheckout(ctx: PageContext): Promise<HTMLElement> {
  const cart = await cartApi.get().catch(() => ({ user_id: 0, items: [] as CartItem[] }));
  const subtotal = cart.items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
  const shippingFee = 5;
  const wrap = createElement('div', { className: 'stack narrow' });
  wrap.append(pageHeader('Checkout', 'Orders are created through the backend and payment is handled by the dummy/Stripe-ready service.'));

  if (cart.items.length === 0) {
    wrap.append(emptyState('Cart is empty', 'Add products before checkout.', createElement('a', { href: '/products', dataset: { link: '1' }, className: 'nav-button nav-button-primary' }, 'Browse products')));
    return wrap;
  }

  wrap.append(createElement('div', { className: 'stats-grid' },
    StatCard('Subtotal', money(subtotal)),
    StatCard('Shipping', money(shippingFee)),
    StatCard('Total before coupon', money(subtotal + shippingFee))
  ));

  const card = Card('Payment');
  const form = createElement('form', { className: 'form-grid' });
  const couponField = field({ label: 'Coupon code', name: 'coupon_code', placeholder: 'Optional coupon' });
  const currencyField = field({
    label: 'Currency',
    name: 'currency',
    kind: 'select',
    value: 'USD',
    options: [
      { label: 'USD', value: 'USD' },
      { label: 'EUR', value: 'EUR' },
      { label: 'GBP', value: 'GBP' }
    ]
  });
  const submit = Button({ label: 'Place order', type: 'submit' });

  form.append(couponField.root, currencyField.root, submit);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearErrors({ coupon_code: couponField });
    const values = valuesOf({ coupon_code: couponField, currency: currencyField });
    const result = validate(values, {
      coupon_code: [],
      currency: [required('Currency')]
    });
    if (!result.ok) {
      applyErrors({ coupon_code: couponField, currency: currencyField }, result.errors);
      return;
    }
    submit.disabled = true;
    try {
      const order = await checkoutApi.checkout({
        coupon_code: String(values.coupon_code ?? '').trim(),
        currency: String(values.currency),
        items: cart.items.map((item) => ({ product_id: item.product_id, quantity: item.quantity }))
      });
      if ('queued' in order) {
        toastSuccess('Checkout queued for sync.');
        ctx.navigate('/orders');
      } else {
        toastSuccess(`Order #${order.id} created`);
        ctx.navigate(`/orders/${order.id}`);
      }
    } catch (error) {
      toastError(error instanceof Error ? error.message : 'Checkout failed');
    } finally {
      submit.disabled = false;
    }
  });

  card.append(
    form,
    createElement('p', { className: 'muted' }, 'The backend will consume the cart automatically when items are omitted from the checkout payload.')
  );
  wrap.append(card);
  return wrap;
}
