import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Field, PasswordInput } from '../components/Field';
import Logo from '../components/Logo';
import PasswordStrength from '../components/PasswordStrength';
import { useAuth } from '../context/AuthContext';
import { getDepartmentPrograms, getProgramSemesterList } from '../data/curajPrograms';
import { CURAJ_SCHOOLS } from '../data/curajSchools';
import { useAction } from '../hooks/useAction';
import { api } from '../services/api';

const ONBOARDING_PREFS_KEY = 'attendx_onboarding_prefs';

interface CatalogSchool {
  id: number;
  name: string;
  departments: {
    id: number;
    name: string;
    programs: { id: number; name: string; semesters: number }[];
  }[];
}

export default function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const isRegister = mode === 'register';
  const { login, register } = useAuth();
  const { busy, error, run } = useAction();
  const [form, setForm] = useState({
    name: '',
    enrollment: '',
    school: '',
    department: '',
    program: '',
    semester: '',
    identifier: '',
    password: '',
    confirm: '',
    otp: '',
  });
  const [mismatch, setMismatch] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [liveCatalog, setLiveCatalog] = useState<CatalogSchool[]>([]);

  useEffect(() => {
    if (!isRegister) return;
    api
      .get<{ schools: CatalogSchool[] }>('/catalog')
      .then((res) => {
        if (res.schools.length > 0) setLiveCatalog(res.schools);
      })
      .catch(() => {
        // Fall back to built-in static CURAJ lists if catalog endpoint is empty/unavailable.
      });
  }, [isRegister]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const bind = (key: keyof typeof form, required = true) => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) => {
      setForm({ ...form, [key]: e.target.value });
      setMismatch(false);
    },
    required,
  });

  const schoolList = liveCatalog.length > 0
    ? liveCatalog.map((s) => ({
        school: s.name,
        departments: s.departments.map((d) => d.name),
      }))
    : CURAJ_SCHOOLS;

  const selectedSchool = schoolList.find((s) => s.school === form.school);
  const departments = selectedSchool?.departments ?? [];
  const liveDept = liveCatalog
    .flatMap((s) => s.departments)
    .find((d) => d.name === form.department);
  const programs = liveDept && liveDept.programs.length > 0
    ? liveDept.programs.map((p) => p.name)
    : form.department
      ? getDepartmentPrograms(form.department).map((p) => p.name)
      : [];
  const liveProgram = liveDept?.programs.find((p) => p.name === form.program);
  const semesters = liveProgram
    ? Array.from({ length: liveProgram.semesters }, (_, i) => i + 1)
    : form.department && form.program
      ? getProgramSemesterList(form.department, form.program)
      : [];
  const normalizedEnrollment = form.enrollment.trim().toUpperCase().replace(/\s+/g, '');
  const derivedEmail = normalizedEnrollment ? `${normalizedEnrollment.toLowerCase()}@curaj.ac.in` : '';

  function changeSchool(school: string) {
    setForm({ ...form, school, department: '', program: '', semester: '' });
  }

  function changeDepartment(department: string) {
    setForm({ ...form, department, program: '', semester: '' });
  }

  function changeProgram(program: string) {
    setForm({ ...form, program, semester: '' });
  }

  function sendOtp() {
    run(async () => {
      await api.post('/auth/send-otp', {
        name: form.name.trim(),
        enrollment: normalizedEnrollment,
      });
      setOtpSent(true);
      setCooldown(60);
    }, `Verification OTP sent to ${derivedEmail}`);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (isRegister && !otpSent) {
      if (form.password !== form.confirm) return setMismatch(true);
      return sendOtp();
    }
    if (isRegister && form.password !== form.confirm) return setMismatch(true);
    run(
      async () => {
        if (isRegister) {
          if (form.department || form.program || form.semester) {
            try {
              localStorage.setItem(
                ONBOARDING_PREFS_KEY,
                JSON.stringify({
                  department: form.department,
                  program: form.program,
                  semester: form.semester,
                }),
              );
            } catch {
              // ignore storage errors
            }
          }
          const semesterLabel = [
            form.program,
            form.semester ? `Semester ${form.semester}` : '',
          ].filter(Boolean).join(' · ').slice(0, 60);
          await register({
            name: form.name,
            enrollment: normalizedEnrollment,
            department: form.department,
            semesterName: semesterLabel || undefined,
            otp: form.otp.trim(),
            password: form.password,
          });
        } else {
          await login(form.identifier, form.password);
        }
      },
      isRegister ? 'Welcome to AttendX' : 'Welcome back',
    );
  }

  return (
    <div className="auth">
      <Logo />
      <form onSubmit={submit} className="card form">
        <h1>{isRegister ? (otpSent ? 'Verify your email' : 'Create your account') : 'Welcome back'}</h1>
        <p className="muted">
          {isRegister
            ? otpSent
              ? `Enter the 6-digit OTP sent to ${derivedEmail}.`
              : 'Sign up with your CURAJ enrollment number.'
            : 'Log in with your enrollment number or email.'}
        </p>

        {isRegister ? (
          otpSent ? (
            <>
              <Field label="CURAJ email">
                <input value={derivedEmail} disabled readOnly />
              </Field>
              <Field label="6-digit verification OTP" hint="Expires in 10 minutes">
                <input
                  value={form.otp}
                  onChange={(e) => setForm({ ...form, otp: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  minLength={6}
                  placeholder="000000"
                  required
                  autoFocus
                />
              </Field>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <button
                  type="button"
                  className="link"
                  disabled={busy || cooldown > 0}
                  onClick={sendOtp}
                >
                  {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
                </button>
                <button
                  type="button"
                  className="link"
                  disabled={busy}
                  onClick={() => { setOtpSent(false); setForm({ ...form, otp: '' }); }}
                >
                  Change details
                </button>
              </div>
            </>
          ) : (
            <>
              <Field label="Full name">
                <input {...bind('name')} maxLength={60} autoComplete="name" />
              </Field>
              <Field
                label="CURAJ enrollment number"
                hint={derivedEmail ? `OTP will be sent to: ${derivedEmail}` : 'Example: 2024BTCSE000'}
              >
                <input {...bind('enrollment')} maxLength={30} placeholder="2024BTCSE000" autoComplete="username" />
              </Field>
              <Field label="School">
                <select value={form.school} onChange={(e) => changeSchool(e.target.value)} required>
                  <option value="">Select your school</option>
                  {schoolList.map((s) => (
                    <option key={s.school} value={s.school}>{s.school}</option>
                  ))}
                </select>
              </Field>
              <Field label="Department">
                <select
                  value={form.department}
                  onChange={(e) => changeDepartment(e.target.value)}
                  disabled={!form.school}
                  required
                >
                  <option value="">
                    {form.school ? 'Select your department' : 'Select a school first'}
                  </option>
                  {departments.map((dept) => (
                    <option key={dept} value={dept}>{dept}</option>
                  ))}
                </select>
              </Field>
              {programs.length > 0 && (
                <div className="row">
                  <Field label="Program">
                    <select value={form.program} onChange={(e) => changeProgram(e.target.value)} required>
                      <option value="">Select program</option>
                      {programs.map((prog) => (
                        <option key={prog} value={prog}>{prog}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Semester">
                    <select
                      value={form.semester}
                      onChange={(e) => setForm({ ...form, semester: e.target.value })}
                      disabled={!form.program}
                      required
                    >
                      <option value="">
                        {form.program ? 'Select semester' : 'Select program first'}
                      </option>
                      {semesters.map((sem) => (
                        <option key={sem} value={sem}>Semester {sem}</option>
                      ))}
                    </select>
                  </Field>
                </div>
              )}
              <Field label="Password" hint="At least 8 characters">
                <PasswordInput
                  {...bind('password')}
                  minLength={8}
                  autoComplete="new-password"
                />
              </Field>
              <PasswordStrength password={form.password} />
              <Field label="Confirm password">
                <PasswordInput {...bind('confirm')} autoComplete="new-password" />
              </Field>
            </>
          )
        ) : (
          <>
            <Field label="Enrollment number or email">
              <input
                {...bind('identifier')}
                maxLength={254}
                placeholder="2024BTCSE000 or name@curaj.ac.in"
                autoComplete="username"
              />
            </Field>
            <Field label="Password">
              <PasswordInput
                {...bind('password')}
                autoComplete="current-password"
              />
            </Field>
          </>
        )}

        {(mismatch || error) && (
          <p className="error" role="alert">{mismatch ? 'The passwords do not match' : error}</p>
        )}
        <button className="button primary" disabled={busy}>
          {busy
            ? 'Please wait…'
            : isRegister
              ? otpSent
                ? 'Verify & create account'
                : 'Send verification OTP'
              : 'Log in'}
        </button>
        {!isRegister && (
          <p className="muted switch">
            <Link to="/forgot-password">Forgot password?</Link>
          </p>
        )}
        <p className="muted switch">
          {isRegister ? 'Already have an account? ' : 'New to AttendX? '}
          <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Log in' : 'Create one'}</Link>
        </p>
        {!isRegister && (
          <p className="muted switch" style={{ fontSize: '0.82rem', marginTop: '-0.25rem' }}>
            <Link to="/admin">Admin login</Link>
          </p>
        )}
      </form>
    </div>
  );
}
