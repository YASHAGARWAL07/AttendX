function scorePassword(password: string) {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  return Math.min(4, score);
}

const LEVELS = [
  { label: 'Too short', color: '#c44536', width: '20%' },
  { label: 'Weak', color: '#e58b32', width: '35%' },
  { label: 'Fair', color: '#d49a24', width: '58%' },
  { label: 'Good', color: '#4d8b62', width: '80%' },
  { label: 'Strong', color: '#25603a', width: '100%' },
];

export default function PasswordStrength({ password }: { password: string }) {
  if (!password) return null;
  const level = LEVELS[password.length < 8 ? 0 : scorePassword(password)];
  return (
    <div className="pw-strength" aria-live="polite">
      <div className="pw-strength-track">
        <span style={{ width: level.width, background: level.color }} />
      </div>
      <small style={{ color: level.color }}>{level.label}</small>
    </div>
  );
}
