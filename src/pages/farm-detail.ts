import { farmsApi, productsApi } from '../api';
import { createElement } from '../dom';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { field } from '../components/Field';
import { required, minLength, validate } from '../validation';
import { clearErrors, applyErrors, valuesOf } from './form-utils';
import { pageHeader, emptyState } from './shared';
import { toastError, toastSuccess } from '../components/Toast';
import { money } from '../format';
import type { PageContext, Product } from '../types';

export async function renderFarmDetail(ctx: PageContext): Promise<HTMLElement> {
  const farmId = Number(ctx.params.id);
  const [farm, products] = await Promise.all([
    farmsApi.get(farmId),
    productsApi.list()
  ]).catch(async () => [null, [] as Product[]] as const);

  const wrap = createElement('div', { className: 'stack' });
  if (!farm) {
    wrap.append(pageHeader('Farm', 'Not found'));
    wrap.append(emptyState('Farm not found', 'The selected farm does not exist.'));
    return wrap;
  }

  wrap.append(pageHeader(farm.name, farm.description || farm.address));

  const info = Card('Farm information');
  info.append(
    createElement('p', {}, farm.address),
    createElement('p', { className: 'muted' }, `Owner ID: ${farm.owner_id}`),
    createElement('p', { className: 'muted' }, `Farm ID: ${farm.id}`)
  );
  wrap.append(info);

  const isOwner = ctx.state.auth.user && (ctx.state.auth.user.id === farm.owner_id || ctx.state.auth.user.role === 'admin');
  if (isOwner) {
    const edit = Card('Edit farm');
    const form = createElement('form', { className: 'form-grid' });
    const nameField = field({ label: 'Name', name: 'name', required: true, value: farm.name });
    const addressField = field({ label: 'Address', name: 'address', required: true, value: farm.address });
    const descriptionField = field({ label: 'Description', name: 'description', kind: 'textarea', rows: 4, value: farm.description });
    const submit = Button({ label: 'Save farm', type: 'submit' });
    const remove = Button({ variant: 'danger', label: 'Delete farm', type: 'button' });
    form.append(nameField.root, addressField.root, descriptionField.root, createElement('div', { className: 'button-row' }, submit, remove));

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearErrors({ name: nameField, address: addressField, description: descriptionField });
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
        const updated = await farmsApi.update(farm.id, {
          name: String(values.name),
          address: String(values.address),
          description: String(values.description)
        });
        if ('queued' in updated) {
          toastSuccess('Farm update queued.');
        } else {
          toastSuccess('Farm updated');
        }
        ctx.navigate(ctx.path, true);
      } catch (error) {
        toastError(error instanceof Error ? error.message : 'Update failed');
      } finally {
        submit.disabled = false;
      }
    });

    remove.addEventListener('click', async () => {
      if (!confirm('Delete this farm and its listing?')) {
        return;
      }
      try {
        const deleted = await farmsApi.remove(farm.id);
        if ('queued' in deleted) {
          toastSuccess('Farm deletion queued.');
        } else {
          toastSuccess('Farm deleted');
        }
        ctx.navigate('/farms');
      } catch (error) {
        toastError(error instanceof Error ? error.message : 'Delete failed');
      }
    });

    edit.append(form);
    wrap.append(edit);
  }

  const productsCard = Card('Products in this farm');
  const farmProducts = products.filter((product) => product.farm_id === farm.id);
  if (farmProducts.length === 0) {
    productsCard.append(emptyState('No products yet', 'Create products from the farmer dashboard.'));
  } else {
    const grid = createElement('div', { className: 'cards-grid' });
    for (const product of farmProducts) {
      const card = createElement('article', { className: 'mini-card' });
      card.append(
        createElement('h3', {}, product.name),
        createElement('p', { className: 'muted clamp-2' }, product.description),
        createElement('div', { className: 'row-between' },
          Badge(product.active ? 'active' : 'inactive', product.active ? 'success' : 'warning'),
          createElement('strong', {}, money(product.price))
        ),
        createElement('div', { className: 'button-row' },
          Button({ size: 'sm', label: 'View', onClick: () => ctx.navigate(`/products/${product.id}`) }),
          Button({ size: 'sm', variant: 'secondary', label: 'Add to cart', onClick: async () => {
            ctx.navigate(`/products/${product.id}`);
          } })
        )
      );
      grid.append(card);
    }
    productsCard.append(grid);
  }
  wrap.append(productsCard);

  return wrap;
}
