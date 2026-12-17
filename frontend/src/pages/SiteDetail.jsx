import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import AuthImage from "../components/AuthImage";
import SiteLocationMap from "../components/SiteLocationMap";
import SitePhotoUpload from "../components/SitePhotoUpload";
import { useAuth } from "../context/AuthContext";
import {
  deleteSitePhoto,
  getSiteById,
  uploadSitePhotos,
} from "../services/api";

export default function SiteDetail() {
  const { id } = useParams();
  const location = useLocation();
  const successMessage = location.state?.successMessage || "";
  const { user } = useAuth();
  const [site, setSite] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lightboxIndex, setLightboxIndex] = useState(null);
  const [newPhotos, setNewPhotos] = useState([]);
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState("");
  const [uploading, setUploading] = useState(false);
  const [deletingPhotoId, setDeletingPhotoId] = useState(null);

  const loadSite = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getSiteById(id);
      setSite(data.site);
    } catch (err) {
      if (err.response?.status === 404) {
        setError("This heritage site could not be found or is awaiting approval.");
      } else {
        setError(
          err.response?.data?.error ||
            "Unable to load heritage site details. Please try again."
        );
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadSite();
  }, [loadSite]);

  const photos = site?.photos || [];
  const activePhotosCount = photos.filter((p) => p.status !== "rejected").length;
  const isOwner = Boolean(user && site && site.submitted_by === user.id);
  const canManagePhotos = Boolean(
    user && site && (user.role === "admin" || isOwner)
  );

  useEffect(() => {
    if (lightboxIndex === null) return undefined;
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setLightboxIndex(null);
      } else if (event.key === "ArrowRight") {
        setLightboxIndex((prev) =>
          prev === null || photos.length === 0 ? null : (prev + 1) % photos.length
        );
      } else if (event.key === "ArrowLeft") {
        setLightboxIndex((prev) =>
          prev === null || photos.length === 0
            ? null
            : (prev - 1 + photos.length) % photos.length
        );
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxIndex, photos.length]);

  async function handleUploadMore() {
    if (!site || newPhotos.length === 0) return;
    setUploadError("");
    setUploadSuccess("");
    setUploading(true);
    try {
      const data = await uploadSitePhotos(
        site.id,
        newPhotos.map((item) => item.file)
      );
      setNewPhotos([]);
      setUploadSuccess(data.message || "Photos uploaded successfully.");
      await loadSite();
    } catch (err) {
      setUploadError(
        err.response?.data?.error || "Could not upload photos. Please try again."
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleDeletePhoto(mediaId) {
    if (!site) return;
    setUploadError("");
    setUploadSuccess("");
    setDeletingPhotoId(mediaId);
    try {
      await deleteSitePhoto(site.id, mediaId);
      setLightboxIndex(null);
      setUploadSuccess("Photo deleted.");
      await loadSite();
    } catch (err) {
      setUploadError(
        err.response?.data?.error || "Could not delete photo. Please try again."
      );
    } finally {
      setDeletingPhotoId(null);
    }
  }

  if (loading) {
    return (
      <main className="container py-5">
        <div className="heritage-card p-5 text-center">
          <div className="spinner-border text-secondary mb-2" role="status" />
          <p className="mb-0">Loading site details...</p>
        </div>
      </main>
    );
  }

  if (error || !site) {
    return (
      <main className="container py-5">
        <div className="heritage-card p-4 text-center">
          <h1 className="heritage-heading h2 mb-3">Site Unavailable</h1>
          <p className="mb-4">{error || "Heritage site not found."}</p>
          <Link to="/sites" className="btn heritage-btn-primary">
            Back to Heritage Sites
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="container py-4 py-md-5">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <Link to="/sites" className="heritage-link text-decoration-none">
          &larr; Back to Heritage Sites
        </Link>
        {canManagePhotos && (
          <Link
            to={`/sites/${site.id}/edit`}
            className="btn heritage-btn-secondary btn-sm"
          >
            Edit Site
          </Link>
        )}
      </div>

      {successMessage && (
        <div className="alert alert-success" role="status">
          {successMessage}
        </div>
      )}

      <article className="heritage-card p-4 p-md-5">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <div className="d-flex flex-wrap gap-2">
            {site.category && (
              <span
                className="badge"
                style={{
                  backgroundColor: "var(--heritage-gold)",
                  color: "var(--deep-brown)",
                }}
              >
                {site.category.name_en}
                {site.category.name_kn ? ` / ${site.category.name_kn}` : ""}
              </span>
            )}
            {site.district && (
              <span className="badge bg-light text-dark border">
                {site.district.name_en}
                {site.district.name_kn ? ` / ${site.district.name_kn}` : ""}
              </span>
            )}
            {site.is_famous && (
              <span
                className="badge"
                style={{
                  backgroundColor: "var(--heritage-maroon)",
                  color: "#ffffff",
                }}
              >
                Featured Landmark
              </span>
            )}
          </div>

          {site.status !== "approved" && (
            <span className={`status-badge status-badge-${site.status}`}>
              {site.status}
            </span>
          )}
        </div>

        <h1 className="heritage-heading mb-1">{site.name_en}</h1>
        {site.name_kn && (
          <p
            className="kannada-text h4 fw-semibold mb-3"
            style={{ color: "var(--heritage-maroon)" }}
          >
            {site.name_kn}
          </p>
        )}

        {site.status === "rejected" && site.reject_reason && (
          <div className="alert alert-danger mt-3" role="alert">
            <strong>Rejection reason:</strong> {site.reject_reason}
          </div>
        )}

        {canManagePhotos && site.latest_revision?.status === "pending" && (
          <div
            className="alert mt-3"
            role="status"
            style={{
              backgroundColor: "var(--cream-bg)",
              border: "1px solid var(--heritage-gold)",
              color: "var(--deep-brown)",
            }}
          >
            <strong>Pending edit:</strong> Your latest changes are awaiting admin review.
          </div>
        )}

        {canManagePhotos && site.latest_revision?.status === "rejected" && (
          <div className="alert alert-danger mt-3" role="alert">
            <strong>Latest edit rejected:</strong>{" "}
            {site.latest_revision.reject_reason || "No reason provided."}
          </div>
        )}

        <hr className="my-4" />

        <section className="mb-4">
          <h2 className="h5 fw-bold mb-2" style={{ color: "var(--deep-brown)" }}>
            Overview
          </h2>
          <p className="mb-2">{site.short_desc_en}</p>
          {site.short_desc_kn && (
            <p className="kannada-text text-muted mb-0">{site.short_desc_kn}</p>
          )}
        </section>

        {(site.history_en || site.history_kn) && (
          <section className="mb-4">
            <h2 className="h5 fw-bold mb-2" style={{ color: "var(--deep-brown)" }}>
              History &amp; Significance
            </h2>
            {site.history_en && <p className="mb-2">{site.history_en}</p>}
            {site.history_kn && (
              <p className="kannada-text text-muted mb-0">{site.history_kn}</p>
            )}
          </section>
        )}

        <section className="row g-3 pt-2 border-top">
          {site.era_or_year && (
            <div className="col-12 col-md-4">
              <div className="small text-muted fw-semibold">Era / Year Built</div>
              <div>{site.era_or_year}</div>
            </div>
          )}
          {site.address && (
            <div className="col-12 col-md-4">
              <div className="small text-muted fw-semibold">Address</div>
              <div>{site.address}</div>
            </div>
          )}
          {(site.latitude !== null || site.longitude !== null) && (
            <div className="col-12 col-md-4">
              <div className="small text-muted fw-semibold">Coordinates</div>
              <div>
                {site.latitude}, {site.longitude}
              </div>
            </div>
          )}
        </section>

        {site.maps_link && (
          <div className="mt-4">
            <a
              href={site.maps_link}
              target="_blank"
              rel="noopener noreferrer"
              className="btn heritage-btn-primary"
            >
              Open in Google Maps
            </a>
          </div>
        )}

        {site.latitude !== null && site.longitude !== null && (
          <section className="mt-4" aria-labelledby="site-location-map-heading">
            <h2
              id="site-location-map-heading"
              className="h5 fw-bold mb-2"
              style={{ color: "var(--deep-brown)" }}
            >
              Location Map
            </h2>
            <SiteLocationMap
              latitude={site.latitude}
              longitude={site.longitude}
              nameEn={site.name_en}
              nameKn={site.name_kn}
            />
          </section>
        )}

        <hr className="my-4" />

        <section aria-labelledby="photo-gallery-heading">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <h2
              id="photo-gallery-heading"
              className="h5 fw-bold mb-0"
              style={{ color: "var(--deep-brown)" }}
            >
              Photo Gallery ({activePhotosCount}/5)
            </h2>
          </div>

          {uploadSuccess && (
            <div className="alert alert-success py-2 px-3 small" role="status">
              {uploadSuccess}
            </div>
          )}

          {uploadError && (
            <div className="alert alert-danger py-2 px-3 small" role="alert">
              {uploadError}
            </div>
          )}

          {photos.length === 0 ? (
            <p className="text-muted mb-3">No photos have been added for this site yet.</p>
          ) : (
            <div className="row g-3 mb-3">
              {photos.map((photo, index) => (
                <div className="col-6 col-md-4 col-lg-3" key={photo.id}>
                  <div
                    className="card h-100 overflow-hidden"
                    style={{
                      borderColor: photo.is_cover
                        ? "var(--heritage-gold)"
                        : "var(--border-gray)",
                      borderWidth: photo.is_cover ? "2px" : "1px",
                    }}
                  >
                    <button
                      type="button"
                      className="btn p-0 border-0 text-start position-relative"
                      onClick={() => setLightboxIndex(index)}
                      aria-label={`View photo ${index + 1}`}
                    >
                      <AuthImage
                        url={photo.url}
                        alt={photo.title_en || `${site.name_en} photo ${index + 1}`}
                        requiresAuth={
                          site.status !== "approved" ||
                          (photo.status !== undefined && photo.status !== "approved")
                        }
                        className="w-100"
                        style={{ height: "160px", objectFit: "cover" }}
                      />
                      {photo.is_cover && (
                        <span
                          className="badge position-absolute top-0 start-0 m-2"
                          style={{
                            backgroundColor: "var(--heritage-gold)",
                            color: "var(--deep-brown)",
                          }}
                        >
                          Cover
                        </span>
                      )}
                      {canManagePhotos && photo.status && photo.status !== "approved" && (
                        <span
                          className={`status-badge status-badge-${photo.status} position-absolute bottom-0 end-0 m-2`}
                          style={{ fontSize: "12px", padding: "0.15rem 0.5rem" }}
                        >
                          {photo.status === "pending"
                            ? "Awaiting approval"
                            : photo.status}
                        </span>
                      )}
                    </button>

                    {canManagePhotos && photo.status === "rejected" && photo.reject_reason && (
                      <div className="px-2 py-2 bg-light border-top small text-danger">
                        <strong>Reason:</strong> {photo.reject_reason}
                      </div>
                    )}

                    {canManagePhotos && (
                      <div className="card-footer bg-white py-2 px-2 d-flex justify-content-end">
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-sm"
                          disabled={deletingPhotoId === photo.id}
                          onClick={() => handleDeletePhoto(photo.id)}
                        >
                          {deletingPhotoId === photo.id ? "Deleting..." : "Delete"}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {canManagePhotos && activePhotosCount < 5 && (
            <div className="mt-3">
              {site.status === "approved" && isOwner && user?.role !== "admin" && (
                <p className="small text-muted mb-2">
                  New photos need admin approval before they appear publicly.
                </p>
              )}
              <SitePhotoUpload
                selectedFiles={newPhotos}
                onChange={(nextFiles) => {
                  setNewPhotos(nextFiles);
                  setUploadError("");
                }}
                existingCount={activePhotosCount}
                disabled={uploading}
              />
              {newPhotos.length > 0 && (
                <div className="mt-2">
                  <button
                    type="button"
                    className="btn heritage-btn-primary btn-sm"
                    disabled={uploading}
                    onClick={handleUploadMore}
                  >
                    {uploading
                      ? "Uploading..."
                      : `Upload ${newPhotos.length} Photo${newPhotos.length === 1 ? "" : "s"}`}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </article>

      {lightboxIndex !== null && photos[lightboxIndex] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Photo lightbox"
          className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
          style={{
            backgroundColor: "rgba(59, 42, 32, 0.88)",
            zIndex: 1050,
          }}
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="position-relative bg-white rounded-3 p-2 p-md-3 shadow-lg"
            style={{ maxWidth: "900px", width: "100%" }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="small fw-semibold" style={{ color: "var(--deep-brown)" }}>
                Photo {lightboxIndex + 1} of {photos.length}
              </span>
              <button
                type="button"
                className="btn btn-sm heritage-btn-secondary"
                onClick={() => setLightboxIndex(null)}
              >
                Close
              </button>
            </div>

            <AuthImage
              url={photos[lightboxIndex].url}
              alt={
                photos[lightboxIndex].title_en ||
                `${site.name_en} photo ${lightboxIndex + 1}`
              }
              requiresAuth={
                site.status !== "approved" ||
                (photos[lightboxIndex].status !== undefined &&
                  photos[lightboxIndex].status !== "approved")
              }
              className="w-100 rounded-2"
              style={{ maxHeight: "72vh", objectFit: "contain", backgroundColor: "#faf5ec" }}
            />

            {photos.length > 1 && (
              <div className="d-flex justify-content-between mt-2">
                <button
                  type="button"
                  className="btn btn-sm heritage-btn-secondary"
                  onClick={() =>
                    setLightboxIndex(
                      (lightboxIndex - 1 + photos.length) % photos.length
                    )
                  }
                >
                  &larr; Previous
                </button>
                <button
                  type="button"
                  className="btn btn-sm heritage-btn-primary"
                  onClick={() =>
                    setLightboxIndex((lightboxIndex + 1) % photos.length)
                  }
                >
                  Next &rarr;
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
