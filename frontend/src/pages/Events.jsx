import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  getDistricts,
  getEvents,
  orderDistrictsStatewideFirst,
} from "../services/api";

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

function formatMonthHeading(monthKey) {
  const [year, month] = monthKey.split("-").map(Number);
  if (!year || !month) return monthKey;
  return new Date(year, month - 1, 1).toLocaleDateString("en-IN", {
    year: "numeric",
    month: "long",
  });
}

function EventCard({ event }) {
  return (
    <div className="col-12 col-md-6 col-lg-4">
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
          <p className="kannada-text text-muted mb-2">{event.title_kn}</p>
        )}

        <p
          className="small fw-semibold mb-2"
          style={{ color: "var(--heritage-maroon)" }}
        >
          {formatDateRange(event.start_date, event.end_date)}
        </p>

        {event.location && (
          <p className="small text-muted mb-2">{event.location}</p>
        )}

        {event.description_en && (
          <p className="flex-grow-1 mb-3">
            {event.description_en.length > 130
              ? `${event.description_en.slice(0, 130)}...`
              : event.description_en}
          </p>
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
  );
}

export default function Events() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlDistrict = searchParams.get("district") || "";
  const urlFestival = searchParams.get("festival") === "true";

  const [districts, setDistricts] = useState([]);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [pastEvents, setPastEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadDistricts() {
      try {
        const data = await getDistricts();
        if (active) {
          setDistricts(orderDistrictsStatewideFirst(data.items || []));
        }
      } catch {
        // Dropdown remains usable with default "All Districts" option
      }
    }

    loadDistricts();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function fetchEvents() {
      setLoading(true);
      setError("");
      try {
        const baseParams = {
          district: urlDistrict || undefined,
          festival: urlFestival ? "true" : undefined,
          perPage: 50,
        };
        const [upcomingData, pastData] = await Promise.all([
          getEvents({ ...baseParams, upcoming: "true" }),
          getEvents({ ...baseParams, upcoming: "false" }),
        ]);
        if (!active) return;
        setUpcomingEvents(upcomingData.items || []);
        setPastEvents(pastData.items || []);
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.error ||
            "Unable to load events right now. Please try again."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchEvents();
    return () => {
      active = false;
    };
  }, [urlDistrict, urlFestival]);

  const groupedUpcoming = useMemo(() => {
    const groups = new Map();
    for (const event of upcomingEvents) {
      const monthKey = (event.start_date || "").slice(0, 7) || "Other";
      if (!groups.has(monthKey)) {
        groups.set(monthKey, []);
      }
      groups.get(monthKey).push(event);
    }
    return Array.from(groups.entries());
  }, [upcomingEvents]);

  function handleDistrictChange(value) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) {
        next.set("district", value);
      } else {
        next.delete("district");
      }
      return next;
    });
  }

  function handleFestivalToggle(checked) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (checked) {
        next.set("festival", "true");
      } else {
        next.delete("festival");
      }
      return next;
    });
  }

  function handleClearFilters() {
    setSearchParams({});
  }

  const hasActiveFilters = Boolean(urlDistrict || urlFestival);
  const totalEvents = upcomingEvents.length + pastEvents.length;

  return (
    <main className="container py-4 py-md-5">
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
        <div>
          <h1 className="heritage-heading mb-1">Events &amp; Festival Calendar</h1>
          <p className="mb-0 text-muted">
            Discover cultural festivals, fairs, and heritage events across Karnataka.
          </p>
        </div>
        {user?.role === "admin" && (
          <Link to="/admin/events" className="btn heritage-btn-primary">
            Manage Events
          </Link>
        )}
      </div>

      <section
        aria-label="Filter events"
        className="heritage-card p-3 p-md-4 mb-4"
      >
        <div className="row g-3 align-items-end">
          <div className="col-12 col-md-5">
            <label
              htmlFor="events-district-select"
              className="form-label fw-semibold"
              style={{ color: "var(--deep-brown)" }}
            >
              District
            </label>
            <select
              id="events-district-select"
              className="form-select heritage-input"
              value={urlDistrict}
              onChange={(e) => handleDistrictChange(e.target.value)}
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

          <div className="col-12 col-md-4">
            <div className="form-check form-switch py-2">
              <input
                id="events-festival-toggle"
                className="form-check-input"
                type="checkbox"
                role="switch"
                checked={urlFestival}
                onChange={(e) => handleFestivalToggle(e.target.checked)}
              />
              <label
                className="form-check-label fw-semibold"
                htmlFor="events-festival-toggle"
                style={{ color: "var(--deep-brown)" }}
              >
                Festivals only
              </label>
            </div>
          </div>

          <div className="col-12 col-md-3 d-grid">
            <button
              type="button"
              className="btn heritage-btn-secondary"
              disabled={!hasActiveFilters}
              onClick={handleClearFilters}
            >
              Clear Filters
            </button>
          </div>
        </div>
      </section>

      {loading && (
        <div className="heritage-card p-5 text-center">
          <div className="spinner-border text-secondary mb-2" role="status" />
          <p className="mb-0">Loading events...</p>
        </div>
      )}

      {!loading && error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && totalEvents === 0 && (
        <div className="heritage-card p-5 text-center">
          {hasActiveFilters ? (
            <>
              <h2 className="h4 mb-2" style={{ color: "var(--deep-brown)" }}>
                No events match your filters
              </h2>
              <p className="mb-3">
                Try choosing a different district or turning off the Festivals only filter.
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
                No Events Scheduled Yet
              </h2>
              <p className="mb-0 text-muted">
                Upcoming cultural events and Karnataka festivals will appear here once added.
              </p>
            </>
          )}
        </div>
      )}

      {!loading && !error && totalEvents > 0 && (
        <>
          <section className="mb-5" aria-labelledby="upcoming-events-heading">
            <h2
              id="upcoming-events-heading"
              className="h4 fw-bold mb-3"
              style={{ color: "var(--deep-brown)" }}
            >
              Upcoming Events ({upcomingEvents.length})
            </h2>

            {upcomingEvents.length === 0 ? (
              <div className="heritage-card p-4 text-center text-muted">
                No upcoming events for the selected filters.
              </div>
            ) : (
              <div className="d-flex flex-column gap-4">
                {groupedUpcoming.map(([monthKey, monthEvents]) => (
                  <div key={monthKey}>
                    <h3
                      className="h5 fw-bold pb-2 mb-3 border-bottom"
                      style={{ color: "var(--heritage-maroon)" }}
                    >
                      {formatMonthHeading(monthKey)}
                    </h3>
                    <div className="row g-4">
                      {monthEvents.map((event) => (
                        <EventCard key={event.id} event={event} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="past-events-heading">
            <h2
              id="past-events-heading"
              className="h4 fw-bold mb-3"
              style={{ color: "var(--deep-brown)" }}
            >
              Past Events ({pastEvents.length})
            </h2>

            {pastEvents.length === 0 ? (
              <div className="heritage-card p-4 text-center text-muted">
                No past events to show.
              </div>
            ) : (
              <div className="row g-4">
                {pastEvents.map((event) => (
                  <EventCard key={event.id} event={event} />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
