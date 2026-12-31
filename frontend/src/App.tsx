import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Loader } from './components/States';
import { useAuth } from './context/AuthContext';
import { api } from './services/api';
import AppLayout from './layouts/AppLayout';
import AboutPage from './pages/AboutPage';
import AdminPage from './pages/AdminPage';
import AuthPage from './pages/AuthPage';
import CalculatorPage from './pages/CalculatorPage';
import CalendarPage from './pages/CalendarPage';
import DashboardPage from './pages/DashboardPage';
import FeedbackPage from './pages/FeedbackPage';
import LandingPage from './pages/LandingPage';
import NotFoundPage from './pages/NotFoundPage';
import NotificationsPage from './pages/NotificationsPage';
import ProjectDocsPage from './pages/ProjectDocsPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import SettingsPage from './pages/SettingsPage';
import SubjectDetailPage from './pages/SubjectDetailPage';
import SubjectsPage from './pages/SubjectsPage';
import TimetablePage from './pages/TimetablePage';
import TrackerPage from './pages/TrackerPage';

// Charts are the heaviest dependency, so they load only when needed.
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'));

export default function App() {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();

  useEffect(() => {
    if (pathname.startsWith('/admin')) return;
    try {
      if (sessionStorage.getItem('attendx_view_counted')) return;
      sessionStorage.setItem('attendx_view_counted', '1');
    } catch {
      // ignore storage errors
    }
    api.post('/info/view').catch(() => {
      // non-critical view counter
    });
  }, [pathname]);

  if (loading) return <Loader />;

  const guest = (page: React.ReactNode) => (user ? <Navigate to="/dashboard" replace /> : page);

  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/docs" element={<ProjectDocsPage />} />
      <Route path="/admin" element={<AdminPage />} />
      <Route path="/feedback" element={<FeedbackPage />} />
      <Route path="/login" element={guest(<AuthPage key="login" mode="login" />)} />
      <Route path="/register" element={guest(<AuthPage key="register" mode="register" />)} />
      <Route path="/forgot-password" element={guest(<ResetPasswordPage />)} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      <Route element={user ? <AppLayout /> : <Navigate to="/login" replace />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/subjects" element={<SubjectsPage />} />
        <Route path="/subjects/:id" element={<SubjectDetailPage />} />
        <Route path="/tracker" element={<TrackerPage />} />
        <Route path="/calculator" element={<CalculatorPage />} />
        <Route path="/timetable" element={<TimetablePage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route
          path="/analytics"
          element={
            <Suspense fallback={<Loader />}>
              <AnalyticsPage />
            </Suspense>
          }
        />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
