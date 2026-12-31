import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Field } from '../components/Field';
import MarkButtons from '../components/MarkButtons';
import PageHeader from '../components/PageHeader';
import RecordList from '../components/RecordList';
import { EmptyState } from '../components/States';
import { useData } from '../context/DataContext';
import { ordinal, today } from '../utils/date';

export default function TrackerPage() {
  const { subjects, records, semester } = useData();
  const [date, setDate] = useState(today());
  const [subjectId, setSubjectId] = useState(0);
  const [slot, setSlot] = useState(1);
  const [filter, setFilter] = useState(0);
  const [limit, setLimit] = useState(20);

  const isFuture = date > today();
  const subject = subjects.find((s) => s.id === subjectId) ?? subjects[0];
  const record = records.find((r) => r.subjectId === subject?.id && r.date === date && r.slot === slot);
  const history = filter ? records.filter((r) => r.subjectId === filter) : records;

  if (!subject) {
    return (
      <EmptyState title="Add a subject first">
        <Link to="/subjects">Go to My Subjects</Link>
      </EmptyState>
    );
  }

  return (
    <>
      <PageHeader title="Attendance Tracker" subtitle="Mark a class, or correct one you've already marked." />

      <section className="card">
        <h2>Mark attendance</h2>
        <div className="row">
          <Field label="Subject">
            <select value={subject.id} onChange={(e) => setSubjectId(Number(e.target.value))}>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <Field label="Date">
            <input
              type="date"
              value={date}
              min={semester.startDate ?? undefined}
              max={semester.endDate && semester.endDate < today() ? semester.endDate : today()}
              onChange={(e) => e.target.value && setDate(e.target.value)}
            />
          </Field>
          <Field label="Class of the day">
            <select value={slot} onChange={(e) => setSlot(Number(e.target.value))}>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>{ordinal(n)}</option>
              ))}
            </select>
          </Field>
        </div>
        {isFuture ? (
          <p className="error" role="alert">You can&apos;t mark attendance in advance for a future date.</p>
        ) : (
          <MarkButtons subjectId={subject.id} date={date} slot={slot} record={record} label={subject.name} />
        )}
        {!isFuture && record && <p className="muted">Already marked {record.status}. Choose the other button to correct it.</p>}
      </section>

      <section className="card">
        <div className="section-head">
          <h2>History</h2>
          <select value={filter} onChange={(e) => setFilter(Number(e.target.value))} aria-label="Filter by subject">
            <option value={0}>All subjects</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <RecordList records={history.slice(0, limit)} />
        {history.length > limit && <button className="button" onClick={() => setLimit(limit + 20)}>Show more</button>}
      </section>
    </>
  );
}
