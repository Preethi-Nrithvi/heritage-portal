import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getEventById } from "../services/api";

function formatLocalDate(isoDate) {
  if (!isoDate || typeof isoDate !== "string") return "";
  const parts = isoDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const [year, month, day] = parts;
  return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export default function EventDetail() {
  const { id } = useParams();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadEvent() {
      setLoading(true);
      setError("");
      try {
        const data = await getEventById(id);
        if (active) {
          setEvent(data.event);
        }
      } catch (err) {
        if (!active) return;
        if (err.response?.status === 404) {
          setError("This event could not be found.");
        } else {
          setError(
            err.response?.data?.error ||
              "Unable to load event details. Please try again."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadEvent();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <main className="container py-5">
        <div className="heritage-card p-5 text-center">
          <div className="spinner-border text-secondary mb-2" role="status" />
          <p className="mb-0">Loading event details...</p>
        </div>
      </main>
    );
  }

  if (error || !event) {
    return (
      <main className="container py-5">
        <div className="heritage-card p-4 text-center">
          <h1 className="heritage-heading h2 mb-3">Event Unavailable</h1>
          <p className="mb-4">{error || "Event not found."}</p>
          <Link to="/events" className="btn heritage-btn-primary">
            Back to Events
          </Link>
        </div>
      </main>
    );
  }

  const startFormatted = formatLocalDate(event.start_date);
  const endFormatted =
    event.end_date && event.end_date !== event.start_date
      ? formatLocalDate(event.end_date)
      : null;

  return (
    <main className="container py-4 py-md-5">
      <div className="mb-3">
        <Link to="/events" className="heritage-link text-decoration-none">
          &larr; Back to Events
        </Link>
      </div>

      <article className="heritage-card p-4 p-md-5">
        <div className="d-flex flex-wrap gap-2 mb-3">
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
              {event.district.name_kn ? ` / ${event.district.name_kn}` : ""}
            </span>
          )}
        </div>

        <h1 className="heritage-heading mb-1">{event.title_en}</h1>
        {event.title_kn && (
          <p
            className="kannada-text h4 fw-semibold mb-3"
            style={{ color: "var(--heritage-maroon)" }}
          >
            {event.title_kn}
          </p>
        )}

        <hr className="my-4" />

        <section className="row g-3 mb-4">
          <div className="col-12 col-md-4">
            <div className="small text-muted fw-semibold">Dates</div>
            <div className="fw-semibold" style={{ color: "var(--deep-brown)" }}>
              {endFormatted ? `${startFormatted} – ${endFormatted}` : startFormatted}
            </div>
          </div>

          <div className="col-12 col-md-4">
            <div className="small text-muted fw-semibold">District</div>
            <div>
              {event.district
                ? `${event.district.name_en}${
                    event.district.name_kn ? ` (${event.district.name_kn})` : ""
                  }`
                : "—"}
            </div>
          </div>

          {event.location && (
            <div className="col-12 col-md-4">
              <div className="small text-muted fw-semibold">Location</div>
              <div>{event.location}</div>
            </div>
          )}
        </section>

        {(event.description_en || event.description_kn) && (
          <section className="mb-4 pt-3 border-top">
            <h2
              className="h5 fw-bold mb-2"
              style={{ color: "var(--deep-brown)" }}
            >
              About this Event
            </h2>
            {event.description_en && <p className="mb-2">{event.description_en}</p>}
            {event.description_kn && (
              <p className="kannada-text text-muted mb-0">
                {event.description_kn}
              </p>
            )}
          </section>
        )}

        {event.site_id && event.site && (
          <section className="pt-3 border-top">
            <h2
              className="h6 fw-bold mb-2"
              style={{ color: "var(--deep-brown)" }}
            >
              Related Heritage Site
            </h2>
            <Link
              to={`/sites/${event.site_id}`}
              className="btn heritage-btn-secondary"
            >
              {event.site.name_en}
              {event.site.name_kn ? ` (${event.site.name_kn})` : ""} &rarr;
            </Link>
          </section>
        )}
      </article>
    </main>
  );
}
