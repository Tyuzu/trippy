import { createElement } from '../dom';

export interface ModalHandle {
  root: HTMLDivElement;
  open: () => void;
  close: () => void;
  content: HTMLDivElement;
}

export function createModal(title: string, body?: Node): ModalHandle {
  const root = createElement('div', { className: 'modal-backdrop', hidden: true });
  const dialog = createElement('div', { className: 'modal' });
  const header = createElement('div', { className: 'modal-header' });
  const content = createElement('div', { className: 'modal-content' });
  header.append(createElement('h3', { className: 'modal-title' }, title));
  const closeButton = createElement('button', { className: 'icon-button', type: 'button', ariaLabel: 'Close dialog' }, '×');

  const close = (): void => {
    root.hidden = true;
  };

  closeButton.addEventListener('click', close);
  root.addEventListener('click', (event) => {
    if (event.target === root) {
      close();
    }
  });

  if (body) {
    content.append(body);
  }

  dialog.append(header, content);
  root.append(dialog);

  return {
    root,
    open: () => {
      root.hidden = false;
    },
    close,
    content
  };
}
