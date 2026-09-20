import { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { LocateFixed } from "lucide-react";
import type { PriorityLevel } from "@/types";
import { KTM_CENTER } from "@/utils/geo";

const STYLE_URL = import.meta.env.VITE_MAP_STYLE_URL as string | undefined;
const STYLE = STYLE_URL ?? "https://tiles.openfreemap.org/styles/liberty";

const PRIORITY_HEX: Record<string, string> = {
  CRITICAL: "#dc2626",
  HIGH: "#f59e0b",
  MEDIUM: "#3b82f6",
  LOW: "#64748b",
};

export interface MapMarker {
  id: number;
  latitude: number;
  longitude: number;
  priority?: PriorityLevel;
  color?: string;
  label?: string;
  onClick?: () => void;
}

type Position = [number, number];

async function getPosition(timeout = 8000): Promise<Position | null> {
  if (!navigator.geolocation) return null;
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve([pos.coords.longitude, pos.coords.latitude]),
      () => resolve(null),
      { timeout, enableHighAccuracy: true },
    );
  });
}

export function ReportMap({
  markers = [],
  center,
  zoom = 11,
  interactive = true,
  className = "",
  height = "h-96",
  locateOnLoad = false,
  showLocateButton = true,
  onMapClick,
}: {
  markers?: MapMarker[];
  center?: [number, number];
  zoom?: number;
  interactive?: boolean;
  className?: string;
  height?: string;
  locateOnLoad?: boolean;
  showLocateButton?: boolean;
  onMapClick?: (lat: number, lng: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const userMarkerRef = useRef<maplibregl.Marker | null>(null);
  const [failed, setFailed] = useState(false);
  const [userPos, setUserPos] = useState<Position | null>(null);
  const [locating, setLocating] = useState(false);
  const clickRef = useRef(onMapClick);
  clickRef.current = onMapClick;

  async function locateAndCenter(animate: boolean) {
    if (locating) return;
    setLocating(true);
    const pos = await getPosition();
    setLocating(false);
    if (pos) {
      setUserPos(pos);
      if (animate && mapRef.current) {
        mapRef.current.flyTo({ center: pos, zoom: Math.max(zoom, 13), essential: true });
      }
    }
  }
  const locateRef = useRef(locateAndCenter);
  locateRef.current = locateAndCenter;

  useEffect(() => {
    if (!containerRef.current) return;
    let map: maplibregl.Map | null = null;
    try {
      const center2: [number, number] = center ?? KTM_CENTER;
      map = new maplibregl.Map({
        container: containerRef.current,
        style: STYLE,
        center: center2,
        zoom,
        attributionControl: false,
        interactive,
      });
      mapRef.current = map;
      map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
      map.on("click", (e) => {
        if (clickRef.current) clickRef.current(e.lngLat.lat, e.lngLat.lng);
      });
      map.on("error", () => setFailed(true));
    } catch {
      setFailed(true);
    }
    if (locateOnLoad) locateRef.current(true);
    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      mapRef.current = null;
      map?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || failed) return;
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    markers.forEach((mk) => {
      const color = mk.color ?? PRIORITY_HEX[mk.priority ?? "LOW"] ?? "#94a3b8";
      const el = document.createElement("div");
      el.className = `flex items-center justify-center rounded-full font-bold text-white ${
        mk.onClick ? "cursor-pointer" : ""
      }`;
      el.style.backgroundColor = color;
      el.style.border = mk.id === 0 ? "2px solid #ffffff" : "2.5px solid #ffffff";
      el.style.boxShadow = `0 0 0 3px ${color}, 0 3px 10px rgba(0,0,0,0.45)`;
      el.style.height = mk.label ? "30px" : mk.id === 0 ? "14px" : "22px";
      el.style.width = mk.label ? "30px" : mk.id === 0 ? "14px" : "22px";
      if (mk.label) {
        el.textContent = mk.label;
        el.style.fontSize = "11px";
        el.style.lineHeight = "1";
      }
      el.setAttribute("aria-label", mk.label ? `${mk.label} · ${mk.priority ?? "incident"}` : "incident marker");
      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([mk.longitude, mk.latitude])
        .addTo(map);
      if (mk.onClick) el.addEventListener("click", mk.onClick);
      markersRef.current.push(marker);
    });
  }, [markers, failed]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || failed) return;
    userMarkerRef.current?.remove();
    userMarkerRef.current = null;
    if (!userPos) return;
    const el = document.createElement("div");
    el.className = "flex items-center justify-center rounded-full";
    el.title = "You are here";
    el.style.width = "18px";
    el.style.height = "18px";
    const dot = document.createElement("div");
    dot.style.width = "12px";
    dot.style.height = "12px";
    dot.style.borderRadius = "9999px";
    dot.style.backgroundColor = "#2563eb";
    dot.style.border = "2px solid #ffffff";
    dot.style.boxShadow = "0 0 0 2px #2563eb, 0 2px 6px rgba(0,0,0,0.35)";
    el.appendChild(dot);
    userMarkerRef.current = new maplibregl.Marker({ element: el }).setLngLat(userPos).addTo(map);
  }, [userPos, failed]);

  if (failed) {
    return (
      <div
        className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-slate-200 bg-gradient-to-br from-brand-50 to-accent-50 ${height} ${className}`}
      >
        <p className="text-sm font-semibold text-slate-700">
          {markers.length} incident{markers.length === 1 ? "" : "s"} in this view
        </p>
        <p className="text-xs text-slate-500">
          Map tiles unavailable · center {center?.[0].toFixed(3) ?? "—"}, {center?.[1].toFixed(3) ?? "—"}
        </p>
      </div>
    );
  }

  return (
    <div className={`relative ${height} ${className}`}>
      <div ref={containerRef} className="absolute inset-0" />
      {showLocateButton && (
        <button
          type="button"
          onClick={() => locateAndCenter(true)}
          disabled={locating}
          aria-label="Locate me"
          title="Centre the map on my current location"
          className="absolute left-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white text-slate-700 shadow-lift ring-1 ring-slate-200 transition-colors hover:bg-slate-50 disabled:opacity-60"
        >
          {locating ? (
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 border-t-brand-700" />
          ) : (
            <LocateFixed className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      )}
    </div>
  );
}