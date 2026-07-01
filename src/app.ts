import { authApi, syncQueueExecutor } from './api';
import { createElement } from './dom';
import { bus } from './events';
import { buildHeader, buildNav } from './components/Layout';
import { setOnline, setTheme, setUser, setReady, appStore, getPersistedUser } from './store';
import { getQueueLength, syncOfflineQueue } from './offline';
import { router } from './router';
import { routes } from './routes';
import type { PageContext } from './types';
import { renderNotFound } from './pages/not-found';
import { toastError, toastInfo, toastSuccess } from './components/Toast';

function requireAuth(ctx: PageContext): boolean | string {
  return ctx.state.auth.user ? true : `/login?next=${encodeURIComponent(ctx.path)}`;
}

function requireFarmerOrAdmin(ctx: PageContext): boolean | string {
  const user = ctx.state.auth.user;
  return user && (user.role === 'farmer' || user.role === 'admin') ? true : '/';
}

function requireAdmin(ctx: PageContext): boolean | string {
  return ctx.state.auth.user?.role === 'admin' ? true : '/';
}

export async function bootstrap(root: HTMLElement): Promise<void> {
  router.setRoutes(routes);
  router.start();

  const shell = createElement('div', { className: 'shell-root' });
  const headerHost = createElement('div');
  const offlineBanner = createElement('div', { className: 'offline-banner', hidden: true }, 'Offline mode. Cached data is shown and queued actions will sync when the network returns.');
  const navHost = createElement('div');
  const pageHost = createElement('main', { id: 'page', className: 'page' });

  shell.append(headerHost, offlineBanner, navHost, pageHost);
  root.replaceChildren(shell);

  const renderChrome = (): void => {
    const state = appStore.getState();
    headerHost.replaceChildren(
      buildHeader(
        state.auth.user,
        state.ui.online,
        state.offline.queueCount,
        async () => {
          try {
            await authApi.logout();
          } finally {
            setUser(null);
            toastInfo('Logged out');
            router.navigate('/', true);
          }
        },
        () => {
          setTheme(state.ui.theme === 'dark' ? 'light' : 'dark');
        }
      )
    );
    navHost.replaceChildren(buildNav(state.auth.user));
    offlineBanner.hidden = state.ui.online;
    if (state.ui.online) {
      offlineBanner.textContent = '';
    } else {
      offlineBanner.textContent = 'Offline mode. Cached data is shown and queued actions will sync when the network returns.';
    }
  };

  let renderToken = 0;

  const renderPage = async (): Promise<void> => {
    const token = ++renderToken;
    const match = await router.resolve();
    const currentState = appStore.getState();
    if (!currentState.auth.ready) {
      pageHost.replaceChildren(createElement('div', { className: 'page-loading' }, 'Loading…'));
      return;
    }
    if (!match) {
      const page = renderNotFound({
        path: router.currentPath(),
        params: {},
        query: new URLSearchParams(window.location.search),
        navigate: (to: string, replace?: boolean) => router.navigate(to, replace),
        state: currentState
      });
      if (token === renderToken) {
        pageHost.replaceChildren(page);
      }
      return;
    }

    const ctx: PageContext = {
      path: router.currentPath(),
      params: match.params,
      query: new URLSearchParams(window.location.search),
      navigate: (to: string, replace?: boolean) => router.navigate(to, replace),
      state: currentState
    };

    if (match.route.guard) {
      const result = await match.route.guard(ctx);
      if (result !== true) {
        if (token === renderToken) {
          router.navigate(String(result), true);
        }
        return;
      }
    }

    const page = await match.route.render(ctx);
    if (token === renderToken) {
      pageHost.replaceChildren(page);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const refreshEverything = (): void => {
    renderChrome();
    void renderPage();
  };

  appStore.subscribe(renderChrome);
  router.onChange(() => {
    void renderPage();
  });

  bus.on('auth:changed', () => {
    renderChrome();
    void renderPage();
  });

  bus.on('offline:queued', async () => {
    const count = await getQueueLength();
    appStore.setState({ offline: { queueCount: count } });
  });

  bus.on('offline:synced', async () => {
    const count = await getQueueLength();
    appStore.setState({ offline: { queueCount: count } });
    renderChrome();
    void renderPage();
  });

  setOnline(navigator.onLine);
  renderChrome();

  const persisted = getPersistedUser();
  if (persisted) {
    setUser(persisted);
  }

  if (navigator.onLine) {
    try {
      const user = await authApi.me();
      if (user && !('queued' in user)) {
        setUser(user);
      }
    } catch {
      if (!persisted) {
        setUser(null);
      }
    }
  } else if (!persisted) {
    setUser(null);
  }

  setReady();
  appStore.setState({ offline: { queueCount: await getQueueLength() } });

  void renderPage();

  window.addEventListener('online', async () => {
    setOnline(true);
    renderChrome();
    try {
      await syncOfflineQueue(syncQueueExecutor);
      if (navigator.onLine) {
        const user = await authApi.me().catch(() => null);
        if (user) {
          setUser(user);
        }
      }
    } catch (error) {
      toastError(error instanceof Error ? error.message : 'Sync failed');
    } finally {
      renderChrome();
      void renderPage();
    }
  });

  window.addEventListener('offline', () => {
    setOnline(false);
    renderChrome();
    toastInfo('Network lost. Offline cache is active.');
  });

  registerServiceWorker();
}

function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator)) {
    return;
  }
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}
