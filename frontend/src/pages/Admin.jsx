import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { checkAdminAccess } from "../services/api";

export default function Admin() {
  const { user } = useAuth();
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function verifyBackendAdmin() {
      try {
        const data = await checkAdminAccess();
        if (active) {
          setStatusMessage(data.message);
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.error || "Unable to verify admin access."
          );
        }
      }
    }

    verifyBackendAdmin();
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="container py-5">
      <div className="heritage-card p-4 p-md-5">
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
    </main>
  );
}
