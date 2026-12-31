import { Link } from 'react-router-dom';
import { useData } from '../context/DataContext';
import { useAction } from '../hooks/useAction';
import { api } from '../services/api';
import type { Mark } from '../types';
import { today } from '../utils/date';
import { scheduleFor } from '../utils/insights';
import MarkButtons from './MarkButtons';

/** Timetabled classes for a date, each with quick marking and whole-day actions. */
export default function DaySchedule({ date }: { date: string }) {
  const { subjects, timetable, records, semester, reload } = useData();
  const { busy, run } = useAction();
  const classes = scheduleFor(date, timetable, records);
  const { startDate, endDate } = semester;
  const open = date <= today() && !(startDate && date < startDate) && !(endDate && date > endDate);
  const unmarked = classes.filter((c) => !c.record);

  function markAll(status: Mark) {
    if (!unmarked.length) return;
    run(async () => {
      for (const { entry, slot } of unmarked) {
        await api.post('/attendance', { subjectId: entry.subjectId, date, slot, status });
      }
      await reload();
    }, status === 'cancelled' ? `Marked ${unmarked.length} class${unmarked.length === 1 ? '' : 'es'} as cancelled` : `Marked ${unmarked.length} class${unmarked.length === 1 ? '' : 'es'} present`);
  }

  if (!classes.length) {
    return (
      <p className="muted">
        No classes timetabled. <Link to="/timetable">Edit timetable</Link>
      </p>
    );
  }

  return (
    <>
      {open && unmarked.length > 1 && (
        <div className="actions day-bulk-actions">
          <button type="button" className="link" disabled={busy} onClick={() => markAll('present')}>
            Mark all present
          </button>
          <span className="muted">·</span>
          <button type="button" className="link" disabled={busy} onClick={() => markAll('cancelled')}>
            Mark holiday / cancelled
          </button>
        </div>
      )}
      <ul className="list">
        {classes.map(({ entry, slot, record }) => {
          const name = subjects.find((s) => s.id === entry.subjectId)?.name ?? '';
          return (
            <li key={entry.id}>
              <div>
                <strong>{name}</strong>
                <small className="muted">
                  {entry.startTime}–{entry.endTime}
                  {entry.room && ` · ${entry.room}`}
                </small>
              </div>
              {open && (
                <MarkButtons subjectId={entry.subjectId} date={date} slot={slot} record={record} label={name} />
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
