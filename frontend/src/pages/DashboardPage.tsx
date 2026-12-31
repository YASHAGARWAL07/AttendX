import { CalendarCheck2, Clock3, GraduationCap, Info, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { formatPercentage } from '../../../shared/attendance';
import AnnouncementBanner from '../components/AnnouncementBanner';
import DaySchedule from '../components/DaySchedule';
import ImportSubjectsModal, { readOnboardingPrefs } from '../components/ImportSubjectsModal';
import MonthCalendar from '../components/MonthCalendar';
import { EmptyState } from '../components/States';
import SubjectCard from '../components/SubjectCard';
import SubjectForm from '../components/SubjectForm';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { today } from '../utils/date';
import { nextUpcomingClass, overall, scheduleFor, smartTip, streak } from '../utils/insights';

function greeting(hour: number) {
  if (hour < 12) return 'Good morning';
  return hour < 17 ? 'Good afternoon' : 'Good evening';
}

function formatNow(now: Date) {
  const datePart = now.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const timePart = now.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
  return `${datePart} · ${timePart}`;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { subjects, records, timetable } = useData();
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const navigate = useNavigate();
  const prefs = readOnboardingPrefs();

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const total = overall(subjects);
  const schedule = scheduleFor(today(), timetable, records);
  const upcoming = nextUpcomingClass(today(), timetable, records);
  const upcomingName = upcoming ? subjects.find((s) => s.id === upcoming.entry.subjectId)?.name ?? 'Class' : '';
  const days = streak(records);

  return (
    <>
      <header className="page-header">
        <div>
          <h1>{greeting(now.getHours())}, {user?.name.split(' ')[0]}</h1>
          <p className="muted" aria-live="off">{formatNow(now)}</p>
        </div>
      </header>

      <AnnouncementBanner />

      {upcoming && (
        <section className="card upcoming-banner" aria-label="Upcoming class reminder">
          <Clock3 size={18} />
          <p>
            {upcoming.ongoing ? (
              <>Happening now: <strong>{upcomingName}</strong> ({upcoming.entry.startTime}–{upcoming.entry.endTime}{upcoming.entry.room ? ` · ${upcoming.entry.room}` : ''})</>
            ) : (
              <>Up next in {upcoming.minutesUntil >= 60 ? `${Math.floor(upcoming.minutesUntil / 60)}h ${upcoming.minutesUntil % 60}m` : `${upcoming.minutesUntil}m`}: <strong>{upcomingName}</strong> at {upcoming.entry.startTime}{upcoming.entry.room ? ` · ${upcoming.entry.room}` : ''}</>
            )}
          </p>
          <Link to="/timetable" className="link">Mark</Link>
        </section>
      )}

      <section className="summary card" aria-label="Attendance summary">
        <div>
          <span className="muted">Eligible subjects (≥ 75%)</span>
          <p className="figure large">{total.tracked ? `${total.eligible}/${total.tracked}` : '—'}</p>
          <small className="muted">Eligibility is decided per subject independently</small>
        </div>
        <div>
          <span className="muted">Overall attendance (supplementary)</span>
          <p className="figure">{formatPercentage(total.percentage)}</p>
          <small className="muted">{total.attended} of {total.conducted} classes attended</small>
        </div>
        <div className="tip">
          <Info size={19} />
          <p>{smartTip(subjects, schedule.filter((c) => !c.record).length)}</p>
        </div>
      </section>

      <div className="dashboard">
        <section>
          <div className="section-head">
            <h2>Your subjects</h2>
            <div className="actions">
              <Link to="/tracker" className="link">Manual entry</Link>
              <span className="muted">·</span>
              <Link to="/subjects" className="link">Manage</Link>
            </div>
          </div>
          {subjects.length ? (
            <div className="grid">
              {subjects.map((subject) => <SubjectCard key={subject.id} subject={subject} />)}
            </div>
          ) : (
            <EmptyState title="No subjects yet">
              <p className="muted">
                {prefs.program && prefs.semester
                  ? `Prefill your ${prefs.program} Semester ${prefs.semester} subjects and edit anything before saving.`
                  : 'Import your CURAJ semester subjects or add one manually.'}
              </p>
              <div className="actions" style={{ justifyContent: 'center' }}>
                <button className="button accent" onClick={() => setImporting(true)}>
                  <GraduationCap size={16} /> Import CURAJ subjects
                </button>
                <button className="button primary" onClick={() => setAdding(true)}>
                  <Plus size={16} /> Add subject
                </button>
              </div>
            </EmptyState>
          )}
        </section>

        <aside>
          <div className="card streak">
            <CalendarCheck2 size={26} />
            <div>
              <p className="figure">{days} {days === 1 ? 'day' : 'days'}</p>
              <small className="muted">Attendance streak: class days with nothing missed</small>
            </div>
          </div>
          <div className="card today-card">
            <h3>Today</h3>
            <DaySchedule date={today()} />
          </div>
          <div className="card">
            <MonthCalendar records={records} onSelect={(date) => navigate(`/calendar?date=${date}`)} />
            <p className="muted" style={{ marginTop: '0.6rem', fontSize: '0.82rem', textAlign: 'center' }}>
              Tap any date to mark or update attendance
            </p>
          </div>
        </aside>
      </div>
      {adding && <SubjectForm onClose={() => setAdding(false)} />}
      {importing && <ImportSubjectsModal onClose={() => setImporting(false)} />}
    </>
  );
}
