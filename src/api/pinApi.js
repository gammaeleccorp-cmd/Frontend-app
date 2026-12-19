import { apiRequest, clearTokens } from './client';
import { endpoints } from '../config/endpoints';
import { normalizePin, setPin } from '../services/pinVault.mjs';

export function pinMobile(value) {
  let mobile = normalizePin(String(value ?? '')).replace(/[\s()-]/g, '');
  if (mobile.startsWith('+98')) mobile = '0' + mobile.slice(3);
  else if (mobile.startsWith('0098')) mobile = '0' + mobile.slice(4);
  else if (/^98\d{10}$/.test(mobile)) mobile = '0' + mobile.slice(2);
  return mobile;
}
export async function pinStatus(mobile) {
  const status = await apiRequest(endpoints.auth.pinAccount);
  if (!status?.mobile || pinMobile(status.mobile) !== pinMobile(mobile)) throw new Error('شماره حساب تأیید نشد.');
  return status;
}

export async function configurePin(mobile, pin, currentPin) {
  const result = await apiRequest(endpoints.auth.pinAccount, {
    method: 'PUT', body: { pin: normalizePin(pin), ...(currentPin ? { current_pin: normalizePin(currentPin) } : {}) },
  });
  if (!result?.enabled || !(await pinStatus(mobile)).enabled) throw new Error('ثبت PIN در سرور تأیید نشد.');
}

export function removePin(currentPin) {
  return apiRequest(endpoints.auth.pinAccount, { method: 'DELETE', body: { current_pin: normalizePin(currentPin) } });
}

export async function loginWithPin(mobile, pin) {
  const payload = await apiRequest(endpoints.auth.pinLogin, {
    method: 'POST', auth: false, body: { mobile: pinMobile(mobile), pin: normalizePin(pin) },
  });
  if (!payload?.access || !payload?.refresh) throw new Error('ورود کامل نشد. دوباره تلاش کنید.');
  clearTokens();
  await setPin(pin, { access: payload.access, refresh: payload.refresh });
}
