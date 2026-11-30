import { useEffect, useState } from "react";
import { getHealth } from "../services/api";

export default function Home() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function checkBackend() {
      try {
        const data = await getHealth();
        if (active) {
          setHealth(data);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
              err.message ||
              "Could not reach the Flask backend."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    checkBackend();
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="container py-4 py-md-5">
      <section className="heritage-card p-4 p-md-5">
        <h1 className="heritage-heading mb-3">Karnataka Heritage Portal</h1>
        <p className="mb-4">
          Welcome to the Karnataka Heritage Portal — preserving and sharing
          Karnataka&apos;s monuments, traditions, festivals, cuisine, and
          Kannada heritage.
        </p>

        <div className="border-top pt-4">
          <h2 className="h5 fw-semibold mb-3">Backend Connection Status</h2>

          {loading && (
            <div className="d-flex align-items-center gap-2 text-secondary">
              <div
                className="spinner-border spinner-border-sm"
                role="status"
                aria-hidden="true"
              />
              <span>Checking Flask API (/api/health)...</span>
            </div>
          )}

          {!loading && error && (
            <div className="alert alert-danger mb-0" role="alert">
              <strong>Connection failed:</strong> {error}
            </div>
          )}

          {!loading && !error && health && (
            <div className="alert alert-success mb-0" role="status">
              <div>
                <strong>Status:</strong> {health.status}
              </div>
              <div>
                <strong>Service:</strong> {health.service}
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
