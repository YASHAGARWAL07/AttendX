import { GraduationCap, LayoutGrid, List, ListChecks, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatPercentage, REQUIRED_THRESHOLD } from '../../../shared/attendance';
import ImportSubjectsModal from '../components/ImportSubjectsModal';
import PageHeader from '../components/PageHeader';
import { EmptyState } from '../components/States';
import StatusBadge from '../components/StatusBadge';
import SubjectCard from '../components/SubjectCard';
import SubjectForm from '../components/SubjectForm';
import { useData } from '../context/DataContext';
import type { Status } from '../types';

type Filter = 'all' | Status;
type Sort = 'alpha' | 'lowest' | 'highest';

const FILTERS: [Filter, string][] = [
  ['all', 'All'],
  ['safe', 'Eligible'],
  ['limit', 'At limit'],
  ['below', 'Below 75%'],
];

export default function SubjectsPage() {
  const { subjects } = useData();
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('alpha');
  const [view, setView] = useState<'grid' | 'table'>('grid');

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = subjects.filter((s) => {
      if (filter !== 'all' && s.stats.status !== filter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.teacher.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sort === 'alpha') return a.name.localeCompare(b.name);
      const pa = a.stats.percentage ?? -1;
      const pb = b.stats.percentage ?? -1;
      return sort === 'lowest' ? pa - pb : pb - pa;
    });
  }, [subjects, search, filter, sort]);

  return (
    <>
      <PageHeader title="My Subjects" subtitle="Every subject must independently maintain at least 75% attendance.">
        <Link to="/tracker" className="button">
          <ListChecks size={16} /> Manual entry
        </Link>
        <button className="button" onClick={() => setImporting(true)}>
          <GraduationCap size={16} /> Import CURAJ subjects
        </button>
        <button className="button primary" onClick={() => setAdding(true)}>
          <Plus size={16} /> Add subject
        </button>
      </PageHeader>

      {subjects.length > 0 && (
        <section className="card subjects-toolbar">
          <div className="search-box">
            <Search size={16} className="muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search subject, code, or teacher…"
              aria-label="Search subjects"
            />
          </div>
          <div className="actions">
            {FILTERS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`button chip ${filter === key ? 'primary' : ''}`}
                onClick={() => setFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="actions toolbar-end">
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort subjects">
              <option value="alpha">A–Z</option>
              <option value="lowest">Lowest % first</option>
              <option value="highest">Highest % first</option>
            </select>
            <div className="view-toggle" role="group" aria-label="View mode">
              <button
                type="button"
                className={`icon-button ${view === 'grid' ? 'active' : ''}`}
                onClick={() => setView('grid')}
                aria-label="Card view"
                aria-pressed={view === 'grid'}
              >
                <LayoutGrid size={17} />
              </button>
              <button
                type="button"
                className={`icon-button ${view === 'table' ? 'active' : ''}`}
                onClick={() => setView('table')}
                aria-label="Compact table view"
                aria-pressed={view === 'table'}
              >
                <List size={17} />
              </button>
            </div>
          </div>
        </section>
      )}

      {!subjects.length ? (
        <EmptyState title="No subjects yet">
          <p className="muted">Import your entire CURAJ semester in one click, or add subjects manually.</p>
          <button className="button accent" onClick={() => setImporting(true)}>
            <GraduationCap size={16} /> Import CURAJ subjects
          </button>
        </EmptyState>
      ) : !visible.length ? (
        <EmptyState title="No matching subjects">
          <p className="muted">Try clearing your search or switching the filter.</p>
          <button className="button" onClick={() => { setSearch(''); setFilter('all'); }}>
            Reset filters
          </button>
        </EmptyState>
      ) : view === 'grid' ? (
        <div className="grid">
          {visible.map((subject) => <SubjectCard key={subject.id} subject={subject} />)}
        </div>
      ) : (
        <section className="card">
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Subject</th>
                  <th>Attended</th>
                  <th>Attendance</th>
                  <th>Can miss</th>
                  <th>To recover</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <Link to={`/subjects/${s.id}`}><strong>{s.name}</strong></Link>
                      {s.code && <small className="muted">{s.code}</small>}
                    </td>
                    <td>{s.attended}/{s.conducted}</td>
                    <td>{formatPercentage(s.stats.percentage)}</td>
                    <td>{s.stats.canMiss}</td>
                    <td>{s.stats.mustAttend}</td>
                    <td><StatusBadge status={s.stats.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <small className="muted" style={{ marginTop: '0.6rem' }}>
            Fixed requirement: {REQUIRED_THRESHOLD}% per subject independently.
          </small>
        </section>
      )}
      {adding && <SubjectForm onClose={() => setAdding(false)} />}
      {importing && <ImportSubjectsModal onClose={() => setImporting(false)} />}
    </>
  );
}
