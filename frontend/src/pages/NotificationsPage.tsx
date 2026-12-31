import { Bell, CheckCircle2, AlertTriangle, AlertCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import { EmptyState } from '../components/States';
import { useData } from '../context/DataContext';
import { useAction } from '../hooks/useAction';
import { api } from '../services/api';
import type { Notification } from '../types';
import { scheduleFor } from '../utils/insights';
import { today } from '../utils/date';

function iconFor(type: Notification['type']) {
  if (type === 'below') return <AlertCircle size={18} />;
  if (type === 'limit') return <AlertTriangle size={18} />;
  return <CheckCircle2 size={18} />;
}

export default function NotificationsPage() {
  const { notifications, subjects, timetable, records, reload } = useData();
  const { busy, run } = useAction();
  const unread = notifications.filter((n) => !n.isRead).length;
  const unmarkedToday = scheduleFor(today(), timetable, records).filter((c) => !c.record);

  const markRead = (path: string, method: 'post' | 'patch') =>
    run(async () => {
      await api[method](path);
      await reload();
    });

  const subjectName = (id: number) => subjects.find((s) => s.id === id)?.name ?? 'Subject';

  return (
    <>
      <PageHeader title="Notifications" subtitle="Attendance alerts based on the fixed 75% per-subject rule.">
        {unread > 0 && (
          <button className="button" disabled={busy} onClick={() => markRead('/notifications/read-all', 'post')}>
            Mark all read
          </button>
        )}
      </PageHeader>

      {unmarkedToday.length > 0 && (
        <section className="card">
          <h2>Today's unmarked classes</h2>
          <ul className="list">
            {unmarkedToday.map(({ entry }) => (
              <li key={entry.id}>
                <div>
                  <strong>{subjectName(entry.subjectId)}</strong>
                  <small className="muted">
                    {entry.startTime}–{entry.endTime}
                    {entry.room && ` · ${entry.room}`}
                  </small>
                </div>
                <Link to="/timetable" className="link">Mark now</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {notifications.length ? (
        <section className="card">
          <h2>Alerts</h2>
          <ul className="list">
            {notifications.map((n) => (
              <li key={n.id} className={n.isRead ? 'read' : ''}>
                <span className={`badge ${n.type === 'recovered' ? 'safe' : n.type}`}>
                  {iconFor(n.type)}
                </span>
                <div>
                  <strong>
                    <Link to={`/subjects/${n.subjectId}`}>{subjectName(n.subjectId)}</Link>
                  </strong>
                  <p className={n.isRead ? 'muted' : ''}>{n.message}</p>
                </div>
                {!n.isRead && (
                  <button
                    className="link"
                    disabled={busy}
                    onClick={() => markRead(`/notifications/${n.id}/read`, 'patch')}
                  >
                    Mark read
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <EmptyState title="You're all caught up">
          <p className="muted">
            <Bell size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            No attendance warnings right now. Every tracked subject is safe above 75%.
          </p>
        </EmptyState>
      )}
    </>
  );
}
