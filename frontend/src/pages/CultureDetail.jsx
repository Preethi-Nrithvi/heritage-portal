import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import AuthImage from "../components/AuthImage";
import { useAuth } from "../context/AuthContext";
import { getCultureById } from "../services/api";
import { CULTURE_TYPE_LABELS } from "./Culture";

export default function CultureDetail() {
  const { id } = useParams();
  const location = useLocation();
  const successMessage = location.state?.successMessage || "";
  const { user } = useAuth();

  const [entry, setEntry] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadEntry = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getCultureById(id);
      setEntry(data.entry);
    } catch (err) {
      if (err.response?.status === 404) {
        setError("This culture entry could not be found or is awaiting approval.");
      } else {
        setError(
          err.response?.data?.error ||
            "Unable to load culture entry details. Please try again."
        );
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadEntry();
  }, [loadEntry]);

  const isOwner = Boolean(user && entry && entry.submitted_by === user.id);
  const isAdmin = Boolean(user && user.role === "admin");
  const canEdit = Boolean(
    entry && (isAdmin || (isOwner && entry.status !== "approved"))
  );

  return (
    <main className="container py-4 py-md-5">
      <div className="mb-3">
        <Link to="/culture" className="heritage-link text-decoration-none">
          &larr; Back to Culture
        </Link>
      </div>

      {successMessage && (
        <div className="alert alert-success" role="status">
          {successMessage}
        </div>
      )}

      {loading && (
        <div className="heritage-card p-5 text-center">
          <div className="spinner-border text-secondary mb-2" role="status" />
          <p className="mb-0">Loading culture entry...</p>
        </div>
      )}

      {!loading && error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && entry && (
        <article className="heritage-card overflow-hidden">
          {entry.cover_photo?.url && (
            <AuthImage
              url={entry.cover_photo.url}
              alt={entry.title_en}
              requiresAuth={
                entry.status !== "approved" ||
                entry.cover_photo.status !== "approved"
              }
              className="w-100"
              style={{ maxHeight: "420px", objectFit: "cover" }}
            />
          )}

          <div className="p-3 p-md-4 p-lg-5">
            <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
              <div className="d-flex flex-wrap align-items-center gap-2">
                <span
                  className="badge"
                  style={{
                    backgroundColor: "var(--heritage-gold)",
                    color: "var(--deep-brown)",
                  }}
                >
                  {CULTURE_TYPE_LABELS[entry.type] || entry.type}
                </span>
                {entry.district && (
                  <span className="badge bg-light text-dark border">
                    {entry.district.name_en}
                  </span>
                )}
                {(isOwner || isAdmin) && (
                  <span className={`status-badge status-badge-${entry.status}`}>
                    {entry.status}
                  </span>
                )}
              </div>

              {canEdit && (
                <Link
                  to={`/culture/${entry.id}/edit`}
                  className="btn heritage-btn-primary"
                >
                  Edit Entry
                </Link>
              )}
            </div>

            {entry.status === "rejected" && entry.reject_reason && (isOwner || isAdmin) && (
              <div className="alert alert-danger mb-3" role="alert">
                <strong>Rejection reason:</strong> {entry.reject_reason}
              </div>
            )}

            <h1 className="heritage-heading mb-1">{entry.title_en}</h1>
            {entry.title_kn && (
              <p
                className="kannada-text mb-3"
                style={{
                  fontSize: "20px",
                  fontWeight: 600,
                  color: "var(--heritage-maroon)",
                }}
              >
                {entry.title_kn}
              </p>
            )}

            <div className="mt-3 mb-4">
              <p
                className="mb-3"
                style={{ color: "var(--body-text)", whiteSpace: "pre-line" }}
              >
                {entry.description_en}
              </p>

              {entry.description_kn && (
                <p
                  className="kannada-text mb-0"
                  style={{ color: "var(--body-text)", whiteSpace: "pre-line" }}
                >
                  {entry.description_kn}
                </p>
              )}
            </div>

            {entry.ingredients && (
              <section
                className="p-3 rounded-3 mb-4"
                style={{
                  backgroundColor: "var(--cream-bg)",
                  border: "1px solid var(--border-gray)",
                }}
              >
                <h2
                  className="h5 fw-bold mb-2"
                  style={{ color: "var(--deep-brown)" }}
                >
                  Ingredients
                </h2>
                <p className="mb-0" style={{ whiteSpace: "pre-line" }}>
                  {entry.ingredients}
                </p>
              </section>
            )}

            <div
              className="pt-3 border-top"
              style={{ fontSize: "14px", color: "var(--body-text)" }}
            >
              <strong>Source:</strong> {entry.source}
            </div>
          </div>
        </article>
      )}
    </main>
  );
}
