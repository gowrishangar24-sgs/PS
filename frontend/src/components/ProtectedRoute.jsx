import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ roles, redirectTo = '/login', children }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <div className="py-5 text-center text-muted">Loading…</div>;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (roles && !roles.includes(user.role)) {
    if (user.role === 'admin1') return <Navigate to="/admin-1/dashboard" replace />;
    if (user.role === 'admin2') return <Navigate to="/admin-2/dashboard" replace />;
    return <Navigate to="/" replace />;
  }
  return children;
}
