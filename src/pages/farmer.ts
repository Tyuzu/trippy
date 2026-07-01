import { dashboardApi, farmsApi, productsApi } from '../api';
import { createElement } from '../dom';
import { Card, StatCard } from '../components/Card';
import { pageHeader, emptyState } from './shared';
import { money } from '../format';
import { Button } from '../components/Button';
import type { PageContext } from '../types';

export async function renderFarmer(ctx: PageContext): Promise<HTMLElement> {
  const [stats, farms, products] = await Promise.all([
    dashboardApi.farmer().catch(() => null),
    farmsApi.mine().catch(() => []),
    productsApi.mine().catch(() => [])
  ]);

  const wrap = createElement('div', { className: 'stack' });
  wrap.append(pageHeader('Farmer dashboard', 'Vendor-centric summary of farms, products, and revenue.'));

  if (!ctx.state.auth.user || (ctx.state.auth.user.role !== 'farmer' && ctx.state.auth.user.role !== 'admin')) {
    wrap.append(emptyState('Access denied', 'Farmer access is required.'));
    return wrap;
  }

  wrap.append(
    createElement('div', { className: 'stats-grid' },
      StatCard('Farms', stats?.farms ?? farms.length),
      StatCard('Products', stats?.products ?? products.length),
      StatCard('Revenue', money(stats?.revenue ?? 0)),
      StatCard('Reviews', stats?.reviews ?? 0)
    )
  );

  const farmsCard = Card('My farms');
  if (farms.length === 0) {
    farmsCard.append(emptyState('No farms yet', 'Create a farm from the Farms page.'));
  } else {
    const stack = createElement('div', { className: 'stack' });
    for (const farm of farms) {
      stack.append(
        createElement('div', { className: 'list-item' },
          createElement('div', {},
            createElement('strong', {}, farm.name),
            createElement('p', { className: 'muted' }, farm.address)
          ),
          createElement('div', { className: 'button-row' },
            Button({ size: 'sm', label: 'Open', onClick: () => ctx.navigate(`/farms/${farm.id}`) })
          )
        )
      );
    }
    farmsCard.append(stack);
  }
  wrap.append(farmsCard);

  const productsCard = Card('My products');
  if (products.length === 0) {
    productsCard.append(emptyState('No products yet', 'Create products from the Products page.'));
  } else {
    const stack = createElement('div', { className: 'stack' });
    for (const product of products) {
      stack.append(
        createElement('div', { className: 'list-item' },
          createElement('div', {},
            createElement('strong', {}, product.name),
            createElement('p', { className: 'muted' }, `Farm #${product.farm_id} · ${money(product.price)}`)
          ),
          createElement('div', { className: 'muted' }, `${product.available ?? 0} available · ${product.reserved ?? 0} reserved`)
        )
      );
    }
    productsCard.append(stack);
  }
  wrap.append(productsCard);

  return wrap;
}
