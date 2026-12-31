import { Link } from 'react-router-dom';

export default function Logo({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="logo">
      <img src="/favicon.svg" alt="" width="30" height="30" />
      <span>Attend<b>X</b></span>
    </Link>
  );
}
