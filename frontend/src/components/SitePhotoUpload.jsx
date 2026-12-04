import { useEffect, useRef, useState } from "react";

const ALLOWED_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp"]);
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_FILE_BYTES = 5 * 1024 * 1024;

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getExtension(filename) {
  const parts = filename.split(".");
  return parts.length > 1 ? parts.pop().toLowerCase() : "";
}

export default function SitePhotoUpload({
  selectedFiles,
  onChange,
  existingCount = 0,
  maxPhotos = 5,
  error = "",
  disabled = false,
}) {
  const inputRef = useRef(null);
  const [localError, setLocalError] = useState("");
  const latestFilesRef = useRef(selectedFiles);

  useEffect(() => {
    latestFilesRef.current = selectedFiles;
  }, [selectedFiles]);

  useEffect(() => {
    return () => {
      for (const item of latestFilesRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const remainingSlots = Math.max(
    0,
    maxPhotos - existingCount - selectedFiles.length
  );

  function handleFileChange(event) {
    const incoming = Array.from(event.target.files || []);
    event.target.value = "";
    if (incoming.length === 0) return;

    const errors = [];
    const accepted = [];
    let available = maxPhotos - existingCount - selectedFiles.length;

    for (const file of incoming) {
      const ext = getExtension(file.name);
      const validType =
        ALLOWED_EXTENSIONS.has(ext) &&
        (!file.type || ALLOWED_MIME_TYPES.has(file.type));

      if (!validType) {
        errors.push(
          `"${file.name}" is not a supported image. Use JPG, JPEG, PNG, or WEBP.`
        );
        continue;
      }

      if (file.size > MAX_FILE_BYTES) {
        errors.push(
          `"${file.name}" is ${formatFileSize(file.size)}. Maximum allowed size is 5 MB.`
        );
        continue;
      }

      if (available <= 0) {
        errors.push(
          `Maximum ${maxPhotos} photos allowed per site. Extra files were skipped.`
        );
        break;
      }

      accepted.push({
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
        file,
        previewUrl: URL.createObjectURL(file),
      });
      available -= 1;
    }

    setLocalError(errors.join(" "));
    if (accepted.length > 0) {
      onChange([...selectedFiles, ...accepted]);
    }
  }

  function handleRemove(itemId) {
    const target = selectedFiles.find((item) => item.id === itemId);
    if (target) {
      URL.revokeObjectURL(target.previewUrl);
    }
    setLocalError("");
    onChange(selectedFiles.filter((item) => item.id !== itemId));
  }

  const displayedError = error || localError;

  return (
    <div
      className="p-3 rounded-3"
      style={{
        backgroundColor: "var(--cream-bg)",
        border: "1px dashed var(--heritage-maroon)",
      }}
    >
      <div className="d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2 mb-2">
        <div>
          <label
            htmlFor="site-photos-input"
            className="form-label fw-semibold mb-0"
            style={{ color: "var(--deep-brown)" }}
          >
            Site Photos (Optional, up to {maxPhotos})
          </label>
          <div className="small text-muted">
            JPG, JPEG, PNG, or WEBP &middot; Max 5 MB per photo &middot;{" "}
            {remainingSlots} slot{remainingSlots === 1 ? "" : "s"} remaining
          </div>
        </div>

        <button
          type="button"
          className="btn heritage-btn-secondary btn-sm align-self-start align-self-sm-center"
          disabled={disabled || remainingSlots === 0}
          onClick={() => inputRef.current?.click()}
        >
          Choose Photos
        </button>
      </div>

      <input
        ref={inputRef}
        id="site-photos-input"
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        multiple
        className="d-none"
        onChange={handleFileChange}
        disabled={disabled || remainingSlots === 0}
      />

      {displayedError && (
        <div className="alert alert-danger py-2 px-3 small mt-2 mb-2" role="alert">
          {displayedError}
        </div>
      )}

      {selectedFiles.length > 0 && (
        <div className="row g-3 mt-1">
          {selectedFiles.map((item, index) => (
            <div className="col-6 col-sm-4 col-md-3" key={item.id}>
              <div
                className="card h-100 overflow-hidden"
                style={{
                  borderColor:
                    existingCount === 0 && index === 0
                      ? "var(--heritage-gold)"
                      : "var(--border-gray)",
                  borderWidth: existingCount === 0 && index === 0 ? "2px" : "1px",
                }}
              >
                <div className="position-relative">
                  <img
                    src={item.previewUrl}
                    alt={item.file.name}
                    className="w-100"
                    style={{ height: "110px", objectFit: "cover" }}
                  />
                  {existingCount === 0 && index === 0 && (
                    <span
                      className="badge position-absolute top-0 start-0 m-1"
                      style={{
                        backgroundColor: "var(--heritage-gold)",
                        color: "var(--deep-brown)",
                      }}
                    >
                      Cover
                    </span>
                  )}
                </div>
                <div className="card-body p-2 d-flex flex-column justify-content-between">
                  <div className="small text-truncate fw-semibold" title={item.file.name}>
                    {item.file.name}
                  </div>
                  <div className="d-flex justify-content-between align-items-center mt-1">
                    <span className="small text-muted">
                      {formatFileSize(item.file.size)}
                    </span>
                    <button
                      type="button"
                      className="btn btn-link btn-sm text-danger p-0 text-decoration-none fw-semibold"
                      onClick={() => handleRemove(item.id)}
                      disabled={disabled}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
