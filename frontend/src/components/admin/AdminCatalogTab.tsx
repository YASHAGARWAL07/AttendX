import { Database, Pencil, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { getDepartmentPrograms } from '../../data/curajPrograms';
import { CURAJ_SCHOOLS } from '../../data/curajSchools';
import { useAction } from '../../hooks/useAction';
import { api } from '../../services/api';
import ConfirmModal from '../ConfirmModal';
import { Field } from '../Field';
import Modal from '../Modal';
import { Loader } from '../States';

export interface CatalogProgram {
  id: number;
  departmentId: number;
  name: string;
  semesters: number;
}

export interface CatalogDepartment {
  id: number;
  schoolId: number;
  name: string;
  programs: CatalogProgram[];
}

export interface CatalogSchool {
  id: number;
  name: string;
  departments: CatalogDepartment[];
}

type PendingDelete =
  | { kind: 'school'; id: number; name: string }
  | { kind: 'department'; id: number; name: string }
  | { kind: 'program'; id: number; name: string };

type EditTarget =
  | { kind: 'school'; id: number; name: string }
  | { kind: 'department'; id: number; schoolId: number; name: string }
  | { kind: 'program'; id: number; departmentId: number; name: string; semesters: number };

export default function AdminCatalogTab() {
  const { busy, run } = useAction();
  const [schools, setSchools] = useState<CatalogSchool[] | null>(null);
  const [newSchool, setNewSchool] = useState('');
  const [deptSchoolId, setDeptSchoolId] = useState(0);
  const [newDept, setNewDept] = useState('');
  const [progDeptId, setProgDeptId] = useState(0);
  const [newProg, setNewProg] = useState('');
  const [newProgSems, setNewProgSems] = useState(4);
  const [editing, setEditing] = useState<EditTarget | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);

  const load = useCallback(async () => {
    const data = await api.get<{ schools: CatalogSchool[] }>('/admin/catalog');
    setSchools(data.schools);
    setDeptSchoolId((prev) =>
      data.schools.some((s) => s.id === prev) ? prev : (data.schools[0]?.id ?? 0),
    );
    const allDepts = data.schools.flatMap((s) => s.departments);
    setProgDeptId((prev) =>
      allDepts.some((d) => d.id === prev) ? prev : (allDepts[0]?.id ?? 0),
    );
  }, []);

  useEffect(() => {
    load().catch(() => setSchools([]));
  }, [load]);

  const allDepartments = (schools ?? []).flatMap((s) =>
    s.departments.map((d) => ({ ...d, schoolName: s.name })),
  );

  function seedDefaults() {
    const payload = CURAJ_SCHOOLS.map((s) => ({
      name: s.school,
      departments: s.departments.map((deptName) => ({
        name: deptName,
        programs: getDepartmentPrograms(deptName).map((p) => ({
          name: p.name,
          semesters: p.semesters,
        })),
      })),
    }));
    run(async () => {
      const data = await api.post<{ schools: CatalogSchool[] }>('/admin/catalog/seed', { schools: payload });
      setSchools(data.schools);
      if (data.schools[0]) {
        setDeptSchoolId(data.schools[0].id);
        if (data.schools[0].departments[0]) setProgDeptId(data.schools[0].departments[0].id);
      }
    }, 'CURAJ catalog imported');
  }

  function addSchool(e: FormEvent) {
    e.preventDefault();
    run(async () => {
      await api.post('/admin/catalog/schools', { name: newSchool.trim() });
      setNewSchool('');
      await load();
    }, 'School added');
  }

  function addDept(e: FormEvent) {
    e.preventDefault();
    if (!deptSchoolId) return;
    run(async () => {
      await api.post('/admin/catalog/departments', { schoolId: deptSchoolId, name: newDept.trim() });
      setNewDept('');
      await load();
    }, 'Department added');
  }

  function addProg(e: FormEvent) {
    e.preventDefault();
    if (!progDeptId) return;
    run(async () => {
      await api.post('/admin/catalog/programs', {
        departmentId: progDeptId,
        name: newProg.trim(),
        semesters: newProgSems,
      });
      setNewProg('');
      await load();
    }, 'Program added');
  }

  function saveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    run(async () => {
      if (editing.kind === 'school') {
        await api.patch(`/admin/catalog/schools/${editing.id}`, { name: editing.name.trim() });
      } else if (editing.kind === 'department') {
        await api.patch(`/admin/catalog/departments/${editing.id}`, {
          schoolId: editing.schoolId,
          name: editing.name.trim(),
        });
      } else {
        await api.patch(`/admin/catalog/programs/${editing.id}`, {
          departmentId: editing.departmentId,
          name: editing.name.trim(),
          semesters: editing.semesters,
        });
      }
      setEditing(null);
      await load();
    }, `${editing.kind[0].toUpperCase()}${editing.kind.slice(1)} updated`);
  }

  function confirmDelete() {
    if (!pendingDelete) return;
    const path =
      pendingDelete.kind === 'school'
        ? `/admin/catalog/schools/${pendingDelete.id}`
        : pendingDelete.kind === 'department'
          ? `/admin/catalog/departments/${pendingDelete.id}`
          : `/admin/catalog/programs/${pendingDelete.id}`;
    run(async () => {
      await api.delete(path);
      setPendingDelete(null);
      await load();
    }, `${pendingDelete.kind[0].toUpperCase()}${pendingDelete.kind.slice(1)} deleted`);
  }

  if (schools === null) return <Loader />;

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <section className="card">
        <div className="section-head" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h2 style={{ margin: 0 }}>University Catalog</h2>
            <p className="muted" style={{ margin: '0.2rem 0 0' }}>
              Manage CURAJ schools, departments, programs, and semester counts stored in PostgreSQL.
            </p>
          </div>
          <button type="button" className="button accent" disabled={busy} onClick={seedDefaults}>
            <Database size={16} /> {schools.length ? 'Sync default CURAJ catalog' : 'Import default CURAJ catalog'}
          </button>
        </div>

        <div className="grid" style={{ marginTop: '1rem', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
          <form className="form" onSubmit={addSchool}>
            <h3 style={{ margin: 0 }}>Add school</h3>
            <Field label="School name">
              <input value={newSchool} onChange={(e) => setNewSchool(e.target.value)} placeholder="e.g. School of Engineering" required />
            </Field>
            <button className="button primary" disabled={busy}><Plus size={15} /> Add school</button>
          </form>

          <form className="form" onSubmit={addDept}>
            <h3 style={{ margin: 0 }}>Add department</h3>
            <Field label="School">
              <select value={deptSchoolId} onChange={(e) => setDeptSchoolId(Number(e.target.value))} required>
                <option value={0}>Select school</option>
                {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Department name">
              <input value={newDept} onChange={(e) => setNewDept(e.target.value)} placeholder="e.g. Data Science" required />
            </Field>
            <button className="button primary" disabled={busy || !deptSchoolId}><Plus size={15} /> Add department</button>
          </form>

          <form className="form" onSubmit={addProg}>
            <h3 style={{ margin: 0 }}>Add program & semesters</h3>
            <Field label="Department">
              <select value={progDeptId} onChange={(e) => setProgDeptId(Number(e.target.value))} required>
                <option value={0}>Select department</option>
                {allDepartments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </Field>
            <div className="row">
              <Field label="Program name">
                <input value={newProg} onChange={(e) => setNewProg(e.target.value)} placeholder="e.g. M.Tech CSE" required />
              </Field>
              <Field label="Semesters">
                <input type="number" min={1} max={12} value={newProgSems} onChange={(e) => setNewProgSems(Number(e.target.value))} required />
              </Field>
            </div>
            <button className="button primary" disabled={busy || !progDeptId}><Plus size={15} /> Add program</button>
          </form>
        </div>
      </section>

      {schools.length === 0 ? (
        <section className="card">
          <p className="muted" style={{ margin: 0 }}>
            No schools in the database yet. Click <strong>Import default CURAJ catalog</strong> above to load all 14 schools, 37 departments, and verified programs in one click.
          </p>
        </section>
      ) : (
        schools.map((school) => (
          <section key={school.id} className="card">
            <div className="section-head" style={{ marginBottom: '0.75rem' }}>
              <h3 style={{ margin: 0 }}>{school.name}</h3>
              <div className="actions">
                <button type="button" className="icon-button" aria-label={`Edit ${school.name}`} onClick={() => setEditing({ kind: 'school', id: school.id, name: school.name })}>
                  <Pencil size={15} />
                </button>
                <button type="button" className="icon-button danger" aria-label={`Delete ${school.name}`} onClick={() => setPendingDelete({ kind: 'school', id: school.id, name: school.name })}>
                  <Trash2 size={15} />
                </button>
              </div>
            </div>

            {school.departments.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>No departments yet.</p>
            ) : (
              <div style={{ display: 'grid', gap: '0.85rem' }}>
                {school.departments.map((dept) => (
                  <div key={dept.id} style={{ padding: '0.75rem 0.9rem', border: '1px solid var(--line)', borderRadius: 10 }}>
                    <div className="section-head" style={{ marginBottom: dept.programs.length ? '0.5rem' : 0 }}>
                      <strong>{dept.name}</strong>
                      <div className="actions">
                        <button type="button" className="icon-button" aria-label={`Edit ${dept.name}`} onClick={() => setEditing({ kind: 'department', id: dept.id, schoolId: dept.schoolId, name: dept.name })}>
                          <Pencil size={14} />
                        </button>
                        <button type="button" className="icon-button danger" aria-label={`Delete ${dept.name}`} onClick={() => setPendingDelete({ kind: 'department', id: dept.id, name: dept.name })}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    {dept.programs.length > 0 && (
                      <ul className="list">
                        {dept.programs.map((prog) => (
                          <li key={prog.id}>
                            <span>
                              {prog.name} <small className="muted">· {prog.semesters} semesters</small>
                            </span>
                            <div className="actions">
                              <button
                                type="button"
                                className="icon-button"
                                aria-label={`Edit ${prog.name}`}
                                onClick={() => setEditing({ kind: 'program', id: prog.id, departmentId: prog.departmentId, name: prog.name, semesters: prog.semesters })}
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                type="button"
                                className="icon-button danger"
                                aria-label={`Delete ${prog.name}`}
                                onClick={() => setPendingDelete({ kind: 'program', id: prog.id, name: prog.name })}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        ))
      )}

      {editing && (
        <Modal title={`Edit ${editing.kind}`} onClose={() => setEditing(null)}>
          <form className="form" onSubmit={saveEdit}>
            {editing.kind === 'department' && (
              <Field label="School">
                <select value={editing.schoolId} onChange={(e) => setEditing({ ...editing, schoolId: Number(e.target.value) })} required>
                  {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </Field>
            )}
            {editing.kind === 'program' && (
              <Field label="Department">
                <select value={editing.departmentId} onChange={(e) => setEditing({ ...editing, departmentId: Number(e.target.value) })} required>
                  {allDepartments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </Field>
            )}
            <Field label="Name">
              <input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} required />
            </Field>
            {editing.kind === 'program' && (
              <Field label="Total semesters">
                <input type="number" min={1} max={12} value={editing.semesters} onChange={(e) => setEditing({ ...editing, semesters: Number(e.target.value) })} required />
              </Field>
            )}
            <div className="actions" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="button" onClick={() => setEditing(null)}>Cancel</button>
              <button className="button primary" disabled={busy}>Save changes</button>
            </div>
          </form>
        </Modal>
      )}

      {pendingDelete && (
        <ConfirmModal
          title={`Delete ${pendingDelete.kind}?`}
          message={`Delete "${pendingDelete.name}"${pendingDelete.kind === 'school' ? ' and all departments/programs inside it' : pendingDelete.kind === 'department' ? ' and all programs inside it' : ''}?`}
          busy={busy}
          onConfirm={confirmDelete}
          onClose={() => setPendingDelete(null)}
        />
      )}
    </div>
  );
}
