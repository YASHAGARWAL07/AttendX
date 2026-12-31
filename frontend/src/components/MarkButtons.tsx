import { Ban, Check, X } from 'lucide-react';
import { useState } from 'react';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { useAction } from '../hooks/useAction';
import { api } from '../services/api';
import type { AttendanceRecord, Mark } from '../types';
import { formatDate, today } from '../utils/date';
import ConfirmModal from './ConfirmModal';

interface Props {
  subjectId: number;
  date: string;
  slot: number;
  record?: AttendanceRecord;
  label: string;
}

const OPTIONS: { status: Mark; label: string; Icon: typeof Check }[] = [
  { status: 'present', label: 'Present', Icon: Check },
  { status: 'absent', label: 'Absent', Icon: X },
  { status: 'cancelled', label: 'Cancelled', Icon: Ban },
];

/** Present / Absent / Cancelled toggle: creates the record the first time, confirms before correcting it afterwards. */
export default function MarkButtons({ subjectId, date, slot, record, label }: Props) {
  const { reload } = useData();
  const { busy, run } = useAction();
  const notify = useToast();
  const [pendingStatus, setPendingStatus] = useState<Mark | null>(null);

  const commitMark = async (status: Mark) => {
    const previous = record;
    let createdId: number | null = null;
    const ok = await run(async () => {
      if (previous) {
        await api.patch(`/attendance/${previous.id}`, { status });
      } else {
        const created = await api.post<AttendanceRecord>('/attendance', { subjectId, date, slot, status });
        createdId = created.id;
      }
      await reload();
    });
    if (ok) {
      const msg = status === 'cancelled' ? 'Marked cancelled (excluded from totals)' : `Marked ${status}`;
      notify(msg, 'success', {
        label: 'Undo',
        onClick: async () => {
          try {
            if (previous) {
              await api.patch(`/attendance/${previous.id}`, { status: previous.status });
            } else if (createdId !== null) {
              await api.delete(`/attendance/${createdId}`);
            }
            await reload();
            notify('Change undone');
          } catch (e) {
            notify((e as Error).message, 'error');
          }
        },
      });
    }
    return ok;
  };

  const handleClick = (status: Mark) => {
    if (date > today()) {
      notify("You can't mark attendance in advance for a future date.", 'error');
      return;
    }
    if (record && record.status !== status) {
      setPendingStatus(status);
      return;
    }
    commitMark(status);
  };

  return (
    <>
      <div className="mark" role="group" aria-label={`Attendance for ${label}`}>
        {OPTIONS.map(({ status, label: text, Icon }) => (
          <button
            key={status}
            type="button"
            className={`mark-button ${status}`}
            aria-pressed={record?.status === status}
            disabled={busy || record?.status === status}
            onClick={() => handleClick(status)}
            title={status === 'cancelled' ? 'Cancelled class or holiday (does not affect attendance %)' : undefined}
          >
            <Icon size={15} />
            {text}
          </button>
        ))}
      </div>
      {pendingStatus && record && (
        <ConfirmModal
          title="Change previous attendance?"
          message={`Change ${label} on ${formatDate(date)} from "${record.status}" to "${pendingStatus}"?`}
          confirmLabel="Confirm change"
          tone="primary"
          busy={busy}
          onConfirm={async () => {
            const ok = await commitMark(pendingStatus);
            if (ok) setPendingStatus(null);
          }}
          onClose={() => setPendingStatus(null)}
        />
      )}
    </>
  );
}
