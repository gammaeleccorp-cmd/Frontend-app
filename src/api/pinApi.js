import { apiRequest, setTokens } from './client';
import { endpoints } from '../config/endpoints';
import { normalizePin, setPin } from '../services/pinVault.mjs';

const key = (mobile) => `gamma_pin_device_${mobile}`;
export function rememberedPinDevice(mobile) {
  if (!/^09\d{9}$/.test(mobile || '') || !globalThis.localStorage) return null;
  try { return JSON.parse(localStorage.getItem(key(mobile)) || 'null'); } catch { return null; }
}
export function forgetPinDevice(mobile) { localStorage.removeItem(key(mobile)); }
export async function configureDevicePin(mobile, pin, currentPin) {
  const device = rememberedPinDevice(mobile);
  const payload = await apiRequest(endpoints.auth.pinDevice, {
    method: 'PUT', body: { ...(device || {}), pin: normalizePin(pin), ...(currentPin ? { current_pin: normalizePin(currentPin) } : {}) },
  });
  if (!payload?.device_id || !payload?.device_secret) throw new Error('ذخیره PIN کامل نشد. دوباره تلاش کنید.');
  localStorage.setItem(key(mobile), JSON.stringify({ device_id: payload.device_id, device_secret: payload.device_secret }));
}
export async function removeDevicePin(mobile) {
  const device = rememberedPinDevice(mobile);
  if (device) await apiRequest(endpoints.auth.pinDevice, { method: 'DELETE', body: device });
  forgetPinDevice(mobile);
}
export async function loginWithDevicePin(mobile, pin) {
  const device = rememberedPinDevice(mobile);
  if (!device) throw new Error('برای فعال‌کردن ورود با PIN روی این دستگاه، یک‌بار با پیامک وارد شوید و PIN را در تنظیمات ذخیره کنید.');
  const payload = await apiRequest(endpoints.auth.pinLogin, { method: 'POST', auth: false, body: { ...device, mobile, pin: normalizePin(pin) } });
  if (!payload?.access || !payload?.refresh) throw new Error('ورود کامل نشد. دوباره تلاش کنید.');
  await setTokens({ access: payload.access, refresh: payload.refresh });
  await setPin(pin);
}
