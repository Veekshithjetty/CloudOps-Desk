import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ErrorState, Spinner } from './Feedback';

export default function ProtectedRoute() {
  const { user, loading, restoreError, retryRestore, logout } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner label="Checking your session…" className="min-h-screen" />;
  if (restoreError) {
    return (
      <div className="mx-auto max-w-lg space-y-3 px-4 py-16">
        <ErrorState message={`Could not restore your session: ${restoreError}`} onRetry={retryRestore} />
        <Link to="/login" onClick={logout} className="btn-secondary">
          Sign in again
        </Link>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { user, loading } = useAuth();
  if (loading) return <Spinner label="Checking your session…" className="min-h-screen" />;
  if (user) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
