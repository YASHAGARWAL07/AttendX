import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import ConfirmModal from '../components/ConfirmModal';
import DaySchedule from '../components/DaySchedule';
import PageHeader from '../components/PageHeader';
import { EmptyState } from '../components/States';
import TimetableForm from '../components/TimetableForm';
import { useData } from '../context/DataContext';
import { useAction } from '../hooks/useAction';
import { api } from '../services/api';
import type { TimetableEntry } from '../types';
import { today, WEEKDAYS } from '../utils/date';

export default function TimetablePage() {
  const { subjects, timetable, reload } = useData();
  const { busy, run } = useAction();
  // undefined = closed, null = new class
  const [editing, setEditing] = useState<TimetableEntry | null>();
  const [pendingDelete, setPendingDelete] = useState<TimetableEntry>();

  if (!subjects.length) {
    return (
      <EmptyState title="Add a subject first">
        <Link to="/subjects">Go to My Subjects</Link>
      </EmptyState>
    );
  }

  const nameOf = (id: number) => subjects.find((s) => s.id === id)?.name ?? '';

  async function confirmRemove() {
    if (!pendingDelete) return;
    const ok = await run(async () => {
      await api.delete(`/timetable/${pendingDelete.id}`);
      await reload();
    }, 'Class removed');
    if (ok) setPendingDelete(undefined);
  }

  return (
    <>
      <PageHeader title="Timetable" subtitle="Your week, plus one-tap marking for today.">
        <button className="button primary" onClick={() => setEditing(null)}>
          <Plus size={16} /> Add class
        </button>
      </PageHeader>

      <section className="card">
        <h2>Today's schedule</h2>
        <DaySchedule date={today()} />
      </section>

      <div className="week">
        {WEEKDAYS.map((day, index) => {
          const classes = timetable.filter((e) => e.weekday === index + 1);
          if (index === 6 && !classes.length) return null;
          return (
            <section key={day} className="card">
              <h3>{day}</h3>
              {!classes.length && <p className="muted">No classes</p>}
              {classes.map((entry) => (
                <div key={entry.id} className="class-block">
                  <strong>{nameOf(entry.subjectId)}</strong>
                  <small className="muted">
                    {entry.startTime}–{entry.endTime}
                    {entry.room && ` · ${entry.room}`}
                  </small>
                  <div className="actions">
                    <button className="icon-button" onClick={() => setEditing(entry)} aria-label={`Edit ${nameOf(entry.subjectId)} on ${day}`}>
                      <Pencil size={14} />
                    </button>
                    <button className="icon-button" disabled={busy} onClick={() => setPendingDelete(entry)} aria-label={`Remove ${nameOf(entry.subjectId)} on ${day}`}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </section>
          );
        })}
      </div>
      {editing !== undefined && <TimetableForm entry={editing} onClose={() => setEditing(undefined)} />}
      {pendingDelete && (
        <ConfirmModal
          title="Remove class?"
          message={`Remove ${nameOf(pendingDelete.subjectId)} (${pendingDelete.startTime}–${pendingDelete.endTime}) from your timetable? Attendance history is kept.`}
          confirmLabel="Remove"
          busy={busy}
          onConfirm={confirmRemove}
          onClose={() => setPendingDelete(undefined)}
        />
      )}
    </>
  );
}
