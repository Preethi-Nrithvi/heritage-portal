import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AuthImage from "../components/AuthImage";
import {
  approveAdminCulture,
  approveAdminPhoto,
  approveAdminRevision,
  approveAdminSite,
  deleteAdminCulture,
  deleteAdminSite,
  getAdminCultureEntries,
  getAdminPhotos,
  getAdminRevisions,
  getAdminSites,
  rejectAdminCulture,
  rejectAdminPhoto,
  rejectAdminRevision,
  rejectAdminSite,
} from "../services/api";
import { CULTURE_TYPE_LABELS } from "./Culture";

const STATUS_TABS = [
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
  { key: "photos", label: "Photo requests" },
  { key: "edits", label: "Edit requests" },
  { key: "culture", label: "Culture entries" },
];

const REVISION_FIELDS = [
  { key: "name_en", label: "Name (English)" },
  { key: "name_kn", label: "Name (Kannada)" },
  {
    key: "district_id",
    label: "District",
    format: (item) => item?.district?.name_en || "—",
  },
  {
    key: "category_id",
    label: "Category",
    format: (item) => item?.category?.name_en || "—",
  },
  { key: "short_desc_en", label: "Description (English)" },
  { key: "short_desc_kn", label: "Description (Kannada)" },
  { key: "history_en", label: "History (English)" },
  { key: "history_kn", label: "History (Kannada)" },
  { key: "era_or_year", label: "Era / Year" },
  { key: "address", label: "Address" },
  { key: "latitude", label: "Latitude" },
  { key: "longitude", label: "Longitude" },
  { key: "maps_link", label: "Google Maps Link" },
  {
    key: "is_famous",
    label: "Featured Landmark",
    format: (item) => (item?.is_famous ? "Yes" : "No"),
  },
];

function formatRevisionField(item, field) {
  if (!item) return "—";
  if (field.format) return field.format(item);
  const value = item[field.key];
  if (value === null || value === undefined || value === "") return "—";
  return String(value);
}

const EMPTY_MESSAGES = {
  pending: "No pending sites",
  approved: "No approved sites",
  rejected: "No rejected sites",
};

