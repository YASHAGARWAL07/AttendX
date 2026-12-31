import { Ban, Check, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import AcademicEventsCard from '../components/AcademicEventsCard';
import DaySchedule from '../components/DaySchedule';
import MonthCalendar from '../components/MonthCalendar';
import PageHeader from '../components/PageHeader';
import RecordList from '../components/RecordList';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { useAction } from '../hooks/useAction';
import { api } from '../services/api';
import type { Mark } from '../types';
import { formatDate, today } from '../utils/date';

export default function CalendarPage() {
  const { subjects, records, semester, reload } = useData();
  const { busy, run } = useAction();
  const notify = useToast();
  const [params, setParams] = useSearchParams();
  const requested = params.get('date') ?? '';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(requested) && !Number.isNaN(Date.parse(requested)) ? requested : today();
  const isFuture = date > today();
  const { startDate, endDate } = semester;
  const inSemester = !(startDate && date < startDate) && !(endDate && date > endDate);
  const canMark = !isFuture && inSemester;

  function quickMark(subjectId: number, name: string, status: Mark) {
    if (isFuture) {
      notify("You can't mark attendance in advance for future dates.", 'error');
      return;
    }
    if (!inSemester) {
      notify('This date is outside your current semester dates.', 'error');
      return;
    }
    const usedSlots = new Set(
      records.filter((r) => r.subjectId === subjectId && r.date === date).map((r) => r.slot),
    );
    let nextSlot = 1;
    while (usedSlots.has(nextSlot) && nextSlot <= 12) nextSlot += 1;
    if (nextSlot > 12) {
      notify('Maximum 12 classes per day reached for this subject.', 'error');
      return;
    }

    run(async () => {
      await api.post('/attendance', { subjectId, date, slot: nextSlot, status });
      await reload();
    }, status === 'cancelled'
      ? `${name}: marked cancelled on ${formatDate(date, { day: 'numeric', month: 'short' })}`
      : `${name}: marked ${status} on ${formatDate(date, { day: 'numeric', month: 'short' })}`);
  }

  return (
    <>
      <PageHeader
        title="Attendance Calendar"
        subtitle="Tap any date on the calendar to quickly mark or update attendance for that day."
      />
      <div className="split">
        <section className="card big-calendar">
          <MonthCalendar records={records} selected={date} onSelect={(d) => setParams({ date: d }, { replace: true })} />
          <p className="muted" style={{ marginTop: '0.75rem', fontSize: '0.88rem' }}>
            Tip: Tap any past or current date to mark subjects directly. Future dates cannot be marked in advance.
          </p>
        </section>
        <section className="card">
          <h2>{formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
          <h3>Recorded</h3>
          <RecordList records={records.filter((r) => r.date === date)} showDate={false} />
          {isFuture ? (
            <p className="muted">You can&apos;t mark attendance in advance for future dates.</p>
          ) : (
            <>
              <h3>Timetable</h3>
              <DaySchedule date={date} />
              {!inSemester && (
                <p className="muted">This date is outside your current semester dates, so attendance cannot be marked here.</p>
              )}
              {subjects.length > 0 && inSemester && (
                <>
                  <h3>Quick mark any subject</h3>
                  <ul className="list">
                    {subjects.map((subject) => {
                      const count = records.filter((r) => r.subjectId === subject.id && r.date === date).length;
                      return (
                        <li key={subject.id}>
                          <div>
                            <strong>{subject.name}</strong>
                            {count > 0 && (
                              <small className="muted">
                                {count} marked on this day
                              </small>
                            )}
                          </div>
                          <div className="quick-mark-buttons" role="group" aria-label={`Mark ${subject.name} on ${date}`}>
                            <button
                              type="button"
                              className="mark-button present"
                              disabled={busy || !canMark || count >= 12}
                              onClick={() => quickMark(subject.id, subject.name, 'present')}
                              title="Mark Present"
                            >
                              <Check size={14} /> Present
                            </button>
                            <button
                              type="button"
                              className="mark-button absent"
                              disabled={busy || !canMark || count >= 12}
                              onClick={() => quickMark(subject.id, subject.name, 'absent')}
                              title="Mark Absent"
                            >
                              <X size={14} /> Absent
                            </button>
                            <button
                              type="button"
                              className="mark-button cancelled"
                              disabled={busy || !canMark || count >= 12}
                              onClick={() => quickMark(subject.id, subject.name, 'cancelled')}
                              title="Mark Cancelled / Holiday"
                            >
                              <Ban size={14} />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </>
          )}
        </section>
      </div>
      <AcademicEventsCard onSelectDate={(d) => setParams({ date: d }, { replace: true })} />
    </>
  );
}
