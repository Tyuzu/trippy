import { authApi, usersApi } from '../api';
import { createElement } from '../dom';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { field } from '../components/Field';
import { email, minLength, required, validate } from '../validation';
import { clearErrors, applyErrors, valuesOf } from './form-utils';
import { pageHeader, emptyState } from './shared';
import { setUser } from '../store';
import { toastError, toastSuccess } from '../components/Toast';
import type { PageContext } from '../types';

export async function renderProfile(ctx: PageContext): Promise<HTMLElement> {
  const user = ctx.state.auth.user;
  const wrap = createElement('div', { className: 'stack' });
  wrap.append(pageHeader('Profile', 'Manage the signed-in account.'));

  if (!user) {
    wrap.append(emptyState('Unauthorized', 'Login is required to access profile.', createElement('a', { href: '/login', dataset: { link: '1' }, className: 'nav-button nav-button-primary' }, 'Login')));
    return wrap;
  }

  const card = Card('Profile details');
  const form = createElement('form', { className: 'form-grid' });
  const nameField = field({ label: 'Name', name: 'name', required: true, value: user.name });
  const emailField = field({ label: 'Email', name: 'email', kind: 'email', required: true, value: user.email });
  const roleField = field({ label: 'Role', name: 'role', value: user.role, kind: 'select', options: [{ label: 'customer', value: 'customer' }, { label: 'farmer', value: 'farmer' }, { label: 'admin', value: 'admin' }] });
  roleField.control.disabled = true;
  const submit = Button({ label: 'Save changes', type: 'submit' });
  const deleteBtn = Button({ variant: 'danger', label: 'Delete account', type: 'button' });

  form.append(nameField.root, emailField.root, roleField.root, createElement('div', { className: 'button-row' }, submit, deleteBtn));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearErrors({ name: nameField, email: emailField });
    const values = valuesOf({ name: nameField, email: emailField });
    const result = validate(values, {
      name: [required('Name'), minLength('Name', 2)],
      email: [required('Email'), email('Email')]
    });
    if (!result.ok) {
      applyErrors({ name: nameField, email: emailField }, result.errors);
      return;
    }
    submit.disabled = true;
    try {
      const response = await usersApi.updateMe({ name: String(values.name), email: String(values.email) });
      if ('queued' in response) {
        toastSuccess('Profile update queued for sync.');
        return;
      }
      const refreshed = await authApi.me();
      if (!('queued' in refreshed)) {
        setUser(refreshed);
      }
      toastSuccess('Profile updated');
      ctx.navigate('/profile', true);
    } catch (error) {
      toastError(error instanceof Error ? error.message : 'Update failed');
    } finally {
      submit.disabled = false;
    }
  });

  deleteBtn.addEventListener('click', async () => {
    if (!confirm('Delete this account? This cannot be undone.')) {
      return;
    }
    try {
      const response = await usersApi.deleteMe();
      if ('queued' in response) {
        toastSuccess('Account deletion queued.');
        return;
      }
      setUser(null);
      await authApi.logout().catch(() => null);
      toastSuccess('Account deleted');
      ctx.navigate('/');
    } catch (error) {
      toastError(error instanceof Error ? error.message : 'Deletion failed');
    }
  });

  card.append(form);
  wrap.append(card);

  const roleCard = Card('Session');
  roleCard.append(
    createElement('p', {}, `Signed in as ${user.name}`),
    createElement('p', { className: 'muted' }, user.email),
    createElement('p', { className: 'muted' }, `Role: ${user.role}`)
  );
  wrap.append(roleCard);

  const reviewsLink = createElement('a', { href: '/reviews', dataset: { link: '1' }, className: 'nav-button' }, 'My reviews');
  wrap.append(createElement('div', { className: 'button-row' }, reviewsLink));

  return wrap;
}
