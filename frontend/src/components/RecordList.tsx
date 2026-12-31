import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { useAction } from '../hooks/useAction';
import { api } from '../services/api';
import type { AttendanceRecord } from '../types';
import { formatDate, ordinal } from '../utils/date';
import ConfirmModal from './ConfirmModal';
import RecordForm from './RecordForm';

/** Attendance history with correction and delete. */
export default function RecordList({ records, showDate = true }: { records: AttendanceRecord[]; showDate?: boolean }) {
  const { subjects, reload } = useData();
  const { busy, run } = useAction();
  const notify = useToast();
  const [editing, setEditing] = useState<AttendanceRecord>();
  const [pendingDelete, setPendingDelete] = useState<AttendanceRecord>();

  if (!records.length) return <p className="muted">No attendance recorded.</p>;

  async function confirmRemove() {
    if (!pendingDelete) return;
    const removed = pendingDelete;
    const ok = await run(async () => {
      await api.delete(`/attendance/${removed.id}`);
      await reload();
    });
    if (ok) {
      setPendingDelete(undefined);
      notify('Record deleted', 'success', {
        label: 'Undo',
        onClick: async () => {
          try {
            await api.post('/attendance', {
              subjectId: removed.subjectId,
              date: removed.date,
              slot: removed.slot,
              status: removed.status,
            });
            await reload();
            notify('Record restored');
          } catch (e) {
            notify((e as Error).message, 'error');
          }
        },
      });
    }
  }

  return (
    <>
      <ul className="list">
        {records.map((record) => {
          const name = subjects.find((s) => s.id === record.subjectId)?.name ?? '';
          const label = `${name}, ${formatDate(record.date)}`;
          return (
            <li key={record.id}>
              <div>
                <strong>{name}</strong>
                <small className="muted">
                  {showDate && `${formatDate(record.date)} · `}
                  {ordinal(record.slot)} class
                </small>
              </div>
              <span className={`badge ${record.status}`}>
                {record.status === 'present' ? 'Present' : record.status === 'absent' ? 'Absent' : 'Cancelled'}
              </span>
              <div className="actions">
                <button className="icon-button" onClick={() => setEditing(record)} aria-label={`Edit ${label}`}>
                  <Pencil size={16} />
                </button>
                <button className="icon-button" disabled={busy} onClick={() => setPendingDelete(record)} aria-label={`Delete ${label}`}>
                  <Trash2 size={16} />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {editing && <RecordForm record={editing} onClose={() => setEditing(undefined)} />}
      {pendingDelete && (
        <ConfirmModal
          title="Delete record?"
          message="This attendance entry will be removed and your subject percentage will update."
          busy={busy}
          onConfirm={confirmRemove}
          onClose={() => setPendingDelete(undefined)}
        />
      )}
    </>
  );
}
