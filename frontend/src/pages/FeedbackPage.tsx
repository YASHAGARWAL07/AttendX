import { Star } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Field } from '../components/Field';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { useAction } from '../hooks/useAction';
import { api } from '../services/api';

const CATEGORIES = [
  ['general', 'General feedback'],
  ['feature', 'Feature request'],
  ['bug', 'Bug report'],
  ['curriculum', 'Missing / wrong CURAJ syllabus'],
] as const;

export default function FeedbackPage() {
  const { user } = useAuth();
  const { busy, error, run } = useAction();
  const [category, setCategory] = useState<(typeof CATEGORIES)[number][0]>('general');
  const [rating, setRating] = useState<number>(0);
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    run(async () => {
      await api.post('/feedback', {
        category,
        rating: rating || null,
        message: message.trim(),
      });
      setMessage('');
      setRating(0);
      setSubmitted(true);
    }, 'Thanks for your feedback!');
  }

  return (
    <div className="landing">
      <header>
        <Logo to={user ? '/dashboard' : '/'} />
        <nav className="actions">
          <ThemeToggle />
          <Link to="/about" className="button">About</Link>
          <Link to={user ? '/dashboard' : '/login'} className="button primary">
            {user ? 'Dashboard' : 'Log in'}
          </Link>
        </nav>
      </header>

      <main className="feedback-wrap">
        <div className="card form">
          <h1>Send Feedback</h1>
          <p className="muted">
            Help make AttendX better for CURAJ students — report bugs, suggest features, or flag missing subjects for
            your department.
          </p>

          {submitted ? (
            <>
              <p role="status">Your feedback has been saved. Thank you for taking the time!</p>
              <div className="actions">
                <button className="button" type="button" onClick={() => setSubmitted(false)}>
                  Send another
                </button>
                <Link to={user ? '/dashboard' : '/'} className="button primary">
                  {user ? 'Back to dashboard' : 'Back to home'}
                </Link>
              </div>
            </>
          ) : (
            <form className="form" onSubmit={submit}>
              <Field label="Category">
                <select value={category} onChange={(e) => setCategory(e.target.value as typeof category)}>
                  {CATEGORIES.map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </Field>

              <div className="field">
                <label>Rating (optional)</label>
                <div className="actions" role="group" aria-label="Rate AttendX from 1 to 5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      className={`icon-button star ${rating >= star ? 'active' : ''}`}
                      onClick={() => setRating(rating === star ? 0 : star)}
                      aria-label={`${star} star${star === 1 ? '' : 's'}`}
                      aria-pressed={rating === star}
                    >
                      <Star size={20} fill={rating >= star ? 'currentColor' : 'none'} />
                    </button>
                  ))}
                </div>
              </div>

              <Field label="Message" hint="At least 5 characters (max 2000)">
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  minLength={5}
                  maxLength={2000}
                  rows={5}
                  placeholder="Share what's working well, what's broken, or what we should add next…"
                  required
                />
              </Field>

              {error && <p className="error" role="alert">{error}</p>}
              <button className="button primary" disabled={busy}>
                {busy ? 'Sending…' : 'Submit feedback'}
              </button>
            </form>
          )}
        </div>
        <p className="muted" style={{ textAlign: 'center', marginTop: '1rem', fontSize: '0.9rem' }}>
          Need direct help or profile corrections? Contact us at{' '}
          <a href="mailto:yashagarwal.connect@gmail.com">yashagarwal.connect@gmail.com</a>.
        </p>
      </main>
    </div>
  );
}
