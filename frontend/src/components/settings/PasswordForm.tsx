import { useState, type FormEvent } from 'react';
import { useAction } from '../../hooks/useAction';
import { api } from '../../services/api';
import { Field, PasswordInput } from '../Field';

const EMPTY = { currentPassword: '', newPassword: '', confirm: '' };

export default function PasswordForm() {
  const { busy, error, run } = useAction();
  const [form, setForm] = useState(EMPTY);
  const [mismatch, setMismatch] = useState(false);

  function save(event: FormEvent) {
    event.preventDefault();
    if (form.newPassword !== form.confirm) return setMismatch(true);
    setMismatch(false);
    run(async () => {
      await api.put('/profile/password', {
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      setForm(EMPTY);
    }, 'Password changed. Other devices have been signed out.');
  }

  return (
    <form className="card form" onSubmit={save}>
      <h2>Password</h2>
      <Field label="Current password">
        <PasswordInput value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} autoComplete="current-password" required />
      </Field>
      <Field label="New password" hint="At least 8 characters">
        <PasswordInput
          value={form.newPassword}
          onChange={(e) => {
            setForm({ ...form, newPassword: e.target.value });
            setMismatch(false);
          }}
          autoComplete="new-password"
          minLength={8}
          required
        />
      </Field>
      <Field label="Confirm new password">
        <PasswordInput
          value={form.confirm}
          onChange={(e) => {
            setForm({ ...form, confirm: e.target.value });
            setMismatch(false);
          }}
          autoComplete="new-password"
          required
        />
      </Field>
      {(mismatch || error) && (
        <p className="error" role="alert">{mismatch ? 'The new passwords do not match' : error}</p>
      )}
      <button className="button primary" disabled={busy}>Change password</button>
    </form>
  );
}
