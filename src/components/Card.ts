import { createElement } from '../dom';

export function Card(title?: string, subtitle?: string): HTMLElement {
  const card = createElement('section', { className: 'card' });
  if (title || subtitle) {
    const header = createElement('div', { className: 'card-header' });
    if (title) {
      header.append(createElement('h3', { className: 'card-title' }, title));
    }
    if (subtitle) {
      header.append(createElement('p', { className: 'muted' }, subtitle));
    }
    card.append(header);
  }
  return card;
}

export function StatCard(label: string, value: string | number, hint?: string): HTMLElement {
  const card = createElement('div', { className: 'stat-card' });
  card.append(
    createElement('div', { className: 'stat-label' }, label),
    createElement('div', { className: 'stat-value' }, String(value)),
    hint ? createElement('div', { className: 'stat-hint muted' }, hint) : document.createTextNode('')
  );
  return card;
}
