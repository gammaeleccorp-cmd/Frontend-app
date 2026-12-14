import { useEffect } from "react";
import { CircleMarker, Polyline, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { routeDistance, routeDuration } from "../utils/directions.mjs";
import { formatTelemetryTime, isTelemetryFresh } from "../utils/telemetry.mjs";

export function DirectionsLayer({ navigation }) {
  const { route, phase, pickOrigin } = navigation;
  const map = useMap();
  useMapEvents({ click(event) {
    if (phase !== "selecting" || event.originalEvent?.target?.closest?.(
      ".leaflet-control, .leaflet-marker-icon, .leaflet-popup, .route-recorded-point, .geo-floating")) return;
    pickOrigin([event.latlng.lat, event.latlng.lng]);
  } });
  useEffect(() => {
    if (route) map.fitBounds([...route.coordinates, route.origin, route.destination], { padding: [24, 24], maxZoom: 16 });
  }, [map, route]);
  if (!route) return null;
  return <>
    <Polyline positions={route.coordinates} className="vehicle-directions-line" interactive={false} pathOptions={{ color: "#3ddc84", weight: 5, opacity: 0.9 }} />
    <CircleMarker center={route.origin} radius={9} pathOptions={{ color: "#fff", fillColor: "#3ddc84", fillOpacity: 1 }}>
      <Tooltip>مبدأ مسیریابی</Tooltip>
    </CircleMarker>
    <CircleMarker center={route.destination} radius={7} pathOptions={{ color: "#3ddc84", fillColor: "#171719", fillOpacity: 1 }}>
      <Tooltip>مقصد محاسبه‌شده — آخرین موقعیت دریافتی خودرو</Tooltip>
    </CircleMarker>
  </>;
}

export default function VehicleDirections({ navigation, online, disabled = false }) {
  const { route, phase, busy, error, locate, selectOrigin, recalculate, clear } = navigation;
  const stale = route ? !isTelemetryFresh({ recorded_at: route.destination_recorded_at }) : !online;
  return <section className="vehicle-directions" aria-label="مسیر تا خودرو" aria-busy={busy}>
    <div className="directions-actions">
      <button type="button" className="secondary-btn" disabled={disabled || busy} aria-label="مسیریابی با نشان" onClick={locate}>
        <img src="/icons/neshan-logo.webp" alt="" width={26} height={26} />
        {phase === "locating" ? "در حال دریافت موقعیت شما..." : phase === "routing" ? "در حال محاسبه مسیر..." : "مسیر تا خودرو"}
      </button>
      <button type="button" className="secondary-btn" disabled={disabled || busy || phase === "selecting"} onClick={selectOrigin}>انتخاب مبدأ روی نقشه</button>
      {(busy || route || phase === "selecting") && <button type="button" className="secondary-btn" onClick={clear}>{route ? "بستن مسیر" : "انصراف"}</button>}
    </div>
    {phase === "selecting" && <p role="status">برای تعیین مبدأ، یک نقطه روی نقشه بزنید.</p>}
    {error && <p role="alert" className="form-error">{error}</p>}
    {route && <div className="directions-summary" role="status">
      <strong>مسیر پیشنهادی تا خودرو</strong>
      <dl>
        <div><dt>مسافت</dt><dd>{routeDistance(route.distance_m)}</dd></div>
        <div><dt>زمان تقریبی رسیدن</dt><dd>{routeDuration(route.duration_s)}</dd></div>
      </dl>
      <p className="muted small-text">موقعیت مقصد ثبت‌شده در <time dateTime={route.destination_recorded_at}>{formatTelemetryTime(route.destination_recorded_at)}</time></p>
      <p className="muted small-text">مسیر پیشنهادی: سبز · مسیر طی‌شده: نارنجی</p>
      <button type="button" className="secondary-btn" disabled={busy} onClick={recalculate}>محاسبهٔ مجدد مسیر</button>
    </div>}
    {stale && <p className="muted small-text">موقعیت خودرو قدیمی است؛ مسیر تا آخرین موقعیت ثبت‌شده محاسبه می‌شود.</p>}
  </section>;
}
