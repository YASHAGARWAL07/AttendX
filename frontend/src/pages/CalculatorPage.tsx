import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatPercentage, getStats, project, REQUIRED_THRESHOLD } from '../../../shared/attendance';
import { Field } from '../components/Field';
import PageHeader from '../components/PageHeader';
import StatusBadge from '../components/StatusBadge';
import { EmptyState } from '../components/States';
import { useData } from '../context/DataContext';
import { classWord } from '../utils/insights';

/** Keeps typed values to whole numbers from 0 to 500. */
const clamp = (value: string) => Math.min(500, Math.max(0, Math.floor(Number(value) || 0)));

function Stepper({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div>
      <Field label={label}>
        <input type="number" min={0} max={500} value={value} onChange={(e) => onChange(clamp(e.target.value))} />
      </Field>
      <input type="range" min={0} max={40} value={Math.min(value, 40)} onChange={(e) => onChange(Number(e.target.value))} aria-label={`${label} slider`} />
    </div>
  );
}

export default function CalculatorPage() {
  const { subjects } = useData();
  const [subjectId, setSubjectId] = useState(0);
  const [miss, setMiss] = useState(1);
  const [attend, setAttend] = useState(0);
  const subject = subjects.find((s) => s.id === subjectId) ?? subjects[0];

  if (!subject) {
    return (
      <EmptyState title="Add a subject first">
        <Link to="/subjects">Go to My Subjects</Link>
      </EmptyState>
    );
  }

  const future = project(subject.attended, subject.conducted, { attend, miss });
  const result = getStats(future.attended, future.conducted);

  const verdict = {
    'no-data': 'Move a slider to see your new attendance.',
    safe: `You're safe! You can still miss ${result.canMiss} more ${classWord(result.canMiss)}.`,
    limit: "You'll be right at 75%. Don't miss any more after this.",
    below: `Too low. Attend the next ${result.mustAttend} ${classWord(result.mustAttend)} in a row to reach 75%.`,
  }[result.status];

  return (
    <>
      <PageHeader
        title="Bunk Calculator"
        subtitle="Check what happens if you miss or attend classes. Nothing here changes your real attendance."
      />
      <div className="split">
        <section className="card form">
          <Field label="Choose subject">
            <select value={subject.id} onChange={(e) => setSubjectId(Number(e.target.value))}>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <Stepper label="How many classes will you miss?" value={miss} onChange={setMiss} />
          <Stepper label="How many classes will you attend?" value={attend} onChange={setAttend} />
          <button className="button" onClick={() => { setMiss(0); setAttend(0); }}>Reset</button>
        </section>

        <section className={`card result ${result.status}`} aria-live="polite">
          <StatusBadge status={result.status} />
          <span className="muted">Your attendance will be</span>
          <p className="figure large">{formatPercentage(result.percentage)}</p>
          <div className="bar bar-lg" style={{ alignSelf: 'stretch' }} aria-hidden="true">
            <span style={{ width: `${result.percentage ?? 0}%` }} />
            <i style={{ left: `${REQUIRED_THRESHOLD}%` }} />
          </div>
          <p>{verdict}</p>
          <dl className="figures">
            {[
              ['Now', formatPercentage(subject.stats.percentage)],
              ['Skipping', miss],
              ['After this', `${future.attended}/${future.conducted}`],
              ['Can miss more', result.canMiss],
              ['Must attend', result.mustAttend],
              ['Minimum needed', `${REQUIRED_THRESHOLD}%`],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="muted">{label}</dt>
                <dd className="figure">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
}
