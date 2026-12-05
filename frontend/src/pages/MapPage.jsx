import { useEffect, useState } from "react";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  getCategories,
  getDistricts,
  getMapSites,
  resolveMediaUrl,
} from "../services/api";
import {
  KARNATAKA_CENTER,
  KARNATAKA_ZOOM,
  OSM_ATTRIBUTION,
  OSM_TILE_URL,
} from "../utils/leafletSetup";

export default function MapPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlQ = searchParams.get("q") || "";
  const urlDistrict = searchParams.get("district") || "";
  const urlCategory = searchParams.get("category") || "";

  const [searchInput, setSearchInput] = useState(urlQ);
  const [districts, setDistricts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [sites, setSites] = useState([]);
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
          return next;
        },
        { replace: true }
      );
    }, 350);

    return () => clearTimeout(timer);
  }, [searchInput, urlQ, setSearchParams]);

  useEffect(() => {
    let active = true;

    async function fetchMapSites() {
      setLoading(true);
      setError("");
      try {
        const data = await getMapSites({
          q: urlQ,
          district: urlDistrict,
          category: urlCategory,
        });
        if (!active) return;
        setSites(data.items || []);
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.error ||
            "Unable to load heritage map right now. Please try again."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchMapSites();
    return () => {
      active = false;
    };
  }, [urlQ, urlDistrict, urlCategory]);

  function handleFilterChange(key, value) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) {
        next.set(key, value);
      } else {
        next.delete(key);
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
          <h1 className="heritage-heading mb-1">Interactive Heritage Map</h1>
          <p className="mb-0 text-muted">
            Explore approved Karnataka heritage sites by location, district, and category.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <Link to="/sites" className="btn heritage-btn-secondary">
            List View
          </Link>
          {user && (
            <Link to="/sites/new" className="btn heritage-btn-primary">
              Add Site
            </Link>
          )}
        </div>
      </div>

      <section
        aria-label="Search and filter map sites"
        className="heritage-card p-3 p-md-4 mb-4"
      >
        <div className="row g-3 align-items-end">
          <div className="col-12 col-lg-5">
            <label
              htmlFor="map-search-input"
              className="form-label fw-semibold"
              style={{ color: "var(--deep-brown)" }}
            >
              Search Sites
            </label>
            <input
              id="map-search-input"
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
              htmlFor="map-district-select"
              className="form-label fw-semibold"
              style={{ color: "var(--deep-brown)" }}
            >
              District
            </label>
            <select
              id="map-district-select"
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
              htmlFor="map-category-select"
              className="form-label fw-semibold"
              style={{ color: "var(--deep-brown)" }}
            >
              Category
            </label>
            <select
              id="map-category-select"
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
        <div className="heritage-card p-5 text-center mb-4">
          <div className="spinner-border text-secondary mb-2" role="status" />
          <p className="mb-0">Loading map markers...</p>
        </div>
      )}

      {!loading && error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && sites.length === 0 && (
        <div className="heritage-card p-4 text-center mb-4">
          {hasActiveFilters ? (
            <>
              <h2 className="h5 fw-bold mb-2" style={{ color: "var(--deep-brown)" }}>
                No mapped sites match your filters
              </h2>
              <p className="mb-3">
                Try another keyword or clear your district and category filters to see all sites with coordinates.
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
              <h2 className="h5 fw-bold mb-2" style={{ color: "var(--deep-brown)" }}>
                No Heritage Sites With Coordinates Yet
              </h2>
              <p className="mb-0 text-muted">
                Approved sites with latitude and longitude will appear on this map once added and approved.
              </p>
            </>
          )}
        </div>
      )}

      {!loading && !error && (
        <section className="heritage-card p-3">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <span className="small text-muted">
              Showing {sites.length} {sites.length === 1 ? "site" : "sites"} with coordinates
            </span>
          </div>
          <div
            className="overflow-hidden"
            style={{
              width: "100%",
              height: "520px",
              borderRadius: "10px",
              border: "1px solid var(--border-gray)",
            }}
          >
            <MapContainer
              center={KARNATAKA_CENTER}
              zoom={KARNATAKA_ZOOM}
              style={{ width: "100%", height: "100%" }}
            >
              <TileLayer url={OSM_TILE_URL} attribution={OSM_ATTRIBUTION} />
              {sites.map((site) => (
                <Marker
                  key={site.id}
                  position={[site.latitude, site.longitude]}
                >
                  <Popup>
                    <div style={{ minWidth: "180px", maxWidth: "240px" }}>
                      {site.cover_photo_url && (
                        <img
                          src={resolveMediaUrl(site.cover_photo_url)}
                          alt={site.name_en}
                          className="w-100 rounded mb-2"
                          style={{ height: "100px", objectFit: "cover" }}
                        />
                      )}
                      <div
                        className="fw-bold"
                        style={{ color: "var(--deep-brown)" }}
                      >
                        {site.name_en}
                      </div>
                      {site.name_kn && (
                        <div className="kannada-text text-muted small mb-1">
                          {site.name_kn}
                        </div>
                      )}
                      <div className="d-flex flex-wrap gap-1 my-2">
                        {site.category_name && (
                          <span
                            className="badge"
                            style={{
                              backgroundColor: "var(--heritage-gold)",
                              color: "var(--deep-brown)",
                            }}
                          >
                            {site.category_name}
                          </span>
                        )}
                        {site.district_name && (
                          <span className="badge bg-light text-dark border">
                            {site.district_name}
                          </span>
                        )}
                      </div>
                      <Link
                        to={`/sites/${site.id}`}
                        className="btn btn-sm heritage-btn-primary w-100 text-white"
                      >
                        View Details
                      </Link>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        </section>
      )}
    </main>
  );
}
