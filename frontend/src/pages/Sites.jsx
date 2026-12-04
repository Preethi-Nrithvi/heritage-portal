import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getSites, resolveMediaUrl } from "../services/api";

export default function Sites() {
  const { user } = useAuth();
  const [sites, setSites] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function fetchSites() {
      setLoading(true);
      setError("");
      try {
        const data = await getSites(page, 9);
        if (!active) return;
        setSites(data.items || []);
        setTotalPages(data.pages || 0);
        setTotal(data.total || 0);
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.error ||
            "Unable to load heritage sites right now. Please try again."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchSites();
    return () => {
      active = false;
    };
  }, [page]);

  return (
    <main className="container py-4 py-md-5">
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
        <div>
          <h1 className="heritage-heading mb-1">Heritage Sites</h1>
          <p className="mb-0 text-muted">
            Explore approved monuments, temples, forts, and cultural landmarks across Karnataka.
          </p>
        </div>
        {user && (
          <Link to="/sites/new" className="btn heritage-btn-primary">
            Add Site
          </Link>
        )}
      </div>

      {loading && (
        <div className="heritage-card p-5 text-center">
          <div className="spinner-border text-secondary mb-2" role="status" />
          <p className="mb-0">Loading heritage sites...</p>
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
            No Heritage Sites Yet
          </h2>
          <p className="mb-3">
            Approved heritage sites will appear here once reviewed by an administrator.
          </p>
          {user && (
            <Link to="/sites/new" className="btn heritage-btn-primary">
              Submit the First Site
            </Link>
          )}
        </div>
      )}

      {!loading && !error && sites.length > 0 && (
        <>
          <p className="small text-muted mb-3">
            Showing {sites.length} of {total} approved sites
          </p>
          <div className="row g-4">
            {sites.map((site) => {
              const coverPhoto = site.cover_photo || site.photos?.[0] || null;
              return (
                <div className="col-12 col-md-6 col-lg-4" key={site.id}>
                  <article className="heritage-card h-100 overflow-hidden d-flex flex-column">
                    {coverPhoto?.url ? (
                      <img
                        src={resolveMediaUrl(coverPhoto.url)}
                        alt={coverPhoto.title_en || site.name_en}
                        className="w-100"
                        style={{ height: "200px", objectFit: "cover" }}
                      />
                    ) : (
                      <div
                        className="d-flex align-items-center justify-content-center"
                        style={{
                          height: "200px",
                          backgroundColor: "var(--cream-bg)",
                          borderBottom: "1px solid var(--border-gray)",
                          color: "var(--heritage-maroon)",
                        }}
                      >
                        <span className="small fw-semibold">
                          No photo available yet
                        </span>
                      </div>
                    )}

                    <div className="p-4 d-flex flex-column flex-grow-1">
                      <div className="d-flex flex-wrap gap-2 mb-2">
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
                        {site.district && (
                          <span className="badge bg-light text-dark border">
                            {site.district.name_en}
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
                        <p className="kannada-text text-muted mb-2">{site.name_kn}</p>
                      )}

                      <p className="flex-grow-1 mb-3">
                        {site.short_desc_en?.length > 140
                          ? `${site.short_desc_en.slice(0, 140)}...`
                          : site.short_desc_en}
                      </p>

                      <Link
                        to={`/sites/${site.id}`}
                        className="btn heritage-btn-secondary align-self-start"
                      >
                        View Details
                      </Link>
                    </div>
                  </article>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <nav aria-label="Heritage sites pagination" className="mt-4">
              <ul className="pagination justify-content-center flex-wrap gap-1 mb-0">
                <li className={`page-item${page <= 1 ? " disabled" : ""}`}>
                  <button
                    type="button"
                    className="btn heritage-btn-secondary btn-sm"
                    disabled={page <= 1}
                    onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                  >
                    Previous
                  </button>
                </li>
                {Array.from({ length: totalPages }, (_, index) => index + 1).map(
                  (pageNum) => (
                    <li className="page-item" key={pageNum}>
                      <button
                        type="button"
                        className={`btn btn-sm ${
                          pageNum === page
                            ? "heritage-btn-primary"
                            : "heritage-btn-secondary"
                        }`}
                        onClick={() => setPage(pageNum)}
                      >
                        {pageNum}
                      </button>
                    </li>
                  )
                )}
                <li
                  className={`page-item${page >= totalPages ? " disabled" : ""}`}
                >
                  <button
                    type="button"
                    className="btn heritage-btn-secondary btn-sm"
                    disabled={page >= totalPages}
                    onClick={() =>
                      setPage((prev) => Math.min(totalPages, prev + 1))
                    }
                  >
                    Next
                  </button>
                </li>
              </ul>
            </nav>
          )}
        </>
      )}
    </main>
  );
}
