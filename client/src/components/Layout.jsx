import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Layout() {
  const { user, logout } = useAuth();
  return (
    <>
      <header className="navbar">
        <Link to="/" className="brand">ApplyTrack</Link>
        {user && (
          <nav>
            <span className="muted">Hi, {user.name}</span>
            <Link to="/applications/new" className="btn btn-primary">+ Add application</Link>
            <button type="button" className="btn" onClick={logout}>Log out</button>
          </nav>
        )}
      </header>
      <main className="container">
        <Outlet />
      </main>
    </>
  );
}
