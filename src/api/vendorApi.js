import { runtime } from '../config/runtime';

export async function vendorRequest(path, { method = 'GET', body, signal } = {}) {
  const response = await fetch(`${runtime.apiBaseUrl}/api/v1/vendor/${path}`, {
    method, credentials: 'include', cache: 'no-store', signal,
    headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = response.status === 204 ? null : await response.json();
  if (!response.ok) {
    const error = new Error(payload?.detail || 'درخواست ناموفق بود.');
    error.status = response.status;
    error.code = payload?.code;
    throw error;
  }
  return payload;
}
