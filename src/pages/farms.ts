import { farmsApi } from '../api';
import { createElement } from '../dom';
import { Button } from '../components/Button';
import { Card, StatCard } from '../components/Card';
import { field } from '../components/Field';
import { required, minLength, validate } from '../validation';
import { clearErrors, applyErrors, valuesOf } from './form-utils';
import { pageHeader, emptyState } from './shared';
import { toastError, toastSuccess } from '../components/Toast';
import type { Farm, PageContext } from '../types';

export async function renderFarms(ctx: PageContext): Promise<HTMLElement> {
  const farms = await farmsApi.list().catch(() => []);
  const mine = ctx.state.auth.user && (ctx.state.auth.user.role === 'farmer' || ctx.state.auth.user.role === 'admin');
  const wrap = createElement('div', { className: 'stack' });
  wrap.append(pageHeader('Farms', 'Vendor farms and their storefronts.'));

  wrap.append(
    createElement('div', { className: 'stats-grid' },
      StatCard('Total farms', farms.length),
      StatCard('Owned farms', mine ? farms.filter((farm) => farm.owner_id === ctx.state.auth.user?.id).length : 0)
    )
  );

  if (mine && ctx.state.auth.user) {
    const card = Card('Create farm');
    const form = createElement('form', { className: 'form-grid' });
    const nameField = field({ label: 'Name', name: 'name', required: true, placeholder: 'Green Valley Farm' });
    const addressField = field({ label: 'Address', name: 'address', required: true, placeholder: 'Town, state' });
    const descriptionField = field({ label: 'Description', name: 'description', kind: 'textarea', rows: 4, placeholder: 'What this farm sells' });
    const submit = Button({ label: 'Create farm', type: 'submit' });
    form.append(nameField.root, addressField.root, descriptionField.root, submit);

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearErrors({ name: nameField, address: addressField });
      const values = valuesOf({ name: nameField, address: addressField, description: descriptionField });
      const result = validate(values, {
        name: [required('Name'), minLength('Name', 2)],
        address: [required('Address'), minLength('Address', 3)],
        description: [required('Description'), minLength('Description', 3)]
      });
      if (!result.ok) {
        applyErrors({ name: nameField, address: addressField, description: descriptionField }, result.errors);
        return;
      }
      submit.disabled = true;
      try {
        const created = await farmsApi.create({
          name: String(values.name),
          address: String(values.address),
          description: String(values.description)
        });
        if ('queued' in created) {
          toastSuccess('Farm creation queued.');
        } else {
          toastSuccess('Farm created');
        }
        ctx.navigate('/farms', true);
      } catch (error) {
        toastError(error instanceof Error ? error.message : 'Create failed');
      } finally {
        submit.disabled = false;
      }
    });

    card.append(form);
    wrap.append(card);
  }

  const listCard = Card('All farms');
  if (farms.length === 0) {
    listCard.append(emptyState('No farms available', 'Create one as a farmer or admin.'));
  } else {
    const grid = createElement('div', { className: 'cards-grid' });
    for (const farm of farms) {
      grid.append(renderFarmCard(farm, ctx));
    }
    listCard.append(grid);
  }
  wrap.append(listCard);
  return wrap;
}

export function renderFarmCard(farm: Farm, ctx: PageContext): HTMLElement {
  const card = createElement('article', { className: 'mini-card' });
  card.append(
    createElement('h3', {}, farm.name),
    createElement('p', { className: 'muted clamp-2' }, farm.description || farm.address),
    createElement('p', { className: 'muted clamp-1' }, farm.address),
    createElement('div', { className: 'button-row' },
      Button({ size: 'sm', label: 'Open', onClick: () => ctx.navigate(`/farms/${farm.id}`) })
    )
  );
  return card;
}
