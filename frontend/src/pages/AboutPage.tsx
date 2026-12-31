import {
  BarChart2,
  BellRing,
  BookMarked,
  BookOpen,
  Calculator,
  CalendarRange,
  Clock3,
  Globe,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';

const STATS = [
  ['75%', 'Per-Subject Rule'],
  ['14', 'CURAJ Schools'],
  ['37', 'Departments'],
  ['6', 'Core Tools'],
] as const;

const FEATURES = [
  {
    Icon: BookMarked,
    tone: 'tone-green',
    title: 'My Subjects',
    subtitle: 'TRACK · MANAGE · IMPORT',
    items: ['Independent 75% status per subject', 'One-click CURAJ syllabus import', 'Supports mid-semester starting counts'],
  },
  {
    Icon: Calculator,
    tone: 'tone-peach',
    title: 'Bunk Calculator',
    subtitle: 'PLAN · SIMULATE · RECOVER',
    items: ['See exact safe absences remaining', 'Calculate recovery streak needed', 'Simulates without altering records'],
  },
  {
    Icon: Clock3,
    tone: 'tone-blue',
    title: 'Timetable',
    subtitle: 'SCHEDULE · MARK · REMIND',
    items: ['Weekly class schedule with rooms', 'Upcoming class banner on dashboard', 'One-tap Present, Absent, or Cancelled'],
  },
  {
    Icon: CalendarRange,
    tone: 'tone-amber',
    title: 'Calendar & Holidays',
    subtitle: 'HISTORY · HOLIDAYS · EXAMS',
    items: ['Colour-coded present/absent history', '2026–2027 reference holidays', 'Custom CIA & exam milestone dates'],
  },
  {
    Icon: BarChart2,
    tone: 'tone-green',
    title: 'Analytics & Reports',
    subtitle: 'COMPARE · TREND · EXPORT',
    items: ['Subject comparison & monthly trend', 'Accurate calculations with no rounding errors', 'Export CSV or printable PDF report'],
  },
  {
    Icon: BellRing,
    tone: 'tone-peach',
    title: 'Smart Alerts',
    subtitle: 'WARN · LIMIT · RECOVER',
    items: ['Alerts when a subject dips below 75%', 'Heads-up when at zero safe margin', 'Celebrates recovery back above 75%'],
  },
] as const;

const STEPS = [
  {
    num: '1',
    title: 'Verify with your CURAJ enrollment number',
    text: 'Enter your enrollment number (e.g. 2024BTCSE000). A one-time 6-digit OTP is sent to your @curaj.ac.in email to confirm you are a university student.',
  },
  {
    num: '2',
    title: 'Select your school, department & subjects',
    text: 'Pick from all 14 CURAJ schools and 37 departments, then import your semester subjects in one click or add them manually.',
  },
  {
    num: '3',
    title: 'Mark daily & stay eligible',
    text: 'Stay logged in on your device for 30 days. Tap Present, Absent, or Cancelled as classes happen and always know where you stand.',
  },
] as const;

export default function AboutPage() {
  const { user } = useAuth();

  return (
    <div className="landing">
      <header>
        <Logo to={user ? '/dashboard' : '/'} />
        <nav className="actions">
          <ThemeToggle />
          <Link to="/feedback" className="button">Feedback</Link>
          <Link to={user ? '/dashboard' : '/login'} className="button primary">
            {user ? 'Dashboard' : 'Log in'}
          </Link>
        </nav>
      </header>

      <main className="about-page">
        <section className="about-hero">
          <span className="about-tag">CURAJ&apos;s Attendance Companion</span>
          <h1>Stay aware.<br /><em>Stay eligible.</em></h1>
          <p className="about-hero-sub">Every subject. Every lecture. Zero guesswork.</p>
          <p className="muted about-hero-desc">
            AttendX helps students at Central University of Rajasthan keep track of attendance independently for every
            course against the mandatory 75% rule.
          </p>
          <div className="about-stats card">
            {STATS.map(([num, label]) => (
              <div key={label} className="about-stat">
                <span className="figure large">{num}</span>
                <small className="muted">{label}</small>
              </div>
            ))}
          </div>
        </section>

        <section className="about-section about-mission">
          <span className="about-tag">Our Mission</span>
          <h2>Built for Students, by a Student</h2>
          <p className="muted">
            <strong>AttendX</strong> started from a familiar semester-end problem: checking an overall attendance
            percentage, thinking you&apos;re safe, and realizing one core subject quietly slipped below 75% right before
            exams.
          </p>
          <p className="muted">
            Instead of spreadsheets and rough mental math, AttendX puts every subject, timetable slot, holiday, and
            recovery calculation in one calm, private space built specifically for CURAJ.
          </p>
          <blockquote className="card about-quote">
            <ShieldCheck size={20} />
            <span>
              Built with a focus on privacy, reliability, and a calm experience for every CURAJ student.
            </span>
          </blockquote>
        </section>

        <section className="about-section">
          <span className="about-tag">What&apos;s Inside</span>
          <h2>Every Tool You Need</h2>
          <div className="about-grid">
            {FEATURES.map(({ Icon, tone, title, subtitle, items }) => (
              <article key={title} className={`card about-feat ${tone}`}>
                <div className="feature-icon" aria-hidden="true">
                  <Icon size={20} />
                </div>
                <h3>{title}</h3>
                <p className="about-feat-sub">{subtitle}</p>
                <ul className="muted">
                  {items.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </article>
            ))}
          </div>
        </section>

        <section className="about-section">
          <span className="about-tag">Getting Started</span>
          <h2>Up in 3 Steps</h2>
          <div className="about-steps">
            {STEPS.map((step) => (
              <div key={step.num} className="card about-step">
                <div className="step-num">{step.num}</div>
                <div>
                  <h3>{step.title}</h3>
                  <p className="muted">{step.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="card doc-cta">
          <div>
            <span className="about-tag">Project Documentation</span>
            <h2>How AttendX Works</h2>
            <p className="muted">
              A clear, simple guide to the features, attendance rules, database design, folder structure, and
              security behind AttendX.
            </p>
          </div>
          <Link to="/docs" className="button primary">
            <BookOpen size={16} /> Read documentation
          </Link>
        </section>

        <section className="card about-dev">
          <img src="/yash-photo.jpeg" alt="Yash Agarwal" className="dev-photo" />
          <div className="dev-info">
            <span className="about-tag">The Developer</span>
            <h2>Yash Agarwal</h2>
            <p className="muted">Central University of Rajasthan, Ajmer</p>
            <p className="muted">
              Passionate about building reliable, useful tools that solve everyday campus problems. AttendX turns
              attendance tracking into a clear, stress-free habit for CURAJ students.
            </p>
            <div className="dev-links">
              <a
                href="https://yashagarwalportfolio-roan.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="dev-link"
              >
                <Globe size={15} />
                Portfolio
              </a>
              <a
                href="https://github.com/YASHAGARWAL07"
                target="_blank"
                rel="noopener noreferrer"
                className="dev-link"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" width="15" height="15" aria-hidden="true">
                  <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2z" />
                </svg>
                GitHub
              </a>
              <a
                href="https://www.linkedin.com/in/yash-agarwal0007/"
                target="_blank"
                rel="noopener noreferrer"
                className="dev-link"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" width="15" height="15" aria-hidden="true">
                  <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                </svg>
                LinkedIn
              </a>
              <a href="mailto:yashagarwal.connect@gmail.com" className="dev-link">
                <Mail size={15} />
                yashagarwal.connect@gmail.com
              </a>
            </div>
          </div>
        </section>
        <section className="card doc-cta">
          <div>
            <span className="about-tag">Contact Us</span>
            <h2>Have a question or need help?</h2>
            <p className="muted">
              For support, bug reports, profile corrections, or suggestions, reach out directly at{' '}
              <a href="mailto:yashagarwal.connect@gmail.com">yashagarwal.connect@gmail.com</a>.
            </p>
          </div>
          <a href="mailto:yashagarwal.connect@gmail.com" className="button primary">
            <Mail size={16} /> Contact us
          </a>
        </section>
      </main>

      <footer className="site-footer muted">
        <span>Made with ❤️ for CURAJ students</span>
        <div className="actions">
          <Link to={user ? '/dashboard' : '/'}>Home</Link>
          <Link to="/feedback">Feedback</Link>
          <a href="mailto:yashagarwal.connect@gmail.com">Contact us</a>
        </div>
      </footer>
    </div>
  );
}
