import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  getCategories,
  getDistricts,
  getSites,
  resolveMediaUrl,
} from "../services/api";

export default function Sites() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlQ = searchParams.get("q") || "";
  const urlDistrict = searchParams.get("district") || "";
  const urlCategory = searchParams.get("category") || "";
  const rawPage = Number.parseInt(searchParams.get("page") || "1", 10);
  const page = Number.isNaN(rawPage) || rawPage < 1 ? 1 : rawPage;

  const [searchInput, setSearchInput] = useState(urlQ);
  const [districts, setDistricts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [sites, setSites] = useState([]);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setSearchInput(urlQ);
  }, [urlQ]);

  useEffect(() => {
    let active = true;

    async function loadFilterOptions() {
      try {
        const [distData, catData] = await Promise.all([
          getDistricts(),
          getCategories("heritage"),
        ]);
        if (!active) return;
        setDistricts(distData.items || []);
        setCategories(catData.items || []);
      } catch {
        // Dropdowns remain usable with default "All" options if metadata fails
      }
    }

    loadFilterOptions();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const trimmed = searchInput.trim().slice(0, 100);
    if (trimmed === urlQ) return;

    const timer = setTimeout(() => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (trimmed) {
            next.set("q", trimmed);
          } else {
            next.delete("q");
          }
          next.delete("page");
          return next;
        },
        { replace: true }
      );
    }, 350);

    return () => clearTimeout(timer);
  }, [searchInput, urlQ, setSearchParams]);

  useEffect(() => {
    let active = true;

    async function fetchSites() {
      setLoading(true);
      setError("");
      try {
        const data = await getSites({
          q: urlQ,
          district: urlDistrict,
          category: urlCategory,
          page,
          perPage: 9,
        });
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
  }, [urlQ, urlDistrict, urlCategory, page]);

  function handleFilterChange(key, value) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) {
        next.set(key, value);
      } else {
        next.delete(key);
      }
      next.delete("page");
      return next;
    });
  }

  function handlePageChange(nextPage) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (nextPage > 1) {
        next.set("page", String(nextPage));
      } else {
        next.delete("page");
      }
      return next;
    });
  }

  function handleClearFilters() {
    setSearchInput("");
    setSearchParams({});
  }

  const hasActiveFilters = Boolean(urlQ || urlDistrict || urlCategory);
  const hasAnyInput = Boolean(searchInput.trim() || urlDistrict || urlCategory);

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

      <section
        aria-label="Search and filter heritage sites"
        className="heritage-card p-3 p-md-4 mb-4"
      >
        <div className="row g-3 align-items-end">
          <div className="col-12 col-lg-5">
            <label
              htmlFor="sites-search-input"
              className="form-label fw-semibold"
              style={{ color: "var(--deep-brown)" }}
            >
              Search Sites
            </label>
            <input
              id="sites-search-input"
              type="search"
              className="form-control heritage-input kannada-text"
              placeholder="Search by name, ಕನ್ನಡ ಹೆಸರು, or description..."
              maxLength={100}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          <div className="col-12 col-sm-6 col-lg-3">
            <label
              htmlFor="sites-district-select"
              className="form-label fw-semibold"
              style={{ color: "var(--deep-brown)" }}
            >
              District
            </label>
            <select
              id="sites-district-select"
              className="form-select heritage-input"
              value={urlDistrict}
              onChange={(e) => handleFilterChange("district", e.target.value)}
            >
              <option value="">All Districts</option>
              {districts.map((dist) => (
                <option key={dist.id} value={String(dist.id)}>
                  {dist.name_en}
                  {dist.name_kn ? ` — ${dist.name_kn}` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="col-12 col-sm-6 col-lg-2">
            <label
              htmlFor="sites-category-select"
              className="form-label fw-semibold"
              style={{ color: "var(--deep-brown)" }}
            >
              Category
            </label>
            <select
              id="sites-category-select"
              className="form-select heritage-input"
              value={urlCategory}
              onChange={(e) => handleFilterChange("category", e.target.value)}
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={String(cat.id)}>
                  {cat.name_en}
                </option>
              ))}
            </select>
          </div>

          <div className="col-12 col-lg-2 d-grid">
            <button
              type="button"
              className="btn heritage-btn-secondary"
              disabled={!hasAnyInput}
              onClick={handleClearFilters}
            >
              Clear
            </button>
          </div>
        </div>
      </section>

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
          {hasActiveFilters ? (
            <>
              <p className="small text-muted mb-2">0 results</p>
              <h2 className="h4 mb-2" style={{ color: "var(--deep-brown)" }}>
                No sites match your search
              </h2>
              <p className="mb-3">
                Try another keyword in English or Kannada, or clear your district and category filters.
              </p>
              <button
                type="button"
                className="btn heritage-btn-primary"
                onClick={handleClearFilters}
              >
                Clear Filters
              </button>
            </>
          ) : (
            <>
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
            </>
          )}
        </div>
      )}

      {!loading && !error && sites.length > 0 && (
        <>
          <p className="small text-muted mb-3">
            {total} {total === 1 ? "result" : "results"}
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
                    onClick={() => handlePageChange(Math.max(1, page - 1))}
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
                        onClick={() => handlePageChange(pageNum)}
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
                      handlePageChange(Math.min(totalPages, page + 1))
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
