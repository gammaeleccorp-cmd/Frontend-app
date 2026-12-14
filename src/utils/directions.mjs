import { validCenter } from './geofence.mjs';

// The Gamma API returns decoded [latitude, longitude] pairs for Leaflet.
export function normalizeDirections(value) {
  if (!Array.isArray(value?.coordinates) || value.coordinates.length < 2 ||
      !value.coordinates.every(validCenter) || !validCenter(value.origin) ||
      !validCenter(value.destination) ||
      !Number.isFinite(value.distance_m) || value.distance_m < 0 ||
      !Number.isFinite(value.duration_s) || value.duration_s < 0 ||
      !Number.isFinite(Date.parse(value.destination_recorded_at))) {
    throw new Error('پاسخ مسیریابی معتبر نیست. دوباره تلاش کنید.');
  }
  return {
    coordinates: value.coordinates, origin: value.origin, destination: value.destination,
    distance_m: value.distance_m, duration_s: value.duration_s,
    destination_recorded_at: value.destination_recorded_at,
  };
}

export function directionError(error) {
  if (error?.name === 'TimeoutError') return 'دریافت مسیر بیش از حد طول کشید. دوباره تلاش کنید.';
  if ([401, 403].includes(error?.status)) return 'اجازهٔ مسیریابی برای این دستگاه وجود ندارد.';
  if (error?.status === 404) return 'دستگاه یا موقعیت قابل مسیریابی پیدا نشد.';
  if (error?.status === 429) return 'تعداد درخواست‌های مسیریابی زیاد است. کمی بعد دوباره تلاش کنید.';
  if ([502, 503, 504].includes(error?.status)) return 'سرویس مسیریابی فعلاً در دسترس نیست. دوباره تلاش کنید.';
  return error?.message || 'دریافت مسیر ناموفق بود. دوباره تلاش کنید.';
}

export function routeDistance(metres) {
  return metres < 1000 ? `${Math.round(metres).toLocaleString('fa-IR')} متر`
    : `${(metres / 1000).toLocaleString('fa-IR', { maximumFractionDigits: 1 })} کیلومتر`;
}

export function routeDuration(seconds) {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours.toLocaleString('fa-IR')} ساعت${minutes % 60 ? ` و ${(minutes % 60).toLocaleString('fa-IR')} دقیقه` : ''}`
    : `${minutes.toLocaleString('fa-IR')} دقیقه`;
}
