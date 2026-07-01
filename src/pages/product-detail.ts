import { cartApi, farmsApi, productsApi, reviewsApi } from '../api';
import { createElement } from '../dom';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Badge } from '../components/Badge';
import { field } from '../components/Field';
import { required, number, minLength, validate } from '../validation';
import { clearErrors, applyErrors, valuesOf } from './form-utils';
import { pageHeader, emptyState } from './shared';
import { toastError, toastSuccess } from '../components/Toast';
import { money, dateTime } from '../format';
import type { PageContext, Review } from '../types';

export async function renderProductDetail(ctx: PageContext): Promise<HTMLElement> {
  const productId = Number(ctx.params.id);
  const [product, farms, reviews] = await Promise.all([
    productsApi.get(productId),
    farmsApi.list().catch(() => []),
    reviewsApi.byProduct(productId).catch(() => [])
  ]).catch(async () => [null, [], [] as Review[]] as const);

  const wrap = createElement('div', { className: 'stack' });
  if (!product) {
    wrap.append(pageHeader('Product', 'Not found'));
    wrap.append(emptyState('Product not found', 'The selected item does not exist.'));
    return wrap;
  }

  const selectedProduct = product;
  const farm = farms.find((entry) => entry.id === selectedProduct.farm_id);
  wrap.append(pageHeader(selectedProduct.name, farm ? farm.name : `Farm #${selectedProduct.farm_id}`));

  const info = Card('Product details');
  info.append(
    createElement('p', {}, product.description || 'No description'),
    createElement('p', { className: 'muted' }, `Price: ${money(selectedProduct.price)}`),
    createElement('p', { className: 'muted' }, `Rating: ${selectedProduct.rating_avg.toFixed(1)} from ${selectedProduct.rating_count} reviews`),
    createElement('div', { className: 'row-between' },
      Badge(selectedProduct.active ? 'active' : 'inactive', selectedProduct.active ? 'success' : 'warning'),
      createElement('span', { className: 'muted' }, farm ? farm.name : `Farm #${selectedProduct.farm_id}`)
    )
  );
  wrap.append(info);

  const addCard = Card('Buy now');
  const quantityField = field({ label: 'Quantity', name: 'quantity', kind: 'number', value: 1, min: 1, step: '1' });
  const addBtn = Button({ label: 'Add to cart' });
  const buyBtn = Button({ variant: 'secondary', label: 'Add and open cart' });
  addCard.append(quantityField.root, createElement('div', { className: 'button-row' }, addBtn, buyBtn));

  async function addToCart(openCart: boolean): Promise<void> {
    clearErrors({ quantity: quantityField });
    const values = valuesOf({ quantity: quantityField });
    const result = validate(values, {
      quantity: [required('Quantity'), number('Quantity', { min: 1, integer: true })]
    });
    if (!result.ok) {
      applyErrors({ quantity: quantityField }, result.errors);
      return;
    }
    try {
      const response = await cartApi.addItem({ product_id: selectedProduct.id, quantity: Number(values.quantity) });
      if ('queued' in response) {
        toastSuccess('Cart update queued.');
      } else {
        toastSuccess('Added to cart');
      }
      if (openCart) {
        ctx.navigate('/cart');
      }
    } catch (error) {
      toastError(error instanceof Error ? error.message : 'Add to cart failed');
    }
  }

  addBtn.addEventListener('click', () => void addToCart(false));
  buyBtn.addEventListener('click', () => void addToCart(true));
  wrap.append(addCard);

  const reviewsCard = Card('Reviews');
  if (ctx.state.auth.user) {
    const reviewForm = createElement('form', { className: 'form-grid compact' });
    const ratingField = field({ label: 'Rating', name: 'rating', kind: 'number', value: 5, min: 1, max: 5, step: '1' });
    const commentField = field({ label: 'Comment', name: 'comment', kind: 'textarea', rows: 3, placeholder: 'Write a review' });
    const reviewBtn = Button({ label: 'Submit review', type: 'submit' });
    reviewForm.append(ratingField.root, commentField.root, reviewBtn);
    reviewForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearErrors({ rating: ratingField, comment: commentField });
      const values = valuesOf({ rating: ratingField, comment: commentField });
      const result = validate(values, {
        rating: [required('Rating'), number('Rating', { min: 1, max: 5, integer: true })],
        comment: [required('Comment'), minLength('Comment', 3)]
      });
      if (!result.ok) {
        applyErrors({ rating: ratingField, comment: commentField }, result.errors);
        return;
      }
      reviewBtn.disabled = true;
      try {
        const created = await reviewsApi.create({
          product_id: selectedProduct.id,
          rating: Number(values.rating),
          comment: String(values.comment)
        });
        if ('queued' in created) {
          toastSuccess('Review queued.');
        } else {
          toastSuccess('Review submitted');
        }
        ctx.navigate(ctx.path, true);
      } catch (error) {
        toastError(error instanceof Error ? error.message : 'Review failed');
      } finally {
        reviewBtn.disabled = false;
      }
    });
    reviewsCard.append(reviewForm);
  }

  if (reviews.length === 0) {
    reviewsCard.append(emptyState('No reviews yet', 'Be the first to review this product.'));
  } else {
    const list = createElement('div', { className: 'stack' });
    for (const review of reviews) {
      const item = createElement('div', { className: 'review-item' });
      item.append(
        createElement('div', { className: 'row-between' },
          createElement('strong', {}, `Rating ${review.rating}/5`),
          createElement('span', { className: 'muted' }, dateTime(review.created_at))
        ),
        createElement('p', {}, review.comment),
        createElement('p', { className: 'muted' }, `User #${review.user_id}`)
      );
      list.append(item);
    }
    reviewsCard.append(list);
  }
  wrap.append(reviewsCard);

  return wrap;
}
