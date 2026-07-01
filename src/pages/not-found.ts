import { createElement } from '../dom';
import { Button } from '../components/Button';
import { pageHeader, emptyState } from './shared';
import type { PageContext } from '../types';

export function renderNotFound(ctx: PageContext): HTMLElement {
  const wrap = createElement('div', { className: 'stack' });
  wrap.append(pageHeader('Not found', ctx.path));
  wrap.append(emptyState('404', 'The route does not exist.', Button({ label: 'Go home', onClick: () => ctx.navigate('/') })));
  return wrap;
}
