import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getEvents, getSites, resolveMediaUrl } from "../services/api";

const MODULE_LINKS = [
  {
    title: "Heritage Sites",
    to: "/sites",
    description:
      "Browse approved monuments, temples, forts, and cultural landmarks across Karnataka.",
  },
  {
    title: "Map",
    to: "/map",
    description:
      "Explore heritage sites on an interactive OpenStreetMap view by district and category.",
  },
  {
    title: "Events",
    to: "/events",
    description:
      "Discover upcoming cultural festivals, fairs, and heritage events.",
  },
  {
    title: "Culture & Food",
    to: "/culture",
    description:
      "Explore traditional Karnataka dishes, classical and folk dances, folk arts, and beliefs.",
  },
  {
    title: "Phrasebook",
    to: "/phrasebook",
    description:
      "Learn useful everyday Kannada phrases for travellers and visitors.",
  },
  {
    title: "Contact & Feedback",
    to: "/contact",
    description:
      "Find helpful contacts, share suggestions, or help improve the portal.",
  },
];

function parseLocalDate(isoDate) {
  if (!isoDate || typeof isoDate !== "string") return null;
  const parts = isoDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [year, month, day] = parts;
  return new Date(year, month - 1, day);
}

function formatDateRange(startDate, endDate) {
  const start = parseLocalDate(startDate);
  if (!start) return startDate || "";
  const opts = { year: "numeric", month: "short", day: "numeric" };
  const startLabel = start.toLocaleDateString("en-IN", opts);
  if (!endDate || endDate === startDate) {
    return startLabel;
  }
  const end = parseLocalDate(endDate);
  if (!end) return startLabel;
  return `${startLabel} – ${end.toLocaleDateString("en-IN", opts)}`;
}

