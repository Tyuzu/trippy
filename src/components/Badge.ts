import { createElement } from '../dom';

export function Badge(text: string, tone: 'neutral' | 'success' | 'warning' | 'danger' | 'info' = 'neutral'): HTMLElement {
  return createElement('span', { className: `badge badge-${tone}` }, text);
}
