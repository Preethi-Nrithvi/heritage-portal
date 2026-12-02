import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getSiteById } from "../services/api";

export default function SiteDetail() {
  const { id } = useParams();
  const [site, setSite] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function fetchSite() {
      setLoading(true);
      setError("");
      try {
        const data = await getSiteById(id);
        if (active) {
          setSite(data.site);
        }
      } catch (err) {
        if (!active) return;
        if (err.response?.status === 404) {
          setError("This heritage site could not be found or is awaiting approval.");
        } else {
          setError(
            err.response?.data?.error ||
              "Unable to load heritage site details. Please try again."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchSite();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <main className="container py-5">
        <div className="heritage-card p-5 text-center">
          <div className="spinner-border text-secondary mb-2" role="status" />
          <p className="mb-0">Loading site details...</p>
        </div>
      </main>
    );
  }

  if (error || !site) {
    return (
      <main className="container py-5">
        <div className="heritage-card p-4 text-center">
          <h1 className="heritage-heading h2 mb-3">Site Unavailable</h1>
          <p className="mb-4">{error || "Heritage site not found."}</p>
          <Link to="/sites" className="btn heritage-btn-primary">
            Back to Heritage Sites
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="container py-4 py-md-5">
      <div className="mb-3">
        <Link to="/sites" className="heritage-link text-decoration-none">
          &larr; Back to Heritage Sites
        </Link>
      </div>

      <article className="heritage-card p-4 p-md-5">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <div className="d-flex flex-wrap gap-2">
            {site.category && (
              <span
                className="badge"
                style={{
                  backgroundColor: "var(--heritage-gold)",
                  color: "var(--deep-brown)",
                }}
              >
                {site.category.name_en}
                {site.category.name_kn ? ` / ${site.category.name_kn}` : ""}
              </span>
            )}
            {site.district && (
              <span className="badge bg-light text-dark border">
                {site.district.name_en}
                {site.district.name_kn ? ` / ${site.district.name_kn}` : ""}
              </span>
            )}
            {site.is_famous && (
              <span
                className="badge"
                style={{
                  backgroundColor: "var(--heritage-maroon)",
                  color: "#ffffff",
                }}
              >
                Featured Landmark
              </span>
            )}
          </div>

          {site.status !== "approved" && (
            <span className={`status-badge status-badge-${site.status}`}>
              {site.status}
            </span>
          )}
        </div>

        <h1 className="heritage-heading mb-1">{site.name_en}</h1>
        {site.name_kn && (
          <p
            className="kannada-text h4 fw-semibold mb-3"
            style={{ color: "var(--heritage-maroon)" }}
          >
            {site.name_kn}
          </p>
        )}

        {site.status === "rejected" && site.reject_reason && (
          <div className="alert alert-danger mt-3" role="alert">
            <strong>Rejection reason:</strong> {site.reject_reason}
          </div>
        )}

        <hr className="my-4" />

        <section className="mb-4">
          <h2 className="h5 fw-bold mb-2" style={{ color: "var(--deep-brown)" }}>
            Overview
          </h2>
          <p className="mb-2">{site.short_desc_en}</p>
          {site.short_desc_kn && (
            <p className="kannada-text text-muted mb-0">{site.short_desc_kn}</p>
          )}
        </section>

        {(site.history_en || site.history_kn) && (
          <section className="mb-4">
            <h2 className="h5 fw-bold mb-2" style={{ color: "var(--deep-brown)" }}>
              History &amp; Significance
            </h2>
            {site.history_en && <p className="mb-2">{site.history_en}</p>}
            {site.history_kn && (
              <p className="kannada-text text-muted mb-0">{site.history_kn}</p>
            )}
          </section>
        )}

        <section className="row g-3 pt-2 border-top">
          {site.era_or_year && (
            <div className="col-12 col-md-4">
              <div className="small text-muted fw-semibold">Era / Year Built</div>
              <div>{site.era_or_year}</div>
            </div>
          )}
          {site.address && (
            <div className="col-12 col-md-4">
              <div className="small text-muted fw-semibold">Address</div>
              <div>{site.address}</div>
            </div>
          )}
          {(site.latitude !== null || site.longitude !== null) && (
            <div className="col-12 col-md-4">
              <div className="small text-muted fw-semibold">Coordinates</div>
              <div>
                {site.latitude}, {site.longitude}
              </div>
            </div>
          )}
        </section>

        {site.maps_link && (
          <div className="mt-4">
            <a
              href={site.maps_link}
              target="_blank"
              rel="noopener noreferrer"
              className="btn heritage-btn-primary"
            >
              Open in Google Maps
            </a>
          </div>
        )}
      </article>
    </main>
  );
}
