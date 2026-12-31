import { Eye, EyeOff, Megaphone, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAction } from '../../hooks/useAction';
import { api } from '../../services/api';
import ConfirmModal from '../ConfirmModal';
import { Field } from '../Field';
import { Loader } from '../States';

interface AdminAnnouncement {
  id: number;
  title: string;
  message: string;
  tone: 'info' | 'warning' | 'success';
  expiresAt: string | null;
  isActive: boolean;
  createdAt: string;
}

export default function AdminAnnouncementsTab() {
  const { busy, run } = useAction();
  const [items, setItems] = useState<AdminAnnouncement[] | null>(null);
  const [form, setForm] = useState({
    title: '',
    message: '',
    tone: 'info' as 'info' | 'warning' | 'success',
    expiresAt: '',
  });
  const [pendingDelete, setPendingDelete] = useState<AdminAnnouncement | null>(null);

  const load = useCallback(async () => {
    const data = await api.get<{ announcements: AdminAnnouncement[] }>('/admin/announcements');
    setItems(data.announcements);
  }, []);

  useEffect(() => {
    load().catch(() => setItems([]));
  }, [load]);

  function create(e: FormEvent) {
    e.preventDefault();
    run(async () => {
      await api.post('/admin/announcements', {
        title: form.title.trim(),
        message: form.message.trim(),
        tone: form.tone,
        expiresAt: form.expiresAt ? new Date(`${form.expiresAt}T23:59:59`).toISOString() : null,
        isActive: true,
      });
      setForm({ title: '', message: '', tone: 'info', expiresAt: '' });
      await load();
    }, 'Announcement published');
  }

  function toggleActive(item: AdminAnnouncement) {
    run(async () => {
      await api.patch(`/admin/announcements/${item.id}`, { isActive: !item.isActive });
      await load();
    }, item.isActive ? 'Announcement hidden' : 'Announcement shown');
  }

  function remove() {
    if (!pendingDelete) return;
    run(async () => {
      await api.delete(`/admin/announcements/${pendingDelete.id}`);
      setPendingDelete(null);
      await load();
    }, 'Announcement deleted');
  }

  if (items === null) return <Loader />;

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <section className="card">
        <h2>Post broadcast announcement</h2>
        <p className="muted" style={{ marginTop: '-0.25rem' }}>
          Active banners appear at the top of every student&apos;s dashboard until dismissed or expired.
        </p>
        <form className="form" onSubmit={create}>
          <div className="row">
            <Field label="Title">
              <input
                value={form.title}
                maxLength={120}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. University closed for Holi"
                required
              />
            </Field>
            <Field label="Style">
              <select
                value={form.tone}
                onChange={(e) => setForm({ ...form, tone: e.target.value as 'info' | 'warning' | 'success' })}
              >
                <option value="info">Info (blue)</option>
                <option value="warning">Notice (peach)</option>
                <option value="success">Good news (green)</option>
              </select>
            </Field>
            <Field label="Expires on (optional)">
              <input
                type="date"
                value={form.expiresAt}
                onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Message">
            <input
              value={form.message}
              maxLength={500}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="e.g. All classes on 14 March are cancelled. Mark them Cancelled on your calendar."
              required
            />
          </Field>
          <button className="button primary" disabled={busy}>
            <Megaphone size={15} /> Publish banner
          </button>
        </form>
      </section>

      <section className="card">
        <h2>All announcements ({items.length})</h2>
        {items.length === 0 ? (
          <p className="muted">No announcements yet.</p>
        ) : (
          <ul className="list">
            {items.map((item) => (
              <li key={item.id}>
                <div>
                  <div className="actions" style={{ marginBottom: '0.2rem' }}>
                    <strong>{item.title}</strong>
                    <span className={`badge ${item.isActive ? 'safe' : ''}`}>
                      {item.isActive ? 'Live' : 'Hidden'}
                    </span>
                    <span className="badge">{item.tone}</span>
                    {item.expiresAt && (
                      <small className="muted">
                        Expires {new Date(item.expiresAt).toLocaleDateString('en-IN')}
                      </small>
                    )}
                  </div>
                  <p className="muted" style={{ margin: 0 }}>{item.message}</p>
                </div>
                <div className="actions">
                  <button
                    type="button"
                    className="icon-button"
                    disabled={busy}
                    onClick={() => toggleActive(item)}
                    aria-label={item.isActive ? 'Hide announcement' : 'Show announcement'}
                    title={item.isActive ? 'Hide banner' : 'Show banner'}
                  >
                    {item.isActive ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                  <button
                    type="button"
                    className="icon-button danger"
                    disabled={busy}
                    onClick={() => setPendingDelete(item)}
                    aria-label="Delete announcement"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {pendingDelete && (
        <ConfirmModal
          title="Delete announcement?"
          message={`Remove "${pendingDelete.title}" permanently?`}
          busy={busy}
          onConfirm={remove}
          onClose={() => setPendingDelete(null)}
        />
      )}
    </div>
  );
}
