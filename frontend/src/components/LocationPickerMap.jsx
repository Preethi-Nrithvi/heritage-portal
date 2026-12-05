import { MapContainer, Marker, TileLayer, useMapEvents } from "react-leaflet";
import {
  KARNATAKA_CENTER,
  KARNATAKA_ZOOM,
  OSM_ATTRIBUTION,
  OSM_TILE_URL,
} from "../utils/leafletSetup";

function ClickHandler({ onSelect }) {
  useMapEvents({
    click(event) {
      const lat = Number(event.latlng.lat.toFixed(6));
      const lng = Number(event.latlng.lng.toFixed(6));
      onSelect(lat, lng);
    },
  });
  return null;
}

export default function LocationPickerMap({ latitude, longitude, onSelect }) {
  const latNum = Number(latitude);
  const lngNum = Number(longitude);
  const hasValidCoords =
    latitude !== "" &&
    longitude !== "" &&
    latitude !== null &&
    longitude !== null &&
    Number.isFinite(latNum) &&
    Number.isFinite(lngNum) &&
    latNum >= -90 &&
    latNum <= 90 &&
    lngNum >= -180 &&
    lngNum <= 180;

  const center = hasValidCoords ? [latNum, lngNum] : KARNATAKA_CENTER;

  return (
    <div
      className="overflow-hidden"
      style={{
        width: "100%",
        height: "280px",
        borderRadius: "10px",
        border: "1px solid var(--border-gray)",
      }}
    >
      <MapContainer
        center={center}
        zoom={hasValidCoords ? 11 : KARNATAKA_ZOOM}
        style={{ width: "100%", height: "100%" }}
        scrollWheelZoom={false}
      >
        <TileLayer url={OSM_TILE_URL} attribution={OSM_ATTRIBUTION} />
        <ClickHandler onSelect={onSelect} />
        {hasValidCoords && <Marker position={[latNum, lngNum]} />}
      </MapContainer>
    </div>
  );
}
