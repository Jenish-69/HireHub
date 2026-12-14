import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import type { UserRole } from '../auth/auth';

export default function RequireAuth({ roles }: { roles?: UserRole[] }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <main className="auth-loading" role="status">
        Checking your session...
      </main>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  if (roles && !roles.includes(user.role)) {
    const destination = user.role === 'STUDENT'
      ? '/dashboard/student'
      : user.role === 'RECRUITER'
        ? '/dashboard/recruiter'
        : '/dashboard/admin';
    return <Navigate to={destination} replace />;
  }
  return <Outlet />;
}
