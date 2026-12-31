import { CalendarDays, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { REFERENCE_HOLIDAYS, type CalendarEvent, type EventCategory } from '../data/academicCalendar';
import { useData } from '../context/DataContext';
import { useAction } from '../hooks/useAction';
import { api } from '../services/api';
import { formatDate, today } from '../utils/date';
import { scheduleFor } from '../utils/insights';
import { Field } from './Field';

const STORAGE_KEY = 'attendx_academic_events';

function loadCustomEvents(): CalendarEvent[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CalendarEvent[]) : [];
  } catch {
    return [];
  }
}

function saveCustomEvents(events: CalendarEvent[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
  } catch {
    // ignore storage errors
  }
}

export default function AcademicEventsCard({ onSelectDate }: { onSelectDate: (date: string) => void }) {
  const { semester, timetable, records, reload } = useData();
  const { busy, run } = useAction();
  const [filter, setFilter] = useState<'all' | EventCategory>('all');
  const [showPast, setShowPast] = useState(false);
  const [customEvents, setCustomEvents] = useState<CalendarEvent[]>(loadCustomEvents);
  const [serverHolidays, setServerHolidays] = useState<CalendarEvent[]>([]);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<CalendarEvent>({ date: today(), title: '', category: 'exam' });

  useEffect(() => {
    api
      .get<{ holidays: CalendarEvent[] }>('/info/holidays')
      .then((res) => {
        if (res.holidays.length > 0) setServerHolidays(res.holidays);
      })
      .catch(() => {
        // fallback to built-in REFERENCE_HOLIDAYS
      });
  }, []);

  const semesterEvents: CalendarEvent[] = [
    ...(semester.startDate ? [{ date: semester.startDate, title: `${semester.name} begins`, category: 'academic' as const }] : []),
    ...(semester.endDate ? [{ date: semester.endDate, title: `${semester.name} ends`, category: 'academic' as const }] : []),
  ];

  const holidaySource = serverHolidays.length > 0 ? serverHolidays : REFERENCE_HOLIDAYS;
  const allEvents = [...semesterEvents, ...customEvents, ...holidaySource]
    .filter((e) => filter === 'all' || e.category === filter)
    .filter((e) => showPast || e.date >= today())
    .sort((a, b) => a.date.localeCompare(b.date));

  function addEvent(event: FormEvent) {
    event.preventDefault();
    if (!draft.title.trim()) return;
    const next = [...customEvents, { ...draft, title: draft.title.trim() }];
    setCustomEvents(next);
    saveCustomEvents(next);
    setDraft({ date: today(), title: '', category: 'exam' });
    setAdding(false);
  }

  function removeCustom(target: CalendarEvent) {
    const next = customEvents.filter((e) => !(e.date === target.date && e.title === target.title));
    setCustomEvents(next);
    saveCustomEvents(next);
  }

  function markDayHoliday(date: string) {
    const unmarked = scheduleFor(date, timetable, records).filter((item) => !item.record);
    if (!unmarked.length) return;
    run(async () => {
      for (const { entry, slot } of unmarked) {
        await api.post('/attendance', { subjectId: entry.subjectId, date, slot, status: 'cancelled' });
      }
      await reload();
    }, `Marked ${unmarked.length} class${unmarked.length === 1 ? '' : 'es'} as cancelled`);
  }

  return (
    <section className="card">
      <div className="section-head">
        <div>
          <h2><CalendarDays size={18} style={{ verticalAlign: '-3px', marginRight: 6 }} />Academic & Holidays Calendar</h2>
          <small className="muted">Reference holidays + your semester dates & custom exam milestones (verify official dates on curaj.ac.in).</small>
        </div>
        <button className="button" type="button" onClick={() => setAdding(!adding)}>
          <Plus size={15} /> Add date
        </button>
      </div>

      {adding && (
        <form className="row" onSubmit={addEvent} style={{ marginBottom: '1rem', alignItems: 'end' }}>
          <Field label="Date">
            <input type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} required />
          </Field>
          <Field label="Title">
            <input value={draft.title} maxLength={80} placeholder="e.g. CIA-I / Mid-Sem Exam" onChange={(e) => setDraft({ ...draft, title: e.target.value })} required />
          </Field>
          <Field label="Type">
            <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as EventCategory })}>
              <option value="exam">Exam / CIA</option>
              <option value="academic">Academic</option>
              <option value="holiday">Holiday</option>
            </select>
          </Field>
          <button className="button primary" type="submit">Save</button>
        </form>
      )}

      <div className="actions" style={{ marginBottom: '0.75rem' }}>
        {(['all', 'holiday', 'academic', 'exam'] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            className={`button ${filter === cat ? 'primary' : ''}`}
            onClick={() => setFilter(cat)}
          >
            {cat === 'all' ? 'All' : cat === 'holiday' ? 'Holidays' : cat === 'academic' ? 'Academic' : 'Exams'}
          </button>
        ))}
        <button type="button" className="link" onClick={() => setShowPast(!showPast)}>
          {showPast ? 'Hide past' : 'Show past'}
        </button>
      </div>

      {allEvents.length ? (
        <ul className="list">
          {allEvents.slice(0, 12).map((ev) => {
            const isCustom = customEvents.some((c) => c.date === ev.date && c.title === ev.title);
            const canMarkHoliday =
              ev.category === 'holiday' &&
              ev.date <= today() &&
              scheduleFor(ev.date, timetable, records).some((i) => !i.record);
            return (
              <li key={`${ev.date}-${ev.title}`}>
                <div>
                  <strong>
                    <button type="button" className="link" onClick={() => onSelectDate(ev.date)}>
                      {ev.title}
                    </button>
                  </strong>
                  <small className="muted">{formatDate(ev.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</small>
                </div>
                <span className={`badge ${ev.category === 'holiday' ? 'cancelled' : ev.category === 'exam' ? 'limit' : 'safe'}`}>
                  {ev.category === 'holiday' ? 'Holiday' : ev.category === 'exam' ? 'Exam' : 'Academic'}
                </span>
                {canMarkHoliday && (
                  <button className="link" type="button" disabled={busy} onClick={() => markDayHoliday(ev.date)}>
                    Mark cancelled
                  </button>
                )}
                {isCustom && (
                  <button className="icon-button" type="button" onClick={() => removeCustom(ev)} aria-label={`Remove ${ev.title}`}>
                    <Trash2 size={15} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="muted">No matching dates found.</p>
      )}
    </section>
  );
}
