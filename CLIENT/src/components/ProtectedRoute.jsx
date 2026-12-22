import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PageLoader } from './LoadingScreen';

// roles: any of user.roles (student, faculty, admin, hr, accounts, hod ...). The server re-checks every request.
export default function ProtectedRoute({ roles, children }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <PageLoader />;
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname }} replace />;
  if (roles && !roles.some((r) => user.roles.includes(r))) return <div className="page"><div className="alert alert--error">This page is not available for your account or sign-in type.</div></div>;
  return children;
}
