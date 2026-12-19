import { apiRequest, setTokens } from './client';
import { endpoints } from '../config/endpoints';
import { hasPin, lockPin, normalizePin, setPin, unlockPin } from '../services/pinVault.mjs';

export function pinMobile(value) {
  let mobile = normalizePin(String(value ?? '')).replace(/[\s()-]/g, '');
  if (mobile.startsWith('+98')) mobile = '0' + mobile.slice(3);
  else if (mobile.startsWith('0098')) mobile = '0' + mobile.slice(4);
  else if (/^98\d{10}$/.test(mobile)) mobile = '0' + mobile.slice(2);
  return mobile;
}
const key = (mobile) => `gamma_pin_device_${pinMobile(mobile)}`;
export function rememberedPinDevice(mobile) {
  if (!/^09\d{9}$/.test(pinMobile(mobile)) || !globalThis.localStorage) return null;
  try {
    const value = JSON.parse(localStorage.getItem(key(mobile)) || 'null');
    return typeof value?.device_id === 'string' && typeof value?.device_secret === 'string' ? value : null;
  } catch { return null; }
}
export function forgetPinDevice(mobile) { localStorage.removeItem(key(mobile)); }
export async function devicePinStatus(mobile) {
  return apiRequest(endpoints.auth.pinDevice, { method: 'POST', body: rememberedPinDevice(mobile) || {} });
}
export async function configureDevicePin(mobile, pin, currentPin) {
  if (!/^09\d{9}$/.test(pinMobile(mobile))) throw new Error('شماره حساب معتبر نیست. دوباره با پیامک وارد شوید.');
  const device = rememberedPinDevice(mobile);
  const payload = await apiRequest(endpoints.auth.pinDevice, {
    method: 'PUT', body: { ...(device || {}), pin: normalizePin(pin), ...(currentPin ? { current_pin: normalizePin(currentPin) } : {}) },
  });
  if (!payload?.device_id || !payload?.device_secret) throw new Error('ذخیره PIN کامل نشد. دوباره تلاش کنید.');
  const credential = { device_id: payload.device_id, device_secret: payload.device_secret };
  localStorage.setItem(key(mobile), JSON.stringify(credential));
  const stored = rememberedPinDevice(mobile);
  if (!stored || stored.device_id !== credential.device_id || stored.device_secret !== credential.device_secret) throw new Error('اطلاعات ورود روی این دستگاه ذخیره نشد. دوباره تلاش کنید.');
  const status = await devicePinStatus(mobile);
  if (status?.enabled !== true || pinMobile(status.mobile) !== pinMobile(mobile)) throw new Error('ثبت PIN در سرور تأیید نشد. دوباره ذخیره کنید یا ریست PIN را بزنید.');
}
export async function removeDevicePin(mobile) {
  const device = rememberedPinDevice(mobile);
  if (device) await apiRequest(endpoints.auth.pinDevice, { method: 'DELETE', body: device });
  forgetPinDevice(mobile);
}
export async function loginWithDevicePin(mobile, pin) {
  mobile = pinMobile(mobile);
  let device = rememberedPinDevice(mobile);
  // Migrate a legacy local-only PIN only after unlocking its authenticated session
  // and verifying the account; never enroll a new browser from a PIN alone.
  if (!device && hasPin()) {
    try {
      await unlockPin(pin);
      const me = await apiRequest(endpoints.auth.me);
      if (pinMobile(me?.mobile) !== mobile) throw new Error('شماره واردشده با حساب PIN این دستگاه یکسان نیست.');
      await configureDevicePin(mobile, pin);
      device = rememberedPinDevice(mobile);
    } catch (error) { lockPin(); throw error; }
  }
  if (!device) throw new Error('برای فعال‌کردن ورود با PIN روی این دستگاه، یک‌بار با پیامک وارد شوید و PIN را در تنظیمات ذخیره کنید.');
  const payload = await apiRequest(endpoints.auth.pinLogin, { method: 'POST', auth: false, body: { ...device, mobile, pin: normalizePin(pin) } });
  if (!payload?.access || !payload?.refresh) throw new Error('ورود کامل نشد. دوباره تلاش کنید.');
  await setTokens({ access: payload.access, refresh: payload.refresh });
  await setPin(pin);
}
