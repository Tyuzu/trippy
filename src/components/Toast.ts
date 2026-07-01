import { bus } from '../events';
import { appStore, pushToast, removeToast } from '../store';
import { createElement } from '../dom';

export function toastSuccess(message: string): void {
  pushToast({ kind: 'success', message });
}

export function toastError(message: string): void {
  pushToast({ kind: 'error', message, timeoutMs: 4200 });
}

export function toastInfo(message: string): void {
  pushToast({ kind: 'info', message });
}

export function toastWarning(message: string): void {
  pushToast({ kind: 'warning', message, timeoutMs: 4200 });
}

export function ToastViewport(): HTMLDivElement {
  const host = createElement('div', { className: 'toast-viewport' });

  const render = (): void => {
    const state = appStore.getState();
    host.replaceChildren(
      ...state.ui.toasts.map((toast) => {
        const item = createElement('div', { className: `toast toast-${toast.kind}` });
        item.append(
          createElement('div', { className: 'toast-message' }, toast.message),
          createElement(
            'button',
            {
              className: 'icon-button',
              type: 'button',
              ariaLabel: 'Dismiss toast',
              onClick: () => removeToast(toast.id)
            },
            '×'
          )
        );
        return item;
      })
    );
  };

  render();
  appStore.subscribe(render);
  bus.on('offline:queued', render);
  bus.on('offline:synced', render);
  return host;
}
