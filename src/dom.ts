type Child = Node | string | number | boolean | null | undefined | Child[];

type Props = Record<string, unknown> & {
  className?: string;
  textContent?: string;
  html?: string;
  dataset?: Record<string, string>;
  style?: Partial<CSSStyleDeclaration> | string;
};

function appendChild(parent: HTMLElement, child: Child): void {
  if (child === null || child === undefined || child === false) {
    return;
  }
  if (Array.isArray(child)) {
    for (const item of child) {
      appendChild(parent, item);
    }
    return;
  }
  if (child instanceof Node) {
    parent.appendChild(child);
    return;
  }
  parent.appendChild(document.createTextNode(String(child)));
}

export function createElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);

  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined) {
      continue;
    }
    if (key === 'className') {
      element.className = String(value);
      continue;
    }
    if (key === 'textContent') {
      element.textContent = String(value);
      continue;
    }
    if (key === 'html') {
      element.innerHTML = String(value);
      continue;
    }
    if (key === 'dataset' && typeof value === 'object') {
      for (const [datasetKey, datasetValue] of Object.entries(value as Record<string, string>)) {
        element.dataset[datasetKey] = datasetValue;
      }
      continue;
    }
    if (key === 'style') {
      if (typeof value === 'string') {
        element.setAttribute('style', value);
      } else {
        Object.assign(element.style, value as Partial<CSSStyleDeclaration>);
      }
      continue;
    }
    if (key.startsWith('on') && typeof value === 'function') {
      const eventName = key.slice(2).toLowerCase();
      element.addEventListener(eventName, value as EventListener);
      continue;
    }
    if (key in element) {
      try {
        (element as Record<string, unknown>)[key] = value;
      } catch {
        element.setAttribute(key, String(value));
      }
    } else {
      element.setAttribute(key, String(value));
    }
  }

  for (const child of children) {
    appendChild(element, child);
  }

  return element;
}

export function clearElement(el: HTMLElement): void {
  el.replaceChildren();
}

export function fragment(...children: Child[]): DocumentFragment {
  const frag = document.createDocumentFragment();
  const host = document.createElement('div');
  for (const child of children) {
    appendChild(host, child);
  }
  frag.append(...host.childNodes);
  return frag;
}
