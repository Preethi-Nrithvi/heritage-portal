import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import AuthImage from "../components/AuthImage";
import SitePhotoUpload from "../components/SitePhotoUpload";
import { useAuth } from "../context/AuthContext";
import {
  createCultureEntry,
  deleteCulturePhoto,
  getCultureById,
  getDistricts,
  orderDistrictsStatewideFirst,
  updateCultureEntry,
  uploadCulturePhoto,
} from "../services/api";

const INITIAL_FORM = {
  type: "food",
  title_en: "",
  title_kn: "",
  district_id: "",
  description_en: "",
  description_kn: "",
  ingredients: "",
  source: "",
};

const TYPE_OPTIONS = [
  { value: "food", label: "Food" },
  { value: "dance", label: "Dance" },
  { value: "folk_art", label: "Folk art" },
  { value: "belief", label: "Belief" },
];

export default function CultureForm() {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const { user } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState(INITIAL_FORM);
  const [existingEntry, setExistingEntry] = useState(null);
  const [districts, setDistricts] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [optionsError, setOptionsError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [selectedPhotos, setSelectedPhotos] = useState([]);
  const [photoError, setPhotoError] = useState("");
  const [deletingPhoto, setDeletingPhoto] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadFormData() {
      setLoadingOptions(true);
      setOptionsError("");
      try {
        const requests = [getDistricts()];
        if (isEditMode) {
          requests.push(getCultureById(id));
        }
        const [distData, entryData] = await Promise.all(requests);
        if (!active) return;

        setDistricts(orderDistrictsStatewideFirst(distData.items || []));

        if (isEditMode && entryData?.entry) {
          const loaded = entryData.entry;
          const isAdmin = user?.role === "admin";
          const isOwner = user && loaded.submitted_by === user.id;
          if (!isAdmin && !isOwner) {
            setOptionsError(
              "You do not have permission to edit this culture entry."
            );
            return;
          }
          if (!isAdmin && loaded.status === "approved") {
            setOptionsError(
              "Approved culture entries cannot be edited by their owner."
            );
            return;
          }
          setExistingEntry(loaded);
          setForm({
            type: loaded.type || "food",
            title_en: loaded.title_en || "",
            title_kn: loaded.title_kn || "",
            district_id: loaded.district_id ? String(loaded.district_id) : "",
            description_en: loaded.description_en || "",
            description_kn: loaded.description_kn || "",
            ingredients: loaded.ingredients || "",
            source: loaded.source || "",
          });
        }
      } catch (err) {
        if (!active) return;
        setOptionsError(
          err.response?.status === 404
            ? "Culture entry not found."
            : "Could not load form options. Please refresh the page."
        );
      } finally {
        if (active) {
          setLoadingOptions(false);
        }
      }
    }

    loadFormData();
    return () => {
      active = false;
    };
  }, [id, isEditMode, user]);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  }

  function validateForm() {
    const errors = {};
    if (!form.type) {
      errors.type = "Type is required.";
    }
    if (!form.title_en.trim()) {
      errors.title_en = "Title in English is required.";
    } else if (form.title_en.trim().length > 200) {
      errors.title_en = "Title in English must be 200 characters or fewer.";
    }
    if (form.title_kn.trim().length > 200) {
      errors.title_kn = "Kannada title must be 200 characters or fewer.";
    }
    if (!form.district_id) {
      errors.district_id = "District is required.";
    }
    if (!form.description_en.trim()) {
      errors.description_en = "Description in English is required.";
    }
    if (!form.source.trim()) {
      errors.source = "Source is required.";
    }
    return errors;
  }

  async function handleDeleteExistingPhoto() {
    if (!existingEntry?.cover_photo) return;
    setPhotoError("");
    setDeletingPhoto(true);
    try {
      await deleteCulturePhoto(existingEntry.id, existingEntry.cover_photo.id);
      setExistingEntry((prev) => ({
        ...prev,
        cover_photo: null,
        photos: [],
      }));
    } catch (err) {
      setPhotoError(
        err.response?.data?.error || "Could not remove photo. Please try again."
      );
    } finally {
      setDeletingPhoto(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError("");
    setPhotoError("");

    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    const payload = {
      type: form.type,
      title_en: form.title_en.trim(),
      title_kn: form.title_kn.trim() || null,
      district_id: Number(form.district_id),
      description_en: form.description_en.trim(),
      description_kn: form.description_kn.trim() || null,
      ingredients: form.ingredients.trim() || null,
      source: form.source.trim(),
    };

    try {
      let savedEntry;
      let message;
      if (isEditMode) {
        const res = await updateCultureEntry(id, payload);
        savedEntry = res.entry;
        message = res.message || "Culture entry updated.";
      } else {
        const res = await createCultureEntry(payload);
        savedEntry = res.entry;
        message = res.message || "Culture entry submitted for review.";
      }

      if (savedEntry && selectedPhotos.length > 0) {
        try {
          await uploadCulturePhoto(savedEntry.id, selectedPhotos[0].file);
        } catch (photoErr) {
          setPhotoError(
            photoErr.response?.data?.error ||
              "Entry saved, but photo upload failed. You can upload it from Edit."
          );
          setSubmitting(false);
          return;
        }
      }

      navigate(isEditMode ? `/culture/${savedEntry.id}` : "/my-submissions", {
        state: { successMessage: message },
      });
    } catch (err) {
      const serverErrors = err.response?.data?.errors;
      if (serverErrors) {
        setFieldErrors(serverErrors);
      }
      setSubmitError(
        err.response?.data?.error ||
          "Unable to save culture entry. Please check your input."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const existingPhoto = existingEntry?.cover_photo || null;

  return (
    <main className="container py-4 py-md-5">
      <div className="mb-3">
        <Link to="/culture" className="heritage-link text-decoration-none">
          &larr; Back to Culture
        </Link>
      </div>

      <h1 className="heritage-heading mb-2">
        {isEditMode ? "Edit Culture Entry" : "Add Culture Entry"}
      </h1>
      <p className="mb-4" style={{ color: "var(--body-text)" }}>
        Share Karnataka&apos;s food, dance, folk arts, or beliefs with a reliable source.
      </p>

      {loadingOptions && (
        <div className="heritage-card p-5 text-center">
          <div className="spinner-border text-secondary mb-2" role="status" />
          <p className="mb-0">Loading form...</p>
        </div>
      )}

      {!loadingOptions && optionsError && (
        <div className="alert alert-danger" role="alert">
          {optionsError}
        </div>
      )}

      {!loadingOptions && !optionsError && (
        <form onSubmit={handleSubmit} className="heritage-card p-3 p-md-4 p-lg-5" noValidate>
          {submitError && (
            <div className="alert alert-danger" role="alert">
              {submitError}
            </div>
          )}

          <div className="row g-3">
            <div className="col-12 col-md-6">
              <label
                htmlFor="culture-type"
                className="form-label fw-semibold"
                style={{ color: "var(--deep-brown)" }}
              >
                Category Type <span className="text-danger">*</span>
              </label>
              <select
                id="culture-type"
                name="type"
                className={`form-select heritage-input${
                  fieldErrors.type ? " is-invalid" : ""
                }`}
                value={form.type}
                onChange={handleChange}
              >
                {TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {fieldErrors.type && (
                <div className="invalid-feedback">{fieldErrors.type}</div>
              )}
            </div>

            <div className="col-12 col-md-6">
              <label
                htmlFor="culture-district"
                className="form-label fw-semibold"
                style={{ color: "var(--deep-brown)" }}
              >
                District <span className="text-danger">*</span>
              </label>
              <select
                id="culture-district"
                name="district_id"
                className={`form-select heritage-input${
                  fieldErrors.district_id ? " is-invalid" : ""
                }`}
                value={form.district_id}
                onChange={handleChange}
              >
                <option value="">Select district...</option>
                {districts.map((dist) => (
                  <option key={dist.id} value={String(dist.id)}>
                    {dist.name_en}
                  </option>
                ))}
              </select>
              {fieldErrors.district_id && (
                <div className="invalid-feedback">{fieldErrors.district_id}</div>
              )}
            </div>

            <div className="col-12 col-md-6">
              <label
                htmlFor="culture-title-en"
                className="form-label fw-semibold"
                style={{ color: "var(--deep-brown)" }}
              >
                Title (English) <span className="text-danger">*</span>
              </label>
              <input
                id="culture-title-en"
                name="title_en"
                type="text"
                maxLength={200}
                className={`form-control heritage-input${
                  fieldErrors.title_en ? " is-invalid" : ""
                }`}
                value={form.title_en}
                onChange={handleChange}
              />
              {fieldErrors.title_en && (
                <div className="invalid-feedback">{fieldErrors.title_en}</div>
              )}
            </div>

            <div className="col-12 col-md-6">
              <label
                htmlFor="culture-title-kn"
                className="form-label fw-semibold"
                style={{ color: "var(--deep-brown)" }}
              >
                Title (Kannada)
              </label>
              <input
                id="culture-title-kn"
                name="title_kn"
                type="text"
                maxLength={200}
                className={`form-control heritage-input kannada-text${
                  fieldErrors.title_kn ? " is-invalid" : ""
                }`}
                value={form.title_kn}
                onChange={handleChange}
              />
              {fieldErrors.title_kn && (
                <div className="invalid-feedback">{fieldErrors.title_kn}</div>
              )}
            </div>

            <div className="col-12">
              <label
                htmlFor="culture-desc-en"
                className="form-label fw-semibold"
                style={{ color: "var(--deep-brown)" }}
              >
                Description (English) <span className="text-danger">*</span>
              </label>
              <textarea
                id="culture-desc-en"
                name="description_en"
                rows={4}
                className={`form-control heritage-input${
                  fieldErrors.description_en ? " is-invalid" : ""
                }`}
                value={form.description_en}
                onChange={handleChange}
              />
              {fieldErrors.description_en && (
                <div className="invalid-feedback">{fieldErrors.description_en}</div>
              )}
            </div>

            <div className="col-12">
              <label
                htmlFor="culture-desc-kn"
                className="form-label fw-semibold"
                style={{ color: "var(--deep-brown)" }}
              >
                Description (Kannada)
              </label>
              <textarea
                id="culture-desc-kn"
                name="description_kn"
                rows={3}
                className="form-control heritage-input kannada-text"
                value={form.description_kn}
                onChange={handleChange}
              />
            </div>

            <div className="col-12">
              <label
                htmlFor="culture-ingredients"
                className="form-label fw-semibold"
                style={{ color: "var(--deep-brown)" }}
              >
                Ingredients (optional, for food entries)
              </label>
              <textarea
                id="culture-ingredients"
                name="ingredients"
                rows={3}
                className="form-control heritage-input"
                placeholder="List key ingredients if this is a dish..."
                value={form.ingredients}
                onChange={handleChange}
              />
            </div>

            <div className="col-12">
              <label
                htmlFor="culture-source"
                className="form-label fw-semibold"
                style={{ color: "var(--deep-brown)" }}
              >
                Source <span className="text-danger">*</span>
              </label>
              <input
                id="culture-source"
                name="source"
                type="text"
                className={`form-control heritage-input${
                  fieldErrors.source ? " is-invalid" : ""
                }`}
                placeholder="e.g. Karnataka Tourism, ASI, book title, or local custodian"
                value={form.source}
                onChange={handleChange}
              />
              {fieldErrors.source && (
                <div className="invalid-feedback">{fieldErrors.source}</div>
              )}
            </div>

            <div className="col-12">
              <h2
                className="h6 fw-semibold mb-2"
                style={{ color: "var(--deep-brown)" }}
              >
                Cover Photo (optional, 1 max)
              </h2>

              {existingPhoto?.url ? (
                <div className="d-flex flex-column flex-sm-row align-items-sm-center gap-3 p-3 rounded-3 border bg-light">
                  <AuthImage
                    url={existingPhoto.url}
                    alt={existingEntry?.title_en || "Culture cover photo"}
                    requiresAuth={
                      existingEntry?.status !== "approved" ||
                      existingPhoto.status !== "approved"
                    }
                    className="rounded-3"
                    style={{
                      width: "140px",
                      height: "100px",
                      objectFit: "cover",
                    }}
                  />
                  <div>
                    <p className="mb-2 small text-muted">
                      Status: <strong>{existingPhoto.status}</strong>
                    </p>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      disabled={deletingPhoto}
                      onClick={handleDeleteExistingPhoto}
                    >
                      {deletingPhoto ? "Removing..." : "Remove Photo"}
                    </button>
                  </div>
                </div>
              ) : (
                <SitePhotoUpload
                  selectedFiles={selectedPhotos}
                  onChange={setSelectedPhotos}
                  existingCount={0}
                  maxPhotos={1}
                  error={photoError}
                  disabled={submitting}
                />
              )}

              {existingPhoto && photoError && (
                <div className="text-danger small mt-2" role="alert">
                  {photoError}
                </div>
              )}
            </div>
          </div>

          <div className="d-flex flex-wrap gap-2 mt-4">
            <button
              type="submit"
              className="btn heritage-btn-primary"
              disabled={submitting}
            >
              {submitting
                ? "Saving..."
                : isEditMode
                ? "Save Changes"
                : "Submit Culture Entry"}
            </button>
            <Link to="/culture" className="btn heritage-btn-secondary">
              Cancel
            </Link>
          </div>
        </form>
      )}
    </main>
  );
}
