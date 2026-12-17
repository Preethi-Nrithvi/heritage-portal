import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import LocationPickerMap from "../components/LocationPickerMap";
import SitePhotoUpload from "../components/SitePhotoUpload";
import { useAuth } from "../context/AuthContext";
import {
  createSite,
  getCategories,
  getDistricts,
  getSiteById,
  STATEWIDE_DISTRICT_NAME,
  updateSite,
  uploadSitePhotos,
} from "../services/api";
import { isWithinKarnataka } from "../utils/leafletSetup";

const INITIAL_FORM = {
  name_en: "",
  name_kn: "",
  district: "",
  category: "",
  description_en: "",
  description_kn: "",
  history_en: "",
  history_kn: "",
  era_or_year: "",
  address: "",
  latitude: "",
  longitude: "",
  maps_link: "",
  is_famous: false,
};

export default function AddSite() {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(INITIAL_FORM);
  const [existingSite, setExistingSite] = useState(null);
  const [districts, setDistricts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [optionsError, setOptionsError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [selectedPhotos, setSelectedPhotos] = useState([]);
  const [photoError, setPhotoError] = useState("");
  const [createdSite, setCreatedSite] = useState(null);
  const [serverWarning, setServerWarning] = useState("");

  useEffect(() => {
    let active = true;

    async function loadDropdowns() {
      setLoadingOptions(true);
      setOptionsError("");
      try {
        const requests = [getDistricts(), getCategories("heritage")];
        if (isEditMode) {
          requests.push(getSiteById(id));
        }
        const [distData, catData, siteData] = await Promise.all(requests);
        if (!active) return;
        setDistricts(
          (distData.items || []).filter(
            (dist) => dist.name_en !== STATEWIDE_DISTRICT_NAME
          )
        );
        setCategories(catData.items || []);

        if (isEditMode && siteData?.site) {
          const loadedSite = siteData.site;
          const canEdit =
            user &&
            (user.role === "admin" || loadedSite.submitted_by === user.id);
          if (!canEdit) {
            setOptionsError(
              "You do not have permission to edit this heritage site."
            );
            return;
          }
          setExistingSite(loadedSite);
          const source =
            loadedSite.status === "approved" &&
            loadedSite.latest_revision?.status === "pending"
              ? loadedSite.latest_revision
              : loadedSite;
          setForm({
            name_en: source.name_en || "",
            name_kn: source.name_kn || "",
            district: source.district_id ? String(source.district_id) : "",
            category: source.category_id ? String(source.category_id) : "",
            description_en: source.short_desc_en || source.description_en || "",
            description_kn: source.short_desc_kn || source.description_kn || "",
            history_en: source.history_en || "",
            history_kn: source.history_kn || "",
            era_or_year: source.era_or_year || "",
            address: source.address || "",
            latitude:
              source.latitude !== null && source.latitude !== undefined
                ? String(source.latitude)
                : "",
            longitude:
              source.longitude !== null && source.longitude !== undefined
                ? String(source.longitude)
                : "",
            maps_link: source.maps_link || "",
            is_famous: Boolean(source.is_famous),
          });
        }
      } catch (err) {
        if (!active) return;
        setOptionsError(
          err.response?.status === 404
            ? "Heritage site not found."
            : "Could not load site details and form options. Please refresh the page."
        );
      } finally {
        if (active) {
          setLoadingOptions(false);
        }
      }
    }

    loadDropdowns();
    return () => {
      active = false;
    };
  }, [id, isEditMode, user]);

  function handleChange(event) {
    const { name, type, value, checked } = event.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  }

  function handleMapSelect(lat, lng) {
    setForm((prev) => ({
      ...prev,
      latitude: String(lat),
      longitude: String(lng),
    }));
    setFieldErrors((prev) => ({
      ...prev,
      latitude: undefined,
      longitude: undefined,
    }));
  }

  function validateForm() {
    const errors = {};
    if (!form.name_en.trim()) {
      errors.name_en = "Site name in English is required.";
    }
    if (!form.district) {
      errors.district = "Please select a district.";
    }
    if (!form.category) {
      errors.category = "Please select a category.";
    }
    if (!form.description_en.trim()) {
      errors.description_en = "Short description in English is required.";
    }

    const hasLat = String(form.latitude).trim() !== "";
    const hasLng = String(form.longitude).trim() !== "";
    if (hasLat !== hasLng) {
      const msg = "Both latitude and longitude must be provided together.";
      if (!hasLat) errors.latitude = msg;
      if (!hasLng) errors.longitude = msg;
    } else if (hasLat && hasLng) {
      const latNum = Number(form.latitude);
      const lngNum = Number(form.longitude);
      if (!Number.isFinite(latNum) || latNum < -90 || latNum > 90) {
        errors.latitude = "Latitude must be a number between -90 and 90.";
      }
      if (!Number.isFinite(lngNum) || lngNum < -180 || lngNum > 180) {
        errors.longitude = "Longitude must be a number between -180 and 180.";
      }
    }

    return errors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError("");
    setPhotoError("");

    let targetSite = createdSite;
    let siteWarning = serverWarning;
    if (!targetSite) {
      const clientErrors = validateForm();
      if (Object.keys(clientErrors).length > 0) {
        setFieldErrors(clientErrors);
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        name_en: form.name_en.trim(),
        name_kn: form.name_kn.trim() || null,
        district: Number(form.district),
        category: Number(form.category),
        description_en: form.description_en.trim(),
        description_kn: form.description_kn.trim() || null,
        history_en: form.history_en.trim() || null,
        history_kn: form.history_kn.trim() || null,
        era_or_year: form.era_or_year.trim() || null,
        address: form.address.trim() || null,
        latitude: form.latitude === "" ? null : Number(form.latitude),
        longitude: form.longitude === "" ? null : Number(form.longitude),
        maps_link: form.maps_link.trim() || null,
        is_famous: form.is_famous,
      };

      if (isEditMode) {
        const data = await updateSite(id, payload);
        const warningText = data.warning ? ` Note: ${data.warning}` : "";
        const baseMsg =
          data.message ||
          (data.pending_revision
            ? `Your changes to "${form.name_en.trim()}" were submitted for admin review.`
            : `"${form.name_en.trim()}" was updated.`);
        const targetRoute =
          user?.role === "admin" ? `/sites/${id}` : "/my-submissions";
        navigate(targetRoute, {
          state: {
            successMessage: `${baseMsg}${warningText}`,
          },
        });
        return;
      }

      if (!targetSite) {
        const data = await createSite(payload);
        targetSite = data.site;
        siteWarning = data.warning || "";
        setCreatedSite(targetSite);
        setServerWarning(siteWarning);
      }

      if (selectedPhotos.length > 0) {
        try {
          await uploadSitePhotos(
            targetSite.id,
            selectedPhotos.map((item) => item.file)
          );
        } catch (uploadErr) {
          setPhotoError(
            uploadErr.response?.data?.error ||
              "Site was saved, but photo upload failed. You can retry or continue."
          );
          return;
        }
      }

      const baseSuccess =
        selectedPhotos.length > 0
          ? `"${targetSite.name_en}" and ${selectedPhotos.length} photo(s) were submitted and are pending admin review.`
          : `"${targetSite.name_en}" was submitted and is now pending admin review.`;

      navigate("/my-submissions", {
        state: {
          successMessage: siteWarning ? `${baseSuccess} Note: ${siteWarning}` : baseSuccess,
        },
      });
    } catch (err) {
      const serverErrors = err.response?.data?.errors;
      if (serverErrors) {
        setFieldErrors(serverErrors);
      }
      setSubmitError(
        err.response?.data?.error || "Could not submit the site. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="container py-4 py-md-5">
      <div className="row justify-content-center">
        <div className="col-12 col-lg-9">
          <div className="heritage-card p-4 p-md-5">
            <h1 className="heritage-heading mb-2">
              {isEditMode ? "Edit Heritage Site" : "Add Heritage Site"}
            </h1>
            <p className="text-muted mb-4">
              {isEditMode
                ? "Update the details for this Karnataka heritage site."
                : "Share a Karnataka heritage site for community preservation. New submissions are reviewed by an admin before appearing publicly."}
            </p>

            {isEditMode &&
              existingSite?.status === "approved" &&
              user?.role !== "admin" && (
                <div
                  className="alert mb-4"
                  role="status"
                  style={{
                    backgroundColor: "var(--cream-bg)",
                    border: "1px solid var(--heritage-gold)",
                    color: "var(--deep-brown)",
                  }}
                >
                  Your changes will be reviewed before they appear.
                </div>
              )}

            {loadingOptions && (
              <div className="text-center py-4">
                <div className="spinner-border text-secondary mb-2" role="status" />
                <p className="mb-0">Loading districts and categories...</p>
              </div>
            )}

            {!loadingOptions && optionsError && (
              <div className="alert alert-danger" role="alert">
                {optionsError}
              </div>
            )}

            {!loadingOptions && !optionsError && (
              <form onSubmit={handleSubmit} noValidate>
                {submitError && (
                  <div className="alert alert-danger" role="alert">
                    {submitError}
                  </div>
                )}

                <div className="row g-3">
                  <div className="col-12 col-md-6">
                    <label htmlFor="name_en" className="form-label fw-semibold">
                      Site Name (English) *
                    </label>
                    <input
                      id="name_en"
                      name="name_en"
                      type="text"
                      className={`form-control heritage-input${
                        fieldErrors.name_en ? " is-invalid" : ""
                      }`}
                      value={form.name_en}
                      onChange={handleChange}
                      placeholder="e.g. Vittala Temple, Hampi"
                    />
                    {fieldErrors.name_en && (
                      <div className="invalid-feedback">{fieldErrors.name_en}</div>
                    )}
                  </div>

                  <div className="col-12 col-md-6">
                    <label htmlFor="name_kn" className="form-label fw-semibold">
                      Site Name (Kannada)
                    </label>
                    <input
                      id="name_kn"
                      name="name_kn"
                      type="text"
                      className={`form-control heritage-input kannada-text${
                        fieldErrors.name_kn ? " is-invalid" : ""
                      }`}
                      value={form.name_kn}
                      onChange={handleChange}
                      placeholder="ಉದಾ. ವಿಠಲ ದೇವಾಲಯ, ಹಂಪಿ"
                    />
                    {fieldErrors.name_kn && (
                      <div className="invalid-feedback">{fieldErrors.name_kn}</div>
                    )}
                  </div>

                  <div className="col-12 col-md-6">
                    <label htmlFor="district" className="form-label fw-semibold">
                      District *
                    </label>
                    <select
                      id="district"
                      name="district"
                      className={`form-select heritage-input${
                        fieldErrors.district ? " is-invalid" : ""
                      }`}
                      value={form.district}
                      onChange={handleChange}
                    >
                      <option value="">Select a district</option>
                      {districts.map((dist) => (
                        <option key={dist.id} value={dist.id}>
                          {dist.name_en} ({dist.name_kn})
                        </option>
                      ))}
                    </select>
                    {fieldErrors.district && (
                      <div className="invalid-feedback">{fieldErrors.district}</div>
                    )}
                  </div>

                  <div className="col-12 col-md-6">
                    <label htmlFor="category" className="form-label fw-semibold">
                      Category *
                    </label>
                    <select
                      id="category"
                      name="category"
                      className={`form-select heritage-input${
                        fieldErrors.category ? " is-invalid" : ""
                      }`}
                      value={form.category}
                      onChange={handleChange}
                    >
                      <option value="">Select a category</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name_en} ({cat.name_kn})
                        </option>
                      ))}
                    </select>
                    {fieldErrors.category && (
                      <div className="invalid-feedback">{fieldErrors.category}</div>
                    )}
                  </div>

                  <div className="col-12">
                    <label
                      htmlFor="description_en"
                      className="form-label fw-semibold"
                    >
                      Short Description (English) *
                    </label>
                    <textarea
                      id="description_en"
                      name="description_en"
                      rows="3"
                      className={`form-control heritage-input${
                        fieldErrors.description_en ? " is-invalid" : ""
                      }`}
                      value={form.description_en}
                      onChange={handleChange}
                      placeholder="Summarize what makes this heritage site notable."
                    />
                    {fieldErrors.description_en && (
                      <div className="invalid-feedback">
                        {fieldErrors.description_en}
                      </div>
                    )}
                  </div>

                  <div className="col-12">
                    <label
                      htmlFor="description_kn"
                      className="form-label fw-semibold"
                    >
                      Short Description (Kannada)
                    </label>
                    <textarea
                      id="description_kn"
                      name="description_kn"
                      rows="2"
                      className="form-control heritage-input kannada-text"
                      value={form.description_kn}
                      onChange={handleChange}
                      placeholder="ಕನ್ನಡದಲ್ಲಿ ಸಂಕ್ಷಿಪ್ತ ವಿವರಣೆ (ಐಚ್ಛಿಕ)"
                    />
                  </div>

                  <div className="col-12">
                    <label htmlFor="history_en" className="form-label fw-semibold">
                      Detailed History (English)
                    </label>
                    <textarea
                      id="history_en"
                      name="history_en"
                      rows="4"
                      className="form-control heritage-input"
                      value={form.history_en}
                      onChange={handleChange}
                      placeholder="Share historical background, architecture, and verified sources."
                    />
                  </div>

                  <div className="col-12">
                    <label htmlFor="history_kn" className="form-label fw-semibold">
                      Detailed History (Kannada)
                    </label>
                    <textarea
                      id="history_kn"
                      name="history_kn"
                      rows="3"
                      className="form-control heritage-input kannada-text"
                      value={form.history_kn}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="col-12 col-md-6">
                    <label htmlFor="era_or_year" className="form-label fw-semibold">
                      Era or Year Built
                    </label>
                    <input
                      id="era_or_year"
                      name="era_or_year"
                      type="text"
                      className="form-control heritage-input"
                      value={form.era_or_year}
                      onChange={handleChange}
                      placeholder="e.g. 15th Century CE / Vijayanagara"
                    />
                  </div>

                  <div className="col-12 col-md-6">
                    <label htmlFor="address" className="form-label fw-semibold">
                      Address / Location Note
                    </label>
                    <input
                      id="address"
                      name="address"
                      type="text"
                      className="form-control heritage-input"
                      value={form.address}
                      onChange={handleChange}
                      placeholder="Village, taluk, or landmark"
                    />
                  </div>

                  <div className="col-12 col-md-4">
                    <label htmlFor="latitude" className="form-label fw-semibold">
                      Latitude
                    </label>
                    <input
                      id="latitude"
                      name="latitude"
                      type="number"
                      step="any"
                      className={`form-control heritage-input${
                        fieldErrors.latitude ? " is-invalid" : ""
                      }`}
                      value={form.latitude}
                      onChange={handleChange}
                      placeholder="e.g. 15.3350"
                    />
                    {fieldErrors.latitude && (
                      <div className="invalid-feedback">{fieldErrors.latitude}</div>
                    )}
                  </div>

                  <div className="col-12 col-md-4">
                    <label htmlFor="longitude" className="form-label fw-semibold">
                      Longitude
                    </label>
                    <input
                      id="longitude"
                      name="longitude"
                      type="number"
                      step="any"
                      className={`form-control heritage-input${
                        fieldErrors.longitude ? " is-invalid" : ""
                      }`}
                      value={form.longitude}
                      onChange={handleChange}
                      placeholder="e.g. 76.4600"
                    />
                    {fieldErrors.longitude && (
                      <div className="invalid-feedback">{fieldErrors.longitude}</div>
                    )}
                  </div>

                  <div className="col-12 col-md-4">
                    <label htmlFor="maps_link" className="form-label fw-semibold">
                      Google Maps Link
                    </label>
                    <input
                      id="maps_link"
                      name="maps_link"
                      type="url"
                      className="form-control heritage-input"
                      value={form.maps_link}
                      onChange={handleChange}
                      placeholder="https://maps.google.com/..."
                    />
                  </div>

                  <div className="col-12">
                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                      <span className="form-label fw-semibold mb-0">
                        Pick Location on Map (Optional)
                      </span>
                      {(form.latitude !== "" || form.longitude !== "") && (
                        <button
                          type="button"
                          className="btn btn-sm heritage-btn-secondary"
                          onClick={() => {
                            setForm((prev) => ({
                              ...prev,
                              latitude: "",
                              longitude: "",
                            }));
                            setFieldErrors((prev) => ({
                              ...prev,
                              latitude: undefined,
                              longitude: undefined,
                            }));
                          }}
                        >
                          Clear Pin
                        </button>
                      )}
                    </div>
                    <LocationPickerMap
                      latitude={form.latitude}
                      longitude={form.longitude}
                      onSelect={handleMapSelect}
                    />
                    <div className="form-text">
                      Click anywhere on the map to place a pin and fill latitude and longitude.
                    </div>
                    {form.latitude !== "" &&
                      form.longitude !== "" &&
                      Number.isFinite(Number(form.latitude)) &&
                      Number.isFinite(Number(form.longitude)) &&
                      Number(form.latitude) >= -90 &&
                      Number(form.latitude) <= 90 &&
                      Number(form.longitude) >= -180 &&
                      Number(form.longitude) <= 180 &&
                      !isWithinKarnataka(
                        Number(form.latitude),
                        Number(form.longitude)
                      ) && (
                        <div className="alert alert-warning py-2 px-3 small mt-2 mb-0" role="status">
                          Note: These coordinates appear to be outside Karnataka (expected latitude 11.5 to 18.5, longitude 74.0 to 78.6). You can still submit if this is intentional.
                        </div>
                      )}
                  </div>

                  <div className="col-12">
                    <div className="form-check">
                      <input
                        id="is_famous"
                        name="is_famous"
                        type="checkbox"
                        className="form-check-input"
                        checked={form.is_famous}
                        onChange={handleChange}
                      />
                      <label htmlFor="is_famous" className="form-check-label">
                        Mark as a well-known / famous Karnataka landmark
                      </label>
                    </div>
                  </div>

                  {!isEditMode && (
                    <div className="col-12 mt-2">
                      <SitePhotoUpload
                        selectedFiles={selectedPhotos}
                        onChange={(nextFiles) => {
                          setSelectedPhotos(nextFiles);
                          setPhotoError("");
                        }}
                        error={photoError}
                        disabled={submitting}
                      />
                    </div>
                  )}
                </div>

                {createdSite && (
                  <div className="alert alert-warning mt-3 mb-0" role="status">
                    Site <strong>{createdSite.name_en}</strong> is already saved.
                    Fix or remove the failing photo(s) above and click Retry, or skip photos to continue.
                  </div>
                )}

                <div className="d-flex flex-wrap gap-2 mt-4">
                  <button
                    type="submit"
                    className="btn heritage-btn-primary"
                    disabled={submitting}
                  >
                    {submitting
                      ? isEditMode
                        ? "Saving..."
                        : "Submitting..."
                      : isEditMode
                        ? "Save Changes"
                        : createdSite
                          ? "Retry Photo Upload"
                          : "Submit Heritage Site"}
                  </button>
                  {createdSite ? (
                    <button
                      type="button"
                      className="btn heritage-btn-secondary"
                      disabled={submitting}
                      onClick={() =>
                        navigate("/my-submissions", {
                          state: {
                            successMessage: `"${createdSite.name_en}" was submitted and is now pending admin review.`,
                          },
                        })
                      }
                    >
                      Skip Photos &amp; Continue
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn heritage-btn-secondary"
                      onClick={() =>
                        navigate(isEditMode ? `/sites/${id}` : "/sites")
                      }
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
