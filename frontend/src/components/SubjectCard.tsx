import { Link } from 'react-router-dom';
import { formatPercentage, REQUIRED_THRESHOLD } from '../../../shared/attendance';
import type { Subject } from '../types';
import { classWord } from '../utils/insights';
import StatusBadge from './StatusBadge';

function advice({ stats }: Subject) {
  if (stats.status === 'no-data') return 'No classes recorded yet';
  if (stats.status === 'below') {
    return `Attend the next ${stats.mustAttend} ${classWord(stats.mustAttend)}`;
  }
  return stats.canMiss === 0 ? "Don't miss the next class" : `You can miss ${stats.canMiss} more ${classWord(stats.canMiss)}`;
}

export default function SubjectCard({ subject }: { subject: Subject }) {
  const { stats } = subject;
  return (
    <Link to={`/subjects/${subject.id}`} className={`card subject-card ${stats.status}`}>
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
    </Link>
  );
}
