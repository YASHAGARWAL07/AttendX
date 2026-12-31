import { Bell } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../context/DataContext';
import { useAction } from '../hooks/useAction';
import { api } from '../services/api';

export default function NotificationBell() {
  const { notifications, reload } = useData();
  const { run } = useAction();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const unread = notifications.filter((n) => !n.isRead).length;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const markRead = (path: string, method: 'post' | 'patch') =>
    run(async () => {
      await api[method](path);
      await reload();
    });

  return (
    <div className="bell" ref={rootRef}>
      <button className="icon-button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Alerts, ${unread} unread`}>
        <Bell size={20} />
        {unread > 0 && <span className="count">{unread}</span>}
      </button>
      {open && (
        <div className="card popover">
          <div className="section-head">
            <h3>Alerts</h3>
            {unread > 0 && (
              <button className="link" onClick={() => markRead('/notifications/read-all', 'post')}>
                Mark all read
              </button>
            )}
          </div>
          {!notifications.length && <p className="muted">You're all caught up.</p>}
          {notifications.slice(0, 5).map((n) => (
            <div key={n.id} className={`alert ${n.isRead ? 'read' : ''}`}>
              <p>{n.message}</p>
              {!n.isRead && (
                <button className="link" onClick={() => markRead(`/notifications/${n.id}/read`, 'patch')}>
                  Mark read
                </button>
              )}
            </div>
          ))}
          <div className="alert">
            <Link to="/notifications" onClick={() => setOpen(false)} className="link">
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
