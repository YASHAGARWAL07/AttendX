import { Link } from 'react-router-dom';

export default function Logo({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="logo">
      <img src="/attendx-icon.png" alt="" width="32" height="32" style={{ borderRadius: 7 }} />
      <span>Attend<b>X</b></span>
    </Link>
  );
}
