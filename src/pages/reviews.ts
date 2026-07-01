import { reviewsApi } from '../api';
import { createElement } from '../dom';
import { Card, StatCard } from '../components/Card';
import { Button } from '../components/Button';
import { pageHeader, emptyState } from './shared';
import { dateTime } from '../format';
import { toastError, toastSuccess } from '../components/Toast';
import type { PageContext, Review } from '../types';

export async function renderReviews(ctx: PageContext): Promise<HTMLElement> {
  if (!ctx.state.auth.user) {
    const wrap = createElement('div', { className: 'stack' });
    wrap.append(pageHeader('My reviews', 'Sign in required'));
    wrap.append(emptyState('Login required', 'Reviews are tied to the signed-in account.'));
    return wrap;
  }

  const reviews = await reviewsApi.mine().catch(() => [] as Review[]);
  const wrap = createElement('div', { className: 'stack' });
  wrap.append(pageHeader('My reviews', 'Reviews written from this account.'));
  wrap.append(createElement('div', { className: 'stats-grid' }, StatCard('Reviews', reviews.length)));

  const card = Card('Review history');
  if (reviews.length === 0) {
    card.append(emptyState('No reviews yet', 'Add a review from a product page.'));
  } else {
    const stack = createElement('div', { className: 'stack' });
    for (const review of reviews) {
      stack.append(
        createElement('div', { className: 'list-item' },
          createElement('div', {},
            createElement('strong', {}, `Product #${review.product_id}`),
            createElement('p', { className: 'muted' }, dateTime(review.created_at)),
            createElement('p', {}, review.comment)
          ),
          createElement('div', { className: 'button-row' },
            Button({ size: 'sm', label: 'Open product', onClick: () => ctx.navigate(`/products/${review.product_id}`) })
          )
        )
      );
    }
    card.append(stack);
  }
  wrap.append(card);
  return wrap;
}
