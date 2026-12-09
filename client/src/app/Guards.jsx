import { Navigate, Link } from 'react-router-dom';
import { ShieldAlert, FileQuestion } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Spinner } from '../components/Feedback';
import { getDefaultRouteForRole } from '../utils/formatters';

export function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export function RoleRoute({ roles, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) {
    return <ForbiddenPage />;
  }
  return children;
}

export function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
}

export function ForbiddenPage() {
  const { user } = useAuth();
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="p-4 rounded-full bg-red-50 text-red-600 mb-4">
        <ShieldAlert className="w-10 h-10" />
      </div>
      <h1 className="text-2xl font-bold text-navy-900">403 — Access Denied</h1>
      <p className="mt-2 text-sm text-slate-600 max-w-md">
        Your role ({user?.role}) does not have permission to access this module.
      </p>
      <Link
        to={getDefaultRouteForRole(user?.role)}
        className="mt-5 px-4 py-2 text-sm font-medium text-white bg-navy-900 rounded-lg hover:bg-navy-700"
      >
        Go to Home
      </Link>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="p-4 rounded-full bg-navy-50 text-navy-700 mb-4">
        <FileQuestion className="w-10 h-10" />
      </div>
      <h1 className="text-2xl font-bold text-navy-900">404 — Page Not Found</h1>
      <p className="mt-2 text-sm text-slate-600">The requested page does not exist.</p>
      <Link
        to="/"
        className="mt-5 px-4 py-2 text-sm font-medium text-white bg-navy-900 rounded-lg hover:bg-navy-700"
      >
        Return Home
      </Link>
    </div>
  );
}
