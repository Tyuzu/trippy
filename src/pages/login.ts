import { authApi } from '../api';
import { createElement } from '../dom';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { field } from '../components/Field';
import { email, minLength, required, validate } from '../validation';
import { clearErrors, applyErrors, valuesOf } from './form-utils';
import { pageHeader } from './shared';
import { setUser } from '../store';
import { toastError, toastSuccess } from '../components/Toast';
import type { PageContext } from '../types';

export function renderLogin(ctx: PageContext): HTMLElement {
  const wrap = createElement('div', { className: 'stack narrow' });
  wrap.append(pageHeader('Login', 'Cookie-authenticated session start.'));

  const card = Card('Sign in');
  const form = createElement('form', { className: 'form-grid' });

  const emailField = field({ label: 'Email', name: 'email', kind: 'email', required: true, placeholder: 'name@example.com' });
  const passwordField = field({ label: 'Password', name: 'password', kind: 'password', required: true, placeholder: '••••••••' });
  const submit = Button({ label: 'Login', type: 'submit' });

  form.append(emailField.root, passwordField.root, submit);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearErrors({ email: emailField, password: passwordField });
    const values = valuesOf({ email: emailField, password: passwordField });
    const result = validate(values, {
      email: [required('Email'), email('Email')],
      password: [required('Password'), minLength('Password', 8)]
    });
    if (!result.ok) {
      applyErrors({ email: emailField, password: passwordField }, result.errors);
      return;
    }
    submit.disabled = true;
    try {
      const user = await authApi.login({
        email: String(values.email),
        password: String(values.password)
      });
      if ('queued' in user) {
        toastError('Login cannot be queued offline.');
        return;
      }
      setUser(user);
      toastSuccess('Logged in');
      ctx.navigate('/');
    } catch (error) {
      toastError(error instanceof Error ? error.message : 'Login failed');
    } finally {
      submit.disabled = false;
    }
  });

  card.append(form);
  wrap.append(card);
  wrap.append(createElement('p', { className: 'muted' }, createElement('a', { href: '/register', dataset: { link: '1' } }, 'Create an account')));
  return wrap;
}
