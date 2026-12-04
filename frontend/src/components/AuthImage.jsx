import { useEffect, useState } from "react";
import api, { resolveMediaUrl } from "../services/api";

export default function AuthImage({
  url,
  alt,
  requiresAuth = false,
  className = "",
  style = undefined,
}) {
  const [blobUrl, setBlobUrl] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!requiresAuth || !url) {
      setBlobUrl("");
      setFailed(false);
      return undefined;
    }

    let active = true;
    let objectUrl = "";

    async function fetchProtectedImage() {
      setFailed(false);
      try {
        const response = await api.get(url, { responseType: "blob" });
        if (!active) return;
        objectUrl = URL.createObjectURL(response.data);
        setBlobUrl(objectUrl);
      } catch {
        if (active) {
          setFailed(true);
        }
      }
    }

    fetchProtectedImage();
    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [url, requiresAuth]);

  if (requiresAuth) {
    if (failed) {
      return (
        <div
          className={`d-flex align-items-center justify-content-center ${className}`}
          style={{
            ...style,
            backgroundColor: "var(--cream-bg)",
            color: "var(--heritage-maroon)",
          }}
        >
          <span className="small">Image unavailable</span>
        </div>
      );
    }
    if (!blobUrl) {
      return (
        <div
          className={`d-flex align-items-center justify-content-center ${className}`}
          style={{
            ...style,
            backgroundColor: "var(--cream-bg)",
          }}
        />
      );
    }
    return <img src={blobUrl} alt={alt} className={className} style={style} />;
  }

  return (
    <img
      src={resolveMediaUrl(url)}
      alt={alt}
      className={className}
      style={style}
    />
  );
}
