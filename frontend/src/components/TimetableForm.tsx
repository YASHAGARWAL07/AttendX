import { useState, type FormEvent } from 'react';
import { useData } from '../context/DataContext';
import { useAction } from '../hooks/useAction';
import { api } from '../services/api';
import type { TimetableEntry } from '../types';
import { today, WEEKDAYS, weekdayOf } from '../utils/date';
import { Field } from './Field';
import Modal from './Modal';

export default function TimetableForm({ entry, onClose }: { entry: TimetableEntry | null; onClose: () => void }) {
  const { subjects, reload } = useData();
  const { busy, error, run } = useAction();
  const [form, setForm] = useState({
    subjectId: entry?.subjectId ?? subjects[0].id,
    weekday: entry?.weekday ?? weekdayOf(today()),
    startTime: entry?.startTime ?? '09:00',
    endTime: entry?.endTime ?? '10:00',
    room: entry?.room ?? '',
  });
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch });

  async function save(event: FormEvent) {
    event.preventDefault();
    const saved = await run(async () => {
      await (entry ? api.patch(`/timetable/${entry.id}`, form) : api.post('/timetable', form));
      await reload();
    }, 'Timetable saved');
    if (saved) onClose();
  }

  return (
    <Modal title={entry ? 'Edit class' : 'Add class'} onClose={onClose}>
      <form onSubmit={save} className="form">
        <Field label="Subject">
          <select value={form.subjectId} onChange={(e) => set({ subjectId: Number(e.target.value) })}>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Day">
          <select value={form.weekday} onChange={(e) => set({ weekday: Number(e.target.value) })}>
            {WEEKDAYS.map((day, i) => <option key={day} value={i + 1}>{day}</option>)}
          </select>
        </Field>
        <div className="row">
          <Field label="Starts">
            <input type="time" value={form.startTime} onChange={(e) => set({ startTime: e.target.value })} required />
          </Field>
          <Field label="Ends">
            <input type="time" value={form.endTime} onChange={(e) => set({ endTime: e.target.value })} required />
          </Field>
        </div>
        <Field label="Room (optional)">
          <input value={form.room} maxLength={30} onChange={(e) => set({ room: e.target.value })} />
        </Field>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button primary" disabled={busy}>Save class</button>
      </form>
    </Modal>
  );
}
