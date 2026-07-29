import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLES, homeFor } from '../lib/roles.js';

/**
 * Client-side RBAC guard. Server enforces the real rules; this is UX only —
 * redirects unauthenticated users to /login and role-mismatches to their home.
 *
 * SUPER_ADMIN passes every check, matching authorize() on the server.
 */
export default function ProtectedRoute({ roles, children }) {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  const allowed =
    !roles?.length || roles.includes(user.role) || user.role === ROLES.SUPER_ADMIN;
  if (!allowed) {
    return <Navigate to={homeFor(user.role)} replace />;
  }
  return children;
}
