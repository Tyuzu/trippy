import type { FieldHandle } from '../components/Field';
import { setFieldError } from '../components/Field';

export function valuesOf(fields: Record<string, FieldHandle>): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const [name, field] of Object.entries(fields)) {
    const control = field.control;
    if (control instanceof HTMLInputElement && control.type === 'number') {
      values[name] = control.value === '' ? '' : Number(control.value);
    } else if (control instanceof HTMLInputElement && control.type === 'checkbox') {
      values[name] = control.checked;
    } else {
      values[name] = control.value;
    }
  }
  return values;
}

export function clearErrors(fields: Record<string, FieldHandle>): void {
  for (const field of Object.values(fields)) {
    setFieldError(field, undefined);
  }
}

export function applyErrors(fields: Record<string, FieldHandle>, errors: Record<string, string>): void {
  for (const [name, message] of Object.entries(errors)) {
    const field = fields[name];
    if (field) {
      setFieldError(field, message);
    }
  }
}

export function setBusy(button: HTMLButtonElement, busy: boolean, text = 'Saving'): void {
  button.disabled = busy;
  if (busy) {
    button.dataset.originalText = button.textContent ?? '';
    button.textContent = text;
  } else {
    const original = button.dataset.originalText;
    if (original) {
      button.textContent = original;
    }
  }
}
