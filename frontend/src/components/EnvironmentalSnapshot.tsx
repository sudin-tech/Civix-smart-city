import { useQuery } from "@tanstack/react-query";
import { environmentalApi } from "@/services/endpoints";
import { CloudSun, Wind } from "lucide-react";
import { weatherCodeLabel } from "@/utils/format";

function aqiTone(aqi: number | null): string {
  if (aqi === null) return "bg-slate-100 text-slate-700";
  if (aqi <= 50) return "bg-green-100 text-green-800";
  if (aqi <= 100) return "bg-yellow-100 text-yellow-800";
  if (aqi <= 150) return "bg-orange-100 text-orange-800";
  if (aqi <= 200) return "bg-red-100 text-red-800";
  return "bg-purple-100 text-purple-800";
}

export function EnvironmentalLeaves() {
  const snapshot = useQuery({
    queryKey: ["environmental-snapshot"],
    queryFn: () => environmentalApi.snapshot(),
    refetchInterval: 60 * 1000,
    refetchOnWindowFocus: true,
  });

  if (snapshot.isLoading) {
    return (
      <div className="grid animate-pulse gap-4 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="card h-40" />
        ))}
      </div>
    );
  }

  const data = snapshot.data;
  if (!data) return null;
  const { air_quality: aqi, weather, alerts } = data;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="card flex items-start justify-between p-4">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
            <CloudSun className="h-4 w-4 text-brand-600" aria-hidden="true" />
            Air quality
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {aqi.aqi ?? "—"}
            <span className="ml-2 text-sm font-semibold text-slate-500">AQI</span>
          </p>
          <span className={`badge mt-2 ${aqiTone(aqi.aqi ?? null)}`}>{aqi.category}</span>
        </div>
        <span className={`badge ${aqi.is_demo ? "bg-slate-100 text-slate-600" : "bg-emerald-50 text-emerald-700"}`}>
          {aqi.is_demo ? "Estimate" : "Live"}
        </span>
      </div>

      <div className="card flex items-start justify-between p-4">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
            <CloudSun className="h-4 w-4 text-brand-600" aria-hidden="true" />
            Weather
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {weather.temperature_c.toFixed(0)}°
            <span className="ml-2 text-sm font-semibold text-slate-500">C</span>
          </p>
          <p className="mt-1 text-sm text-slate-600">{weatherCodeLabel(weather.weather_code)}</p>
          <p className="mt-0.5 text-xs text-slate-500">
            {weather.humidity_percent}% humidity · {weather.wind_speed_kmh.toFixed(0)} km/h wind
          </p>
        </div>
        <span className={`badge ${weather.is_demo ? "bg-slate-100 text-slate-600" : "bg-emerald-50 text-emerald-700"}`}>
          {weather.is_demo ? "Estimate" : "Live"}
        </span>
      </div>

      <div className="card flex items-start justify-between p-4">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
            <Wind className="h-4 w-4 text-brand-600" aria-hidden="true" />
            Active alerts
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{alerts.length}</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {alerts.slice(0, 3).map((a) => (
              <span key={a.id} className="badge bg-slate-100 text-slate-700">
                {a.title}
              </span>
            ))}
            {alerts.length === 0 && <p className="text-sm text-slate-500">No active alerts right now.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}