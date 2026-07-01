import { bus } from './events';
import type { AppState, ToastMessage, User } from './types';

type Listener = (state: AppState) => void;

type DeepPartial<T> = T extends (infer U)[]
  ? DeepPartial<U>[]
  : T extends object
    ? { [K in keyof T]?: DeepPartial<T[K]> }
    : T;

const THEME_KEY = 'marketplace-theme';
const AUTH_KEY = 'marketplace-auth';

function getInitialTheme(): 'light' | 'dark' {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === 'light' || saved === 'dark') {
    return saved;
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

const state: AppState = {
  auth: {
    ready: false,
    user: null
  },
  ui: {
    online: navigator.onLine,
    theme: getInitialTheme(),
    toasts: []
  },
  offline: {
    queueCount: 0
  }
};

const listeners = new Set<Listener>();

function notify(): void {
  document.documentElement.dataset.theme = state.ui['theme'];
  for (const listener of listeners) {
    listener(structuredClone(state));
  }
}

export const appStore = {
  getState(): AppState {
    return structuredClone(state);
  },
  setState(partial: DeepPartial<AppState>): void {
    if (partial.auth) {
      state.auth = { ...state.auth, ...partial.auth } as AppState['auth'];
    }
    if (partial.ui) {
      state.ui = { ...state.ui, ...partial.ui } as AppState['ui'];
    }
    if (partial.offline) {
      state.offline = { ...state.offline, ...partial.offline } as AppState['offline'];
    }
    notify();
  },
  update(updater: (current: AppState) => DeepPartial<AppState>): void {
    this.setState(updater(this.getState()));
  },
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    listener(this.getState());
    return () => listeners.delete(listener);
  }
};

export function setOnline(online: boolean): void {
  appStore.setState({ ui: { online } });
  bus.emit('ui:online', online);
}

export function setTheme(theme: 'light' | 'dark'): void {
  localStorage.setItem(THEME_KEY, theme);
  appStore.setState({ ui: { theme } });
  bus.emit('ui:theme', theme);
}

export function setUser(user: User | null): void {
  if (user) {
    localStorage.setItem(AUTH_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(AUTH_KEY);
  }
  appStore.setState({ auth: { user, ready: true } });
  bus.emit('auth:changed', user);
}

export function getPersistedUser(): User | null {
  const raw = localStorage.getItem(AUTH_KEY);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export function setReady(): void {
  appStore.setState({ auth: { ready: true } });
}

export function pushToast(toast: Omit<ToastMessage, 'id'>): string {
  const id = crypto.randomUUID();
  const toasts = [...appStore.getState().ui.toasts, { id, ...toast }];
  appStore.setState({ ui: { toasts } });
  const timeout = toast.timeoutMs ?? 3200;
  window.setTimeout(() => {
    const current = appStore.getState().ui.toasts.filter((item) => item.id !== id);
    appStore.setState({ ui: { toasts: current } });
  }, timeout);
  return id;
}

export function removeToast(id: string): void {
  const current = appStore.getState().ui.toasts.filter((item) => item.id !== id);
  appStore.setState({ ui: { toasts: current } });
}

export function setQueueCount(queueCount: number): void {
  appStore.setState({ offline: { queueCount } });
}

export function bumpQueueCount(delta: number): void {
  const current = Math.max(0, appStore.getState().offline.queueCount + delta);
  setQueueCount(current);
}
