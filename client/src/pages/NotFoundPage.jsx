import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="empty card">
      <h2>Page not found</h2>
      <Link to="/">Go to dashboard</Link>
    </div>
  );
}
