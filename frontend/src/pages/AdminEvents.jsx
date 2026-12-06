import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  createAdminEvent,
  deleteAdminEvent,
  getDistricts,
  getEvents,
  getSites,
  orderDistrictsStatewideFirst,
  updateAdminEvent,
} from "../services/api";

const INITIAL_FORM = {
  title_en: "",
  title_kn: "",
  description_en: "",
  description_kn: "",
  district_id: "",
  start_date: "",
  end_date: "",
  location: "",
  site_id: "",
  is_festival: false,
};

export default function AdminEvents() {
  const [events, setEvents] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [sites, setSites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [form, setForm] = useState(INITIAL_FORM);
  const [editingId, setEditingId] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const data = await getEvents({ perPage: 50 });
      setEvents(data.items || []);
    } catch (err) {
      setLoadError(
        err.response?.data?.error || "Unable to load events right now."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  useEffect(() => {
    let active = true;

    async function loadOptions() {
      try {
        const [distData, siteData] = await Promise.all([
          getDistricts(),
          getSites({ page: 1, perPage: 50 }),
        ]);
        if (!active) return;
        setDistricts(orderDistrictsStatewideFirst(distData.items || []));
        setSites(siteData.items || []);
      } catch {
        // Form remains usable; validation will catch missing metadata
      }
    }

    loadOptions();
    return () => {
      active = false;
    };
  }, []);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (formError) {
      setFormError("");
    }
  }

  function resetForm() {
    setForm(INITIAL_FORM);
    setEditingId(null);
    setFieldErrors({});
    setFormError("");
  }

  function handleStartEdit(event) {
    setEditingId(event.id);
    setForm({
      title_en: event.title_en || "",
      title_kn: event.title_kn || "",
      description_en: event.description_en || "",
      description_kn: event.description_kn || "",
      district_id: event.district_id ? String(event.district_id) : "",
      start_date: event.start_date || "",
      end_date: event.end_date || "",
      location: event.location || "",
      site_id: event.site_id ? String(event.site_id) : "",
      is_festival: Boolean(event.is_festival),
    });
    setFieldErrors({});
    setFormError("");
    setStatusMessage("");
    setConfirmDeleteId(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setFieldErrors({});
    setFormError("");
    setStatusMessage("");

    const payload = {
      title_en: form.title_en,
      title_kn: form.title_kn,
      description_en: form.description_en,
      description_kn: form.description_kn,
      district_id: form.district_id ? Number(form.district_id) : "",
      start_date: form.start_date,
      end_date: form.end_date || null,
      location: form.location,
      site_id: form.site_id ? Number(form.site_id) : null,
      is_festival: form.is_festival,
    };

    try {
      if (editingId) {
        const data = await updateAdminEvent(editingId, payload);
        setStatusMessage(data.message || "Event updated successfully.");
      } else {
        const data = await createAdminEvent(payload);
        setStatusMessage(data.message || "Event created successfully.");
      }
      resetForm();
      await fetchEvents();
    } catch (err) {
      const serverErrors = err.response?.data?.errors;
      if (serverErrors && typeof serverErrors === "object") {
        setFieldErrors(serverErrors);
      }
      setFormError(
        err.response?.data?.error || "Could not save the event. Please check your inputs."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmDelete(eventId) {
    setDeletingId(eventId);
    setStatusMessage("");
    setFormError("");
    try {
      const data = await deleteAdminEvent(eventId);
      setStatusMessage(data.message || "Event deleted successfully.");
      setConfirmDeleteId(null);
      if (editingId === eventId) {
        resetForm();
      }
      await fetchEvents();
    } catch (err) {
      setFormError(
        err.response?.data?.error || "Could not delete this event."
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <main className="container py-4 py-md-5">
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
        <div>
          <span
            className="badge mb-2"
            style={{
              backgroundColor: "var(--heritage-gold)",
              color: "var(--deep-brown)",
            }}
          >
            Admin Management
          </span>
          <h1 className="heritage-heading mb-1">Manage Events &amp; Festivals</h1>
          <p className="mb-0 text-muted">
            Add, edit, or remove approved events on the public calendar.
          </p>
        </div>
        <div className="d-flex gap-2">
          <Link to="/events" className="btn heritage-btn-secondary">
            View Public Calendar
          </Link>
          <Link to="/admin" className="btn heritage-btn-secondary">
            Back to Dashboard
          </Link>
        </div>
      </div>

      {statusMessage && (
        <div className="alert alert-success" role="status">
          {statusMessage}
        </div>
      )}

      <div className="row g-4">
        <div className="col-lg-5">
          <section className="heritage-card p-4">
            <h2
              className="h4 fw-bold mb-3"
              style={{ color: "var(--deep-brown)" }}
            >
              {editingId ? "Edit Event" : "Add New Event"}
            </h2>

            {formError && (
              <div className="alert alert-danger py-2 px-3 small" role="alert">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              <div className="mb-3">
                <label
                  htmlFor="event-title-en"
                  className="form-label fw-semibold"
                >
                  Title (English) <span className="text-danger">*</span>
                </label>
                <input
                  id="event-title-en"
                  type="text"
                  maxLength={200}
                  className={`form-control heritage-input${
                    fieldErrors.title_en ? " is-invalid" : ""
                  }`}
                  value={form.title_en}
                  onChange={(e) => updateField("title_en", e.target.value)}
                />
                {fieldErrors.title_en && (
                  <div className="invalid-feedback d-block">
                    {fieldErrors.title_en}
                  </div>
                )}
              </div>

              <div className="mb-3">
                <label
                  htmlFor="event-title-kn"
                  className="form-label fw-semibold"
                >
                  Title (Kannada)
                </label>
                <input
                  id="event-title-kn"
                  type="text"
                  maxLength={200}
                  className={`form-control heritage-input kannada-text${
                    fieldErrors.title_kn ? " is-invalid" : ""
                  }`}
                  value={form.title_kn}
                  onChange={(e) => updateField("title_kn", e.target.value)}
                />
                {fieldErrors.title_kn && (
                  <div className="invalid-feedback d-block">
                    {fieldErrors.title_kn}
                  </div>
                )}
              </div>

              <div className="mb-3">
                <label
                  htmlFor="event-district"
                  className="form-label fw-semibold"
                >
                  District <span className="text-danger">*</span>
                </label>
                <select
                  id="event-district"
                  className={`form-select heritage-input${
                    fieldErrors.district_id ? " is-invalid" : ""
                  }`}
                  value={form.district_id}
                  onChange={(e) => updateField("district_id", e.target.value)}
                >
                  <option value="">Select a district</option>
                  {districts.map((dist) => (
                    <option key={dist.id} value={String(dist.id)}>
                      {dist.name_en}
                      {dist.name_kn ? ` — ${dist.name_kn}` : ""}
                    </option>
                  ))}
                </select>
                {fieldErrors.district_id && (
                  <div className="invalid-feedback d-block">
                    {fieldErrors.district_id}
                  </div>
                )}
              </div>

              <div className="row g-3 mb-3">
                <div className="col-sm-6">
                  <label
                    htmlFor="event-start-date"
                    className="form-label fw-semibold"
                  >
                    Start Date <span className="text-danger">*</span>
                  </label>
                  <input
                    id="event-start-date"
                    type="date"
                    className={`form-control heritage-input${
                      fieldErrors.start_date ? " is-invalid" : ""
                    }`}
                    value={form.start_date}
                    onChange={(e) => updateField("start_date", e.target.value)}
                  />
                  {fieldErrors.start_date && (
                    <div className="invalid-feedback d-block">
                      {fieldErrors.start_date}
                    </div>
                  )}
                </div>

                <div className="col-sm-6">
                  <label
                    htmlFor="event-end-date"
                    className="form-label fw-semibold"
                  >
                    End Date
                  </label>
                  <input
                    id="event-end-date"
                    type="date"
                    className={`form-control heritage-input${
                      fieldErrors.end_date ? " is-invalid" : ""
                    }`}
                    value={form.end_date}
                    onChange={(e) => updateField("end_date", e.target.value)}
                  />
                  {fieldErrors.end_date && (
                    <div className="invalid-feedback d-block">
                      {fieldErrors.end_date}
                    </div>
                  )}
                </div>
              </div>

              <div className="mb-3">
                <label
                  htmlFor="event-location"
                  className="form-label fw-semibold"
                >
                  Location / Venue
                </label>
                <input
                  id="event-location"
                  type="text"
                  maxLength={255}
                  className={`form-control heritage-input${
                    fieldErrors.location ? " is-invalid" : ""
                  }`}
                  value={form.location}
                  onChange={(e) => updateField("location", e.target.value)}
                />
                {fieldErrors.location && (
                  <div className="invalid-feedback d-block">
                    {fieldErrors.location}
                  </div>
                )}
              </div>

              <div className="mb-3">
                <label htmlFor="event-site" className="form-label fw-semibold">
                  Related Heritage Site (optional)
                </label>
                <select
                  id="event-site"
                  className={`form-select heritage-input${
                    fieldErrors.site_id ? " is-invalid" : ""
                  }`}
                  value={form.site_id}
                  onChange={(e) => updateField("site_id", e.target.value)}
                >
                  <option value="">None</option>
                  {sites.map((site) => (
                    <option key={site.id} value={String(site.id)}>
                      {site.name_en}
                    </option>
                  ))}
                </select>
                {fieldErrors.site_id && (
                  <div className="invalid-feedback d-block">
                    {fieldErrors.site_id}
                  </div>
                )}
              </div>

              <div className="mb-3">
                <label
                  htmlFor="event-description-en"
                  className="form-label fw-semibold"
                >
                  Description (English)
                </label>
                <textarea
                  id="event-description-en"
                  rows={3}
                  className={`form-control heritage-input${
                    fieldErrors.description_en ? " is-invalid" : ""
                  }`}
                  value={form.description_en}
                  onChange={(e) => updateField("description_en", e.target.value)}
                />
                {fieldErrors.description_en && (
                  <div className="invalid-feedback d-block">
                    {fieldErrors.description_en}
                  </div>
                )}
              </div>

              <div className="mb-3">
                <label
                  htmlFor="event-description-kn"
                  className="form-label fw-semibold"
                >
                  Description (Kannada)
                </label>
                <textarea
                  id="event-description-kn"
                  rows={3}
                  className={`form-control heritage-input kannada-text${
                    fieldErrors.description_kn ? " is-invalid" : ""
                  }`}
                  value={form.description_kn}
                  onChange={(e) => updateField("description_kn", e.target.value)}
                />
                {fieldErrors.description_kn && (
                  <div className="invalid-feedback d-block">
                    {fieldErrors.description_kn}
                  </div>
                )}
              </div>

              <div className="form-check mb-4">
                <input
                  id="event-is-festival"
                  type="checkbox"
                  className="form-check-input"
                  checked={form.is_festival}
                  onChange={(e) => updateField("is_festival", e.target.checked)}
                />
                <label
                  htmlFor="event-is-festival"
                  className="form-check-label fw-semibold"
                >
                  Mark as Festival
                </label>
              </div>

              <div className="d-flex flex-wrap gap-2">
                <button
                  type="submit"
                  className="btn heritage-btn-primary"
                  disabled={submitting}
                >
                  {submitting
                    ? editingId
                      ? "Updating..."
                      : "Creating..."
                    : editingId
                    ? "Update Event"
                    : "Add Event"}
                </button>
                {editingId && (
                  <button
                    type="button"
                    className="btn heritage-btn-secondary"
                    disabled={submitting}
                    onClick={resetForm}
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          </section>
        </div>

        <div className="col-lg-7">
          <section className="heritage-card p-4">
            <h2
              className="h4 fw-bold mb-3"
              style={{ color: "var(--deep-brown)" }}
            >
              Existing Events ({events.length})
            </h2>

            {loading && (
              <div className="text-center py-4">
                <div className="spinner-border text-secondary mb-2" role="status" />
                <p className="mb-0">Loading events...</p>
              </div>
            )}

            {!loading && loadError && (
              <div className="alert alert-danger" role="alert">
                {loadError}
              </div>
            )}

            {!loading && !loadError && events.length === 0 && (
              <p className="text-muted mb-0">
                No events have been added yet. Use the form to add the first event.
              </p>
            )}

            {!loading && !loadError && events.length > 0 && (
              <div className="d-flex flex-column gap-3">
                {events.map((event) => {
                  const isConfirmingDelete = confirmDeleteId === event.id;
                  const isDeleting = deletingId === event.id;
                  return (
                    <article
                      key={event.id}
                      className="p-3 rounded-3 border bg-white"
                      style={
                        editingId === event.id
                          ? {
                              borderColor: "var(--heritage-maroon)",
                              borderWidth: "2px",
                            }
                          : undefined
                      }
                    >
                      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2">
                        <div>
                          <div className="d-flex flex-wrap gap-2 mb-1">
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
                            <p className="kannada-text small text-muted mb-1">
                              {event.title_kn}
                            </p>
                          )}
                          <p className="small text-muted mb-1">
                            {event.start_date}
                            {event.end_date && event.end_date !== event.start_date
                              ? ` to ${event.end_date}`
                              : ""}
                            {event.location ? ` · ${event.location}` : ""}
                          </p>
                        </div>

                        <div className="d-flex gap-2">
                          <button
                            type="button"
                            className="btn btn-sm heritage-btn-secondary"
                            onClick={() => handleStartEdit(event)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            disabled={isDeleting}
                            onClick={() => setConfirmDeleteId(event.id)}
                          >
                            Delete
                          </button>
                        </div>
                      </div>

                      {isConfirmingDelete && (
                        <div
                          className="mt-3 p-3 rounded-3"
                          style={{
                            backgroundColor: "var(--cream-bg)",
                            border: "1px solid var(--border-gray)",
                          }}
                        >
                          <p className="small fw-semibold mb-2" style={{ color: "#C62828" }}>
                            Are you sure you want to delete &ldquo;{event.title_en}&rdquo;?
                          </p>
                          <div className="d-flex gap-2">
                            <button
                              type="button"
                              className="btn btn-sm text-white fw-semibold"
                              style={{
                                backgroundColor: "#C62828",
                                borderRadius: "8px",
                              }}
                              disabled={isDeleting}
                              onClick={() => handleConfirmDelete(event.id)}
                            >
                              {isDeleting ? "Deleting..." : "Confirm Delete"}
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary"
                              style={{ borderRadius: "8px" }}
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
