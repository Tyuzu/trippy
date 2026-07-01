import { createElement } from '../dom';

export type FieldKind = 'text' | 'email' | 'password' | 'number' | 'textarea' | 'select';

export interface FieldOption {
  label: string;
  value: string;
}

export interface FieldConfig {
  label: string;
  name: string;
  kind?: FieldKind;
  value?: string | number;
  placeholder?: string;
  required?: boolean;
  min?: number;
  max?: number;
  step?: string;
  rows?: number;
  options?: FieldOption[];
  helpText?: string;
}

export interface FieldHandle<T extends HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement = HTMLInputElement> {
  root: HTMLDivElement;
  control: T;
  error: HTMLParagraphElement;
  labelEl: HTMLLabelElement;
}

export function field(config: FieldConfig): FieldHandle {
  const kind = config.kind ?? 'text';
  const root = createElement('div', { className: 'field' });
  const labelEl = createElement('label', { className: 'field-label', htmlFor: config.name }, config.label);
  let control: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

  if (kind === 'textarea') {
    control = createElement('textarea', {
      className: 'field-control',
      id: config.name,
      name: config.name,
      rows: String(config.rows ?? 4),
      placeholder: config.placeholder ?? '',
      required: config.required ?? false
    });
    control.value = String(config.value ?? '');
  } else if (kind === 'select') {
    const select = createElement('select', {
      className: 'field-control',
      id: config.name,
      name: config.name,
      required: config.required ?? false
    });
    for (const option of config.options ?? []) {
      const opt = createElement('option', { value: option.value }, option.label);
      select.append(opt);
    }
    select.value = String(config.value ?? (config.options?.[0]?.value ?? ''));
    control = select;
  } else {
    control = createElement('input', {
      className: 'field-control',
      id: config.name,
      name: config.name,
      type: kind,
      placeholder: config.placeholder ?? '',
      required: config.required ?? false,
      min: config.min !== undefined ? String(config.min) : undefined,
      max: config.max !== undefined ? String(config.max) : undefined,
      step: config.step,
      value: config.value !== undefined ? String(config.value) : ''
    });
  }

  const error = createElement('p', { className: 'field-error', hidden: true });
  const help = config.helpText ? createElement('p', { className: 'field-help' }, config.helpText) : null;

  root.append(labelEl, control, error);
  if (help) {
    root.append(help);
  }

  return { root, control: control as FieldHandle['control'], error, labelEl };
}

export function setFieldError(handle: FieldHandle, message?: string): void {
  if (message) {
    handle.error.hidden = false;
    handle.error.textContent = message;
    handle.control.setAttribute('aria-invalid', 'true');
  } else {
    handle.error.hidden = true;
    handle.error.textContent = '';
    handle.control.removeAttribute('aria-invalid');
  }
}