export default function Home() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");

  const [sites, setSites] = useState([]);
  const [sitesLoading, setSitesLoading] = useState(true);
  const [sitesError, setSitesError] = useState("");

  const [events, setEvents] = useState([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadFeaturedSites() {
      setSitesLoading(true);
      setSitesError("");
      try {
        const data = await getSites({ page: 1, perPage: 3 });
        if (!active) return;
        setSites(data.items || []);
      } catch (err) {
        if (!active) return;
        setSitesError(
          err.response?.data?.error ||
            "Unable to load featured heritage sites right now."
        );
      } finally {
        if (active) {
          setSitesLoading(false);
        }
      }
    }

    async function loadUpcomingEvents() {
      setEventsLoading(true);
      setEventsError("");
      try {
        const data = await getEvents({ upcoming: "true", page: 1, perPage: 3 });
        if (!active) return;
        setEvents(data.items || []);
      } catch (err) {
        if (!active) return;
        setEventsError(
          err.response?.data?.error ||
            "Unable to load upcoming events right now."
        );
      } finally {
        if (active) {
          setEventsLoading(false);
        }
      }
    }

    loadFeaturedSites();
    loadUpcomingEvents();

    return () => {
      active = false;
    };
  }, []);

  function handleSearchSubmit(e) {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed) {
      navigate(`/sites?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate("/sites");
    }
  }

  return (
    <main className="container py-4 py-md-5">
      {/* Hero Section */}
      <section
        aria-labelledby="home-hero-heading"
        className="rounded-3 p-4 p-md-5 mb-5 text-white"
        style={{
          backgroundColor: "var(--heritage-maroon)",
          borderBottom: "4px solid var(--heritage-gold)",
        }}
      >
        <div className="row align-items-center">
          <div className="col-12 col-lg-9">
            <h1
              id="home-hero-heading"
              className="fw-bold mb-2 text-white"
              style={{ fontSize: "32px", lineHeight: 1.2 }}
            >
              Karnataka Heritage Portal
            </h1>
            <p className="mb-1 text-white">
              Preserving and sharing Karnataka&apos;s monuments, culture, and living traditions.
            </p>
            <p
              className="kannada-text mb-4"
              style={{ color: "var(--heritage-gold)" }}
            >
              ಕರ್ನಾಟಕದ ಪರಂಪರೆ, ಸಂಸ್ಕೃತಿ ಮತ್ತು ಸಂಪ್ರದಾಯಗಳನ್ನು ಸಂರಕ್ಷಿಸುವ ವೇದಿಕೆ.
            </p>

            <form
              onSubmit={handleSearchSubmit}
              className="d-flex flex-column flex-sm-row gap-2"
              role="search"
              aria-label="Search heritage sites"
            >
              <label htmlFor="home-site-search" className="visually-hidden">
                Search heritage sites
              </label>
              <input
                id="home-site-search"
                type="search"
                className="form-control heritage-input kannada-text"
                placeholder="Search sites by name, ಕನ್ನಡ ಹೆಸರು, or keyword..."
                maxLength={100}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button
                type="submit"
                className="btn fw-semibold px-4"
                style={{
                  backgroundColor: "var(--heritage-gold)",
                  color: "var(--deep-brown)",
                  borderRadius: "8px",
                }}
              >
                Search
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Featured Heritage Sites */}
      <section className="mb-5" aria-labelledby="featured-sites-heading">
        <div className="d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2 mb-3">
          <h2
            id="featured-sites-heading"
            className="fw-bold mb-0"
            style={{ color: "var(--deep-brown)", fontSize: "24px", lineHeight: 1.2 }}
          >
            Featured heritage sites
          </h2>
          <Link to="/sites" className="btn heritage-btn-secondary btn-sm align-self-start">
            View all sites
          </Link>
        </div>

        {sitesLoading && (
          <div className="heritage-card p-4 text-center">
            <div className="spinner-border text-secondary mb-2" role="status" />
            <p className="mb-0">Loading featured heritage sites...</p>
          </div>
        )}

        {!sitesLoading && sitesError && (
          <div className="alert alert-danger mb-0" role="alert">
            {sitesError}
          </div>
        )}

        {!sitesLoading && !sitesError && sites.length === 0 && (
          <div className="heritage-card p-4 text-center">
            <h3
              className="h5 fw-bold mb-2"
              style={{ color: "var(--deep-brown)" }}
            >
              No featured heritage sites yet
            </h3>
            <p className="mb-0 text-muted">
              Approved heritage sites will appear here once reviewed by an administrator.
            </p>
          </div>
        )}

        {!sitesLoading && !sitesError && sites.length > 0 && (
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
                      {site.district && (
                        <div className="mb-2">
                          <span className="badge bg-light text-dark border">
                            {site.district.name_en}
                          </span>
                        </div>
                      )}

                      <h3
                        className="h5 fw-bold mb-1"
                        style={{ color: "var(--deep-brown)" }}
                      >
                        {site.name_en}
                      </h3>

                      {site.name_kn && (
                        <p className="kannada-text text-muted mb-3">
                          {site.name_kn}
                        </p>
                      )}

                      <div className="mt-auto">
                        <Link
                          to={`/sites/${site.id}`}
                          className="btn heritage-btn-secondary btn-sm"
                        >
                          View Details
                        </Link>
                      </div>
                    </div>
                  </article>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Upcoming Events */}
      <section className="mb-5" aria-labelledby="upcoming-events-heading">
        <div className="d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2 mb-3">
          <h2
            id="upcoming-events-heading"
            className="fw-bold mb-0"
            style={{ color: "var(--deep-brown)", fontSize: "24px", lineHeight: 1.2 }}
          >
            Upcoming events
          </h2>
          <Link to="/events" className="heritage-link text-decoration-none">
            View all events
          </Link>
        </div>

        {eventsLoading && (
          <div className="heritage-card p-4 text-center">
            <div className="spinner-border text-secondary mb-2" role="status" />
            <p className="mb-0">Loading upcoming events...</p>
          </div>
        )}

        {!eventsLoading && eventsError && (
          <div className="alert alert-danger mb-0" role="alert">
            {eventsError}
          </div>
        )}

        {!eventsLoading && !eventsError && events.length === 0 && (
          <div className="heritage-card p-4 text-center">
            <h3
              className="h5 fw-bold mb-2"
              style={{ color: "var(--deep-brown)" }}
            >
              No upcoming events scheduled
            </h3>
            <p className="mb-0 text-muted">
              Upcoming cultural festivals and heritage events across Karnataka will appear here once added.
            </p>
          </div>
        )}

        {!eventsLoading && !eventsError && events.length > 0 && (
          <div className="row g-4">
            {events.map((event) => (
              <div className="col-12 col-md-6 col-lg-4" key={event.id}>
                <article className="heritage-card h-100 p-4 d-flex flex-column">
                  <div className="d-flex flex-wrap gap-2 mb-2">
                    {event.is_festival && (
                      <span
                        className="badge"
                        style={{
                          backgroundColor: "var(--heritage-gold)",
                          color: "var(--deep-brown)",
                        }}
                      >
                        Festival
                      </span>
                    )}
                    {event.district && (
                      <span className="badge bg-light text-dark border">
                        {event.district.name_en}
                      </span>
                    )}
                  </div>

                  <h3
                    className="h5 fw-bold mb-1"
                    style={{ color: "var(--deep-brown)" }}
                  >
                    {event.title_en}
                  </h3>

                  {event.title_kn && (
                    <p className="kannada-text text-muted mb-2">
                      {event.title_kn}
                    </p>
                  )}

                  <p
                    className="small fw-semibold mb-2"
                    style={{ color: "var(--heritage-maroon)" }}
                  >
                    {formatDateRange(event.start_date, event.end_date)}
                  </p>

                  {event.location && (
                    <p className="small text-muted mb-3">{event.location}</p>
                  )}

                  <div className="mt-auto">
                    <Link
                      to={`/events/${event.id}`}
                      className="btn heritage-btn-secondary btn-sm"
                    >
                      View Details
                    </Link>
                  </div>
                </article>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Module Quick-Links Grid */}
      <section aria-labelledby="explore-modules-heading">
        <h2
          id="explore-modules-heading"
          className="fw-bold mb-3"
          style={{ color: "var(--deep-brown)", fontSize: "24px", lineHeight: 1.2 }}
        >
          Explore the portal
        </h2>

        <div className="row g-4">
          {MODULE_LINKS.map((mod) => (
            <div className="col-12 col-sm-6 col-lg-4" key={mod.to}>
              <article className="heritage-card h-100 p-4 d-flex flex-column">
                <h3
                  className="h5 fw-bold mb-2"
                  style={{ color: "var(--deep-brown)" }}
                >
                  {mod.title}
                </h3>
                <p className="flex-grow-1 mb-3">{mod.description}</p>
                <div className="mt-auto">
                  <Link
                    to={mod.to}
                    className="heritage-link text-decoration-none"
                  >
                    Open {mod.title}
                  </Link>
                </div>
              </article>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
