import { useState, type FormEvent } from 'react';
import { useData } from '../context/DataContext';
import { useAction } from '../hooks/useAction';
import { api } from '../services/api';
import type { Subject } from '../types';
import { Field } from './Field';
import Modal from './Modal';

export default function SubjectForm({ subject, onClose }: { subject?: Subject; onClose: () => void }) {
  const { reload } = useData();
  const { busy, error, run } = useAction();
  const [form, setForm] = useState({
    name: subject?.name ?? '',
    code: subject?.code ?? '',
    teacher: subject?.teacher ?? '',
    priorAttended: String(subject?.priorAttended ?? 0),
    priorConducted: String(subject?.priorConducted ?? 0),
  });

  const bind = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value }),
  });

  async function save(event: FormEvent) {
    event.preventDefault();
    const body = {
      name: form.name,
      code: form.code,
      teacher: form.teacher,
      priorAttended: Number(form.priorAttended),
      priorConducted: Number(form.priorConducted),
    };
    const saved = await run(async () => {
      await (subject ? api.patch(`/subjects/${subject.id}`, body) : api.post('/subjects', body));
      await reload();
    }, subject ? 'Subject updated' : 'Subject added');
    if (saved) onClose();
  }

  return (
    <Modal title={subject ? 'Edit subject' : 'Add subject'} onClose={onClose}>
      <form onSubmit={save} className="form">
        <Field label="Subject name">
          <input {...bind('name')} required maxLength={80} autoFocus />
        </Field>
        <div className="row">
          <Field label="Code (optional)">
            <input {...bind('code')} maxLength={20} />
          </Field>
          <Field label="Teacher (optional)">
            <input {...bind('teacher')} maxLength={60} />
          </Field>
        </div>
        <p className="muted">Required attendance is fixed at <strong>75%</strong> for every subject.</p>
        <fieldset>
          <legend>Classes held before you started using AttendX</legend>
          <div className="row">
            <Field label="Attended">
              <input {...bind('priorAttended')} type="number" min={0} max={form.priorConducted || 0} required />
            </Field>
            <Field label="Conducted">
              <input {...bind('priorConducted')} type="number" min={0} max={1000} required />
            </Field>
          </div>
        </fieldset>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button primary" disabled={busy}>{busy ? 'Saving…' : 'Save subject'}</button>
      </form>
    </Modal>
  );
}
