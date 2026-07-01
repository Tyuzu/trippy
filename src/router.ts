import type { PageContext } from './types';
import { appStore } from './store';

export interface RouteDefinition {
  path: string;
  title?: string;
  render: (ctx: PageContext) => HTMLElement | Promise<HTMLElement>;
  guard?: (ctx: PageContext) => boolean | string | Promise<boolean | string>;
}

export interface RouteMatch {
  route: RouteDefinition;
  params: Record<string, string>;
}

function normalize(path: string): string {
  const pathname = path.split('?')[0] ?? '/';
  return pathname.replace(/\/+$/, '') || '/';
}

function split(path: string): string[] {
  return normalize(path).split('/').filter(Boolean);
}

function matchPattern(pattern: string, path: string): Record<string, string> | null {
  const patternSegments = split(pattern);
  const pathSegments = split(path);
  if (patternSegments.length !== pathSegments.length) {
    return null;
  }
  const params: Record<string, string> = {};
  for (let index = 0; index < patternSegments.length; index += 1) {
    const patternSegment = patternSegments[index]!;
    const pathSegment = pathSegments[index]!;
    if (patternSegment.startsWith(':')) {
      params[patternSegment.slice(1)] = decodeURIComponent(pathSegment);
      continue;
    }
    if (patternSegment !== pathSegment) {
      return null;
    }
  }
  return params;
}

export class Router {
  private routes: RouteDefinition[] = [];
  private listeners = new Set<() => void>();
  private path = normalize(window.location.pathname + window.location.search);

  setRoutes(routes: RouteDefinition[]): void {
    this.routes = routes;
  }

  start(): void {
    window.addEventListener('popstate', () => {
      this.path = normalize(window.location.pathname + window.location.search);
      this.emit();
    });

    document.addEventListener('click', (event) => {
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest('a[data-link="1"]') as HTMLAnchorElement | null;
      if (!anchor) {
        return;
      }
      const url = new URL(anchor.href, window.location.origin);
      if (url.origin !== window.location.origin) {
        return;
      }
      event.preventDefault();
      this.navigate(`${url.pathname}${url.search}`, false);
    });
  }

  currentPath(): string {
    return this.path;
  }

  currentMatch(): RouteMatch | null {
    for (const route of this.routes) {
      const params = matchPattern(route.path, this.path);
      if (params) {
        return { route, params };
      }
    }
    return null;
  }

  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  navigate(path: string, replace = false): void {
    const normalized = normalize(path);
    if (replace) {
      window.history.replaceState({}, '', normalized);
    } else {
      window.history.pushState({}, '', normalized);
    }
    this.path = normalized;
    this.emit();
  }

  async resolve(): Promise<RouteMatch | null> {
    const match = this.currentMatch();
    if (!match) {
      return null;
    }
    return match;
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export const router = new Router();

export function pageContext(params: Record<string, string>, navigate: (path: string, replace?: boolean) => void): PageContext {
  return {
    path: router.currentPath(),
    params,
    query: new URLSearchParams(window.location.search),
    navigate,
    state: appStore.getState()
  };
}
