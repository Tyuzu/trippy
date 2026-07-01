import { authApi } from '../api';
import { createElement } from '../dom';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { field } from '../components/Field';
import { email, minLength, required, validate } from '../validation';
import { clearErrors, applyErrors, valuesOf } from './form-utils';
import { pageHeader } from './shared';
import { toastError, toastSuccess } from '../components/Toast';
import type { PageContext, UserRole } from '../types';

export function renderRegister(ctx: PageContext): HTMLElement {
  const wrap = createElement('div', { className: 'stack narrow' });
  wrap.append(pageHeader('Register', 'Create a customer or farmer account.'));

  const card = Card('Sign up');
  const form = createElement('form', { className: 'form-grid' });

  const nameField = field({ label: 'Name', name: 'name', required: true, placeholder: 'Full name' });
  const emailField = field({ label: 'Email', name: 'email', kind: 'email', required: true, placeholder: 'name@example.com' });
  const passwordField = field({ label: 'Password', name: 'password', kind: 'password', required: true, placeholder: 'Minimum 8 characters' });
  const roleField = field({
    label: 'Role',
    name: 'role',
    kind: 'select',
    value: 'customer',
    options: [
      { label: 'Customer', value: 'customer' },
      { label: 'Farmer', value: 'farmer' }
    ]
  });
  const submit = Button({ label: 'Create account', type: 'submit' });

  form.append(nameField.root, emailField.root, passwordField.root, roleField.root, submit);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearErrors({ name: nameField, email: emailField, password: passwordField });
    const values = valuesOf({ name: nameField, email: emailField, password: passwordField, role: roleField });
    const result = validate(values, {
      name: [required('Name'), minLength('Name', 2)],
      email: [required('Email'), email('Email')],
      password: [required('Password'), minLength('Password', 8)],
      role: [required('Role')]
    });
    if (!result.ok) {
      applyErrors({ name: nameField, email: emailField, password: passwordField, role: roleField }, result.errors);
      return;
    }
    submit.disabled = true;
    try {
      const user = await authApi.register({
        email: String(values.email),
        password: String(values.password),
        name: String(values.name),
        role: String(values.role) as UserRole
      });
      if ('queued' in user) {
        toastError('Registration cannot be queued offline.');
        return;
      }
      toastSuccess(`Account created for ${user.email}`);
      ctx.navigate('/login');
    } catch (error) {
      toastError(error instanceof Error ? error.message : 'Registration failed');
    } finally {
      submit.disabled = false;
    }
  });

  card.append(form);
  wrap.append(card);
  return wrap;
}
