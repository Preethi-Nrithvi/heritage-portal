import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { checkAdminAccess, getAdminSites } from "../services/api";

export default function Admin() {
  const { user } = useAuth();
  const [statusMessage, setStatusMessage] = useState("");
  const [pendingCount, setPendingCount] = useState(null);
  const [loadingCount, setLoadingCount] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setLoadingCount(true);
      setError("");
      try {
        const [accessData, queueData] = await Promise.all([
          checkAdminAccess(),
          getAdminSites({ status: "pending", page: 1, perPage: 1 }),
        ]);
        if (active) {
          setStatusMessage(accessData.message);
          setPendingCount(queueData.total ?? 0);
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.error || "Unable to load admin dashboard."
          );
        }
      } finally {
        if (active) {
          setLoadingCount(false);
        }
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="container py-5">
      <div className="heritage-card p-4 p-md-5 mb-4">
        <span
          className="badge mb-2"
          style={{ backgroundColor: "var(--heritage-gold)", color: "#3B2A20" }}
        >
          Admin Area
        </span>
        <h1 className="heritage-heading mb-3">Admin Dashboard</h1>
        <p className="mb-3">
          Welcome, <strong>{user?.name}</strong>. Only administrators can open
          this page.
        </p>

        {statusMessage && (
          <div className="alert alert-success mb-0" role="status">
            {statusMessage}
          </div>
        )}

        {error && (
          <div className="alert alert-danger mb-0" role="alert">
            {error}
          </div>
        )}
      </div>

      <div className="row g-4">
        <div className="col-md-6">
          <div className="heritage-card p-4 h-100 d-flex flex-column justify-content-between">
            <div>
              <span
                className="status-badge status-badge-pending mb-3"
              >
                Pending Review
              </span>
              <h2
                className="h4 fw-bold mb-2"
                style={{ color: "var(--deep-brown)" }}
              >
                Heritage Site Approval Queue
              </h2>
              <p className="text-muted mb-3">
                {loadingCount
                  ? "Checking pending submissions..."
                  : `${pendingCount ?? 0} pending site${
                      pendingCount === 1 ? "" : "s"
                    } waiting for review.`}
              </p>
            </div>

            <div>
              <Link to="/admin/queue" className="btn heritage-btn-primary">
                Open Approval Queue
              </Link>
            </div>
          </div>
        </div>

        <div className="col-md-6">
          <div className="heritage-card p-4 h-100 d-flex flex-column justify-content-between">
            <div>
              <span
                className="badge mb-3"
                style={{
                  backgroundColor: "var(--heritage-gold)",
                  color: "var(--deep-brown)",
                }}
              >
                Calendar
              </span>
              <h2
                className="h4 fw-bold mb-2"
                style={{ color: "var(--deep-brown)" }}
              >
                Events &amp; Festival Calendar
              </h2>
              <p className="text-muted mb-3">
                Add, edit, or remove cultural events and festivals across Karnataka.
              </p>
            </div>

            <div>
              <Link to="/admin/events" className="btn heritage-btn-primary">
                Manage Events
              </Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
