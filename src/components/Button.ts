import { createElement } from '../dom';

export interface ButtonProps extends Record<string, unknown> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  label?: string;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  onClick?: (event: MouseEvent) => void;
}

export function Button(props: ButtonProps = {}, ...children: Array<Node | string | number | null | undefined>): HTMLButtonElement {
  const {
    variant = 'primary',
    size = 'md',
    loading = false,
    label,
    className = '',
    disabled,
    ...rest
  } = props;

  const button = createElement('button', {
    className: `btn btn-${variant} btn-${size} ${className}`.trim(),
    disabled: disabled || loading,
    ...rest
  });

  if (loading) {
    button.append(createElement('span', { className: 'spinner' }), document.createTextNode(' Loading'));
  } else if (label) {
    button.textContent = label;
  }

  for (const child of children) {
    if (child !== null && child !== undefined) {
      button.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
  }

  return button;
}
