import { Ban, Check, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatPercentage, REQUIRED_THRESHOLD } from '../../../shared/attendance';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { useAction } from '../hooks/useAction';
import { api } from '../services/api';
import type { Mark, Subject } from '../types';
import { today } from '../utils/date';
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
  const { records, semester, reload } = useData();
  const { busy, run } = useAction();
  const notify = useToast();
  const { stats } = subject;
  const date = today();
  const { startDate, endDate } = semester;
  const canMarkToday = !(startDate && date < startDate) && !(endDate && date > endDate);

  const todayRecords = records.filter((r) => r.subjectId === subject.id && r.date === date);
  const usedSlots = new Set(todayRecords.map((r) => r.slot));
  let nextSlot = 1;
  while (usedSlots.has(nextSlot) && nextSlot <= 12) nextSlot += 1;

  function quickMark(status: Mark) {
    if (nextSlot > 12) {
      notify('Maximum 12 classes per day reached for this subject.', 'error');
      return;
    }
    run(async () => {
      await api.post('/attendance', { subjectId: subject.id, date, slot: nextSlot, status });
      await reload();
    }, status === 'cancelled'
      ? `${subject.name}: marked cancelled today`
      : `${subject.name}: marked ${status} today`);
  }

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
      </Link>
      {canMarkToday && (
        <div className="subject-quick-mark" role="group" aria-label={`Quick mark ${subject.name} for today`}>
          <div className="quick-mark-buttons">
            <button
              type="button"
              className="mark-button present"
              disabled={busy || nextSlot > 12}
              onClick={() => quickMark('present')}
              title="Mark Present for today"
            >
              <Check size={14} /> Present
            </button>
            <button
              type="button"
              className="mark-button absent"
              disabled={busy || nextSlot > 12}
              onClick={() => quickMark('absent')}
              title="Mark Absent for today"
            >
              <X size={14} /> Absent
            </button>
            <button
              type="button"
              className="mark-button cancelled"
              disabled={busy || nextSlot > 12}
              onClick={() => quickMark('cancelled')}
              title="Mark Cancelled / Holiday for today"
            >
              <Ban size={14} />
            </button>
          </div>
          {todayRecords.length > 0 && (
            <small className="muted quick-mark-status">
              {todayRecords.length === 1
                ? `Today: ${todayRecords[0].status}`
                : `${todayRecords.length} today`}
            </small>
          )}
        </div>
      )}
    </article>
  );
}
