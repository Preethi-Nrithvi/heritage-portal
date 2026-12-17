import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  getCultureEntries,
  getDistricts,
  orderDistrictsStatewideFirst,
  resolveMediaUrl,
} from "../services/api";

export const CULTURE_TABS = [
  { key: "", label: "All" },
  { key: "food", label: "Food" },
  { key: "dance", label: "Dance" },
  { key: "folk_art", label: "Folk arts" },
  { key: "belief", label: "Beliefs" },
];

export const CULTURE_TYPE_LABELS = {
  food: "Food",
  dance: "Dance",
  folk_art: "Folk art",
  belief: "Belief",
};

const VALID_TYPES = new Set(["food", "dance", "folk_art", "belief"]);

export default function Culture() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawType = (searchParams.get("type") || "").trim().toLowerCase();
  const activeType = VALID_TYPES.has(rawType) ? rawType : "";
  const urlDistrict = searchParams.get("district") || "";
  const urlQ = searchParams.get("q") || "";
  const rawPage = Number.parseInt(searchParams.get("page") || "1", 10);
  const page = Number.isNaN(rawPage) || rawPage < 1 ? 1 : rawPage;

  const [searchInput, setSearchInput] = useState(urlQ);
  const [districts, setDistricts] = useState([]);
  const [entries, setEntries] = useState([]);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setSearchInput(urlQ);
  }, [urlQ]);

  useEffect(() => {
    let active = true;
    async function loadDistricts() {
      try {
        const data = await getDistricts();
        if (!active) return;
        setDistricts(orderDistrictsStatewideFirst(data.items || []));
      } catch {
        // Keep default All districts option if metadata fetch fails
      }
    }
    loadDistricts();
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
    async function fetchCulture() {
      setLoading(true);
      setError("");
      try {
        const data = await getCultureEntries({
          type: activeType,
          district: urlDistrict,
          q: urlQ,
          page,
          perPage: 9,
        });
        if (!active) return;
        setEntries(data.items || []);
        setTotalPages(data.pages || 0);
        setTotal(data.total || 0);
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.error ||
            "Unable to load culture entries right now. Please try again."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    fetchCulture();
    return () => {
      active = false;
    };
  }, [activeType, urlDistrict, urlQ, page]);

  function handleTabChange(nextType) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (nextType) {
        next.set("type", nextType);
      } else {
        next.delete("type");
      }
      next.delete("page");
      return next;
    });
  }

  function handleDistrictChange(value) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) {
        next.set("district", value);
      } else {
        next.delete("district");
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

  const hasActiveFilters = Boolean(activeType || urlDistrict || urlQ);

  return (
    <main className="container py-4 py-md-5">
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
        <div>
          <h1 className="heritage-heading mb-1">Culture &amp; Traditions</h1>
          <p className="mb-0" style={{ color: "var(--body-text)" }}>
            Explore Karnataka&apos;s traditional food, dance forms, folk arts, and local beliefs.
          </p>
        </div>
        {user && (
          <Link to="/culture/new" className="btn heritage-btn-primary">
            Add Culture Entry
          </Link>
        )}
      </div>

      <section className="heritage-card p-3 p-md-4 mb-4">
        <div
          className="d-flex flex-wrap gap-2 mb-3"
          role="tablist"
          aria-label="Filter culture entries by type"
        >
          {CULTURE_TABS.map((tab) => {
            const isActive = activeType === tab.key;
            return (
              <button
                key={tab.key || "all"}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`btn ${
                  isActive ? "heritage-btn-primary" : "heritage-btn-secondary"
                }`}
                style={{ fontSize: "14px", padding: "0.4rem 0.9rem" }}
                onClick={() => handleTabChange(tab.key)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="row g-3 align-items-end">
          <div className="col-12 col-md-7">
            <label
              htmlFor="culture-search"
              className="form-label fw-semibold"
              style={{ color: "var(--deep-brown)" }}
            >
              Search
            </label>
            <input
              id="culture-search"
              type="search"
              className="form-control heritage-input kannada-text"
              placeholder="Search by title or description..."
              maxLength={100}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          <div className="col-12 col-md-5">
            <label
              htmlFor="culture-district-filter"
              className="form-label fw-semibold"
              style={{ color: "var(--deep-brown)" }}
            >
              District
            </label>
            <select
              id="culture-district-filter"
              className="form-select heritage-input"
              value={urlDistrict}
              onChange={(e) => handleDistrictChange(e.target.value)}
            >
              <option value="">All Districts</option>
              {districts.map((dist) => (
                <option key={dist.id} value={String(dist.id)}>
                  {dist.name_en}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {!loading && !error && (
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <p
            className="mb-0 fw-semibold"
            style={{ fontSize: "14px", color: "var(--deep-brown)" }}
            aria-live="polite"
          >
            {total} {total === 1 ? "entry" : "entries"} found
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              className="btn btn-sm heritage-btn-secondary"
              onClick={handleClearFilters}
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {loading && (
        <div className="heritage-card p-5 text-center">
          <div className="spinner-border text-secondary mb-2" role="status" />
          <p className="mb-0">Loading culture entries...</p>
        </div>
      )}

      {!loading && error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && entries.length === 0 && (
        <section className="heritage-card p-4 p-md-5 text-center">
          <h2 className="h4 mb-2" style={{ color: "var(--deep-brown)" }}>
            No culture entries found
          </h2>
          <p className="mb-3" style={{ color: "var(--body-text)" }}>
            {hasActiveFilters
              ? "Try another search word, district, or tab."
              : "Approved culture entries will appear here soon."}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              className="btn heritage-btn-primary"
              onClick={handleClearFilters}
            >
              Show all entries
            </button>
          )}
        </section>
      )}

      {!loading && !error && entries.length > 0 && (
        <>
          <div className="row g-4 mb-4">
            {entries.map((entry) => (
              <div className="col-12 col-md-6 col-lg-4" key={entry.id}>
                <article className="heritage-card h-100 d-flex flex-column overflow-hidden">
                  {entry.cover_photo?.url ? (
                    <img
                      src={resolveMediaUrl(entry.cover_photo.url)}
                      alt={entry.title_en}
                      className="w-100"
                      style={{ height: "190px", objectFit: "cover" }}
                    />
                  ) : (
                    <div
                      className="d-flex align-items-center justify-content-center text-white fw-semibold"
                      style={{
                        height: "190px",
                        backgroundColor: "var(--deep-brown)",
                      }}
                    >
                      {CULTURE_TYPE_LABELS[entry.type] || entry.type}
                    </div>
                  )}

                  <div className="p-3 p-md-4 d-flex flex-column flex-grow-1">
                    <div className="d-flex flex-wrap gap-2 mb-2">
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
                    </div>

                    <h2
                      className="h5 fw-bold mb-1"
                      style={{ color: "var(--deep-brown)" }}
                    >
                      {entry.title_en}
                    </h2>

                    {entry.title_kn && (
                      <p className="kannada-text text-muted mb-2">
                        {entry.title_kn}
                      </p>
                    )}

                    <p
                      className="mb-3 flex-grow-1"
                      style={{ color: "var(--body-text)" }}
                    >
                      {entry.description_en.length > 130
                        ? `${entry.description_en.slice(0, 130)}...`
                        : entry.description_en}
                    </p>

                    <Link
                      to={`/culture/${entry.id}`}
                      className="btn heritage-btn-secondary w-100 mt-auto"
                    >
                      View Details
                    </Link>
                  </div>
                </article>
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <nav aria-label="Culture pagination" className="d-flex justify-content-center">
              <ul className="pagination flex-wrap">
                <li className={`page-item${page <= 1 ? " disabled" : ""}`}>
                  <button
                    type="button"
                    className="page-link"
                    disabled={page <= 1}
                    onClick={() => handlePageChange(page - 1)}
                  >
                    Previous
                  </button>
                </li>
                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
                  (pageNum) => (
                    <li
                      key={pageNum}
                      className={`page-item${pageNum === page ? " active" : ""}`}
                    >
                      <button
                        type="button"
                        className="page-link"
                        onClick={() => handlePageChange(pageNum)}
                      >
                        {pageNum}
                      </button>
                    </li>
                  )
                )}
                <li className={`page-item${page >= totalPages ? " disabled" : ""}`}>
                  <button
                    type="button"
                    className="page-link"
                    disabled={page >= totalPages}
                    onClick={() => handlePageChange(page + 1)}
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