function formatDate(isoString) {
  if (!isoString) return "Unknown date";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return "Unknown date";
  return parsed.toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function AdminQueue() {
  const [activeStatus, setActiveStatus] = useState("pending");
  const [sites, setSites] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [selectedSite, setSelectedSite] = useState(null);
  const [submittingId, setSubmittingId] = useState(null);

  const [rejectTargetId, setRejectTargetId] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectValidationError, setRejectValidationError] = useState("");
  const [confirmingReject, setConfirmingReject] = useState(false);
  const [deleteConfirmSiteId, setDeleteConfirmSiteId] = useState(null);

  const [photos, setPhotos] = useState([]);
  const [photoPage, setPhotoPage] = useState(1);
  const [photoPages, setPhotoPages] = useState(0);
  const [photoTotal, setPhotoTotal] = useState(0);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [photoSubmittingId, setPhotoSubmittingId] = useState(null);
  const [photoRejectTargetId, setPhotoRejectTargetId] = useState(null);
  const [photoRejectReason, setPhotoRejectReason] = useState("");
  const [photoRejectValidationError, setPhotoRejectValidationError] =
    useState("");

  const [revisions, setRevisions] = useState([]);
  const [revisionPage, setRevisionPage] = useState(1);
  const [revisionPages, setRevisionPages] = useState(0);
  const [revisionTotal, setRevisionTotal] = useState(0);
  const [revisionLoading, setRevisionLoading] = useState(false);
  const [revisionError, setRevisionError] = useState("");
  const [revisionSubmittingId, setRevisionSubmittingId] = useState(null);
  const [revisionRejectTargetId, setRevisionRejectTargetId] = useState(null);
  const [revisionRejectReason, setRevisionRejectReason] = useState("");
  const [revisionRejectValidationError, setRevisionRejectValidationError] =
    useState("");

  const [cultureEntries, setCultureEntries] = useState([]);
  const [cultureStatus, setCultureStatus] = useState("pending");
  const [culturePage, setCulturePage] = useState(1);
  const [culturePages, setCulturePages] = useState(0);
  const [cultureTotal, setCultureTotal] = useState(0);
  const [cultureLoading, setCultureLoading] = useState(false);
  const [cultureError, setCultureError] = useState("");
  const [cultureSubmittingId, setCultureSubmittingId] = useState(null);
  const [cultureRejectTargetId, setCultureRejectTargetId] = useState(null);
  const [cultureRejectReason, setCultureRejectReason] = useState("");
  const [cultureRejectValidationError, setCultureRejectValidationError] =
    useState("");
  const [cultureDeleteConfirmId, setCultureDeleteConfirmId] = useState(null);

  const fetchQueue = useCallback(async (statusToLoad, pageToLoad) => {
    setLoading(true);
    setError("");
    try {
      const data = await getAdminSites({
        status: statusToLoad,
        page: pageToLoad,
        perPage: 10,
      });
      const loadedItems = data.items || [];
      setSites(loadedItems);
      setTotal(data.total || 0);
      setPages(data.pages || 0);
      setSelectedSite((prev) => {
        if (!prev) return loadedItems[0] || null;
        return loadedItems.find((item) => item.id === prev.id) || loadedItems[0] || null;
      });
    } catch (err) {
      setError(
        err.response?.data?.error || "Unable to load the moderation queue."
      );
      setSites([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchPhotoQueue = useCallback(async (pageToLoad) => {
    setPhotoLoading(true);
    setPhotoError("");
    try {
      const data = await getAdminPhotos({
        status: "pending",
        page: pageToLoad,
        perPage: 12,
      });
      setPhotos(data.items || []);
      setPhotoTotal(data.total || 0);
      setPhotoPages(data.pages || 0);
    } catch (err) {
      setPhotoError(
        err.response?.data?.error || "Unable to load pending photo requests."
      );
      setPhotos([]);
    } finally {
      setPhotoLoading(false);
    }
  }, []);

  const fetchRevisionQueue = useCallback(async (pageToLoad) => {
    setRevisionLoading(true);
    setRevisionError("");
    try {
      const data = await getAdminRevisions({
        status: "pending",
        page: pageToLoad,
        perPage: 10,
      });
      setRevisions(data.items || []);
      setRevisionTotal(data.total || 0);
      setRevisionPages(data.pages || 0);
    } catch (err) {
      setRevisionError(
        err.response?.data?.error || "Unable to load pending edit requests."
      );
      setRevisions([]);
    } finally {
      setRevisionLoading(false);
    }
  }, []);

  const fetchCultureQueue = useCallback(async (statusToLoad, pageToLoad) => {
    setCultureLoading(true);
    setCultureError("");
    try {
      const data = await getAdminCultureEntries({
        status: statusToLoad,
        page: pageToLoad,
        perPage: 10,
      });
      setCultureEntries(data.items || []);
      setCultureTotal(data.total || 0);
      setCulturePages(data.pages || 0);
    } catch (err) {
      setCultureError(
        err.response?.data?.error || "Unable to load culture entries."
      );
      setCultureEntries([]);
    } finally {
      setCultureLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeStatus === "photos") {
      fetchPhotoQueue(photoPage);
    } else if (activeStatus === "edits") {
      fetchRevisionQueue(revisionPage);
    } else if (activeStatus === "culture") {
      fetchCultureQueue(cultureStatus, culturePage);
    } else {
      fetchQueue(activeStatus, page);
    }
  }, [
    activeStatus,
    page,
    photoPage,
    revisionPage,
    cultureStatus,
    culturePage,
    fetchQueue,
    fetchPhotoQueue,
    fetchRevisionQueue,
    fetchCultureQueue,
  ]);

  useEffect(() => {
    fetchPhotoQueue(1);
    fetchRevisionQueue(1);
    fetchCultureQueue("pending", 1);
  }, [fetchPhotoQueue, fetchRevisionQueue, fetchCultureQueue]);

  function resetRejectBox() {
    setRejectTargetId(null);
    setRejectReason("");
    setRejectValidationError("");
    setConfirmingReject(false);
  }

  function resetPhotoRejectBox() {
    setPhotoRejectTargetId(null);
    setPhotoRejectReason("");
    setPhotoRejectValidationError("");
  }

  function resetRevisionRejectBox() {
    setRevisionRejectTargetId(null);
    setRevisionRejectReason("");
    setRevisionRejectValidationError("");
  }

  function resetCultureRejectBox() {
    setCultureRejectTargetId(null);
    setCultureRejectReason("");
    setCultureRejectValidationError("");
  }

  function handleTabChange(nextStatus) {
    if (nextStatus === activeStatus) return;
    setActiveStatus(nextStatus);
    setPage(1);
    setPhotoPage(1);
    setRevisionPage(1);
    setCulturePage(1);
    setSelectedSite(null);
    setActionMessage("");
    setActionError("");
    setDeleteConfirmSiteId(null);
    setCultureDeleteConfirmId(null);
    resetRejectBox();
    resetPhotoRejectBox();
    resetRevisionRejectBox();
    resetCultureRejectBox();
  }

  async function handleApproveCulture(entry) {
    setCultureSubmittingId(entry.id);
    setActionMessage("");
    setActionError("");
    resetCultureRejectBox();
    try {
      const data = await approveAdminCulture(entry.id);
      setActionMessage(
        data.message || `"${entry.title_en}" has been approved.`
      );
      if (cultureEntries.length === 1 && culturePage > 1) {
        setCulturePage((p) => Math.max(1, p - 1));
      } else {
        await fetchCultureQueue(cultureStatus, culturePage);
      }
    } catch (err) {
      setActionError(
        err.response?.data?.error || "Could not approve this culture entry."
      );
    } finally {
      setCultureSubmittingId(null);
    }
  }

  function openCultureRejectBox(entry) {
    setCultureRejectTargetId(entry.id);
    setCultureRejectReason("");
    setCultureRejectValidationError("");
    setActionError("");
  }

  async function handleConfirmRejectCulture(e, entry) {
    e.preventDefault();
    const trimmed = cultureRejectReason.trim();
    if (!trimmed || trimmed.length > 500) {
      setCultureRejectValidationError(
        "Please enter a rejection reason between 1 and 500 characters."
      );
      return;
    }

    setCultureSubmittingId(entry.id);
    setActionMessage("");
    setActionError("");
    try {
      const data = await rejectAdminCulture(entry.id, trimmed);
      setActionMessage(
        data.message || `"${entry.title_en}" has been rejected.`
      );
      resetCultureRejectBox();
      if (cultureEntries.length === 1 && culturePage > 1) {
        setCulturePage((p) => Math.max(1, p - 1));
      } else {
        await fetchCultureQueue(cultureStatus, culturePage);
      }
    } catch (err) {
      setActionError(
        err.response?.data?.error || "Could not reject this culture entry."
      );
    } finally {
      setCultureSubmittingId(null);
    }
  }

  async function handleConfirmDeleteCulture(entry) {
    setCultureSubmittingId(entry.id);
    setActionMessage("");
    setActionError("");
    try {
      const data = await deleteAdminCulture(entry.id);
      setActionMessage(data.message || `"${entry.title_en}" has been deleted.`);
      setCultureDeleteConfirmId(null);
      if (cultureEntries.length === 1 && culturePage > 1) {
        setCulturePage((p) => Math.max(1, p - 1));
      } else {
        await fetchCultureQueue(cultureStatus, culturePage);
      }
    } catch (err) {
      setActionError(
        err.response?.data?.error || "Could not delete this culture entry."
      );
    } finally {
      setCultureSubmittingId(null);
    }
  }

  function openRejectBox(site) {
    setSelectedSite(site);
    setRejectTargetId(site.id);
    setRejectReason("");
    setRejectValidationError("");
    setConfirmingReject(false);
    setDeleteConfirmSiteId(null);
    setActionError("");
  }

  function handleContinueReject(e) {
    e.preventDefault();
    const trimmed = rejectReason.trim();
    if (!trimmed || trimmed.length > 500) {
      setRejectValidationError(
        "Please enter a rejection reason between 1 and 500 characters."
      );
      return;
    }
    setRejectValidationError("");
    setConfirmingReject(true);
  }

  async function handleApproveRevision(revision) {
    setRevisionSubmittingId(revision.id);
    setActionMessage("");
    setActionError("");
    resetRevisionRejectBox();
    try {
      const data = await approveAdminRevision(revision.id);
      setActionMessage(
        data.message || `Edit for "${revision.name_en}" has been approved.`
      );
      if (revisions.length === 1 && revisionPage > 1) {
        setRevisionPage((p) => Math.max(1, p - 1));
      } else {
        await fetchRevisionQueue(revisionPage);
      }
    } catch (err) {
      setActionError(
        err.response?.data?.error || "Could not approve this edit request."
      );
    } finally {
      setRevisionSubmittingId(null);
    }
  }

  function openRevisionRejectBox(revision) {
    setRevisionRejectTargetId(revision.id);
    setRevisionRejectReason("");
    setRevisionRejectValidationError("");
    setActionError("");
  }

  async function handleConfirmRejectRevision(e, revision) {
    e.preventDefault();
    const trimmed = revisionRejectReason.trim();
    if (!trimmed || trimmed.length > 500) {
      setRevisionRejectValidationError(
        "Please enter a rejection reason between 1 and 500 characters."
      );
      return;
    }

    setRevisionSubmittingId(revision.id);
    setActionMessage("");
    setActionError("");
    try {
      const data = await rejectAdminRevision(revision.id, trimmed);
      setActionMessage(
        data.message || `Edit for "${revision.name_en}" has been rejected.`
      );
      resetRevisionRejectBox();
      if (revisions.length === 1 && revisionPage > 1) {
        setRevisionPage((p) => Math.max(1, p - 1));
      } else {
        await fetchRevisionQueue(revisionPage);
      }
    } catch (err) {
      setActionError(
        err.response?.data?.error || "Could not reject this edit request."
      );
    } finally {
      setRevisionSubmittingId(null);
    }
  }

  async function handleApprove(site) {
    setSubmittingId(site.id);
    setActionMessage("");
    setActionError("");
    setDeleteConfirmSiteId(null);
    resetRejectBox();
    try {
      const data = await approveAdminSite(site.id);
      setActionMessage(data.message || `"${site.name_en}" has been approved.`);
      await Promise.all([fetchQueue(activeStatus, page), fetchPhotoQueue(1)]);
    } catch (err) {
      setActionError(
        err.response?.data?.error || "Could not approve this site."
      );
    } finally {
      setSubmittingId(null);
    }
  }

  async function handleApprovePhoto(photo) {
    setPhotoSubmittingId(photo.id);
    setActionMessage("");
    setActionError("");
    resetPhotoRejectBox();
    try {
      const data = await approveAdminPhoto(photo.id);
      setActionMessage(
        data.message || `Photo for "${photo.site_name}" has been approved.`
      );
      if (photos.length === 1 && photoPage > 1) {
        setPhotoPage((p) => Math.max(1, p - 1));
      } else {
        await fetchPhotoQueue(photoPage);
      }
    } catch (err) {
      setActionError(
        err.response?.data?.error || "Could not approve this photo."
      );
    } finally {
      setPhotoSubmittingId(null);
    }
  }

  function openPhotoRejectBox(photo) {
    setPhotoRejectTargetId(photo.id);
    setPhotoRejectReason("");
    setPhotoRejectValidationError("");
    setActionError("");
  }

  async function handleConfirmRejectPhoto(e, photo) {
    e.preventDefault();
    const trimmed = photoRejectReason.trim();
    if (!trimmed || trimmed.length > 500) {
      setPhotoRejectValidationError(
        "Please enter a rejection reason between 1 and 500 characters."
      );
      return;
    }

    setPhotoSubmittingId(photo.id);
    setActionMessage("");
    setActionError("");
    try {
      const data = await rejectAdminPhoto(photo.id, trimmed);
      setActionMessage(
        data.message || `Photo for "${photo.site_name}" has been rejected.`
      );
      resetPhotoRejectBox();
      if (photos.length === 1 && photoPage > 1) {
        setPhotoPage((p) => Math.max(1, p - 1));
      } else {
        await fetchPhotoQueue(photoPage);
      }
    } catch (err) {
      setActionError(
        err.response?.data?.error || "Could not reject this photo."
      );
    } finally {
      setPhotoSubmittingId(null);
    }
  }

  async function handleConfirmDelete(site) {
    setSubmittingId(site.id);
    setActionMessage("");
    setActionError("");
    try {
      const data = await deleteAdminSite(site.id);
      setDeleteConfirmSiteId(null);
      resetRejectBox();
      setActionMessage(data.message || `"${site.name_en}" has been deleted.`);
      if (sites.length === 1 && page > 1) {
        setPage((p) => Math.max(1, p - 1));
      } else {
        await fetchQueue(activeStatus, page);
      }
    } catch (err) {
      setActionError(
        err.response?.data?.error || "Could not delete this site."
      );
    } finally {
      setSubmittingId(null);
    }
  }

  async function handleApprovePhoto(photo) {
    setPhotoSubmittingId(photo.id);
    setActionMessage("");
    setActionError("");
    resetPhotoRejectBox();
    try {
      const data = await approveAdminPhoto(photo.id);
      setActionMessage(
        data.message || `Photo for "${photo.site_name}" has been approved.`
      );
      if (photos.length === 1 && photoPage > 1) {
        setPhotoPage((p) => Math.max(1, p - 1));
      } else {
        await fetchPhotoQueue(photoPage);
      }
    } catch (err) {
      setActionError(
        err.response?.data?.error || "Could not approve this photo."
      );
    } finally {
      setPhotoSubmittingId(null);
    }
  }

  function openPhotoRejectBox(photo) {
    setPhotoRejectTargetId(photo.id);
    setPhotoRejectReason("");
    setPhotoRejectValidationError("");
    setActionError("");
  }

  async function handleConfirmRejectPhoto(e, photo) {
    e.preventDefault();
    const trimmed = photoRejectReason.trim();
    if (!trimmed || trimmed.length > 500) {
      setPhotoRejectValidationError(
        "Please enter a rejection reason between 1 and 500 characters."
      );
      return;
    }

    setPhotoSubmittingId(photo.id);
    setActionMessage("");
    setActionError("");
    try {
      const data = await rejectAdminPhoto(photo.id, trimmed);
      setActionMessage(
        data.message || `Photo for "${photo.site_name}" has been rejected.`
      );
      resetPhotoRejectBox();
      if (photos.length === 1 && photoPage > 1) {
        setPhotoPage((p) => Math.max(1, p - 1));
      } else {
        await fetchPhotoQueue(photoPage);
      }
    } catch (err) {
      setActionError(
        err.response?.data?.error || "Could not reject this photo."
      );
    } finally {
      setPhotoSubmittingId(null);
    }
  }

  async function handleConfirmReject(site) {
    const trimmed = rejectReason.trim();
    if (!trimmed || trimmed.length > 500) {
      setRejectValidationError(
        "Please enter a rejection reason between 1 and 500 characters."
      );
      setConfirmingReject(false);
      return;
    }

    setSubmittingId(site.id);
    setActionMessage("");
    setActionError("");
    try {
      const data = await rejectAdminSite(site.id, trimmed);
      setActionMessage(data.message || `"${site.name_en}" has been rejected.`);
      resetRejectBox();
      await fetchQueue(activeStatus, page);
    } catch (err) {
      setActionError(
        err.response?.data?.error || "Could not reject this site."
      );
    } finally {
      setSubmittingId(null);
    }
  }

  async function handleApprovePhoto(photo) {
    setPhotoSubmittingId(photo.id);
    setActionMessage("");
    setActionError("");
    resetPhotoRejectBox();
    try {
      const data = await approveAdminPhoto(photo.id);
      setActionMessage(
        data.message || `Photo for "${photo.site_name}" has been approved.`
      );
      if (photos.length === 1 && photoPage > 1) {
        setPhotoPage((p) => Math.max(1, p - 1));
      } else {
        await fetchPhotoQueue(photoPage);
      }
    } catch (err) {
      setActionError(
        err.response?.data?.error || "Could not approve this photo."
      );
    } finally {
      setPhotoSubmittingId(null);
    }
  }

  function openPhotoRejectBox(photo) {
    setPhotoRejectTargetId(photo.id);
    setPhotoRejectReason("");
    setPhotoRejectValidationError("");
    setActionError("");
  }

  async function handleConfirmRejectPhoto(e, photo) {
    e.preventDefault();
    const trimmed = photoRejectReason.trim();
    if (!trimmed || trimmed.length > 500) {
      setPhotoRejectValidationError(
        "Please enter a rejection reason between 1 and 500 characters."
      );
      return;
    }

    setPhotoSubmittingId(photo.id);
    setActionMessage("");
    setActionError("");
    try {
      const data = await rejectAdminPhoto(photo.id, trimmed);
      setActionMessage(
        data.message || `Photo for "${photo.site_name}" has been rejected.`
      );
      resetPhotoRejectBox();
      if (photos.length === 1 && photoPage > 1) {
        setPhotoPage((p) => Math.max(1, p - 1));
      } else {
        await fetchPhotoQueue(photoPage);
      }
    } catch (err) {
      setActionError(
        err.response?.data?.error || "Could not reject this photo."
      );
    } finally {
      setPhotoSubmittingId(null);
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
            Admin Moderation
          </span>
          <h1 className="heritage-heading mb-1">Approval Queue</h1>
          <p className="mb-0 text-muted">
            Review contributor-submitted heritage sites before they go live.
          </p>
        </div>
        <Link to="/admin" className="btn heritage-btn-secondary">
          Back to Dashboard
        </Link>
      </div>

      <ul className="nav nav-pills gap-2 mb-4" role="tablist">
        {STATUS_TABS.map((tab) => {
          const isActive = activeStatus === tab.key;
          return (
            <li className="nav-item" key={tab.key}>
              <button
                type="button"
                role="tab"
                aria-selected={isActive}
                className="btn"
                style={
                  isActive
                    ? {
                        backgroundColor: "var(--heritage-maroon)",
                        color: "#ffffff",
                        borderColor: "var(--heritage-maroon)",
                        fontWeight: 600,
                      }
                    : {
                        backgroundColor: "var(--card-white)",
                        color: "var(--deep-brown)",
                        border: "1px solid var(--border-gray)",
                        fontWeight: 600,
                      }
                }
                onClick={() => handleTabChange(tab.key)}
              >
                {tab.label}
                {tab.key === "photos"
                  ? ` (${photoTotal})`
                  : tab.key === "edits"
                    ? ` (${revisionTotal})`
                    : tab.key === "culture"
                      ? ` (${cultureTotal})`
                      : isActive && !loading
                        ? ` (${total})`
                        : ""}
              </button>
            </li>
          );
        })}
      </ul>

      {actionMessage && (
        <div className="alert alert-success" role="status">
          {actionMessage}
        </div>
      )}

      {actionError && (
        <div className="alert alert-danger" role="alert">
          {actionError}
        </div>
      )}

      {activeStatus === "photos" && (
        <>
          {photoLoading && (
            <div className="heritage-card p-5 text-center">
              <div className="spinner-border text-secondary mb-2" role="status" />
              <p className="mb-0">Loading pending photo requests...</p>
            </div>
          )}

          {!photoLoading && photoError && (
            <div className="alert alert-danger" role="alert">
              {photoError}
            </div>
          )}

          {!photoLoading && !photoError && photos.length === 0 && (
            <div className="heritage-card p-5 text-center">
              <h2 className="h4 mb-2" style={{ color: "var(--deep-brown)" }}>
                No pending photo requests
              </h2>
              <p className="mb-0 text-muted">
                All contributor-uploaded photos have been reviewed.
              </p>
            </div>
          )}

          {!photoLoading && !photoError && photos.length > 0 && (
            <>
              <div className="row g-3">
                {photos.map((photo) => {
                  const isSubmittingPhoto = photoSubmittingId === photo.id;
                  const isRejectingPhoto = photoRejectTargetId === photo.id;

                  return (
                    <div
                      className="col-12 col-sm-6 col-md-4 col-lg-3"
                      key={photo.id}
                    >
                      <article className="heritage-card h-100 d-flex flex-column overflow-hidden">
                        <AuthImage
                          url={photo.url}
                          alt={photo.title_en || photo.site_name}
                          requiresAuth={true}
                          className="w-100"
                          style={{
                            height: "180px",
                            objectFit: "cover",
                            borderBottom: "1px solid var(--border-gray)",
                          }}
                        />

                        <div className="p-3 d-flex flex-column flex-grow-1">
                          <h2
                            className="h6 fw-bold mb-1"
                            style={{ color: "var(--deep-brown)" }}
                          >
                            <Link
                              to={`/sites/${photo.site_id}`}
                              className="heritage-link text-decoration-none"
                            >
                              {photo.site_name}
                            </Link>
                          </h2>

                          <p className="small text-muted mb-3">
                            By{" "}
                            <strong>{photo.submitter_name || "Unknown"}</strong>{" "}
                            &middot; {formatDate(photo.created_at)}
                          </p>

                          <div className="d-flex gap-2 mt-auto">
                            <button
                              type="button"
                              className="btn btn-sm text-white fw-semibold flex-grow-1"
                              style={{
                                backgroundColor: "#2E7D32",
                                borderRadius: "8px",
                              }}
                              disabled={isSubmittingPhoto}
                              onClick={() => handleApprovePhoto(photo)}
                            >
                              {isSubmittingPhoto ? "Approving..." : "Approve"}
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm text-white fw-semibold flex-grow-1"
                              style={{
                                backgroundColor: "#C62828",
                                borderRadius: "8px",
                              }}
                              disabled={isSubmittingPhoto}
                              onClick={() => openPhotoRejectBox(photo)}
                            >
                              Reject
                            </button>
                          </div>

                          {isRejectingPhoto && (
                            <form
                              onSubmit={(e) =>
                                handleConfirmRejectPhoto(e, photo)
                              }
                              noValidate
                              className="mt-3 p-2 rounded-3"
                              style={{
                                backgroundColor: "var(--cream-bg)",
                                border: "1px solid var(--border-gray)",
                              }}
                            >
                              <label
                                htmlFor={`photo-reject-reason-${photo.id}`}
                                className="form-label small fw-semibold mb-1"
                                style={{ color: "var(--deep-brown)" }}
                              >
                                Rejection Reason (1–500 chars)
                              </label>
                              <textarea
                                id={`photo-reject-reason-${photo.id}`}
                                rows={2}
                                maxLength={500}
                                className={`form-control form-control-sm heritage-input${
                                  photoRejectValidationError
                                    ? " is-invalid"
                                    : ""
                                }`}
                                value={photoRejectReason}
                                onChange={(e) => {
                                  setPhotoRejectReason(e.target.value);
                                  if (photoRejectValidationError) {
                                    setPhotoRejectValidationError("");
                                  }
                                }}
                                placeholder="Why is this photo rejected?"
                              />
                              {photoRejectValidationError && (
                                <div className="invalid-feedback d-block">
                                  {photoRejectValidationError}
                                </div>
                              )}
                              <div className="d-flex gap-2 mt-2">
                                <button
                                  type="submit"
                                  className="btn btn-sm text-white fw-semibold"
                                  style={{
                                    backgroundColor: "#C62828",
                                    borderRadius: "8px",
                                  }}
                                  disabled={isSubmittingPhoto}
                                >
                                  {isSubmittingPhoto
                                    ? "Rejecting..."
                                    : "Confirm Reject"}
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-secondary"
                                  style={{ borderRadius: "8px" }}
                                  disabled={isSubmittingPhoto}
                                  onClick={resetPhotoRejectBox}
                                >
                                  Cancel
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      </article>
                    </div>
                  );
                })}
              </div>

              {photoPages > 1 && (
                <nav
                  className="d-flex justify-content-between align-items-center mt-4"
                  aria-label="Photo requests pagination"
                >
                  <button
                    type="button"
                    className="btn heritage-btn-secondary btn-sm"
                    disabled={photoPage <= 1}
                    onClick={() => setPhotoPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </button>
                  <span className="small text-muted">
                    Page {photoPage} of {photoPages}
                  </span>
                  <button
                    type="button"
                    className="btn heritage-btn-secondary btn-sm"
                    disabled={photoPage >= photoPages}
                    onClick={() =>
                      setPhotoPage((p) => Math.min(photoPages, p + 1))
                    }
                  >
                    Next
                  </button>
                </nav>
              )}
            </>
          )}
        </>
      )}

      {activeStatus === "edits" && (
        <>
          {revisionLoading && (
            <div className="heritage-card p-5 text-center">
              <div className="spinner-border text-secondary mb-2" role="status" />
              <p className="mb-0">Loading pending edit requests...</p>
            </div>
          )}

          {!revisionLoading && revisionError && (
            <div className="alert alert-danger" role="alert">
              {revisionError}
            </div>
          )}

          {!revisionLoading && !revisionError && revisions.length === 0 && (
            <div className="heritage-card p-5 text-center">
              <h2 className="h4 mb-2" style={{ color: "var(--deep-brown)" }}>
                No pending edit requests
              </h2>
              <p className="mb-0 text-muted">
                All contributor edit requests have been reviewed.
              </p>
            </div>
          )}

          {!revisionLoading && !revisionError && revisions.length > 0 && (
            <>
              <div className="d-flex flex-column gap-4">
                {revisions.map((rev) => {
                  const isSubmittingRev = revisionSubmittingId === rev.id;
                  const isRejectingRev = revisionRejectTargetId === rev.id;
                  const currentSite = rev.current_site || {};

                  return (
                    <article className="heritage-card p-4" key={rev.id}>
                      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2 mb-3">
                        <div>
                          <h2
                            className="h5 fw-bold mb-1"
                            style={{ color: "var(--deep-brown)" }}
                          >
                            <Link
                              to={`/sites/${rev.site_id}`}
                              className="heritage-link text-decoration-none"
                            >
                              {currentSite.name_en || rev.name_en}
                            </Link>
                          </h2>
                          <p className="small text-muted mb-0">
                            Edited by{" "}
                            <strong>{rev.submitter_name || "Owner"}</strong>{" "}
                            &middot; {formatDate(rev.updated_at || rev.created_at)}
                          </p>
                        </div>

                        <div className="d-flex gap-2">
                          <button
                            type="button"
                            className="btn btn-sm text-white fw-semibold"
                            style={{
                              backgroundColor: "#2E7D32",
                              borderRadius: "8px",
                            }}
                            disabled={isSubmittingRev}
                            onClick={() => handleApproveRevision(rev)}
                          >
                            {isSubmittingRev ? "Approving..." : "Approve"}
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm text-white fw-semibold"
                            style={{
                              backgroundColor: "#C62828",
                              borderRadius: "8px",
                            }}
                            disabled={isSubmittingRev}
                            onClick={() => openRevisionRejectBox(rev)}
                          >
                            Reject
                          </button>
                        </div>
                      </div>

                      {isRejectingRev && (
                        <form
                          onSubmit={(e) => handleConfirmRejectRevision(e, rev)}
                          noValidate
                          className="mb-3 p-3 rounded-3"
                          style={{
                            backgroundColor: "var(--cream-bg)",
                            border: "1px solid var(--border-gray)",
                          }}
                        >
                          <label
                            htmlFor={`rev-reject-reason-${rev.id}`}
                            className="form-label small fw-semibold mb-1"
                            style={{ color: "var(--deep-brown)" }}
                          >
                            Rejection Reason (required, 1–500 characters)
                          </label>
                          <textarea
                            id={`rev-reject-reason-${rev.id}`}
                            rows={2}
                            maxLength={500}
                            className={`form-control form-control-sm heritage-input${
                              revisionRejectValidationError ? " is-invalid" : ""
                            }`}
                            value={revisionRejectReason}
                            onChange={(e) => {
                              setRevisionRejectReason(e.target.value);
                              if (revisionRejectValidationError) {
                                setRevisionRejectValidationError("");
                              }
                            }}
                            placeholder="Explain why these changes were rejected."
                          />
                          {revisionRejectValidationError && (
                            <div className="invalid-feedback d-block">
                              {revisionRejectValidationError}
                            </div>
                          )}
                          <div className="d-flex gap-2 mt-2">
                            <button
                              type="submit"
                              className="btn btn-sm text-white fw-semibold"
                              style={{
                                backgroundColor: "#C62828",
                                borderRadius: "8px",
                              }}
                              disabled={isSubmittingRev}
                            >
                              {isSubmittingRev
                                ? "Rejecting..."
                                : "Confirm Reject"}
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary"
                              style={{ borderRadius: "8px" }}
                              disabled={isSubmittingRev}
                              onClick={resetRevisionRejectBox}
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      )}

                      <div className="table-responsive">
                        <table className="table table-bordered table-sm align-top mb-0 small">
                          <thead>
                            <tr style={{ backgroundColor: "var(--cream-bg)" }}>
                              <th style={{ width: "18%", color: "var(--deep-brown)" }}>
                                Field
                              </th>
                              <th style={{ width: "41%", color: "var(--deep-brown)" }}>
                                Current (Live)
                              </th>
                              <th style={{ width: "41%", color: "var(--deep-brown)" }}>
                                Proposed (New)
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {REVISION_FIELDS.map((field) => {
                              const oldVal = formatRevisionField(currentSite, field);
                              const newVal = formatRevisionField(rev, field);
                              const changed = oldVal !== newVal;
                              return (
                                <tr
                                  key={field.key}
                                  style={
                                    changed
                                      ? { backgroundColor: "#FFFDF5" }
                                      : undefined
                                  }
                                >
                                  <th
                                    scope="row"
                                    className="fw-semibold"
                                    style={{ color: "var(--deep-brown)" }}
                                  >
                                    {field.label}
                                    {changed && (
                                      <span
                                        className="badge ms-2"
                                        style={{
                                          backgroundColor: "var(--heritage-gold)",
                                          color: "var(--deep-brown)",
                                        }}
                                      >
                                        Changed
                                      </span>
                                    )}
                                  </th>
                                  <td className="text-muted">{oldVal}</td>
                                  <td
                                    className={
                                      changed ? "fw-semibold" : "text-muted"
                                    }
                                    style={
                                      changed
                                        ? { color: "var(--heritage-maroon)" }
                                        : undefined
                                    }
                                  >
                                    {newVal}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </article>
                  );
                })}
              </div>

              {revisionPages > 1 && (
                <nav
                  className="d-flex justify-content-between align-items-center mt-4"
                  aria-label="Edit requests pagination"
                >
                  <button
                    type="button"
                    className="btn heritage-btn-secondary btn-sm"
                    disabled={revisionPage <= 1}
                    onClick={() => setRevisionPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </button>
                  <span className="small text-muted">
                    Page {revisionPage} of {revisionPages}
                  </span>
                  <button
                    type="button"
                    className="btn heritage-btn-secondary btn-sm"
                    disabled={revisionPage >= revisionPages}
                    onClick={() =>
                      setRevisionPage((p) => Math.min(revisionPages, p + 1))
                    }
                  >
                    Next
                  </button>
                </nav>
              )}
            </>
          )}
        </>
      )}

      {activeStatus === "culture" && (
        <>
          <div className="d-flex flex-wrap gap-2 mb-3" role="group" aria-label="Filter culture entries by status">
            {["pending", "approved", "rejected"].map((statusOpt) => {
              const selected = cultureStatus === statusOpt;
              return (
                <button
                  key={statusOpt}
                  type="button"
                  className={`btn btn-sm ${
                    selected ? "heritage-btn-primary" : "heritage-btn-secondary"
                  }`}
                  onClick={() => {
                    setCultureStatus(statusOpt);
                    setCulturePage(1);
                    setCultureDeleteConfirmId(null);
                    resetCultureRejectBox();
                  }}
                >
                  {statusOpt.charAt(0).toUpperCase() + statusOpt.slice(1)}
                </button>
              );
            })}
          </div>

          {cultureLoading && (
            <div className="heritage-card p-5 text-center">
              <div className="spinner-border text-secondary mb-2" role="status" />
              <p className="mb-0">Loading {cultureStatus} culture entries...</p>
            </div>
          )}

          {!cultureLoading && cultureError && (
            <div className="alert alert-danger" role="alert">
              {cultureError}
            </div>
          )}

          {!cultureLoading && !cultureError && cultureEntries.length === 0 && (
            <div className="heritage-card p-5 text-center">
              <h2 className="h4 mb-2" style={{ color: "var(--deep-brown)" }}>
                No {cultureStatus} culture entries
              </h2>
              <p className="mb-0 text-muted">
                {cultureStatus === "pending"
                  ? "All submitted culture entries have been reviewed."
                  : `There are currently no ${cultureStatus} culture entries.`}
              </p>
            </div>
          )}

          {!cultureLoading && !cultureError && cultureEntries.length > 0 && (
            <>
              <div className="d-flex flex-column gap-3">
                {cultureEntries.map((entry) => {
                  const isBusy = cultureSubmittingId === entry.id;
                  const isRejecting = cultureRejectTargetId === entry.id;
                  const isDeleting = cultureDeleteConfirmId === entry.id;
                  const cover = entry.cover_photo || null;

                  return (
                    <article key={entry.id} className="heritage-card p-3 p-md-4">
                      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-start gap-3">
                        <div className="d-flex flex-column flex-sm-row align-items-sm-start gap-3">
                          {cover?.url && (
                            <AuthImage
                              url={cover.url}
                              alt={entry.title_en}
                              requiresAuth={
                                entry.status !== "approved" ||
                                cover.status !== "approved"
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
                              <span className={`status-badge status-badge-${entry.status}`}>
                                {entry.status}
                              </span>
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
                              <p className="kannada-text text-muted mb-1">
                                {entry.title_kn}
                              </p>
                            )}
                            <p className="mb-1 text-muted">{entry.description_en}</p>
                            {entry.ingredients && (
                              <p className="small mb-1">
                                <strong>Ingredients:</strong> {entry.ingredients}
                              </p>
                            )}
                            <p className="small text-muted mb-1">
                              <strong>Source:</strong> {entry.source}
                            </p>
                            <p className="small text-muted mb-0">
                              Submitted by {entry.submitter_name || "Contributor"} on{" "}
                              {formatDate(entry.created_at)}
                            </p>
                            {entry.status === "rejected" && entry.reject_reason && (
                              <p className="small text-danger mt-2 mb-0">
                                <strong>Rejection reason:</strong> {entry.reject_reason}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="d-flex flex-wrap gap-2 flex-shrink-0">
                          {entry.status === "pending" && (
                            <>
                              <button
                                type="button"
                                className="btn btn-sm text-white fw-semibold"
                                style={{ backgroundColor: "#2E7D32", borderRadius: "8px" }}
                                disabled={isBusy}
                                onClick={() => handleApproveCulture(entry)}
                              >
                                {isBusy ? "Working..." : "Approve"}
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm fw-semibold"
                                style={{
                                  color: "#C62828",
                                  border: "1.5px solid #C62828",
                                  borderRadius: "8px",
                                }}
                                disabled={isBusy}
                                onClick={() => openCultureRejectBox(entry)}
                              >
                                Reject
                              </button>
                            </>
                          )}
                          <Link
                            to={`/culture/${entry.id}`}
                            className="btn btn-sm heritage-btn-secondary"
                          >
                            View
                          </Link>
                          {isDeleting ? (
                            <>
                              <button
                                type="button"
                                className="btn btn-sm text-white fw-semibold"
                                style={{ backgroundColor: "#B71C1C", borderRadius: "8px" }}
                                disabled={isBusy}
                                onClick={() => handleConfirmDeleteCulture(entry)}
                              >
                                {isBusy ? "Deleting..." : "Confirm Delete"}
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary"
                                disabled={isBusy}
                                onClick={() => setCultureDeleteConfirmId(null)}
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              disabled={isBusy}
                              onClick={() => setCultureDeleteConfirmId(entry.id)}
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </div>

                      {isRejecting && (
                        <form
                          onSubmit={(e) => handleConfirmRejectCulture(e, entry)}
                          className="mt-3 pt-3 border-top"
                        >
                          <label
                            htmlFor={`culture-reject-${entry.id}`}
                            className="form-label fw-semibold small"
                            style={{ color: "var(--deep-brown)" }}
                          >
                            Rejection reason (1–500 characters)
                          </label>
                          <textarea
                            id={`culture-reject-${entry.id}`}
                            rows={2}
                            maxLength={500}
                            className={`form-control heritage-input mb-2${
                              cultureRejectValidationError ? " is-invalid" : ""
                            }`}
                            placeholder="Explain why this entry is being rejected..."
                            value={cultureRejectReason}
                            onChange={(e) => {
                              setCultureRejectReason(e.target.value);
                              setCultureRejectValidationError("");
                            }}
                          />
                          {cultureRejectValidationError && (
                            <div className="invalid-feedback d-block mb-2">
                              {cultureRejectValidationError}
                            </div>
                          )}
                          <div className="d-flex flex-wrap gap-2">
                            <button
                              type="submit"
                              className="btn btn-sm text-white fw-semibold"
                              style={{ backgroundColor: "#C62828", borderRadius: "8px" }}
                              disabled={isBusy}
                            >
                              {isBusy ? "Rejecting..." : "Confirm Reject"}
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary"
                              disabled={isBusy}
                              onClick={resetCultureRejectBox}
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      )}
                    </article>
                  );
                })}
              </div>

              {culturePages > 1 && (
                <nav
                  className="d-flex justify-content-between align-items-center mt-4"
                  aria-label="Culture entries pagination"
                >
                  <button
                    type="button"
                    className="btn heritage-btn-secondary btn-sm"
                    disabled={culturePage <= 1}
                    onClick={() => setCulturePage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </button>
                  <span className="small text-muted">
                    Page {culturePage} of {culturePages}
                  </span>
                  <button
                    type="button"
                    className="btn heritage-btn-secondary btn-sm"
                    disabled={culturePage >= culturePages}
                    onClick={() =>
                      setCulturePage((p) => Math.min(culturePages, p + 1))
                    }
                  >
                    Next
                  </button>
                </nav>
              )}
            </>
          )}
        </>
      )}

      {activeStatus !== "photos" && activeStatus !== "edits" && activeStatus !== "culture" && loading && (
        <div className="heritage-card p-5 text-center">
          <div className="spinner-border text-secondary mb-2" role="status" />
          <p className="mb-0">Loading {activeStatus} sites...</p>
        </div>
      )}

      {activeStatus !== "photos" && activeStatus !== "edits" && activeStatus !== "culture" && !loading && error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {activeStatus !== "photos" && activeStatus !== "edits" && activeStatus !== "culture" && !loading && !error && sites.length === 0 && (
        <div className="heritage-card p-5 text-center">
          <h2 className="h4 mb-2" style={{ color: "var(--deep-brown)" }}>
            {EMPTY_MESSAGES[activeStatus]}
          </h2>
          <p className="mb-0 text-muted">
            {activeStatus === "pending"
              ? "All submitted heritage sites have been reviewed."
              : `There are currently no ${activeStatus} site submissions.`}
          </p>
        </div>
      )}

      {activeStatus !== "photos" && activeStatus !== "edits" && activeStatus !== "culture" && !loading && !error && sites.length > 0 && (
        <div className="row g-4">
          <div className="col-lg-7">
            <div className="d-flex flex-column gap-3">
              {sites.map((site) => {
                const thumb = site.cover_photo || site.photos?.[0] || null;
                const isSelected = selectedSite?.id === site.id;
                const isSubmitting = submittingId === site.id;
                const isRejectingThis = rejectTargetId === site.id;

                return (
                  <article
                    key={site.id}
                    className="heritage-card p-3 p-md-4"
                    style={
                      isSelected
                        ? { borderColor: "var(--heritage-maroon)", borderWidth: "2px" }
                        : undefined
                    }
                  >
                    <div className="d-flex flex-column flex-sm-row gap-3">
                      {thumb?.url ? (
                        <AuthImage
                          url={thumb.url}
                          alt={thumb.title_en || site.name_en}
                          requiresAuth={
                            site.status !== "approved" ||
                            (thumb.status !== undefined &&
                              thumb.status !== "approved")
                          }
                          className="rounded-3 flex-shrink-0"
                          style={{
                            width: "110px",
                            height: "85px",
                            objectFit: "cover",
                            border: "1px solid var(--border-gray)",
                          }}
                        />
                      ) : (
                        <div
                          className="rounded-3 flex-shrink-0 d-flex align-items-center justify-content-center text-muted small"
                          style={{
                            width: "110px",
                            height: "85px",
                            backgroundColor: "var(--cream-bg)",
                            border: "1px solid var(--border-gray)",
                          }}
                        >
                          No photo
                        </div>
                      )}

                      <div className="flex-grow-1">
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
                          <p className="kannada-text text-muted small mb-1">
                            {site.name_kn}
                          </p>
                        )}

                        <p className="small text-muted mb-2">
                          Submitted by{" "}
                          <strong>{site.submitter_name || "Unknown"}</strong> on{" "}
                          {formatDate(site.created_at)} &middot;{" "}
                          {site.photos?.length || 0} photo(s)
                        </p>

                        <p className="mb-2">{site.short_desc_en}</p>

                        {site.status === "rejected" && site.reject_reason && (
                          <p className="small text-danger mb-2">
                            <strong>Rejection reason:</strong> {site.reject_reason}
                          </p>
                        )}

                        <div className="d-flex flex-wrap gap-2 mt-2">
                          <button
                            type="button"
                            className="btn btn-sm heritage-btn-secondary"
                            onClick={() => {
                              setSelectedSite(site);
                              setDeleteConfirmSiteId(null);
                            }}
                          >
                            {isSelected ? "Viewing Details" : "View Details"}
                          </button>

                          {site.status === "pending" && (
                            <>
                              <button
                                type="button"
                                className="btn btn-sm text-white fw-semibold"
                                style={{
                                  backgroundColor: "#2E7D32",
                                  borderRadius: "8px",
                                }}
                                disabled={isSubmitting}
                                onClick={() => handleApprove(site)}
                              >
                                {isSubmitting ? "Approving..." : "Approve"}
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm text-white fw-semibold"
                                style={{
                                  backgroundColor: "#C62828",
                                  borderRadius: "8px",
                                }}
                                disabled={isSubmitting}
                                onClick={() => openRejectBox(site)}
                              >
                                Reject
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {isRejectingThis && site.status === "pending" && (
                      <div
                        className="mt-3 p-3 rounded-3"
                        style={{
                          backgroundColor: "var(--cream-bg)",
                          border: "1px solid var(--border-gray)",
                        }}
                      >
                        {!confirmingReject ? (
                          <form onSubmit={handleContinueReject} noValidate>
                            <label
                              htmlFor={`reject-reason-${site.id}`}
                              className="form-label fw-semibold"
                              style={{ color: "var(--deep-brown)" }}
                            >
                              Rejection Reason (required, 1–500 characters)
                            </label>
                            <textarea
                              id={`reject-reason-${site.id}`}
                              rows={3}
                              maxLength={500}
                              className={`form-control heritage-input${
                                rejectValidationError ? " is-invalid" : ""
                              }`}
                              value={rejectReason}
                              onChange={(e) => {
                                setRejectReason(e.target.value);
                                if (rejectValidationError) {
                                  setRejectValidationError("");
                                }
                              }}
                              placeholder="Explain what needs to be fixed or why this submission cannot be approved."
                            />
                            <div className="d-flex justify-content-between align-items-center mt-1">
                              <small className="text-muted">
                                {rejectReason.trim().length}/500 characters
                              </small>
                            </div>
                            {rejectValidationError && (
                              <div className="invalid-feedback d-block">
                                {rejectValidationError}
                              </div>
                            )}
                            <div className="d-flex gap-2 mt-3">
                              <button
                                type="submit"
                                className="btn btn-sm text-white fw-semibold"
                                style={{
                                  backgroundColor: "#C62828",
                                  borderRadius: "8px",
                                }}
                              >
                                Continue
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary"
                                style={{ borderRadius: "8px" }}
                                onClick={resetRejectBox}
                              >
                                Cancel
                              </button>
                            </div>
                          </form>
                        ) : (
                          <div>
                            <p
                              className="fw-semibold mb-2"
                              style={{ color: "#C62828" }}
                            >
                              Confirm Rejection
                            </p>
                            <p className="small mb-2">
                              Are you sure you want to reject{" "}
                              <strong>{site.name_en}</strong>? The contributor
                              will see this reason on My Submissions:
                            </p>
                            <blockquote
                              className="p-2 rounded-2 bg-white border small mb-3"
                            >
                              {rejectReason.trim()}
                            </blockquote>
                            <div className="d-flex gap-2">
                              <button
                                type="button"
                                className="btn btn-sm text-white fw-semibold"
                                style={{
                                  backgroundColor: "#C62828",
                                  borderRadius: "8px",
                                }}
                                disabled={isSubmitting}
                                onClick={() => handleConfirmReject(site)}
                              >
                                {isSubmitting
                                  ? "Rejecting..."
                                  : "Confirm Reject"}
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary"
                                style={{ borderRadius: "8px" }}
                                disabled={isSubmitting}
                                onClick={() => setConfirmingReject(false)}
                              >
                                Edit Reason
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary"
                                style={{ borderRadius: "8px" }}
                                disabled={isSubmitting}
                                onClick={resetRejectBox}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            {pages > 1 && (
              <nav
                className="d-flex justify-content-between align-items-center mt-4"
                aria-label="Queue pagination"
              >
                <button
                  type="button"
                  className="btn heritage-btn-secondary btn-sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </button>
                <span className="small text-muted">
                  Page {page} of {pages}
                </span>
                <button
                  type="button"
                  className="btn heritage-btn-secondary btn-sm"
                  disabled={page >= pages}
                  onClick={() => setPage((p) => Math.min(pages, p + 1))}
                >
                  Next
                </button>
              </nav>
            )}
          </div>

          <div className="col-lg-5">
            {selectedSite && (
              <aside className="heritage-card p-4 position-sticky" style={{ top: "1.5rem" }}>
                <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                  <span className={`status-badge status-badge-${selectedSite.status}`}>
                    {selectedSite.status}
                  </span>
                  <span className="small text-muted">ID #{selectedSite.id}</span>
                </div>

                <h2
                  className="h4 fw-bold mb-1"
                  style={{ color: "var(--deep-brown)" }}
                >
                  {selectedSite.name_en}
                </h2>
                {selectedSite.name_kn && (
                  <p className="kannada-text text-muted mb-3">
                    {selectedSite.name_kn}
                  </p>
                )}

                <dl className="row small mb-3">
                  <dt className="col-4 text-muted">Submitter</dt>
                  <dd className="col-8 mb-1">
                    {selectedSite.submitter_name || "Unknown"}
                  </dd>
                  <dt className="col-4 text-muted">Submitted</dt>
                  <dd className="col-8 mb-1">
                    {formatDate(selectedSite.created_at)}
                  </dd>
                  <dt className="col-4 text-muted">District</dt>
                  <dd className="col-8 mb-1">
                    {selectedSite.district?.name_en || "—"}
                  </dd>
                  <dt className="col-4 text-muted">Category</dt>
                  <dd className="col-8 mb-1">
                    {selectedSite.category?.name_en || "—"}
                  </dd>
                  {selectedSite.era_or_year && (
                    <>
                      <dt className="col-4 text-muted">Era / Year</dt>
                      <dd className="col-8 mb-1">{selectedSite.era_or_year}</dd>
                    </>
                  )}
                  {selectedSite.address && (
                    <>
                      <dt className="col-4 text-muted">Address</dt>
                      <dd className="col-8 mb-1">{selectedSite.address}</dd>
                    </>
                  )}
                  {(selectedSite.latitude !== null ||
                    selectedSite.longitude !== null) && (
                    <>
                      <dt className="col-4 text-muted">Coordinates</dt>
                      <dd className="col-8 mb-1">
                        {selectedSite.latitude}, {selectedSite.longitude}
                      </dd>
                    </>
                  )}
                </dl>

                <div className="mb-3">
                  <h3 className="h6 fw-bold" style={{ color: "var(--deep-brown)" }}>
                    Description
                  </h3>
                  <p className="small mb-2">{selectedSite.short_desc_en}</p>
                  {selectedSite.short_desc_kn && (
                    <p className="small kannada-text text-muted mb-0">
                      {selectedSite.short_desc_kn}
                    </p>
                  )}
                </div>

                {selectedSite.history_en && (
                  <div className="mb-3">
                    <h3 className="h6 fw-bold" style={{ color: "var(--deep-brown)" }}>
                      History
                    </h3>
                    <p className="small mb-0">{selectedSite.history_en}</p>
                  </div>
                )}

                {selectedSite.maps_link && (
                  <p className="small mb-3">
                    <a
                      href={selectedSite.maps_link}
                      target="_blank"
                      rel="noreferrer"
                      className="heritage-link"
                    >
                      Open Google Maps link
                    </a>
                  </p>
                )}

                {selectedSite.photos && selectedSite.photos.length > 0 && (
                  <div className="mb-3">
                    <h3 className="h6 fw-bold mb-2" style={{ color: "var(--deep-brown)" }}>
                      Photos ({selectedSite.photos.length})
                    </h3>
                    <div className="row g-2">
                      {selectedSite.photos.map((photo) => (
                        <div className="col-6" key={photo.id}>
                          <AuthImage
                            url={photo.url}
                            alt={photo.title_en || selectedSite.name_en}
                            requiresAuth={
                              selectedSite.status !== "approved" ||
                              (photo.status !== undefined &&
                                photo.status !== "approved")
                            }
                            className="img-fluid rounded-3"
                            style={{
                              width: "100%",
                              height: "110px",
                              objectFit: "cover",
                              border: "1px solid var(--border-gray)",
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {selectedSite.status === "pending" && (
                  <div className="d-flex gap-2 pt-2 border-top">
                    <button
                      type="button"
                      className="btn text-white fw-semibold flex-grow-1"
                      style={{
                        backgroundColor: "#2E7D32",
                        borderRadius: "8px",
                      }}
                      disabled={submittingId === selectedSite.id}
                      onClick={() => handleApprove(selectedSite)}
                    >
                      {submittingId === selectedSite.id
                        ? "Approving..."
                        : "Approve Site"}
                    </button>
                    <button
                      type="button"
                      className="btn text-white fw-semibold flex-grow-1"
                      style={{
                        backgroundColor: "#C62828",
                        borderRadius: "8px",
                      }}
                      disabled={submittingId === selectedSite.id}
                      onClick={() => openRejectBox(selectedSite)}
                    >
                      Reject Site
                    </button>
                  </div>
                )}

                <div className="mt-3 pt-3 border-top">
                  {deleteConfirmSiteId === selectedSite.id ? (
                    <div
                      className="p-3 rounded-3"
                      style={{
                        backgroundColor: "#FFF5F5",
                        border: "1px solid #E57373",
                      }}
                    >
                      <p
                        className="small fw-semibold mb-3"
                        style={{ color: "#B71C1C" }}
                      >
                        Delete {selectedSite.name_en}? This removes its photos
                        and cannot be undone.
                      </p>
                      <div className="d-flex gap-2">
                        <button
                          type="button"
                          className="btn btn-sm text-white fw-semibold"
                          style={{
                            backgroundColor: "#B71C1C",
                            borderRadius: "8px",
                          }}
                          disabled={submittingId === selectedSite.id}
                          onClick={() => handleConfirmDelete(selectedSite)}
                        >
                          {submittingId === selectedSite.id
                            ? "Deleting..."
                            : "Confirm"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          style={{ borderRadius: "8px" }}
                          disabled={submittingId === selectedSite.id}
                          onClick={() => setDeleteConfirmSiteId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn w-100 fw-semibold"
                      style={{
                        color: "#B71C1C",
                        border: "1.5px solid #B71C1C",
                        backgroundColor: "transparent",
                        borderRadius: "8px",
                      }}
                      disabled={submittingId === selectedSite.id}
                      onClick={() => {
                        setActionError("");
                        setDeleteConfirmSiteId(selectedSite.id);
                      }}
                    >
                      Delete Site
                    </button>
                  )}
                </div>
              </aside>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
