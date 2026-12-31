import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { formatPercentage, planRemaining, REQUIRED_THRESHOLD } from '../../../shared/attendance';
import ConfirmModal from '../components/ConfirmModal';
import { Field } from '../components/Field';
import PageHeader from '../components/PageHeader';
import RecordList from '../components/RecordList';
import StatusBadge from '../components/StatusBadge';
import { EmptyState } from '../components/States';
import SubjectForm from '../components/SubjectForm';
import { useData } from '../context/DataContext';
import { useAction } from '../hooks/useAction';
import { api } from '../services/api';
import { classWord } from '../utils/insights';
import { getRemainingEstimate, setRemainingEstimate } from '../utils/remainingPlan';

export default function SubjectDetailPage() {
  const { id } = useParams();
  const { subjects, records, reload } = useData();
  const { busy, run } = useAction();
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const navigate = useNavigate();
  const subject = subjects.find((s) => s.id === Number(id));
  const [remainingInput, setRemainingInput] = useState<string>(() => {
    const saved = getRemainingEstimate(Number(id));
    return saved ? String(saved) : '';
  });

  if (!subject) {
    return (
      <EmptyState title="Subject not found">
        <Link to="/subjects">Back to your subjects</Link>
      </EmptyState>
    );
  }

  async function confirmRemove() {
    const ok = await run(async () => {
      await api.delete(`/subjects/${subject!.id}`);
      await reload();
      navigate('/subjects', { replace: true });
    }, 'Subject deleted');
    if (ok) setConfirmingDelete(false);
  }

  const { stats } = subject;
  const remaining = Math.min(500, Math.max(0, Math.floor(Number(remainingInput) || 0)));
  const plan = remaining > 0 ? planRemaining(subject.attended, subject.conducted, remaining) : null;

  function updateRemaining(value: string) {
    setRemainingInput(value);
    const num = Math.min(500, Math.max(0, Math.floor(Number(value) || 0)));
    setRemainingEstimate(subject!.id, num > 0 ? num : null);
  }

  const figures = [
    ['Attendance', formatPercentage(stats.percentage)],
    ['Attended', subject.attended],
    ['Conducted', subject.conducted],
    ['Can still miss', stats.canMiss],
    ['Needed to recover', stats.mustAttend],
    ['Required (fixed)', `${REQUIRED_THRESHOLD}%`],
  ];

  return (
    <>
      <PageHeader title={subject.name} subtitle={[subject.code, subject.teacher].filter(Boolean).join(' · ')}>
        <StatusBadge status={stats.status} />
        <button className="button" onClick={() => setEditing(true)}><Pencil size={15} /> Edit</button>
        <button className="button danger" onClick={() => setConfirmingDelete(true)} disabled={busy}><Trash2 size={15} /> Delete</button>
      </PageHeader>

      <section className={`card ${stats.status}`}>
        <div className="bar bar-lg" aria-label={`Attendance ${formatPercentage(stats.percentage)} against 75% requirement`}>
          <span style={{ width: `${stats.percentage ?? 0}%` }} />
          <i style={{ left: `${REQUIRED_THRESHOLD}%` }} />
        </div>
        <dl className="figures" style={{ marginTop: '1.1rem' }}>
          {figures.map(([label, value]) => (
            <div key={label}>
              <dt className="muted">{label}</dt>
              <dd className="figure">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      {subject.priorConducted > 0 && (
        <p className="muted">
          Includes {subject.priorAttended} of {subject.priorConducted} classes entered as your starting count.
        </p>
      )}

      <section className="card">
        <h2>Plan remaining classes</h2>
        <p className="muted" style={{ marginTop: '-0.25rem' }}>
          Enter how many more classes are left (or estimated) to see how many you can safely miss.
        </p>
        <div className="row" style={{ alignItems: 'end', maxWidth: 420 }}>
          <Field label="More classes to be held">
            <input
              type="number"
              min={0}
              max={500}
              placeholder="e.g. 20"
              value={remainingInput}
              onChange={(e) => updateRemaining(e.target.value)}
            />
          </Field>
          {remainingInput && (
            <button type="button" className="button" onClick={() => updateRemaining('')}>
              Clear
            </button>
          )}
        </div>
        {plan && (
          <div style={{ marginTop: '1rem' }}>
            <dl className="figures">
              <div>
                <dt className="muted">Can miss</dt>
                <dd className="figure">{plan.achievable ? plan.canMiss : 0}</dd>
              </div>
              <div>
                <dt className="muted">Must attend</dt>
                <dd className="figure">{plan.achievable ? plan.mustAttend : plan.remaining}</dd>
              </div>
              <div>
                <dt className="muted">Final total</dt>
                <dd className="figure">{plan.finalTotal}</dd>
              </div>
            </dl>
            <p className={plan.achievable ? 'muted' : 'error'} style={{ marginTop: '0.75rem' }}>
              {plan.achievable
                ? `Out of ${plan.remaining} remaining ${classWord(plan.remaining)}, you can safely miss ${plan.canMiss} and must attend ${plan.mustAttend} to finish with at least 75%.`
                : `Even if you attend all ${plan.remaining} remaining ${classWord(plan.remaining)}, the highest you can reach is ${formatPercentage(plan.bestPercentage)} (below 75%).`}
            </p>
          </div>
        )}
      </section>

      <section className="card">
        <h2>History</h2>
        <RecordList records={records.filter((r) => r.subjectId === subject.id)} />
      </section>
      {editing && <SubjectForm subject={subject} onClose={() => setEditing(false)} />}
      {confirmingDelete && (
        <ConfirmModal
          title={`Delete ${subject.name}?`}
          message="This will permanently delete this subject along with all its attendance records and timetable entries."
          busy={busy}
          onConfirm={confirmRemove}
          onClose={() => setConfirmingDelete(false)}
        />
      )}
    </>
  );
}
