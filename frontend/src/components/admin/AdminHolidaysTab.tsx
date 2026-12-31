import { CalendarPlus, Database, Pencil, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { REFERENCE_HOLIDAYS } from '../../data/academicCalendar';
import { useAction } from '../../hooks/useAction';
import { api } from '../../services/api';
import ConfirmModal from '../ConfirmModal';
import { Field } from '../Field';
import Modal from '../Modal';
import { Loader } from '../States';

interface AdminHoliday {
  id: number;
  date: string;
  title: string;
  category: 'holiday' | 'exam' | 'academic';
}

export default function AdminHolidaysTab() {
  const { busy, run } = useAction();
  const [holidays, setHolidays] = useState<AdminHoliday[] | null>(null);
  const [form, setForm] = useState({ date: '', title: '', category: 'holiday' as AdminHoliday['category'] });
  const [editing, setEditing] = useState<AdminHoliday | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AdminHoliday | null>(null);

  const load = useCallback(async () => {
    const data = await api.get<{ holidays: AdminHoliday[] }>('/admin/holidays');
    setHolidays(data.holidays);
  }, []);

  useEffect(() => {
    load().catch(() => setHolidays([]));
  }, [load]);

  function seedDefaults() {
    run(async () => {
      const data = await api.post<{ holidays: AdminHoliday[] }>('/admin/holidays/seed', {
        holidays: REFERENCE_HOLIDAYS.map((h) => ({ date: h.date, title: h.title, category: h.category })),
      });
      setHolidays(data.holidays);
    }, 'Default CURAJ holidays imported');
  }

  function add(e: FormEvent) {
    e.preventDefault();
    run(async () => {
      await api.post('/admin/holidays', {
        date: form.date,
        title: form.title.trim(),
        category: form.category,
      });
      setForm({ date: '', title: '', category: 'holiday' });
      await load();
    }, 'Holiday added');
  }

  function saveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    run(async () => {
      await api.patch(`/admin/holidays/${editing.id}`, {
        date: editing.date,
        title: editing.title.trim(),
        category: editing.category,
      });
      setEditing(null);
      await load();
    }, 'Holiday updated');
  }

  function remove() {
    if (!pendingDelete) return;
    run(async () => {
      await api.delete(`/admin/holidays/${pendingDelete.id}`);
      setPendingDelete(null);
      await load();
    }, 'Holiday deleted');
  }

  if (holidays === null) return <Loader />;

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <section className="card">
        <div className="section-head" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h2 style={{ margin: 0 }}>Central University Holidays</h2>
            <p className="muted" style={{ margin: '0.2rem 0 0' }}>
              Changes sync automatically to every student&apos;s Attendance Calendar.
            </p>
          </div>
          <button type="button" className="button accent" disabled={busy} onClick={seedDefaults}>
            <Database size={15} /> {holidays.length ? 'Sync default holidays' : 'Import default 2026–27 holidays'}
          </button>
        </div>

        <form className="form" onSubmit={add} style={{ marginTop: '1rem' }}>
          <div className="row">
            <Field label="Date">
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
            </Field>
            <Field label="Title">
              <input
                value={form.title}
                maxLength={140}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Holi / Mid-sem exams begin"
                required
              />
            </Field>
            <Field label="Category">
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as AdminHoliday['category'] })}
              >
                <option value="holiday">Holiday</option>
                <option value="exam">Exam</option>
                <option value="academic">Academic</option>
              </select>
            </Field>
          </div>
          <button className="button primary" disabled={busy}>
            <CalendarPlus size={15} /> Add holiday / event
          </button>
        </form>
      </section>

      <section className="card">
        <h2>Database holidays ({holidays.length})</h2>
        {holidays.length === 0 ? (
          <p className="muted">No database holidays yet. Click <strong>Import default 2026–27 holidays</strong> above to get started.</p>
        ) : (
          <ul className="list">
            {holidays.map((h) => (
              <li key={h.id}>
                <div>
                  <strong>{h.title}</strong>
                  <small className="muted" style={{ display: 'block' }}>
                    {h.date} · {h.category}
                  </small>
                </div>
                <div className="actions">
                  <button type="button" className="icon-button" aria-label={`Edit ${h.title}`} onClick={() => setEditing(h)}>
                    <Pencil size={14} />
                  </button>
                  <button type="button" className="icon-button danger" aria-label={`Delete ${h.title}`} onClick={() => setPendingDelete(h)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {editing && (
        <Modal title="Edit holiday / event" onClose={() => setEditing(null)}>
          <form className="form" onSubmit={saveEdit}>
            <Field label="Date">
              <input type="date" value={editing.date} onChange={(e) => setEditing({ ...editing, date: e.target.value })} required />
            </Field>
            <Field label="Title">
              <input value={editing.title} maxLength={140} onChange={(e) => setEditing({ ...editing, title: e.target.value })} required />
            </Field>
            <Field label="Category">
              <select value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value as AdminHoliday['category'] })}>
                <option value="holiday">Holiday</option>
                <option value="exam">Exam</option>
                <option value="academic">Academic</option>
              </select>
            </Field>
            <div className="actions" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="button" onClick={() => setEditing(null)}>Cancel</button>
              <button className="button primary" disabled={busy}>Save changes</button>
            </div>
          </form>
        </Modal>
      )}

      {pendingDelete && (
        <ConfirmModal
          title="Delete holiday?"
          message={`Remove "${pendingDelete.title}" (${pendingDelete.date})?`}
          busy={busy}
          onConfirm={remove}
          onClose={() => setPendingDelete(null)}
        />
      )}
    </div>
  );
}
