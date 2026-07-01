export type ValidationErrors = Record<string, string>;
export type Validator = (value: unknown, values?: Record<string, unknown>) => string | null;

export function required(label: string): Validator {
  return (value) => {
    if (value === null || value === undefined || value === '') {
      return `${label} is required`;
    }
    return null;
  };
}

export function minLength(label: string, min: number): Validator {
  return (value) => {
    if (typeof value !== 'string' || value.trim().length < min) {
      return `${label} must be at least ${min} characters`;
    }
    return null;
  };
}

export function email(label: string): Validator {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return (value) => {
    if (typeof value !== 'string' || !re.test(value.trim())) {
      return `${label} must be a valid email`;
    }
    return null;
  };
}

export function number(label: string, opts: { min?: number; max?: number; integer?: boolean } = {}): Validator {
  return (value) => {
    const n = typeof value === 'number' ? value : Number(value);
    if (Number.isNaN(n)) {
      return `${label} must be a number`;
    }
    if (opts.integer && !Number.isInteger(n)) {
      return `${label} must be an integer`;
    }
    if (typeof opts.min === 'number' && n < opts.min) {
      return `${label} must be at least ${opts.min}`;
    }
    if (typeof opts.max === 'number' && n > opts.max) {
      return `${label} must be at most ${opts.max}`;
    }
    return null;
  };
}

export function validate(values: Record<string, unknown>, schema: Record<string, Validator[]>): { ok: boolean; errors: ValidationErrors } {
  const errors: ValidationErrors = {};
  for (const [field, validators] of Object.entries(schema)) {
    for (const validator of validators) {
      const message = validator(values[field], values);
      if (message) {
        errors[field] = message;
        break;
      }
    }
  }
  return { ok: Object.keys(errors).length === 0, errors };
}
