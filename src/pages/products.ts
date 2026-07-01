import { cartApi, farmsApi, productsApi } from '../api';
import { createElement } from '../dom';
import { Button } from '../components/Button';
import { Card, StatCard } from '../components/Card';
import { field } from '../components/Field';
import { Badge } from '../components/Badge';
import { required, minLength, number, validate } from '../validation';
import { clearErrors, applyErrors, valuesOf } from './form-utils';
import { pageHeader, emptyState } from './shared';
import { money } from '../format';
import { toastError, toastSuccess } from '../components/Toast';
import type { PageContext, Product, Farm } from '../types';

export async function renderProducts(ctx: PageContext): Promise<HTMLElement> {
  const [products, farms] = await Promise.all([
    productsApi.list().catch(() => []),
    farmsApi.list().catch(() => [])
  ]);
  const wrap = createElement('div', { className: 'stack' });
  wrap.append(pageHeader('Products', 'Crop listings from all vendors.'));

  wrap.append(
    createElement('div', { className: 'stats-grid' },
      StatCard('Products', products.length),
      StatCard('Active', products.filter((p) => p.active).length),
      StatCard('Farms', farms.length)
    )
  );

  const query = (ctx.query.get('q') ?? '').toLowerCase().trim();
  const farmFilter = Number(ctx.query.get('farm') ?? '0');

  const toolbar = Card('Search and filter');
  const search = createElement('input', {
    className: 'field-control',
    type: 'search',
    placeholder: 'Search products',
    value: ctx.query.get('q') ?? ''
  });
  const farmSelect = createElement('select', { className: 'field-control' });
  farmSelect.append(createElement('option', { value: '0' }, 'All farms'));
  for (const farm of farms) {
    farmSelect.append(createElement('option', { value: String(farm.id) }, farm.name));
  }
  farmSelect.value = farmFilter ? String(farmFilter) : '0';
  const filterBtn = Button({ label: 'Apply filters', type: 'button' });

  filterBtn.addEventListener('click', () => {
    const params = new URLSearchParams();
    if (search.value.trim()) {
      params.set('q', search.value.trim());
    }
    if (farmSelect.value !== '0') {
      params.set('farm', farmSelect.value);
    }
    const suffix = params.toString() ? `?${params.toString()}` : '';
    ctx.navigate(`/products${suffix}`);
  });

  toolbar.append(createElement('div', { className: 'button-row' }, search, farmSelect, filterBtn));
  wrap.append(toolbar);

  const canManage = ctx.state.auth.user && (ctx.state.auth.user.role === 'farmer' || ctx.state.auth.user.role === 'admin');
  if (canManage) {
    const card = Card('Create product');
    const form = createElement('form', { className: 'form-grid' });

    const availableFarms = farms.filter((farm) => !ctx.state.auth.user || ctx.state.auth.user.role === 'admin' || farm.owner_id === ctx.state.auth.user.id);
    const farmField = field({
      label: 'Farm',
      name: 'farm_id',
      kind: 'select',
      required: true,
      options: availableFarms.map((farm) => ({ label: `${farm.name} (#${farm.id})`, value: String(farm.id) }))
    });
    const nameField = field({ label: 'Name', name: 'name', required: true, placeholder: 'Tomatoes' });
    const descriptionField = field({ label: 'Description', name: 'description', kind: 'textarea', rows: 4 });
    const priceField = field({ label: 'Price', name: 'price', kind: 'number', required: true, value: 0, min: 0, step: '0.01' });
    const stockField = field({ label: 'Stock', name: 'stock', kind: 'number', required: true, value: 1, min: 0, step: '1' });
    const activeField = field({ label: 'Active', name: 'active', kind: 'select', value: 'true', options: [{ label: 'Yes', value: 'true' }, { label: 'No', value: 'false' }] });
    const submit = Button({ label: 'Create product', type: 'submit' });

    form.append(farmField.root, nameField.root, descriptionField.root, priceField.root, stockField.root, activeField.root, submit);

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearErrors({ farm_id: farmField, name: nameField, description: descriptionField, price: priceField, stock: stockField });
      const values = valuesOf({ farm_id: farmField, name: nameField, description: descriptionField, price: priceField, stock: stockField });
      const result = validate(values, {
        farm_id: [required('Farm')],
        name: [required('Name'), minLength('Name', 2)],
        description: [required('Description'), minLength('Description', 3)],
        price: [required('Price'), number('Price', { min: 0 })],
        stock: [required('Stock'), number('Stock', { min: 0, integer: true })]
      });
      if (!result.ok) {
        applyErrors({ farm_id: farmField, name: nameField, description: descriptionField, price: priceField, stock: stockField }, result.errors);
        return;
      }
      submit.disabled = true;
      try {
        const created = await productsApi.create({
          farm_id: Number(values.farm_id),
          name: String(values.name),
          description: String(values.description),
          price: Number(values.price),
          stock: Number(values.stock),
          active: String(activeField.control.value) === 'true'
        });
        if ('queued' in created) {
          toastSuccess('Product creation queued.');
        } else {
          toastSuccess('Product created');
        }
        ctx.navigate('/products', true);
      } catch (error) {
        toastError(error instanceof Error ? error.message : 'Create failed');
      } finally {
        submit.disabled = false;
      }
    });

    card.append(form);
    wrap.append(card);
  }

  const filtered = products.filter((product) => {
    const matchesText = !query || product.name.toLowerCase().includes(query) || product.description.toLowerCase().includes(query);
    const matchesFarm = !farmFilter || product.farm_id === farmFilter;
    return matchesText && matchesFarm;
  });

  const listCard = Card('Catalog');
  if (filtered.length === 0) {
    listCard.append(emptyState('No products found', 'Adjust filters or create inventory.'));
  } else {
    const grid = createElement('div', { className: 'cards-grid' });
    for (const product of filtered) {
      grid.append(renderProductCard(product, farms, ctx));
    }
    listCard.append(grid);
  }
  wrap.append(listCard);
  return wrap;
}

export function renderProductCard(product: Product, farms: Farm[], ctx: PageContext): HTMLElement {
  const farm = farms.find((entry) => entry.id === product.farm_id);
  const card = createElement('article', { className: 'mini-card' });
  card.append(
    createElement('h3', {}, product.name),
    createElement('p', { className: 'muted clamp-2' }, product.description || 'No description'),
    createElement('p', { className: 'muted clamp-1' }, farm ? farm.name : `Farm #${product.farm_id}`),
    createElement('div', { className: 'row-between' },
      Badge(product.active ? 'active' : 'inactive', product.active ? 'success' : 'warning'),
      createElement('strong', {}, money(product.price))
    ),
    createElement('p', { className: 'muted' }, `Rating ${product.rating_avg.toFixed(1)} (${product.rating_count})`),
    createElement('div', { className: 'button-row' },
      Button({ size: 'sm', label: 'Open', onClick: () => ctx.navigate(`/products/${product.id}`) }),
      Button({ size: 'sm', variant: 'secondary', label: 'Add', onClick: async () => {
        try {
          const res = await cartApi.addItem({ product_id: product.id, quantity: 1 });
          if ('queued' in res) {
            toastSuccess('Cart update queued.');
          } else {
            toastSuccess('Added to cart');
          }
          ctx.navigate('/cart');
        } catch (error) {
          toastError(error instanceof Error ? error.message : 'Add to cart failed');
        }
      } })
    )
  );
  return card;
}
