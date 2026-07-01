import { couponsApi } from '../api';
import { createElement } from '../dom';
import { Card, StatCard } from '../components/Card';
import { Button } from '../components/Button';
import { field } from '../components/Field';
import { Table } from '../components/Table';
import { pageHeader, emptyState } from './shared';
import { required, minLength, number, validate } from '../validation';
import { clearErrors, applyErrors, valuesOf } from './form-utils';
import { toastError, toastSuccess } from '../components/Toast';
import { dateTime } from '../format';
import type { PageContext, Coupon } from '../types';

export async function renderCoupons(ctx: PageContext): Promise<HTMLElement> {
  if (!ctx.state.auth.user || ctx.state.auth.user.role !== 'admin') {
    return createDenied();
  }

  const coupons = await couponsApi.list().catch(() => [] as Coupon[]);
  const wrap = createElement('div', { className: 'stack' });
  wrap.append(pageHeader('Coupons', 'Admin-managed discounts.'));

  wrap.append(createElement('div', { className: 'stats-grid' },
    StatCard('Coupons', coupons.length),
    StatCard('Active', coupons.filter((coupon) => coupon.active).length)
  ));

  const formCard = Card('Create coupon');
  const form = createElement('form', { className: 'form-grid compact' });
  const codeField = field({ label: 'Code', name: 'code', required: true, placeholder: 'WELCOME10' });
  const typeField = field({ label: 'Type', name: 'discount_type', kind: 'select', value: 'percent', options: [{ label: 'Percent', value: 'percent' }, { label: 'Fixed', value: 'fixed' }] });
  const valueField = field({ label: 'Value', name: 'discount_value', kind: 'number', value: 10, min: 0, step: '0.01' });
  const limitField = field({ label: 'Usage limit', name: 'usage_limit', kind: 'number', value: 100, min: 0, step: '1' });
  const submit = Button({ label: 'Create coupon', type: 'submit' });
  form.append(codeField.root, typeField.root, valueField.root, limitField.root, submit);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearErrors({ code: codeField, discount_value: valueField, usage_limit: limitField });
    const values = valuesOf({ code: codeField, discount_value: valueField, usage_limit: limitField, discount_type: typeField });
    const result = validate(values, {
      code: [required('Code'), minLength('Code', 3)],
      discount_value: [required('Value'), number('Value', { min: 0 })],
      usage_limit: [required('Usage limit'), number('Usage limit', { min: 0, integer: true })],
      discount_type: [required('Type')]
    });
    if (!result.ok) {
      applyErrors({ code: codeField, discount_value: valueField, usage_limit: limitField, discount_type: typeField }, result.errors);
      return;
    }
    submit.disabled = true;
    try {
      const created = await couponsApi.create({
        code: String(values.code),
        discount_type: String(values.discount_type),
        discount_value: Number(values.discount_value),
        usage_limit: Number(values.usage_limit)
      });
      if ('queued' in created) {
        toastSuccess('Coupon creation queued.');
      } else {
        toastSuccess('Coupon created');
      }
      ctx.navigate('/admin/coupons', true);
    } catch (error) {
      toastError(error instanceof Error ? error.message : 'Create failed');
    } finally {
      submit.disabled = false;
    }
  });

  formCard.append(form);
  wrap.append(formCard);

  const listCard = Card('Existing coupons');
  if (coupons.length === 0) {
    listCard.append(emptyState('No coupons found', 'Create one above.'));
  } else {
    listCard.append(Table([
      { header: 'Code', cell: (row) => row.code },
      { header: 'Type', cell: (row) => row.discount_type },
      { header: 'Value', cell: (row) => row.discount_value },
      { header: 'Used', cell: (row) => `${row.used_count}/${row.usage_limit || '∞'}` },
      { header: 'Expires', cell: (row) => row.expires_at ? dateTime(row.expires_at) : '-' }
    ], coupons, 'No coupons found'));
  }
  wrap.append(listCard);

  return wrap;
}

function createDenied(): HTMLElement {
  const wrap = createElement('div', { className: 'stack' });
  wrap.append(pageHeader('Coupons', 'Access denied'));
  wrap.append(emptyState('Admin access required', 'Sign in as an administrator.'));
  return wrap;
}
