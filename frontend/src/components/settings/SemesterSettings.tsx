import { useState, type FormEvent } from 'react';
import { REQUIRED_THRESHOLD } from '../../../../shared/attendance';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useAction } from '../../hooks/useAction';
import { api } from '../../services/api';
import type { Semester } from '../../types';
import { resolveSemesterLabel } from '../../utils/semesterLabel';
import ConfirmModal from '../ConfirmModal';
import { Field } from '../Field';

function SemesterForm({ semester }: { semester: Semester }) {
  const { user } = useAuth();
  const { reload } = useData();
  const { busy, error, run } = useAction();
  const initial = resolveSemesterLabel(semester.name, user?.enrollment);
  const [form, setForm] = useState({
    name: initial.name,
    startDate: semester.startDate ?? '',
    endDate: semester.endDate ?? '',
  });
  const bind = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value }),
  });

  function save(event: FormEvent) {
    event.preventDefault();
    run(async () => {
      await api.patch(`/semesters/${semester.id}`, {
        name: form.name,
        startDate: form.startDate || null,
        endDate: form.endDate || null,
      });
      await reload();
    }, 'Semester saved');
  }

  return (
    <form className="form" onSubmit={save}>
      <Field
        label="Semester name"
        hint={initial.autoFilled ? 'Auto-filled from your account details — click Save semester to confirm' : undefined}
      >
        <input {...bind('name')} maxLength={60} required />
      </Field>
      <div className="row">
        <Field label="Starts (optional)">
          <input type="date" {...bind('startDate')} />
        </Field>
        <Field label="Ends (optional)">
          <input type="date" {...bind('endDate')} min={form.startDate} />
        </Field>
      </div>
      <p className="muted">
        Minimum attendance requirement: <strong>{REQUIRED_THRESHOLD}% per subject</strong> (fixed for all CURAJ students).
      </p>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="button primary" disabled={busy}>Save semester</button>
    </form>
  );
}

export default function SemesterSettings() {
  const { semesters, semester, reload } = useData();
  const { busy, run } = useAction();
  const [name, setName] = useState('');
  const [pendingDelete, setPendingDelete] = useState<Semester>();

  const change = (action: () => Promise<unknown>, message: string) =>
    run(async () => {
      await action();
      await reload();
    }, message);

  function add(event: FormEvent) {
    event.preventDefault();
    change(async () => {
      const body = { name, startDate: null, endDate: null };
      const created = await api.post<Semester>('/semesters', body);
      await api.post(`/semesters/${created.id}/activate`);
      setName('');
    }, 'New semester started');
  }

  return (
    <section className="card">
      <h2>Semester</h2>
      {/* key resets the form when the active semester changes */}
      <SemesterForm key={semester.id} semester={semester} />

      {semesters.length > 1 && (
        <>
          <h3>Other semesters</h3>
          <ul className="list">
            {semesters.filter((s) => !s.isActive).map((s) => (
              <li key={s.id}>
                <strong>{s.name}</strong>
                <div className="actions">
                  <button className="link" disabled={busy} onClick={() => change(() => api.post(`/semesters/${s.id}/activate`), `Switched to ${s.name}`)}>
                    Switch
                  </button>
                  <button
                    className="link danger"
                    disabled={busy}
                    onClick={() => setPendingDelete(s)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <form className="inline-form" onSubmit={add}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New semester name" aria-label="New semester name" maxLength={60} required />
        <button className="button" disabled={busy}>Start new semester</button>
      </form>
      {pendingDelete && (
        <ConfirmModal
          title="Delete semester?"
          message={`Delete "${pendingDelete.name}" and all subjects, timetable entries, and attendance records inside it?`}
          busy={busy}
          onConfirm={async () => {
            const ok = await change(() => api.delete(`/semesters/${pendingDelete.id}`), 'Semester deleted');
            if (ok) setPendingDelete(undefined);
          }}
          onClose={() => setPendingDelete(undefined)}
        />
      )}
    </section>
  );
}
