import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { curriculumDeptKey, getCurriculumSubjects } from '../data/curajCurriculum';
import { getDepartmentPrograms, getProgramSemesterList } from '../data/curajPrograms';
import { ALL_CURAJ_DEPARTMENTS } from '../data/curajSchools';
import { useAction } from '../hooks/useAction';
import { api } from '../services/api';
import { Field } from './Field';
import Modal from './Modal';

interface DraftSubject {
  id: number;
  name: string;
  code: string;
  selected: boolean;
  alreadyAdded: boolean;
}

export function readOnboardingPrefs(): { department?: string; program?: string; semester?: string } {
  try {
    return JSON.parse(localStorage.getItem('attendx_onboarding_prefs') ?? '{}');
  } catch {
    return {};
  }
}

export default function ImportSubjectsModal({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const { subjects, reload } = useData();
  const { busy, error, run } = useAction();

  const prefs = readOnboardingPrefs();
  const departments = ALL_CURAJ_DEPARTMENTS;
  const rawPreferred = prefs.department || user?.department || '';
  const initialDept = departments.includes(rawPreferred) ? rawPreferred : departments[0];
  const [dept, setDept] = useState(initialDept);
  const programs = getDepartmentPrograms(dept).map((p) => p.name);
  const initialProgram = prefs.program && programs.includes(prefs.program) ? prefs.program : programs[0] ?? '';
  const [program, setProgram] = useState(initialProgram);
  const semesters = getProgramSemesterList(dept, program);
  const initialSem = prefs.semester && semesters.includes(prefs.semester) ? prefs.semester : semesters[0] ?? '';
  const [sem, setSem] = useState(initialSem);

  const [drafts, setDrafts] = useState<DraftSubject[]>([]);
  const [nextId, setNextId] = useState(1);

  useEffect(() => {
    const existingNames = new Set(subjects.map((s) => s.name.trim().toLowerCase()));
    const available = getCurriculumSubjects(curriculumDeptKey(dept), program, sem);
    if (available.length) {
      setDrafts(
        available.map((name, index) => {
          const alreadyAdded = existingNames.has(name.toLowerCase());
          return {
            id: index + 1,
            name,
            code: '',
            selected: !alreadyAdded,
            alreadyAdded,
          };
        }),
      );
      setNextId(available.length + 1);
    } else {
      // Allow immediate manual entry when a department's PDF syllabus isn't bundled yet.
      setDrafts([{ id: 1, name: '', code: '', selected: true, alreadyAdded: false }]);
      setNextId(2);
    }
  }, [dept, program, sem, subjects]);

  const toImport = drafts.filter((d) => d.selected && !d.alreadyAdded && d.name.trim().length > 0);

  function updateDraft(id: number, patch: Partial<DraftSubject>) {
    setDrafts((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function removeDraft(id: number) {
    setDrafts((prev) => prev.filter((item) => item.id !== id));
  }

  function addCustomRow() {
    setDrafts((prev) => [...prev, { id: nextId, name: '', code: '', selected: true, alreadyAdded: false }]);
    setNextId((n) => n + 1);
  }

  function changeDept(value: string) {
    setDept(value);
    const nextPrograms = getDepartmentPrograms(value).map((p) => p.name);
    const nextProgram = nextPrograms[0] ?? '';
    setProgram(nextProgram);
    setSem(getProgramSemesterList(value, nextProgram)[0] ?? '');
  }

  function changeProgram(value: string) {
    setProgram(value);
    setSem(getProgramSemesterList(dept, value)[0] ?? '');
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!toImport.length) return;
    const seen = new Set(subjects.map((s) => s.name.trim().toLowerCase()));
    const unique = toImport.filter((d) => {
      const key = d.name.trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (!unique.length) return;

    const ok = await run(async () => {
      for (const item of unique) {
        await api.post('/subjects', {
          name: item.name.trim().slice(0, 80),
          code: item.code.trim().slice(0, 20),
          teacher: '',
          priorAttended: 0,
          priorConducted: 0,
        });
      }
      await reload();
    }, `Imported ${unique.length} ${unique.length === 1 ? 'subject' : 'subjects'}`);
    if (ok) onClose();
  }

  return (
    <Modal title="Prefill & edit CURAJ subjects" onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Field label="Department">
          <select value={dept} onChange={(e) => changeDept(e.target.value)}>
            {departments.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </Field>
        <div className="row">
          <Field label="Program">
            <select value={program} onChange={(e) => changeProgram(e.target.value)}>
              {programs.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </Field>
          <Field label="Semester">
            <select value={sem} onChange={(e) => setSem(e.target.value)}>
              {semesters.map((s) => <option key={s} value={s}>Semester {s}</option>)}
            </select>
          </Field>
        </div>

        <fieldset>
          <legend>Editable subjects ({toImport.length} selected)</legend>
          <small className="muted" style={{ marginBottom: '0.5rem' }}>
            Edit any name to match your current syllabus, add electives, or uncheck courses you aren't taking.
          </small>
          <div className="import-list">
            {drafts.map((item) => (
              <div key={item.id} className="import-row" style={{ opacity: item.alreadyAdded ? 0.55 : 1 }}>
                <input
                  type="checkbox"
                  checked={item.selected && !item.alreadyAdded}
                  disabled={item.alreadyAdded}
                  onChange={(e) => updateDraft(item.id, { selected: e.target.checked })}
                  aria-label={`Include ${item.name || 'custom subject'}`}
                />
                <input
                  type="text"
                  value={item.name}
                  maxLength={80}
                  disabled={item.alreadyAdded}
                  placeholder="Subject name"
                  onChange={(e) => updateDraft(item.id, { name: e.target.value })}
                />
                <button
                  type="button"
                  className="icon-button"
                  disabled={item.alreadyAdded}
                  onClick={() => removeDraft(item.id)}
                  aria-label={`Remove ${item.name || 'row'}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
          <button type="button" className="button" onClick={addCustomRow} style={{ marginTop: '0.6rem' }}>
            <Plus size={14} /> Add another subject
          </button>
        </fieldset>

        {error && <p className="error" role="alert">{error}</p>}
        <button className="button primary" disabled={busy || !toImport.length}>
          {busy ? 'Importing…' : `Save ${toImport.length} ${toImport.length === 1 ? 'subject' : 'subjects'}`}
        </button>
      </form>
    </Modal>
  );
}
