import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children, requiredRole }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <main className="container py-5">
        <div className="heritage-card p-4 text-center">
          <div className="spinner-border text-secondary mb-2" role="status" />
          <p className="mb-0">Checking your session...</p>
        </div>
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (requiredRole && user.role !== requiredRole) {
    return (
      <main className="container py-5">
        <div className="row justify-content-center">
          <div className="col-md-7">
            <div className="heritage-card p-4 text-center">
              <h1 className="heritage-heading h2 mb-3">Access Denied</h1>
              <p className="mb-4">
                This page is restricted to administrators. You are currently
                signed in as a <strong>{user.role}</strong>.
              </p>
              <Link to="/" className="btn heritage-btn-primary">
                Return Home
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return children;
}
