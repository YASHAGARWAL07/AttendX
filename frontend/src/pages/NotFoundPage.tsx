import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="center">
      <h1>Page not found</h1>
      <Link to="/" className="button primary">Back to home</Link>
    </div>
  );
}
