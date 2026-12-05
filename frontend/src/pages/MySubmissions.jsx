import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import AuthImage from "../components/AuthImage";
import SitePhotoUpload from "../components/SitePhotoUpload";
import { getMySites, uploadSitePhotos } from "../services/api";

export default function MySubmissions() {
  const location = useLocation();
  const successMessage = location.state?.successMessage || "";
  const [sites, setSites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedPhotosBySite, setSelectedPhotosBySite] = useState({});
  const [uploadingSiteId, setUploadingSiteId] = useState(null);
  const [uploadFeedbackBySite, setUploadFeedbackBySite] = useState({});

  const fetchMySites = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getMySites();
      setSites(data.items || []);
    } catch (err) {
      setError(
        err.response?.data?.error ||
          "Unable to load your submissions right now."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMySites();
  }, [fetchMySites]);

  async function handleUploadForSite(siteId) {
    const filesToUpload = selectedPhotosBySite[siteId] || [];
    if (filesToUpload.length === 0) return;

    setUploadingSiteId(siteId);
    setUploadFeedbackBySite((prev) => ({
      ...prev,
      [siteId]: { success: "", error: "" },
    }));

    try {
      const data = await uploadSitePhotos(
        siteId,
        filesToUpload.map((item) => item.file)
      );
      setSelectedPhotosBySite((prev) => ({ ...prev, [siteId]: [] }));
      setUploadFeedbackBySite((prev) => ({
        ...prev,
        [siteId]: {
          success: data.message || "Photos uploaded successfully.",
          error: "",
        },
      }));
      await fetchMySites();
    } catch (err) {
      setUploadFeedbackBySite((prev) => ({
        ...prev,
        [siteId]: {
          success: "",
          error:
            err.response?.data?.error ||
            "Could not upload photos. Please try again.",
        },
      }));
    } finally {
      setUploadingSiteId(null);
    }
  }

  return (
    <main className="container py-4 py-md-5">
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
        <div>
          <h1 className="heritage-heading mb-1">My Submissions</h1>
          <p className="mb-0 text-muted">
            Track the review status of heritage sites you have contributed.
          </p>
        </div>
        <Link to="/sites/new" className="btn heritage-btn-primary">
          Add Site
        </Link>
      </div>

      {successMessage && (
        <div className="alert alert-success" role="status">
          {successMessage}
        </div>
      )}

      {loading && (
        <div className="heritage-card p-5 text-center">
          <div className="spinner-border text-secondary mb-2" role="status" />
          <p className="mb-0">Loading your submissions...</p>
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
            No Submissions Yet
          </h2>
          <p className="mb-3">
            You have not submitted any heritage sites yet. Share a monument, temple, or local landmark to get started.
          </p>
          <Link to="/sites/new" className="btn heritage-btn-primary">
            Add Your First Site
          </Link>
        </div>
      )}

      {!loading && !error && sites.length > 0 && (
        <div className="row g-3">
          {sites.map((site) => {
            const photos = site.photos || [];
            const activePhotosCount = photos.filter(
              (p) => p.status !== "rejected"
            ).length;
            const coverPhoto = site.cover_photo || photos[0] || null;
            const selectedFiles = selectedPhotosBySite[site.id] || [];
            const feedback = uploadFeedbackBySite[site.id] || {};
            const isUploading = uploadingSiteId === site.id;

            return (
              <div className="col-12" key={site.id}>
                <article className="heritage-card p-4">
                  <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
                    <div className="d-flex flex-column flex-sm-row align-items-sm-start gap-3">
                      {coverPhoto?.url && (
                        <AuthImage
                          url={coverPhoto.url}
                          alt={coverPhoto.title_en || site.name_en}
                          requiresAuth={
                            site.status !== "approved" ||
                            coverPhoto.status !== "approved"
                          }
                          className="rounded-3 flex-shrink-0"
                          style={{
                            width: "120px",
                            height: "90px",
                            objectFit: "cover",
                            border: "1px solid var(--border-gray)",
                          }}
                        />
                      )}
                      <div>
                        <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                          <span className={`status-badge status-badge-${site.status}`}>
                            {site.status}
                          </span>
                          {site.district && (
                            <span className="badge bg-light text-dark border">
                              {site.district.name_en}
                            </span>
                          )}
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
                        </div>

                        <h2
                          className="h5 fw-bold mb-1"
                          style={{ color: "var(--deep-brown)" }}
                        >
                          {site.name_en}
                        </h2>

                        {site.name_kn && (
                          <p className="kannada-text text-muted mb-1">
                            {site.name_kn}
                          </p>
                        )}

                        <p className="mb-0 text-muted">{site.short_desc_en}</p>

                        {site.status === "rejected" && site.reject_reason && (
                          <p className="small text-danger mt-2 mb-0">
                            <strong>Reason:</strong> {site.reject_reason}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex-shrink-0">
                      <Link
                        to={`/sites/${site.id}`}
                        className="btn heritage-btn-secondary"
                      >
                        View Details
                      </Link>
                    </div>
                  </div>

                  {photos.length > 0 && (
                    <div className="mt-3 pt-3 border-top">
                      <div className="small fw-semibold mb-2" style={{ color: "var(--deep-brown)" }}>
                        Photos ({activePhotosCount}/5 active)
                      </div>
                      <div className="row g-2">
                        {photos.map((photo) => (
                          <div className="col-6 col-sm-4 col-md-3 col-lg-2" key={photo.id}>
                            <div
                              className="card h-100 overflow-hidden"
                              style={{ borderColor: "var(--border-gray)" }}
                            >
                              <div className="position-relative">
                                <AuthImage
                                  url={photo.url}
                                  alt={photo.title_en || site.name_en}
                                  requiresAuth={
                                    site.status !== "approved" ||
                                    photo.status !== "approved"
                                  }
                                  className="w-100"
                                  style={{ height: "80px", objectFit: "cover" }}
                                />
                                {photo.status && photo.status !== "approved" && (
                                  <span
                                    className={`status-badge status-badge-${photo.status} position-absolute bottom-0 end-0 m-1`}
                                    style={{ fontSize: "11px", padding: "0.1rem 0.4rem" }}
                                  >
                                    {photo.status === "pending"
                                      ? "Awaiting approval"
                                      : photo.status}
                                  </span>
                                )}
                              </div>
                              {photo.status === "rejected" && photo.reject_reason && (
                                <div className="p-1 bg-light border-top small text-danger">
                                  <strong>Reason:</strong> {photo.reject_reason}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {site.status === "approved" && activePhotosCount < 5 && (
                    <div className="mt-3 pt-3 border-top">
                      <p className="small text-muted mb-2">
                        New photos need admin approval before they appear publicly.
                      </p>

                      {feedback.success && (
                        <div className="alert alert-success py-2 px-3 small" role="status">
                          {feedback.success}
                        </div>
                      )}
                      {feedback.error && (
                        <div className="alert alert-danger py-2 px-3 small" role="alert">
                          {feedback.error}
                        </div>
                      )}

                      <SitePhotoUpload
                        selectedFiles={selectedFiles}
                        onChange={(nextFiles) => {
                          setSelectedPhotosBySite((prev) => ({
                            ...prev,
                            [site.id]: nextFiles,
                          }));
                          setUploadFeedbackBySite((prev) => ({
                            ...prev,
                            [site.id]: { success: "", error: "" },
                          }));
                        }}
                        existingCount={activePhotosCount}
                        disabled={isUploading}
                      />

                      {selectedFiles.length > 0 && (
                        <div className="mt-2">
                          <button
                            type="button"
                            className="btn heritage-btn-primary btn-sm"
                            disabled={isUploading}
                            onClick={() => handleUploadForSite(site.id)}
                          >
                            {isUploading
                              ? "Uploading..."
                              : `Upload ${selectedFiles.length} Photo${selectedFiles.length === 1 ? "" : "s"}`}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
