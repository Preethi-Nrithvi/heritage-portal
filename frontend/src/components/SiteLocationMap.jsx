import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import { OSM_ATTRIBUTION, OSM_TILE_URL } from "../utils/leafletSetup";

export default function SiteLocationMap({ latitude, longitude, nameEn, nameKn }) {
  const lat = Number(latitude);
  const lng = Number(longitude);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }

  return (
    <div
      className="overflow-hidden"
      style={{
        width: "100%",
        height: "280px",
        borderRadius: "12px",
        border: "1px solid var(--border-gray)",
      }}
    >
      <MapContainer
        center={[lat, lng]}
        zoom={13}
        style={{ width: "100%", height: "100%" }}
        scrollWheelZoom={false}
      >
        <TileLayer url={OSM_TILE_URL} attribution={OSM_ATTRIBUTION} />
        <Marker position={[lat, lng]}>
          <Popup>
            <div>
              <div className="fw-bold" style={{ color: "var(--deep-brown)" }}>
                {nameEn}
              </div>
              {nameKn && (
                <div className="kannada-text text-muted small">{nameKn}</div>
              )}
            </div>
          </Popup>
        </Marker>
      </MapContainer>
    </div>
  );
}
