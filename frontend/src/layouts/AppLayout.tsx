import {
  BarChart3,
  Bell,
  BookOpen,
  Calculator,
  CalendarDays,
  Clock,
  Info,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { readOnboardingPrefs } from '../components/ImportSubjectsModal';
import Logo from '../components/Logo';
import NotificationBell from '../components/NotificationBell';
import ThemeToggle from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { DataProvider, useData } from '../context/DataContext';
import { useAction } from '../hooks/useAction';

const LINKS = [
  ['/dashboard', 'Dashboard', LayoutDashboard],
  ['/subjects', 'My Subjects', BookOpen],
  ['/timetable', 'Timetable', Clock],
  ['/calendar', 'Attendance Calendar', CalendarDays],
  ['/calculator', 'Bunk Calculator', Calculator],
  ['/analytics', 'Analytics', BarChart3],
  ['/notifications', 'Notifications', Bell],
  ['/settings', 'Settings', Settings],
] as const;

const MOBILE_LINKS = [
  ['/dashboard', 'Home', LayoutDashboard],
  ['/subjects', 'Subjects', BookOpen],
  ['/timetable', 'Schedule', Clock],
  ['/calculator', 'Calc', Calculator],
  ['/calendar', 'Calendar', CalendarDays],
] as const;

function TopBar({ onMenu }: { onMenu: () => void }) {
  const { user } = useAuth();
  const { semester } = useData();
  const prefs = readOnboardingPrefs();
  const fallbackLabel = [prefs.program, prefs.semester ? `Semester ${prefs.semester}` : ''].filter(Boolean).join(' · ');
  const semesterLabel = semester.name === 'Current semester' && fallbackLabel ? fallbackLabel : semester.name;
  return (
    <div className="topbar">
      <button className="icon-button menu-button" onClick={onMenu} aria-label="Open menu">
        <Menu size={22} />
      </button>
      <span className="muted">{semesterLabel}</span>
      <ThemeToggle />
      <NotificationBell />
      <NavLink to="/settings" className="avatar" aria-label="Your profile">
        {user?.name.charAt(0).toUpperCase()}
      </NavLink>
    </div>
  );
}

export default function AppLayout() {
  const { logout } = useAuth();
  const { run } = useAction();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <DataProvider>
      <div className="shell">
        <aside className={`sidebar ${open ? 'open' : ''}`}>
          <div className="sidebar-head">
            <Logo to="/dashboard" />
            <button className="icon-button menu-button" onClick={() => setOpen(false)} aria-label="Close menu">
              <X size={20} />
            </button>
          </div>
          <nav aria-label="Main">
            {LINKS.map(([to, label, Icon]) => (
              <NavLink key={to} to={to} className="nav-link">
                <Icon size={18} /> {label}
              </NavLink>
            ))}
          </nav>
          <div className="sidebar-footer">
            <NavLink to="/about" className="nav-link">
              <Info size={18} /> About
            </NavLink>
            <button className="nav-link logout" onClick={() => run(logout)}>
              <LogOut size={18} /> Log out
            </button>
          </div>
        </aside>
        {open && <div className="backdrop" onClick={() => setOpen(false)} />}

        <div className="main">
          <TopBar onMenu={() => setOpen(true)} />
          <main className="content">
            <Outlet />
          </main>
          <nav className="bottom-nav no-print" aria-label="Quick navigation">
            {MOBILE_LINKS.map(([to, label, Icon]) => (
              <NavLink key={to} to={to} className="bottom-nav-link">
                <Icon size={19} />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>
      </div>
    </DataProvider>
  );
}
