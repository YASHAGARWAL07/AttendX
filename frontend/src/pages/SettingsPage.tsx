import { LogOut } from 'lucide-react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import PasswordForm from '../components/settings/PasswordForm';
import ProfileForm from '../components/settings/ProfileForm';
import SemesterSettings from '../components/settings/SemesterSettings';
import { useAuth } from '../context/AuthContext';
import { useAction } from '../hooks/useAction';

export default function SettingsPage() {
  const { logout } = useAuth();
  const { run } = useAction();

  return (
    <>
      <PageHeader title="Settings" />
      <div className="settings">
        <ProfileForm />
        <SemesterSettings />
        <PasswordForm />
        <section className="card">
          <h2>Session & Info</h2>
          <p className="muted">Log out on this device, learn about AttendX, or share feedback.</p>
          <div className="actions">
            <button className="button" onClick={() => run(logout)}>
              <LogOut size={16} /> Log out
            </button>
            <Link to="/about" className="button">About</Link>
            <Link to="/feedback" className="button">Feedback</Link>
            <a href="mailto:yashagarwal.connect@gmail.com" className="button">Contact us</a>
          </div>
          <p className="muted" style={{ marginTop: '0.75rem', marginBottom: 0, fontSize: '0.88rem' }}>
            Contact us: <a href="mailto:yashagarwal.connect@gmail.com">yashagarwal.connect@gmail.com</a>
          </p>
        </section>
      </div>
    </>
  );
}
