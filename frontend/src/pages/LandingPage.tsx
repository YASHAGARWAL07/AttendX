import { BarChart2, Calculator, CalendarRange, Clock3 } from 'lucide-react';
import { Link } from 'react-router-dom';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';

const FEATURES = [
  ['tone-green', Calculator, 'Know your margin', 'See how many classes you can safely miss in each subject, or how many you need to recover to 75%.'],
  ['tone-peach', Clock3, 'One-tap marking', "Today's timetable is ready on your dashboard. Mark Present, Absent, or Cancelled in a tap."],
  ['tone-blue', CalendarRange, 'Calendar & holidays', 'Look back at any day alongside holidays, semester dates, and CIA exam dates.'],
  ['tone-amber', BarChart2, 'Clear reports', 'Track monthly trends and export CSV or printable PDF reports before exams.'],
] as const;

const EXAMPLE_SUBJECTS = [
  { name: 'Mathematics', pct: '82%', status: 'safe', label: 'Eligible' },
  { name: 'DBMS', pct: '71%', status: 'below', label: 'Below 75%' },
  { name: 'Computer Networks', pct: '90%', status: 'safe', label: 'Eligible' },
  { name: 'Operating Systems', pct: '75%', status: 'limit', label: 'Eligible · Limit' },
] as const;

export default function LandingPage() {
  const { user } = useAuth();
  return (
    <div className="landing">
      <header>
        <Logo />
        <nav className="actions">
          <ThemeToggle />
          {user ? (
            <Link to="/dashboard" className="button primary">Open dashboard</Link>
          ) : (
            <>
              <Link to="/login" className="button">Log in</Link>
              <Link to="/register" className="button primary">Register</Link>
            </>
          )}
        </nav>
      </header>

      <section className="hero">
        <h1>The attendance tracker<br /><em>built for CURAJ.</em></h1>
        <p>
          Track attendance separately for every subject against the mandatory 75% rule, so a strong overall average
          never hides a subject falling short.
        </p>
        <Link to={user ? '/dashboard' : '/register'} className="button accent">
          {user ? 'Go to your dashboard' : 'Start tracking'}
        </Link>
      </section>

      <section className="card preview-card" aria-label="Example subject-wise attendance view">
        <div className="preview-head">
          <h2>Why subject-wise tracking matters</h2>
          <span className="muted">Overall average: 79.5%</span>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr><th>Subject</th><th>Attendance</th><th>Status</th></tr>
            </thead>
            <tbody>
              {EXAMPLE_SUBJECTS.map((s) => (
                <tr key={s.name}>
                  <td><strong>{s.name}</strong></td>
                  <td>{s.pct}</td>
                  <td><span className={`badge ${s.status}`}>{s.label}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="preview-note">
          Even when overall attendance looks fine at 79.5%, <strong>DBMS (71%)</strong> is below 75%.
        </p>
      </section>

      <section className="features" aria-label="Features">
        {FEATURES.map(([tone, Icon, title, text]) => (
          <article key={title} className={`card feature-card ${tone}`}>
            <div className="feature-icon" aria-hidden="true">
              <Icon size={20} />
            </div>
            <h3>{title}</h3>
            <p className="muted">{text}</p>
          </article>
        ))}
      </section>

      <footer className="site-footer muted">
        <span>Made with ❤️ for CURAJ students</span>
        <div className="actions">
          <Link to="/about">About</Link>
          <Link to="/feedback">Feedback</Link>
          <a href="mailto:yashagarwal.connect@gmail.com">Contact us</a>
        </div>
      </footer>
    </div>
  );
}
