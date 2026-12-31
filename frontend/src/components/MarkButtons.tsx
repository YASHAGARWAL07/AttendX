import { Ban, Check, X } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useAction } from '../hooks/useAction';
import { api } from '../services/api';
import type { AttendanceRecord, Mark } from '../types';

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

/** Present / Absent / Cancelled toggle: creates the record the first time, corrects it afterwards. */
export default function MarkButtons({ subjectId, date, slot, record, label }: Props) {
  const { reload } = useData();
  const { busy, run } = useAction();

  const mark = (status: Mark) =>
    run(async () => {
      await (record
        ? api.patch(`/attendance/${record.id}`, { status })
        : api.post('/attendance', { subjectId, date, slot, status })
      ).finally(reload);
    }, status === 'cancelled' ? 'Marked cancelled (excluded from totals)' : `Marked ${status}`);

  return (
    <div className="mark" role="group" aria-label={`Attendance for ${label}`}>
      {OPTIONS.map(({ status, label: text, Icon }) => (
        <button
          key={status}
          type="button"
          className={`mark-button ${status}`}
          aria-pressed={record?.status === status}
          disabled={busy || record?.status === status}
          onClick={() => mark(status)}
          title={status === 'cancelled' ? 'Cancelled class or holiday (does not affect attendance %)' : undefined}
        >
          <Icon size={15} />
          {text}
        </button>
      ))}
    </div>
  );
}
