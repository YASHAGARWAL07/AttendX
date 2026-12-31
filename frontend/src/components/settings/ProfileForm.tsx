import { useState, type FormEvent } from 'react';
import { useAuth } from '../../context/AuthContext';
import { CURAJ_SCHOOLS } from '../../data/curajSchools';
import { useAction } from '../../hooks/useAction';
import { api } from '../../services/api';
import type { User } from '../../types';
import { Field } from '../Field';

export default function ProfileForm() {
  const { user, setUser } = useAuth();
  const { busy, error, run } = useAction();
  const [name, setName] = useState(user!.name);
  const [department, setDepartment] = useState(user!.department ?? '');

  function save(event: FormEvent) {
    event.preventDefault();
    run(async () => {
      const data = await api.patch<{ user: User }>('/profile', {
        name,
        department,
      });
      setUser(data.user);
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
      <Field label="Department">
        <select value={department} onChange={(e) => setDepartment(e.target.value)} required={Boolean(user?.enrollment)}>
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
      <Field label="Email" hint="Locked to your verified account for security">
        <input type="email" value={user!.email} disabled readOnly />
      </Field>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="button primary" disabled={busy}>Save profile</button>
    </form>
  );
}
