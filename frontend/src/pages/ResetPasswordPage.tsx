import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Field, PasswordInput } from '../components/Field';
import Logo from '../components/Logo';
import PasswordStrength from '../components/PasswordStrength';
import { useAuth } from '../context/AuthContext';
import { useAction } from '../hooks/useAction';
import { api } from '../services/api';
import type { User } from '../types';

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const { busy, error, run } = useAction();

  const [identifier, setIdentifier] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [sentMessage, setSentMessage] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [mismatch, setMismatch] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  function sendOtp() {
    run(async () => {
      const res = await api.post<{ message: string }>('/auth/forgot-password', { identifier: identifier.trim() });
      setSentMessage(res.message);
      setOtpSent(true);
      setCooldown(60);
    });
  }

  function handleRequest(event: FormEvent) {
    event.preventDefault();
    sendOtp();
  }

  function handleReset(event: FormEvent) {
    event.preventDefault();
    if (newPassword !== confirm) return setMismatch(true);
    setMismatch(false);
    run(async () => {
      const res = await api.post<{ user: User }>('/auth/reset-password', {
        identifier: identifier.trim(),
        otp: otp.trim(),
        newPassword,
      });
      setUser(res.user);
      navigate('/dashboard', { replace: true });
    }, 'Password reset successfully');
  }

  return (
    <div className="auth">
      <Logo />
      {!otpSent ? (
        <form onSubmit={handleRequest} className="card form">
          <h1>Reset your password</h1>
          <p className="muted">
            Enter your CURAJ enrollment number or email. We'll send a 6-digit OTP to your linked email.
          </p>
          <Field label="Enrollment number or email">
            <input
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              maxLength={254}
              placeholder="2024BTCSE000 or name@curaj.ac.in"
              required
              autoFocus
            />
          </Field>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="button primary" disabled={busy}>
            {busy ? 'Sending…' : 'Send reset OTP'}
          </button>
          <p className="muted switch">
            <Link to="/login">Back to log in</Link>
          </p>
        </form>
      ) : (
        <form onSubmit={handleReset} className="card form">
          <h1>Enter reset OTP</h1>
          <p className="muted">{sentMessage}</p>
          <Field label="6-digit OTP" hint="Expires in 10 minutes">
            <input
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              minLength={6}
              placeholder="000000"
              required
              autoFocus
            />
          </Field>
          <Field label="New password" hint="At least 8 characters">
            <PasswordInput
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                setMismatch(false);
              }}
              minLength={8}
              autoComplete="new-password"
              required
            />
          </Field>
          <PasswordStrength password={newPassword} />
          <Field label="Confirm new password">
            <PasswordInput
              value={confirm}
              onChange={(e) => {
                setConfirm(e.target.value);
                setMismatch(false);
              }}
              autoComplete="new-password"
              required
            />
          </Field>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <button type="button" className="link" disabled={busy || cooldown > 0} onClick={sendOtp}>
              {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
            </button>
            <button
              type="button"
              className="link"
              disabled={busy}
              onClick={() => { setOtpSent(false); setOtp(''); }}
            >
              Change account
            </button>
          </div>
          {(mismatch || error) && (
            <p className="error" role="alert">{mismatch ? 'The passwords do not match' : error}</p>
          )}
          <button className="button primary" disabled={busy}>
            {busy ? 'Resetting…' : 'Verify & reset password'}
          </button>
          <p className="muted switch">
            <Link to="/login">Back to log in</Link>
          </p>
        </form>
      )}
    </div>
  );
}
