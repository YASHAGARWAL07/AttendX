import { useState, type FormEvent } from 'react';
import { useData } from '../context/DataContext';
import { useAction } from '../hooks/useAction';
import { api } from '../services/api';
import type { AttendanceRecord, Mark } from '../types';
import { formatDate, today } from '../utils/date';
import ConfirmModal from './ConfirmModal';
import { Field } from './Field';
import Modal from './Modal';

export default function RecordForm({ record, onClose }: { record: AttendanceRecord; onClose: () => void }) {
  const { semester, reload } = useData();
  const { busy, error, run } = useAction();
  const [date, setDate] = useState(record.date);
  const [slot, setSlot] = useState(record.slot);
  const [status, setStatus] = useState<Mark>(record.status);
  const [validationError, setValidationError] = useState('');
  const [confirming, setConfirming] = useState(false);

  const unchanged = date === record.date && slot === record.slot && status === record.status;

  async function commitSave() {
    const saved = await run(async () => {
      // Only send the date if it changed, so old records stay correctable.
      const body = { slot, status, ...(date !== record.date && { date }) };
      await api.patch(`/attendance/${record.id}`, body);
      await reload();
    }, 'Attendance corrected');
    if (saved) {
      setConfirming(false);
      onClose();
    }
  }

  function save(event: FormEvent) {
    event.preventDefault();
    setValidationError('');
    if (date !== record.date && date > today()) {
      setValidationError("You can't move attendance to a future date.");
      return;
    }
    if (unchanged) {
      setValidationError('No changes made. Update the date, class slot, or status before saving.');
      return;
    }
    setConfirming(true);
  }

  const displayError = validationError || error;

  return (
    <>
      <Modal title="Correct attendance" onClose={onClose}>
        <form onSubmit={save} className="form">
          <Field label="Date">
            <input
              type="date"
              value={date}
              min={semester.startDate ?? undefined}
              max={semester.endDate && semester.endDate < today() ? semester.endDate : today()}
              onChange={(e) => { setDate(e.target.value); setValidationError(''); }}
              required
            />
          </Field>
          <div className="row">
            <Field label="Class of the day">
              <input type="number" min={1} max={12} value={slot} onChange={(e) => { setSlot(Number(e.target.value)); setValidationError(''); }} required />
            </Field>
            <Field label="Status">
              <select value={status} onChange={(e) => { setStatus(e.target.value as Mark); setValidationError(''); }}>
                <option value="present">Present</option>
                <option value="absent">Absent</option>
                <option value="cancelled">Cancelled / Holiday</option>
              </select>
            </Field>
          </div>
          {displayError && <p className="error" role="alert">{displayError}</p>}
          <button className="button primary" disabled={busy}>Save correction</button>
        </form>
      </Modal>
      {confirming && (
        <ConfirmModal
          title="Confirm attendance change?"
          message={`Update record from ${formatDate(record.date)} (class ${record.slot}, "${record.status}") to ${formatDate(date)} (class ${slot}, "${status}")?`}
          confirmLabel="Confirm change"
          tone="primary"
          busy={busy}
          onConfirm={commitSave}
          onClose={() => setConfirming(false)}
        />
      )}
    </>
  );
}
