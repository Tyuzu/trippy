import { createElement } from '../dom';
import { Button } from '../components/Button';

export function pageHeader(title: string, subtitle?: string, actions?: Array<HTMLElement | null | undefined>): HTMLElement {
  const header = createElement('div', { className: 'page-header' });
  const titleWrap = createElement('div', { className: 'page-title-wrap' });
  titleWrap.append(createElement('h1', { className: 'page-title' }, title));
  if (subtitle) {
    titleWrap.append(createElement('p', { className: 'muted page-subtitle' }, subtitle));
  }
  header.append(titleWrap);
  if (actions && actions.length > 0) {
    const actionsWrap = createElement('div', { className: 'page-actions' });
    for (const action of actions) {
      if (action) {
        actionsWrap.append(action);
      }
    }
    header.append(actionsWrap);
  }
  return header;
}

export function section(title: string, subtitle?: string): HTMLElement {
  const card = createElement('section', { className: 'card section' });
  card.append(createElement('div', { className: 'card-header' }, createElement('h2', { className: 'card-title' }, title)));
  if (subtitle) {
    card.append(createElement('p', { className: 'muted' }, subtitle));
  }
  return card;
}

export function emptyState(title: string, subtitle: string, action?: HTMLElement): HTMLElement {
  const wrap = createElement('div', { className: 'empty-state' });
  wrap.append(createElement('h3', {}, title), createElement('p', { className: 'muted' }, subtitle));
  if (action) {
    wrap.append(action);
  }
  return wrap;
}

export function splitIntoChunks<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    out.push(items.slice(index, index + size));
  }
  return out;
}

export function primaryAction(label: string, onClick: () => void): HTMLButtonElement {
  return Button({ label, onClick });
}
