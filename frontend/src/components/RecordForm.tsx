import { useState, type FormEvent } from 'react';
import { useData } from '../context/DataContext';
import { useAction } from '../hooks/useAction';
import { api } from '../services/api';
import type { AttendanceRecord, Mark } from '../types';
import { today } from '../utils/date';
import { Field } from './Field';
import Modal from './Modal';

export default function RecordForm({ record, onClose }: { record: AttendanceRecord; onClose: () => void }) {
  const { semester, reload } = useData();
  const { busy, error, run } = useAction();
  const [date, setDate] = useState(record.date);
  const [slot, setSlot] = useState(record.slot);
  const [status, setStatus] = useState<Mark>(record.status);

  async function save(event: FormEvent) {
    event.preventDefault();
    const saved = await run(async () => {
      // Only send the date if it changed, so old records stay correctable.
      const body = { slot, status, ...(date !== record.date && { date }) };
      await api.patch(`/attendance/${record.id}`, body);
      await reload();
    }, 'Attendance corrected');
    if (saved) onClose();
  }

  return (
    <Modal title="Correct attendance" onClose={onClose}>
      <form onSubmit={save} className="form">
        <Field label="Date">
          <input
            type="date"
            value={date}
            min={semester.startDate ?? undefined}
            max={semester.endDate && semester.endDate < today() ? semester.endDate : today()}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </Field>
        <div className="row">
          <Field label="Class of the day">
            <input type="number" min={1} max={12} value={slot} onChange={(e) => setSlot(Number(e.target.value))} required />
          </Field>
          <Field label="Status">
            <select value={status} onChange={(e) => setStatus(e.target.value as Mark)}>
              <option value="present">Present</option>
              <option value="absent">Absent</option>
              <option value="cancelled">Cancelled / Holiday</option>
            </select>
          </Field>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button primary" disabled={busy}>Save correction</button>
      </form>
    </Modal>
  );
}
