import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import AuthImage from "../components/AuthImage";
import { getMySites } from "../services/api";

export default function MySubmissions() {
  const location = useLocation();
  const successMessage = location.state?.successMessage || "";
  const [sites, setSites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function fetchMySites() {
      setLoading(true);
      setError("");
      try {
        const data = await getMySites();
        if (active) {
          setSites(data.items || []);
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.error ||
              "Unable to load your submissions right now."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchMySites();
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="container py-4 py-md-5">
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
        <div>
          <h1 className="heritage-heading mb-1">My Submissions</h1>
          <p className="mb-0 text-muted">
            Track the review status of heritage sites you have contributed.
          </p>
        </div>
        <Link to="/sites/new" className="btn heritage-btn-primary">
          Add Site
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
          <p className="mb-0">Loading your submissions...</p>
        </div>
      )}

      {!loading && error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && sites.length === 0 && (
        <div className="heritage-card p-5 text-center">
          <h2 className="h4 mb-2" style={{ color: "var(--deep-brown)" }}>
            No Submissions Yet
          </h2>
          <p className="mb-3">
            You have not submitted any heritage sites yet. Share a monument, temple, or local landmark to get started.
          </p>
          <Link to="/sites/new" className="btn heritage-btn-primary">
            Add Your First Site
          </Link>
        </div>
      )}

      {!loading && !error && sites.length > 0 && (
        <div className="row g-3">
          {sites.map((site) => {
            const coverPhoto = site.cover_photo || site.photos?.[0] || null;
            return (
              <div className="col-12" key={site.id}>
                <article className="heritage-card p-4 d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
                  <div className="d-flex flex-column flex-sm-row align-items-sm-start gap-3">
                    {coverPhoto?.url && (
                      <AuthImage
                        url={coverPhoto.url}
                        alt={coverPhoto.title_en || site.name_en}
                        requiresAuth={
                          site.status !== "approved" ||
                          coverPhoto.status === "rejected"
                        }
                        className="rounded-3 flex-shrink-0"
                        style={{
                          width: "120px",
                          height: "90px",
                          objectFit: "cover",
                          border: "1px solid var(--border-gray)",
                        }}
                      />
                    )}
                    <div>
                      <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                        <span className={`status-badge status-badge-${site.status}`}>
                          {site.status}
                        </span>
                        {site.district && (
                          <span className="badge bg-light text-dark border">
                            {site.district.name_en}
                          </span>
                        )}
                        {site.category && (
                          <span
                            className="badge"
                            style={{
                              backgroundColor: "var(--heritage-gold)",
                              color: "var(--deep-brown)",
                            }}
                          >
                            {site.category.name_en}
                          </span>
                        )}
                      </div>

                      <h2
                        className="h5 fw-bold mb-1"
                        style={{ color: "var(--deep-brown)" }}
                      >
                        {site.name_en}
                      </h2>

                      {site.name_kn && (
                        <p className="kannada-text text-muted mb-1">
                          {site.name_kn}
                        </p>
                      )}

                      <p className="mb-0 text-muted">{site.short_desc_en}</p>

                      {site.status === "rejected" && site.reject_reason && (
                        <p className="small text-danger mt-2 mb-0">
                          <strong>Reason:</strong> {site.reject_reason}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex-shrink-0">
                    <Link
                      to={`/sites/${site.id}`}
                      className="btn heritage-btn-secondary"
                    >
                      View Details
                    </Link>
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
