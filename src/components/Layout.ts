import type { User } from '../types';
import { createElement } from '../dom';
import { Badge } from './Badge';
import { Button } from './Button';
import { ToastViewport } from './Toast';
import { appStore } from '../store';
import { initials } from '../format';

export function buildNav(user: User | null): HTMLElement {
  const role = user?.role ?? 'guest';
  const links: Array<[string, string]> = [
    ['/', 'Home'],
    ['/products', 'Products'],
    ['/farms', 'Farms'],
    ['/cart', 'Cart'],
    ['/orders', 'Orders'],
    ['/profile', 'Profile']
  ];
  if (role === 'farmer' || role === 'admin') {
    links.push(['/farmer', 'Farmer']);
  }
  if (role === 'admin') {
    links.push(['/admin', 'Admin']);
    links.push(['/admin/coupons', 'Coupons']);
    links.push(['/admin/audit', 'Audit']);
  }

  const nav = createElement('nav', { className: 'nav' });
  for (const [href, label] of links) {
    nav.append(createElement('a', { href, dataset: { link: '1' }, className: 'nav-link' }, label));
  }
  return nav;
}

export function buildHeader(user: User | null, online: boolean, queueCount: number, onLogout: () => void, onToggleTheme: () => void): HTMLElement {
  const header = createElement('header', { className: 'topbar' });
  const brand = createElement('a', { href: '/', dataset: { link: '1' }, className: 'brand' });
  brand.append(createElement('span', { className: 'brand-mark' }, '◼'), createElement('span', { className: 'brand-text' }, 'Farm Marketplace'));

  const status = createElement('div', { className: 'status-row' },
    Badge(online ? 'online' : 'offline', online ? 'success' : 'warning'),
    queueCount > 0 ? Badge(`${queueCount} queued`, 'info') : null
  );

  const actions = createElement('div', { className: 'header-actions' });
  actions.append(
    Button({ variant: 'secondary', size: 'sm', type: 'button', onClick: onToggleTheme, label: appStore.getState().ui.theme === 'dark' ? 'Light' : 'Dark' })
  );

  if (user) {
    const avatar = createElement('div', { className: 'avatar', title: user.name }, initials(user.name));
    actions.append(
      Badge(user.role, 'neutral'),
      avatar,
      Button({ variant: 'ghost', size: 'sm', type: 'button', onClick: onLogout, label: 'Logout' })
    );
  } else {
    actions.append(
      createElement('a', { href: '/login', dataset: { link: '1' }, className: 'nav-button' }, 'Login'),
      createElement('a', { href: '/register', dataset: { link: '1' }, className: 'nav-button nav-button-primary' }, 'Register')
    );
  }

  header.append(brand, status, actions);
  return header;
}

export function buildShell(user: User | null, online: boolean, queueCount: number, onLogout: () => void, onToggleTheme: () => void): HTMLElement {
  const shell = createElement('div', { className: 'shell' });
  shell.append(
    buildHeader(user, online, queueCount, onLogout, onToggleTheme),
    createElement('div', { className: 'offline-banner', hidden: online }, 'Offline mode. Cached data is shown and changes will sync later.'),
    buildNav(user),
    createElement('main', { id: 'page', className: 'page' }),
    ToastViewport()
  );
  return shell;
}
