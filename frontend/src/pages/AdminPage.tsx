import {
  AlertTriangle,
  BookMarked,
  CalendarCheck2,
  CheckCircle2,
  Download,
  Eye,
  History,
  LogOut,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { formatPercentage } from '../../../shared/attendance';
import ConfirmModal from '../components/ConfirmModal';
import { Field, PasswordInput } from '../components/Field';
import Logo from '../components/Logo';
import Modal from '../components/Modal';
import { Loader } from '../components/States';
import StatusBadge from '../components/StatusBadge';
import ThemeToggle from '../components/ThemeToggle';
import { CURAJ_SCHOOLS } from '../data/curajSchools';
import { useAction } from '../hooks/useAction';
import { api } from '../services/api';
import type { Status } from '../types';

interface AdminStudent {
  id: number;
  name: string;
  enrollment: string | null;
  email: string;
  department: string;
  emailVerified: boolean;
  isLocked: boolean;
  failedLogins: number;
  createdAt: string;
  subjectCount: number;
}

interface AdminStudentDetail {
  student: AdminStudent & { updatedAt: string };
  subjects: {
    id: number;
    name: string;
    code: string;
    semesterName: string;
    isActiveSemester: boolean;
    attended: number;
    conducted: number;
    stats: {
      percentage: number | null;
      canMiss: number;
      mustAttend: number;
      status: Status;
    };
  }[];
}

interface AdminAuditLog {
  id: number;
  adminUser: string;
  action: string;
  targetType: string;
  targetId: number | null;
  details: string;
  ipAddress: string;
  createdAt: string;
}

interface AdminOverview {
  stats: {
    totalUsers: number;
    verifiedUsers: number;
    lockedUsers: number;
    totalSubjects: number;
    totalRecords: number;
    totalFeedback: number;
    below75Students: number;
  };
  departments: { department: string; count: number }[];
  students: AdminStudent[];
  feedback: {
    id: number;
    category: string;
    rating: number | null;
    message: string;
    createdAt: string;
    userName: string | null;
    userEnrollment: string | null;
  }[];
  auditLogs: AdminAuditLog[];
}

type Tab = 'overview' | 'students' | 'feedback' | 'audit';

export default function AdminPage() {
  const { busy, error, run } = useAction();
  const [checking, setChecking] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [data, setData] = useState<AdminOverview | null>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const [search, setSearch] = useState('');
  const [studentFilter, setStudentFilter] = useState<'all' | 'verified' | 'locked'>('all');
  const [creds, setCreds] = useState({ username: '', password: '' });
  const [pendingDeleteFeedback, setPendingDeleteFeedback] = useState<number>();
  const [pendingDeleteStudent, setPendingDeleteStudent] = useState<AdminStudent>();
  const [selectedStudent, setSelectedStudent] = useState<AdminStudentDetail | null>(null);
  const [editForm, setEditForm] = useState({ name: '', department: '', emailVerified: false });

  const loadOverview = useCallback(async () => {
    const overview = await api.get<AdminOverview>('/admin/overview');
    setData(overview);
  }, []);

  useEffect(() => {
    api
      .get<{ configured: boolean; admin: boolean }>('/admin/me')
      .then(async (res) => {
        setConfigured(res.configured);
        setIsAdmin(res.admin);
        if (res.admin) await loadOverview();
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, [loadOverview]);

  function login(event: FormEvent) {
    event.preventDefault();
    run(async () => {
      await api.post('/admin/login', creds);
      setCreds({ username: '', password: '' });
      setIsAdmin(true);
      await loadOverview();
    }, 'Signed in to admin panel');
  }

  function logout() {
    run(async () => {
      await api.post('/admin/logout');
      setIsAdmin(false);
      setData(null);
      setSelectedStudent(null);
    });
  }

  function openStudent(id: number) {
    run(async () => {
      const detail = await api.get<AdminStudentDetail>(`/admin/students/${id}`);
      setSelectedStudent(detail);
      setEditForm({
        name: detail.student.name,
        department: detail.student.department,
        emailVerified: detail.student.emailVerified,
      });
    });
  }

  function saveStudent(event: FormEvent) {
    event.preventDefault();
    if (!selectedStudent) return;
    run(async () => {
      await api.patch(`/admin/students/${selectedStudent.student.id}`, editForm);
      const updated = await api.get<AdminStudentDetail>(`/admin/students/${selectedStudent.student.id}`);
      setSelectedStudent(updated);
      await loadOverview();
    }, 'Student updated');
  }

  function unlockStudent(id: number) {
    run(async () => {
      await api.post(`/admin/students/${id}/unlock`);
      if (selectedStudent?.student.id === id) {
        setSelectedStudent(await api.get<AdminStudentDetail>(`/admin/students/${id}`));
      }
      await loadOverview();
    }, 'Account unlocked');
  }

  function revokeStudentSessions(id: number) {
    run(async () => {
      await api.post(`/admin/students/${id}/revoke-sessions`);
      await loadOverview();
    }, 'Student signed out from all devices');
  }

  async function confirmDeleteStudent() {
    if (!pendingDeleteStudent) return;
    const ok = await run(async () => {
      await api.delete(`/admin/students/${pendingDeleteStudent.id}`);
      if (selectedStudent?.student.id === pendingDeleteStudent.id) setSelectedStudent(null);
      await loadOverview();
    }, 'Student account deleted');
    if (ok) setPendingDeleteStudent(undefined);
  }

  async function deleteFeedback() {
    if (!pendingDeleteFeedback) return;
    const ok = await run(async () => {
      await api.delete(`/admin/feedback/${pendingDeleteFeedback}`);
      await loadOverview();
    }, 'Feedback deleted');
    if (ok) setPendingDeleteFeedback(undefined);
  }

  function exportStudentsCsv() {
    run(async () => {
      const response = await fetch('/api/admin/export/students', { credentials: 'same-origin' });
      if (!response.ok) {
        const err = await response.json().catch(() => null);
        throw new Error(err?.error ?? 'Failed to export students CSV');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'attendx-students.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      await loadOverview();
    }, 'Students CSV exported');
  }

  const filteredStudents = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.students.filter((s) => {
      if (studentFilter === 'verified' && !s.emailVerified) return false;
      if (studentFilter === 'locked' && !s.isLocked) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.enrollment ?? '').toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q)
      );
    });
  }, [data, search, studentFilter]);

  if (checking) return <Loader />;

  if (!isAdmin) {
    return (
      <div className="auth">
        <Logo />
        <form className="card form" onSubmit={login}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h1>Admin Panel</h1>
            <ThemeToggle />
          </div>
          {!configured ? (
            <p className="muted">
              Admin access is disabled until <code>ADMIN_USERNAME</code> and <code>ADMIN_PASSWORD</code> are set in
              your server environment variables.
            </p>
          ) : (
            <>
              <p className="muted">Authorized AttendX administrators only.</p>
              <Field label="Admin username">
                <input
                  value={creds.username}
                  onChange={(e) => setCreds({ ...creds, username: e.target.value })}
                  autoComplete="username"
                  required
                />
              </Field>
              <Field label="Password">
                <PasswordInput
                  value={creds.password}
                  onChange={(e) => setCreds({ ...creds, password: e.target.value })}
                  autoComplete="current-password"
                  required
                />
              </Field>
              {error && <p className="error" role="alert">{error}</p>}
              <button className="button primary" disabled={busy}>
                <ShieldCheck size={16} /> {busy ? 'Signing in…' : 'Sign in'}
              </button>
            </>
          )}
        </form>
      </div>
    );
  }

  const stats = data?.stats;
  const maxDeptCount = Math.max(1, ...(data?.departments.map((d) => d.count) ?? [1]));

  return (
    <div className="landing">
      <header>
        <Logo to="/admin" />
        <div className="actions">
          <ThemeToggle />
          <button type="button" className="button" onClick={() => run(loadOverview)} disabled={busy}>
            <RefreshCw size={15} /> Refresh
          </button>
          <button type="button" className="button" onClick={logout} disabled={busy}>
            <LogOut size={15} /> Log out
          </button>
        </div>
      </header>

      <main className="admin-content">
        <section className="card admin-banner">
          <div>
            <h1>Admin Dashboard</h1>
            <p>Full management of CURAJ student accounts, attendance insights, feedback, and security audit logs.</p>
          </div>
          {stats && (
            <span className="admin-banner-pill">
              <ShieldCheck size={15} /> {stats.lockedUsers} locked account{stats.lockedUsers === 1 ? '' : 's'}
            </span>
          )}
        </section>

        {stats && (
          <section className="admin-kpis" aria-label="Platform statistics">
            <div className="card kpi-card tone-blue">
              <div className="kpi-head"><Users size={18} /><span>Students</span></div>
              <p className="figure large">{stats.totalUsers}</p>
            </div>
            <div className="card kpi-card tone-green">
              <div className="kpi-head"><CheckCircle2 size={18} /><span>Verified</span></div>
              <p className="figure large">{stats.verifiedUsers}</p>
            </div>
            <div className="card kpi-card tone-peach">
              <div className="kpi-head"><AlertTriangle size={18} /><span>Below 75%</span></div>
              <p className="figure large">{stats.below75Students}</p>
            </div>
            <div className="card kpi-card tone-amber">
              <div className="kpi-head"><BookMarked size={18} /><span>Subjects</span></div>
              <p className="figure large">{stats.totalSubjects}</p>
            </div>
            <div className="card kpi-card tone-blue">
              <div className="kpi-head"><CalendarCheck2 size={18} /><span>Marks recorded</span></div>
              <p className="figure large">{stats.totalRecords}</p>
            </div>
            <div className="card kpi-card tone-green">
              <div className="kpi-head"><MessageSquare size={18} /><span>Feedback</span></div>
              <p className="figure large">{stats.totalFeedback}</p>
            </div>
          </section>
        )}

        <div className="actions" role="tablist" aria-label="Admin sections">
          {([
            ['overview', 'Overview'],
            ['students', `Students (${stats?.totalUsers ?? 0})`],
            ['feedback', `Feedback (${stats?.totalFeedback ?? 0})`],
            ['audit', 'Audit Log'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={`button chip ${tab === key ? 'primary' : ''}`}
              onClick={() => setTab(key)}
            >
              {key === 'audit' && <History size={14} />}
              {label}
            </button>
          ))}
        </div>

        {!data ? (
          <Loader />
        ) : tab === 'overview' ? (
          <section className="card">
            <h2>Students by department</h2>
            {!data.departments.length ? (
              <p className="muted">No students registered yet.</p>
            ) : (
              <div className="dept-bars">
                {data.departments.map((d) => (
                  <div key={d.department} className="dept-bar-row">
                    <span>{d.department}</span>
                    <div className="bar">
                      <span style={{ width: `${(d.count / maxDeptCount) * 100}%` }} />
                    </div>
                    <strong>{d.count}</strong>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : tab === 'students' ? (
          <section className="card">
            <div className="section-head">
              <h2>Registered students</h2>
              <div className="actions">
                <button type="button" className="button" onClick={exportStudentsCsv}>
                  <Download size={15} /> Export CSV
                </button>
                {(['all', 'verified', 'locked'] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    className={`button chip ${studentFilter === key ? 'primary' : ''}`}
                    onClick={() => setStudentFilter(key)}
                  >
                    {key === 'all' ? 'All' : key === 'verified' ? 'Verified' : 'Locked'}
                  </button>
                ))}
                <div className="search-box" style={{ maxWidth: 260 }}>
                  <Search size={16} className="muted" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search name, enrollment, dept…"
                    aria-label="Search students"
                  />
                </div>
              </div>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Enrollment</th>
                    <th>Department</th>
                    <th>Subjects</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <strong>{s.name}</strong>
                        <small className="muted">{s.email}</small>
                      </td>
                      <td>{s.enrollment ?? '—'}</td>
                      <td>{s.department || '—'}</td>
                      <td>{s.subjectCount}</td>
                      <td>
                        {s.isLocked ? (
                          <span className="badge below">Locked</span>
                        ) : s.emailVerified ? (
                          <span className="badge safe">Verified</span>
                        ) : (
                          <span className="badge">Unverified</span>
                        )}
                      </td>
                      <td>
                        <div className="actions">
                          <button type="button" className="icon-button" disabled={busy} onClick={() => openStudent(s.id)} aria-label={`Manage ${s.name}`} title="View / edit student">
                            <Eye size={15} />
                          </button>
                          {s.isLocked && (
                            <button type="button" className="icon-button" disabled={busy} onClick={() => unlockStudent(s.id)} aria-label={`Unlock ${s.name}`} title="Unlock account">
                              <Unlock size={15} />
                            </button>
                          )}
                          <button type="button" className="icon-button" disabled={busy} onClick={() => setPendingDeleteStudent(s)} aria-label={`Delete ${s.name}`} title="Delete student">
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : tab === 'feedback' ? (
          <section className="card">
            <h2>Student feedback</h2>
            {!data.feedback.length ? (
              <p className="muted">No feedback submitted yet.</p>
            ) : (
              <ul className="list">
                {data.feedback.map((f) => (
                  <li key={f.id}>
                    <div>
                      <div className="actions" style={{ marginBottom: '0.25rem' }}>
                        <span className="badge">{f.category}</span>
                        {f.rating && (
                          <small className="muted">
                            <Star size={12} fill="currentColor" style={{ verticalAlign: '-1px', color: 'var(--saffron)', marginRight: 2 }} />
                            {f.rating}/5
                          </small>
                        )}
                        <small className="muted">
                          {f.userName ? `${f.userName}${f.userEnrollment ? ` (${f.userEnrollment})` : ''}` : 'Anonymous'}
                          {' · '}
                          {new Date(f.createdAt).toLocaleDateString('en-IN')}
                        </small>
                      </div>
                      <p style={{ margin: 0 }}>{f.message}</p>
                    </div>
                    <button
                      type="button"
                      className="icon-button"
                      disabled={busy}
                      onClick={() => setPendingDeleteFeedback(f.id)}
                      aria-label="Delete feedback"
                    >
                      <Trash2 size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : (
          <section className="card">
            <h2>Admin audit log</h2>
            <p className="muted">Every sign-in, student modification, export, and deletion is recorded.</p>
            {!data.auditLogs.length ? (
              <p className="muted">No admin actions logged yet.</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Action</th>
                      <th>Target</th>
                      <th>Details</th>
                      <th>IP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td><small>{new Date(log.createdAt).toLocaleString('en-IN')}</small></td>
                        <td><span className="badge">{log.action}</span></td>
                        <td>{log.targetType ? `${log.targetType}${log.targetId ? ` #${log.targetId}` : ''}` : '—'}</td>
                        <td><small className="muted">{log.details || '—'}</small></td>
                        <td><small className="muted">{log.ipAddress || '—'}</small></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>

      {selectedStudent && (
        <Modal title={`Manage ${selectedStudent.student.name}`} onClose={() => setSelectedStudent(null)}>
          <form className="form" onSubmit={saveStudent}>
            <Field label="Enrollment / Email">
              <input value={`${selectedStudent.student.enrollment ?? '—'} · ${selectedStudent.student.email}`} disabled readOnly />
            </Field>
            <Field label="Name">
              <input
                value={editForm.name}
                maxLength={60}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                required
              />
            </Field>
            <Field label="Department">
              <select
                value={editForm.department}
                onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
              >
                <option value="">Unspecified</option>
                {CURAJ_SCHOOLS.map(({ school, departments }) => (
                  <optgroup key={school} label={school}>
                    {departments.map((dept) => <option key={dept} value={dept}>{dept}</option>)}
                  </optgroup>
                ))}
              </select>
            </Field>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem' }}>
              <input
                type="checkbox"
                style={{ width: 'auto', minHeight: 'auto' }}
                checked={editForm.emailVerified}
                onChange={(e) => setEditForm({ ...editForm, emailVerified: e.target.checked })}
              />
              Email verified
            </label>
            <div className="actions">
              <button type="submit" className="button primary" disabled={busy}>Save changes</button>
              {selectedStudent.student.isLocked && (
                <button type="button" className="button" disabled={busy} onClick={() => unlockStudent(selectedStudent.student.id)}>
                  Unlock account
                </button>
              )}
              <button type="button" className="button" disabled={busy} onClick={() => revokeStudentSessions(selectedStudent.student.id)}>
                Sign out devices
              </button>
              <button
                type="button"
                className="button danger"
                disabled={busy}
                onClick={() => setPendingDeleteStudent(selectedStudent.student)}
              >
                Delete
              </button>
            </div>
          </form>

          {selectedStudent.subjects.length > 0 && (
            <div style={{ marginTop: '1.25rem' }}>
              <h3>Subjects ({selectedStudent.subjects.length})</h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr><th>Subject</th><th>Attended</th><th>%</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {selectedStudent.subjects.map((subj) => (
                      <tr key={subj.id}>
                        <td>
                          <strong>{subj.name}</strong>
                          <small className="muted">{subj.semesterName}</small>
                        </td>
                        <td>{subj.attended}/{subj.conducted}</td>
                        <td>{formatPercentage(subj.stats.percentage)}</td>
                        <td><StatusBadge status={subj.stats.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Modal>
      )}

      {pendingDeleteStudent && (
        <ConfirmModal
          title={`Delete ${pendingDeleteStudent.name}?`}
          message={`This permanently deletes ${pendingDeleteStudent.enrollment || pendingDeleteStudent.email} along with all their subjects, timetable, and attendance records.`}
          busy={busy}
          onConfirm={confirmDeleteStudent}
          onClose={() => setPendingDeleteStudent(undefined)}
        />
      )}

      {pendingDeleteFeedback !== undefined && (
        <ConfirmModal
          title="Delete feedback?"
          message="Remove this feedback submission permanently?"
          busy={busy}
          onConfirm={deleteFeedback}
          onClose={() => setPendingDeleteFeedback(undefined)}
        />
      )}
    </div>
  );
}
