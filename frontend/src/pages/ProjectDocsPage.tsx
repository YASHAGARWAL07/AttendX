import {
  ArrowLeft,
  BookOpen,
  Calculator,
  Database,
  FolderTree,
  Layers,
  Lock,
  Rocket,
  Server,
  Target,
  Workflow,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';

const TOC = [
  ['#problem', 'Problem'],
  ['#flow', 'App Flow'],
  ['#features', 'Features'],
  ['#rules', '75% Rules'],
  ['#stack', 'Tech Stack'],
  ['#database', 'Database'],
  ['#structure', 'Structure'],
  ['#api', 'API'],
  ['#security', 'Security'],
] as const;

export default function ProjectDocsPage() {
  const { user } = useAuth();

  return (
    <div className="landing">
      <header>
        <Logo to={user ? '/dashboard' : '/'} />
        <nav className="actions">
          <ThemeToggle />
          <Link to="/about" className="button">
            <ArrowLeft size={15} /> Back to About
          </Link>
          <Link to={user ? '/dashboard' : '/login'} className="button primary">
            {user ? 'Dashboard' : 'Log in'}
          </Link>
        </nav>
      </header>

      <main className="docs-page">
        <section className="card docs-hero doc-reveal">
          <span className="docs-hero-pill">
            <BookOpen size={13} /> AttendX Documentation
          </span>
          <h1>How I Built AttendX</h1>
          <p>
            A simple walkthrough of the problem, how the app works behind the scenes, the database design,
            and the choices I made while building AttendX for CURAJ students.
          </p>
          <nav className="docs-toc" aria-label="Jump to section">
            {TOC.map(([href, label]) => (
              <a key={href} href={href} className="docs-toc-link">{label}</a>
            ))}
          </nav>
          <div className="actions" style={{ justifyContent: 'center', marginTop: '1rem', flexWrap: 'wrap' }}>
            <a href="https://attendx-curaj.onrender.com/" target="_blank" rel="noreferrer" className="button primary">
              Open Live App
            </a>
            <Link to="/admin" className="button">
              Admin Panel
            </Link>
          </div>
        </section>

        <section id="problem" className="card doc-section doc-tone-peach doc-reveal" style={{ animationDelay: '60ms' }}>
          <div className="doc-sec-head">
            <span className="doc-badge"><Target size={16} /> 01</span>
            <h2>What Problem Does It Solve?</h2>
          </div>
          <p>
            At Central University of Rajasthan (CURAJ), students must maintain at least <strong>75% attendance in every subject separately</strong>.
            The problem many of us face is checking our overall average (say 82%), assuming we are safe, and then finding out right before exams
            that one subject quietly fell to 71%.
          </p>
          <p>
            Most students track attendance in random notes apps or do rough calculations in their head. AttendX puts everything in one place:
            each subject stays completely independent, shows clearly whether you are eligible or below 75%, tells you how many classes you can
            safely miss, and calculates how many consecutive classes you need to attend to recover.
          </p>
        </section>

        <section id="flow" className="card doc-section doc-tone-blue doc-reveal" style={{ animationDelay: '100ms' }}>
          <div className="doc-sec-head">
            <span className="doc-badge"><Workflow size={16} /> 02</span>
            <h2>How the App Works (Simple Flow)</h2>
          </div>
          <ol className="doc-list">
            <li>
              <strong>Sign up as a CURAJ student:</strong> You enter your name, enrollment number (like <code>2024BTCSE000</code>),
              and pick your School and Department. Your university email is automatically made as <code>&lt;enrollment&gt;@curaj.ac.in</code>.
            </li>
            <li>
              <strong>One-time email verification:</strong> A 6-digit OTP is sent to that CURAJ email once to confirm you actually belong to the university.
              After that, you only need your enrollment number (or email) and password — and you stay signed in for 30 days.
            </li>
            <li>
              <strong>Add or import subjects:</strong> You can pick your department, program, and semester to prefill editable subject rows, or add subjects manually.
              If the semester has already started, you can enter how many classes were held before you joined.
            </li>
            <li>
              <strong>Mark attendance daily:</strong> Mark <strong>Present</strong>, <strong>Absent</strong>, or <strong>Cancelled</strong> in one tap
              from your dashboard subject cards, today&apos;s timetable, or by tapping any past/current date on the Attendance Calendar.
              Editing a previous mark asks for confirmation first, future dates are blocked, and every action shows a quick <strong>Undo</strong> button.
            </li>
            <li>
              <strong>Plan ahead &amp; export:</strong> Use the Bunk Calculator to test skipping or attending classes in plain language,
              or enter how many more classes are left in a subject to see how many you can safely miss. Analytics shows charts and lets you download a CSV or print a PDF report.
            </li>
          </ol>
        </section>

        <section id="features" className="card doc-section doc-tone-blue doc-reveal" style={{ animationDelay: '120ms' }}>
          <div className="doc-sec-head">
            <span className="doc-badge"><BookOpen size={16} /> 03</span>
            <h2>How Each Feature Is Implemented</h2>
          </div>
          <div className="doc-grid">
            <div className="doc-mini">
              <h3>Website View Counter</h3>
              <ul className="doc-list">
                <li><strong>How it works:</strong> Counts lifetime visits and daily views (in IST) without storing any personal data or tracking cookies.</li>
                <li><strong>Implementation:</strong> A tiny <code>site_views</code> table stores one row per date (<code>view_date</code>, <code>views</code>). On app load, <code>App.tsx</code> fires a public <code>POST /api/info/view</code> once per tab session (using <code>sessionStorage</code>) so switching pages doesn&apos;t inflate numbers. Anyone visiting the home page — logged in or not — is counted; <code>/admin</code> visits are skipped.</li>
                <li><strong>Dashboard display:</strong> Shown in <code>/admin</code> with lifetime total, today&apos;s count, last 7 days, and a 14/30-day area chart.</li>
              </ul>
            </div>
            <div className="doc-mini">
              <h3>Account Lock &amp; Unlock</h3>
              <ul className="doc-list">
                <li><strong>How it works:</strong> Stops password-guessing attacks by locking an account for <strong>30 minutes</strong> after <strong>5 consecutive wrong passwords</strong>.</li>
                <li><strong>Implementation:</strong> <code>users</code> tracks <code>failed_logins</code> and <code>locked_until</code> atomically inside SQL <code>UPDATE</code> queries in <code>authService.ts</code>. Locked logins immediately return HTTP <code>423</code>.</li>
                <li><strong>How to unlock:</strong> Automatically after 30 minutes, instantly via <strong>Forgot password?</strong> (OTP reset clears the lock), or immediately by the admin from <code>/admin → Students → Unlock</code>.</li>
              </ul>
            </div>
            <div className="doc-mini">
              <h3>One-Tap Marking, Confirm &amp; Undo</h3>
              <ul className="doc-list">
                <li><strong>How it works:</strong> Dashboard subject cards, today&apos;s timetable, and the Attendance Calendar all share the same <code>MarkButtons</code> component.</li>
                <li><strong>Safeguards:</strong> Clicking a different status on an already-marked class updates that same slot (never duplicates it) and asks for confirmation first via <code>ConfirmModal</code>. Future dates are blocked in both the UI and backend using <code>Asia/Kolkata</code> (IST) time.</li>
                <li><strong>Undo toast:</strong> Every mark, status change, and delete shows a toast with an <strong>Undo</strong> button (6.5s window) that reverts the change immediately.</li>
              </ul>
            </div>
            <div className="doc-mini">
              <h3>Remaining Classes Planner &amp; Calculator</h3>
              <ul className="doc-list">
                <li><strong>Bunk Calculator:</strong> Simulates skipping or attending future classes in plain student language without modifying real attendance.</li>
                <li><strong>Plan Remaining Classes:</strong> Uses <code>planRemaining()</code> in <code>shared/attendance.ts</code> with exact integer math to compute the max classes you can miss and minimum you must attend if <code>R</code> classes are left. Saved per subject in <code>localStorage</code> and cleared on logout.</li>
              </ul>
            </div>
            <div className="doc-mini">
              <h3>Broadcast Announcements &amp; Holidays</h3>
              <ul className="doc-list">
                <li><strong>Announcements:</strong> Stored in PostgreSQL (<code>announcements</code>) with style (<code>info</code>, <code>warning</code>, <code>success</code>), optional expiry date, and live/hidden toggle. Rendered on every student&apos;s dashboard with per-banner dismiss remembered locally.</li>
                <li><strong>Holidays:</strong> Stored in <code>university_holidays</code> and managed from <code>/admin → Holidays</code>. Every student&apos;s calendar pulls live from <code>GET /api/info/holidays</code> automatically.</li>
              </ul>
            </div>
            <div className="doc-mini">
              <h3>Dynamic Catalog &amp; Admin Panel</h3>
              <ul className="doc-list">
                <li><strong>CURAJ Catalog:</strong> 14 schools, 37 departments, and 63 programs live in PostgreSQL (<code>curaj_schools</code>, <code>curaj_departments</code>, <code>curaj_programs</code>) and sync live to signup dropdowns. Every signup field (including Program &amp; Semester) is mandatory and saved straight to the database.</li>
                <li><strong>Admin Panel (<code>/admin</code>):</strong> Separate cookie-authenticated console with KPIs, 14/30-day activity &amp; views charts, System Health card, full student/semester/subject management, send reset OTP, below-75% CSV export by department, feedback workflow (<code>open</code> / <code>reviewed</code> / <code>resolved</code>), pagination, and audit log CSV export.</li>
              </ul>
            </div>
          </div>
        </section>

        <section id="rules" className="card doc-section doc-tone-green doc-reveal" style={{ animationDelay: '140ms' }}>
          <div className="doc-sec-head">
            <span className="doc-badge"><Calculator size={16} /> 03</span>
            <h2>The 75% Calculation Rules</h2>
          </div>
          <p>
            To avoid rounding bugs (like <code>74.99%</code> showing as <code>75%</code>), the app uses exact whole-number math
            in one shared file (<code>shared/attendance.ts</code>) that both the frontend and backend reuse.
          </p>
          <p className="muted">
            Here, <strong>A</strong> = classes attended and <strong>C</strong> = classes conducted (cancelled classes are excluded):
          </p>
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>What we calculate</th><th>Formula</th><th>Plain-English meaning</th></tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Percentage</strong></td>
                  <td><code>(A / C) × 100</code></td>
                  <td>Rounded down to 1 decimal so a shortfall never looks eligible.</td>
                </tr>
                <tr>
                  <td><strong>Eligibility</strong></td>
                  <td><code>100 × A ≥ 75 × C</code></td>
                  <td>Exactly 75% counts as eligible; anything below is flagged.</td>
                </tr>
                <tr>
                  <td><strong>Classes you can miss</strong></td>
                  <td><code>max(0, floor((100A − 75C) / 75))</code></td>
                  <td>Maximum future absences allowed while staying at or above 75%.</td>
                </tr>
                <tr>
                  <td><strong>Classes to recover</strong></td>
                  <td><code>max(0, ceil((75C − 100A) / 25))</code></td>
                  <td>How many classes in a row you must attend to reach 75% again.</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="doc-examples">
            <span className="badge limit">15/20 = 75% · Eligible (0 spares)</span>
            <span className="badge below">14/20 = 70% · Below 75% (attend next 4)</span>
            <span className="badge safe">16/20 = 80% · Eligible (can miss 1)</span>
          </div>
        </section>

        <section id="stack" className="card doc-section doc-tone-amber doc-reveal" style={{ animationDelay: '180ms' }}>
          <div className="doc-sec-head">
            <span className="doc-badge"><Layers size={16} /> 04</span>
            <h2>Tech Stack (Why I Chose Each Tool)</h2>
          </div>
          <div className="doc-grid">
            <div className="doc-mini">
              <h3>Frontend</h3>
              <ul className="doc-list">
                <li><strong>React 19 + TypeScript:</strong> Reusable components with fewer runtime bugs.</li>
                <li><strong>Vite 8:</strong> Very fast dev server and small production builds.</li>
                <li><strong>React Router v7:</strong> Smooth navigation across student pages and <code>/admin</code>.</li>
                <li><strong>Recharts &amp; Lucide React:</strong> Clean charts and crisp icons.</li>
                <li><strong>Plain CSS variables:</strong> Warm cream, navy, and saffron theme with light &amp; dark mode.</li>
              </ul>
            </div>
            <div className="doc-mini">
              <h3>Backend &amp; Database</h3>
              <ul className="doc-list">
                <li><strong>Node.js + Express 5 + TypeScript:</strong> Split into routes, controllers, and services so each file has one clear job.</li>
                <li><strong>Neon PostgreSQL:</strong> Hosted SQL database with SSL, pooling, and migrations (<code>001–011</code>).</li>
                <li><strong>Zod validation:</strong> Checks every request body and query before touching the database.</li>
                <li><strong>Brevo API:</strong> Sends 6-digit OTP emails for registration and password resets.</li>
                <li><strong>PWA support:</strong> Web manifest and service worker for phone home-screen install.</li>
              </ul>
            </div>
          </div>
        </section>

        <section id="database" className="card doc-section doc-tone-blue doc-reveal" style={{ animationDelay: '220ms' }}>
          <div className="doc-sec-head">
            <span className="doc-badge"><Database size={16} /> 05</span>
            <h2>Database Design (How Data Is Stored)</h2>
          </div>
          <p className="muted">
            Everything follows a clear hierarchy: <code>users → semesters → subjects → attendance / timetable / notifications</code>.
          </p>
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>Table</th><th>What it stores</th></tr>
              </thead>
              <tbody>
                <tr><td><code>users</code></td><td>Name, unique lowercase email, unique CURAJ enrollment number, department, password hash, lockout state, and session version.</td></tr>
                <tr><td><code>email_otps</code></td><td>Short-lived 6-digit OTP hashes for signup verification and forgot-password resets (kept separate by purpose).</td></tr>
                <tr><td><code>semesters</code></td><td>Semester name, optional start/end dates, active flag, and a DB rule locking attendance threshold at 75%.</td></tr>
                <tr><td><code>subjects</code></td><td>Subject name, code, teacher, and optional starting counts for students joining mid-semester.</td></tr>
                <tr><td><code>attendance_records</code></td><td>Date, slot number (1–12), and status (<code>present</code>, <code>absent</code>, or <code>cancelled</code>). Prevents duplicate marks on the same slot.</td></tr>
                <tr><td><code>timetable</code></td><td>Weekly recurring class slots (weekday, start/end time, room) with overlap checks.</td></tr>
                <tr><td><code>notifications</code></td><td>Automatic alerts when a subject drops below 75%, hits the exact limit, or recovers.</td></tr>
                <tr><td><code>feedback</code></td><td>Student feedback, optional 1–5 rating, category, and workflow status (<code>open</code>, <code>reviewed</code>, <code>resolved</code>).</td></tr>
                <tr><td><code>curaj_schools</code> / <code>departments</code> / <code>programs</code></td><td>Dynamic university catalog managed from <code>/admin</code> that powers signup dropdowns (14 schools, 37 departments, 63 programs).</td></tr>
                <tr><td><code>announcements</code></td><td>Broadcast notice banners posted by admins to appear on every student&apos;s dashboard with optional expiry dates.</td></tr>
                <tr><td><code>university_holidays</code></td><td>Central university holidays &amp; exam dates managed from <code>/admin</code> and synced to every student&apos;s calendar.</td></tr>
                <tr><td><code>site_views</code></td><td>Privacy-friendly daily website view counts (one row per IST date, no personal data stored).</td></tr>
                <tr><td><code>admin_audit_logs</code></td><td>Record of every admin action (sign-in, edits, unlocks, reset requests, deletions, exports) with time and IP.</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        <section id="structure" className="card doc-section doc-tone-green doc-reveal" style={{ animationDelay: '260ms' }}>
          <div className="doc-sec-head">
            <span className="doc-badge"><FolderTree size={16} /> 06</span>
            <h2>Folder Structure</h2>
          </div>
          <pre className="doc-tree">{`AttendX/
├── backend/                  # Express REST API + PostgreSQL
│   ├── db/
│   │   ├── migrations/       # Sequential SQL changes (001 through 011)
│   │   └── schema.sql        # Full reference schema
│   ├── src/
│   │   ├── config/           # Environment checks, Neon DB pool, migration runner
│   │   ├── controllers/      # Reads requests and sends JSON responses
│   │   ├── middleware/       # Auth, admin auth, CSRF, rate limits, error handling
│   │   ├── routes/           # URL routes (/auth, /subjects, /attendance, /admin, ...)
│   │   ├── services/         # Main business logic & parameterized SQL queries
│   │   ├── utils/            # Cookies, error helpers, Brevo OTP email sender
│   │   └── validators/       # Zod input validation rules
│   └── tests/api.test.ts     # End-to-end API tests
├── frontend/                 # React + Vite web app
│   ├── public/               # Icons, PWA manifest, service worker, developer photo
│   └── src/
│       ├── components/       # Reusable UI (modals, cards, ThemeToggle, calendar)
│       ├── context/          # Shared state for Auth, Data, and Toasts
│       ├── data/             # All 14 CURAJ schools, 37 depts, programs & holidays
│       ├── layouts/          # Sidebar, top bar, and mobile bottom nav
│       ├── pages/            # Student pages, /about, /docs, /feedback, and /admin
│       ├── services/api.ts   # Single fetch helper with CSRF & session handling
│       ├── styles/           # Light/dark theme tokens, layout, and print styles
│       └── utils/            # Date helpers, dashboard insights, CSV/PDF export
├── shared/                   # Fixed 75% math & TypeScript types shared by both apps
├── tests/                    # Unit tests for calculations & dashboard logic
└── render.yaml               # One-click deployment blueprint`}</pre>
        </section>

        <section id="api" className="card doc-section doc-tone-peach doc-reveal" style={{ animationDelay: '300ms' }}>
          <div className="doc-sec-head">
            <span className="doc-badge"><Server size={16} /> 07</span>
            <h2>Key API Endpoints</h2>
          </div>
          <ul className="doc-list">
            <li><code>/api/auth/*</code> — Register with OTP, login, logout, 30-day session check, and OTP-based password reset.</li>
            <li><code>/api/subjects</code> — Add, edit, delete subjects and return live calculated 75% stats.</li>
            <li><code>/api/attendance</code> — Mark present, absent, or cancelled; edit or delete past entries (future IST dates blocked).</li>
            <li><code>/api/timetable</code> — Manage weekly classes with automatic clash detection.</li>
            <li><code>/api/notifications</code> — List alerts and mark individual or all alerts as read.</li>
            <li><code>/api/semesters</code> — Switch between semesters and manage start/end dates.</li>
            <li><code>/api/catalog</code> &amp; <code>/api/info/*</code> — Live CURAJ schools/departments/programs, active broadcast announcements, university holidays, and public daily view counter (<code>POST /api/info/view</code>).</li>
            <li><code>/api/feedback</code> — Save student feedback (signed in or anonymous).</li>
            <li><code>/api/admin/*</code> — Separate admin login, KPIs, 14/30-day activity charts, system health, student/semester/subject management, catalog/announcements/holidays CRUD, feedback workflow, CSV exports, and audit logs.</li>
          </ul>
        </section>

        <section id="security" className="card doc-section doc-tone-amber doc-reveal" style={{ animationDelay: '340ms' }}>
          <div className="doc-sec-head">
            <span className="doc-badge"><Lock size={16} /> 08</span>
            <h2>Security &amp; Testing</h2>
          </div>
          <div className="doc-grid">
            <div className="doc-mini">
              <h3>How student data is kept safe</h3>
              <ul className="doc-list">
                <li>Passwords are hashed with <code>bcryptjs</code> (cost 12, never stored as plain text) with constant-time dummy comparison.</li>
                <li>Sessions use 30-day <code>HttpOnly</code>, <code>SameSite=Lax</code>, <code>Secure</code> (prod) JWT cookies with instant <code>token_version</code> revocation on logout, password change, or reset.</li>
                <li>All state-changing requests require a session-bound HMAC <code>X-CSRF-Token</code> header.</li>
                <li>OTPs (signup &amp; password reset) are stored solely as HMAC-SHA256 hashes with 10-min expiry, 60s cooldown, 5-attempt cap, and isolated by <code>purpose</code>.</li>
                <li>Every database query is parameterized to prevent SQL injection, and composite foreign keys isolate each student&apos;s data.</li>
                <li>Repeated failed logins (5 tries) lock the account for 30 minutes; auth &amp; admin routes use strict rate limiters and Zod input validation.</li>
                <li>Verified profile details (enrollment, name, department, and email) are locked on both frontend and backend (<code>403</code>) after signup.</li>
                <li>CSV exports neutralize formula-injection characters (<code>=</code>, <code>+</code>, <code>-</code>, <code>@</code>, tab, CR) so spreadsheets open safely.</li>
                <li>Admin access uses separate credentials, a stricter <code>SameSite=Strict</code> cookie, and logs every action in <code>admin_audit_logs</code>.</li>
              </ul>
            </div>
            <div className="doc-mini">
              <h3>How I tested it</h3>
              <ul className="doc-list">
                <li><strong>Unit tests:</strong> Exact boundary cases (<code>15/20</code>, <code>14/20</code>, <code>16/20</code>, <code>0/0</code>, cancelled classes, streaks, and upcoming class detection).</li>
                <li><strong>API tests:</strong> Covers auth, CSRF protection, duplicate prevention, data isolation, and the fixed 75% rule.</li>
                <li><strong>Type checks &amp; builds:</strong> Strict TypeScript checks and clean production builds across backend and frontend.</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="card doc-note doc-reveal" style={{ animationDelay: '380ms' }}>
          <Rocket size={18} style={{ color: 'var(--saffron)', flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Future ideas:</strong> Adding more official CURAJ department syllabus PDFs as students share them,
            optional browser push reminders before morning lectures, and semester-to-semester comparison charts.
          </div>
        </section>
      </main>

      <footer className="site-footer muted">
        <span>Made with ❤️ for CURAJ students</span>
        <div className="actions">
          <Link to="/about">About</Link>
          <Link to="/feedback">Feedback</Link>
        </div>
      </footer>
    </div>
  );
}
