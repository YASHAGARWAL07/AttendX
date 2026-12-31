import { useState, type FormEvent } from 'react';
import { useAuth } from '../../context/AuthContext';
import { CURAJ_SCHOOLS } from '../../data/curajSchools';
import { useAction } from '../../hooks/useAction';
import { api } from '../../services/api';
import type { User } from '../../types';
import { Field, PasswordInput } from '../Field';

export default function ProfileForm() {
  const { user, setUser } = useAuth();
  const { busy, error, run } = useAction();
  const [name, setName] = useState(user!.name);
  const [email, setEmail] = useState(user!.email);
  const [department, setDepartment] = useState(user!.department ?? '');
  const [currentPassword, setPassword] = useState('');
  const emailChanged = email.trim().toLowerCase() !== user!.email;

  function save(event: FormEvent) {
    event.preventDefault();
    run(async () => {
      const data = await api.patch<{ user: User }>('/profile', {
        name,
        email,
        department,
        currentPassword,
      });
      setUser(data.user);
      setPassword('');
    }, 'Profile saved');
  }

  return (
    <form className="card form" onSubmit={save}>
      <h2>Profile</h2>
      {user?.enrollment && (
        <Field label="CURAJ enrollment number" hint="Linked university identity">
          <input value={user.enrollment} disabled readOnly />
        </Field>
      )}
      <Field label="Name">
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required />
      </Field>
      <Field label="Department (optional)">
        <select value={department} onChange={(e) => setDepartment(e.target.value)}>
          <option value="">Select your department</option>
          {CURAJ_SCHOOLS.map(({ school, departments }) => (
            <optgroup key={school} label={school}>
              {departments.map((dept) => (
                <option key={dept} value={dept}>{dept}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </Field>
      <Field label="Email">
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </Field>
      {emailChanged && (
        <Field label="Current password" hint="Needed to change your email">
          <PasswordInput value={currentPassword} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </Field>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="button primary" disabled={busy}>Save profile</button>
    </form>
  );
}
