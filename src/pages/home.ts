import { farmsApi, productsApi } from '../api';
import { createElement } from '../dom';
import { Card, StatCard } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { money, relativeStatus } from '../format';
import { pageHeader, emptyState } from './shared';
import type { PageContext } from '../types';

export async function renderHome(ctx: PageContext): Promise<HTMLElement> {
  const [farms, products] = await Promise.all([
    farmsApi.list().catch(() => []),
    productsApi.list().catch(() => [])
  ]);

  const wrap = createElement('div', { className: 'stack' });
  wrap.append(
    pageHeader(
      'Farm Marketplace',
      'Browse farms, sell crops, manage inventory, and complete orders with cookie-based auth.'
    )
  );

  const stats = createElement('div', { className: 'stats-grid' });
  stats.append(
    StatCard('Farms', farms.length),
    StatCard('Products', products.length),
    StatCard('Featured', products.filter((p) => p.active).length)
  );
  wrap.append(stats);

  const actions = Card('Start here');
  actions.append(
    createElement('div', { className: 'button-row' },
      Button({ label: ctx.state.auth.user ? 'Open products' : 'Login', onClick: () => ctx.navigate(ctx.state.auth.user ? '/products' : '/login') }),
      Button({ variant: 'secondary', label: 'Browse farms', onClick: () => ctx.navigate('/farms') }),
      ctx.state.auth.user ? Button({ variant: 'ghost', label: 'Profile', onClick: () => ctx.navigate('/profile') }) : null
    )
  );
  wrap.append(actions);

  const spotlight = Card('Featured products');
  if (products.length === 0) {
    spotlight.append(emptyState('No products yet', 'Create farms and products from the farmer dashboard.'));
  } else {
    const grid = createElement('div', { className: 'cards-grid' });
    for (const product of products.slice(0, 6)) {
      const card = createElement('article', { className: 'mini-card' });
      card.append(
        createElement('h3', {}, product.name),
        createElement('p', { className: 'muted clamp-2' }, product.description || 'No description'),
        createElement('div', { className: 'row-between' },
          Badge(product.active ? 'active' : 'inactive', product.active ? 'success' : 'warning'),
          createElement('strong', {}, money(product.price))
        ),
        createElement('div', { className: 'button-row' },
          Button({ size: 'sm', label: 'View', onClick: () => ctx.navigate(`/products/${product.id}`) }),
          Button({ size: 'sm', variant: 'secondary', label: 'Add to cart', onClick: async () => { ctx.navigate(`/products/${product.id}`); } })
        )
      );
      grid.append(card);
    }
    spotlight.append(grid);
  }
  wrap.append(spotlight);

  const farmsCard = Card('Farms');
  if (farms.length === 0) {
    farmsCard.append(emptyState('No farms found', 'The marketplace is empty for now.'));
  } else {
    const list = createElement('div', { className: 'list' });
    for (const farm of farms.slice(0, 6)) {
      list.append(
        createElement('a', { href: `/farms/${farm.id}`, dataset: { link: '1' }, className: 'list-item' },
          createElement('div', {},
            createElement('strong', {}, farm.name),
            createElement('p', { className: 'muted clamp-1' }, farm.description || farm.address)
          ),
          createElement('span', { className: 'muted' }, `#${farm.id}`)
        )
      );
    }
    farmsCard.append(list);
  }
  wrap.append(farmsCard);

  return wrap;
}
