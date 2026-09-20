import { useRef, useState } from "react";
import { ReportMap } from "./ReportMap";
import { LocateFixed, MapPin } from "lucide-react";
import { KTM_CENTER } from "@/utils/geo";

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

async function locate(): Promise<GeoPoint | null> {
  if (!navigator.geolocation) return null;
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => resolve(null),
      { timeout: 8000 },
    );
  });
}

export const NAGPUR_CENTER: [number, number] = KTM_CENTER;

export function LocationPicker({
  value,
  onChange,
}: {
  value: GeoPoint | null;
  onChange: (point: GeoPoint) => void;
}) {
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pickMode, setPickMode] = useState(false);
  const mapClicked = useRef(false);

  const center: [number, number] = value ? [value.longitude, value.latitude] : NAGPUR_CENTER;
  const markers = value
    ? [{ id: 0, latitude: value.latitude, longitude: value.longitude, color: "#187e4b" }]
    : [];

  async function useMyLocation() {
    setLocating(true);
    setError(null);
    const point = await locate();
    setLocating(false);
    if (point) onChange(point);
    else
      setError(
        "Could not access your location. Rotate the drop pin instead, or check browser permissions.",
      );
  }

  function handleMapClick(lat: number, lng: number) {
    if (!pickMode) return;
    mapClicked.current = true;
    onChange({ latitude: lat, longitude: lng });
    setPickMode(false);
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="label mb-0">Location</span>
        <button
          type="button"
          onClick={useMyLocation}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:text-brand-800"
          disabled={locating}
        >
          <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
          {locating ? "Locating…" : "Use my location"}
        </button>
      </div>
      <div
        className={`relative overflow-hidden rounded-xl border ${
          value ? "border-brand-300" : "border-dashed border-slate-300"
        }`}
      >
        <div className="relative h-64 w-full">
          <ReportMap height="h-64" center={center} zoom={12} markers={markers} onMapClick={handleMapClick} interactive showLocateButton={false} />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            {pickMode && (
              <div className="relative">
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full text-brand-800 drop-shadow">
                  <MapPin className="h-9 w-9" aria-hidden="true" />
                </div>
                <span className="absolute left-1/2 top-1/2 mt-4 -translate-x-1/2 rounded-full bg-brand-900/90 px-3 py-1.5 text-center text-xs font-bold text-white shadow-lift">
                  Tap a spot on the map
                </span>
              </div>
            )}
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-3 flex justify-center">
          <button
            type="button"
            onClick={() => setPickMode((v) => !v)}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold shadow-lift transition-colors ${
              pickMode
                ? "bg-brand-800 text-white"
                : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            {pickMode ? "Click any spot on the map…" : value ? "Move pin on map" : "Drop pin on map"}
          </button>
        </div>
      </div>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      {value ? (
        <p className="mt-2 text-xs text-slate-600">
          <span className="font-semibold">Pinned:</span> {value.latitude.toFixed(5)},{" "}
          {value.longitude.toFixed(5)}
        </p>
      ) : (
        <p className="mt-2 text-xs text-slate-500">Required — drop a pin on the map or use your location.</p>
      )}
    </div>
  );
}