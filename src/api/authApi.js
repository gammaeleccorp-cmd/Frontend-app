import { readSessionTokens } from "../services/pinVault.mjs";
import { apiRequest, clearTokens, setTokens } from "./client";
import { endpoints } from "../config/endpoints";

export async function requestOtp(mobile, registration, flow) {
  return apiRequest(endpoints.auth.requestOtp, {
    method: "POST",
    auth: false,
    body: { mobile, ...(registration ? { registration } : {}), ...(flow ? { flow } : {}) },
  });
}

export async function verifyOtp(mobile, code, resetPin = false) {
  const payload = await apiRequest(endpoints.auth.verifyOtp, {
    method: "POST",
    auth: false,
    body: { mobile, code, ...(resetPin ? { reset_pin: true } : {}) },
  });

  const access =
    payload?.access ||
    payload?.access_token ||
    payload?.tokens?.access;

  const refresh =
    payload?.refresh ||
    payload?.refresh_token ||
    payload?.tokens?.refresh;

  if (access) {
    await setTokens({ access, refresh });
  }

  return payload;
}

export async function getMe() {
  return apiRequest(endpoints.auth.me);
}

export async function updateMe(changes) {
  return apiRequest(endpoints.auth.me, { method: "PATCH", body: changes });
}

export function logout() {
  const refresh = readSessionTokens().refresh;
  if (refresh) apiRequest('/api/v1/auth/otp/logout/', { method: 'POST', auth: false, body: { refresh } }).catch(() => {});
  clearTokens();
}

export function getAccessToken() {
  return readSessionTokens().access;
}
