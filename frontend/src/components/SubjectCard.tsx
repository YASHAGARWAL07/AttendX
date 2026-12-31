import { Link } from 'react-router-dom';
import { formatPercentage, planRemaining, REQUIRED_THRESHOLD } from '../../../shared/attendance';
import { useData } from '../context/DataContext';
import type { Subject } from '../types';
import { today } from '../utils/date';
import { classWord } from '../utils/insights';
import { getRemainingEstimate } from '../utils/remainingPlan';
import MarkButtons from './MarkButtons';
import StatusBadge from './StatusBadge';

function advice({ stats }: Subject) {
  if (stats.status === 'no-data') return 'No classes recorded yet';
  if (stats.status === 'below') {
    return `Attend the next ${stats.mustAttend} ${classWord(stats.mustAttend)}`;
  }
  return stats.canMiss === 0 ? "Don't miss the next class" : `You can miss ${stats.canMiss} more ${classWord(stats.canMiss)}`;
}

export default function SubjectCard({ subject }: { subject: Subject }) {
  const { records, semester } = useData();
  const { stats } = subject;
  const date = today();
  const { startDate, endDate } = semester;
  const canMarkToday = !(startDate && date < startDate) && !(endDate && date > endDate);
  const todayRecords = records.filter((r) => r.subjectId === subject.id && r.date === date);
  const firstRecord = todayRecords.find((r) => r.slot === 1) ?? todayRecords[0];
  const slot = firstRecord?.slot ?? 1;
  const estimate = getRemainingEstimate(subject.id);
  const plan = estimate ? planRemaining(subject.attended, subject.conducted, estimate) : null;

  return (
    <article className={`card subject-card ${stats.status}`}>
      <Link to={`/subjects/${subject.id}`} className="subject-card-link">
        <div className="subject-top">
          <div>
            <h3>{subject.name}</h3>
            <small className="muted">
              {subject.code && `${subject.code} · `}
              {subject.attended} of {subject.conducted} attended
            </small>
          </div>
          <StatusBadge status={stats.status} />
        </div>
        <p className="figure">{formatPercentage(stats.percentage)}</p>
        <div className="bar" aria-hidden="true">
          <span style={{ width: `${stats.percentage ?? 0}%` }} />
          <i style={{ left: `${REQUIRED_THRESHOLD}%` }} />
        </div>
        <p className="advice">
          {advice(subject)}
          <small className="muted">Min {REQUIRED_THRESHOLD}%</small>
        </p>
        {plan && (
          <small className="muted" style={{ marginTop: '-0.35rem' }}>
            {plan.achievable
              ? `With ${plan.remaining} left: can miss ${plan.canMiss} (attend ${plan.mustAttend})`
              : `With ${plan.remaining} left: max ${formatPercentage(plan.bestPercentage)} (below 75%)`}
          </small>
        )}
      </Link>
      {canMarkToday && (
        <div className="subject-quick-mark">
          <MarkButtons
            subjectId={subject.id}
            date={date}
            slot={slot}
            record={firstRecord}
            label={subject.name}
          />
          {todayRecords.length > 1 && (
            <small className="muted quick-mark-status">{todayRecords.length} today</small>
          )}
        </div>
      )}
    </article>
  );
}
