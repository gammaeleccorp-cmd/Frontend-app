// Retire device secrets and the four-digit vault. Neither authenticates an account PIN.
if (globalThis.localStorage?.removeItem) {
  localStorage.removeItem('gamma_pin_v1');
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith('gamma_pin_device_')) localStorage.removeItem(key);
  }
}
const KEY = 'gamma_pin_v2';
const ACCESS = 'gamma_access_token';
const REFRESH = 'gamma_refresh_token';
let unlockedTokens = null;
let vaultKey = null;
let generation = 0;
let writeQueue = Promise.resolve();
const encode = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const decode = (value) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
export const normalizePin = (value) => value.replace(/[۰-۹٠-٩]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c) >= 0 ? '۰۱۲۳۴۵۶۷۸۹'.indexOf(c) : '٠١٢٣٤٥٦٧٨٩'.indexOf(c)));
export const hasPin = () => globalThis.localStorage?.getItem(KEY) != null;
export const isPinLocked = () => hasPin() && !vaultKey;
export function readSessionTokens() {
  if (!globalThis.localStorage) return {};
  if (hasPin()) return unlockedTokens || {};
  return { access: localStorage.getItem(ACCESS), refresh: localStorage.getItem(REFRESH) };
}
function erasePlaintext() {
  localStorage.removeItem(ACCESS);
  localStorage.removeItem(REFRESH);
}
function notify() { globalThis.window?.dispatchEvent(new Event('gamma-pin-change')); }
async function derive(pin, salt) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function seal(tokens, key, salt) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(tokens)));
  return JSON.stringify({ salt: encode(salt), iv: encode(iv), ciphertext: encode(ciphertext), failures: 0 });
}
export async function saveSessionTokens(tokens) {
  if (!hasPin()) {
    if (tokens.access) localStorage.setItem(ACCESS, tokens.access);
    if (tokens.refresh) localStorage.setItem(REFRESH, tokens.refresh);
    return;
  }
  if (!vaultKey) throw new Error('ابتدا قفل برنامه را باز کنید.');
  const key = vaultKey;
  const previous = localStorage.getItem(KEY);
  const nextTokens = { ...unlockedTokens, ...tokens };
  const task = writeQueue.catch(() => {}).then(async () => {
    const record = JSON.parse(previous);
    const encrypted = await seal(nextTokens, key, decode(record.salt));
    // Logout or another tab must not be undone by an in-flight write.
    if (key !== vaultKey || localStorage.getItem(KEY) !== previous) throw new Error('نشست تغییر کرده است. دوباره وارد شوید.');
    localStorage.setItem(KEY, encrypted);
    unlockedTokens = nextTokens;
    erasePlaintext();
  });
  writeQueue = task;
  return task;
}
export function clearSessionTokens() {
  generation += 1;
  vaultKey = null;
  unlockedTokens = null;
  localStorage.removeItem(KEY);
  erasePlaintext();
  notify();
}
export async function setPin(value, incomingTokens) {
  const started = generation;
  const pin = normalizePin(value);
  if (!/^\d{6}$/.test(pin)) throw new Error('PIN باید دقیقاً شش رقم باشد.');
  const before = readSessionTokens();
  const tokens = incomingTokens || before;
  if (!tokens.access || isPinLocked()) throw new Error('دوباره با کد پیامکی وارد شوید.');
  const previous = localStorage.getItem(KEY);
  const access = before.access;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await derive(pin, salt);
  const encrypted = await seal(tokens, key, salt);
  if (generation !== started || localStorage.getItem(KEY) !== previous || readSessionTokens().access !== access) throw new Error('نشست تغییر کرده است. دوباره تلاش کنید.');
  localStorage.setItem(KEY, encrypted);
  vaultKey = key;
  unlockedTokens = tokens;
  erasePlaintext();
  notify();
}
export async function unlockPin(value) {
  const started = generation;
  const raw = localStorage.getItem(KEY);
  if (!raw) throw new Error('دوباره با کد پیامکی وارد شوید.');
  let record;
  try { record = JSON.parse(raw); } catch { throw new Error('اطلاعات قفل معتبر نیست؛ با کد پیامکی وارد شوید.'); }
  if (record.failures >= 5) throw new Error('برای ادامه با کد پیامکی وارد شوید.');
  const pin = normalizePin(value);
  if (!/^\d{6}$/.test(pin)) throw new Error('PIN شش‌رقمی را وارد کنید.');
  const key = await derive(pin, decode(record.salt));
  let tokens;
  try {
    const bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(record.iv) }, key, decode(record.ciphertext));
    tokens = JSON.parse(new TextDecoder().decode(bytes));
    if (!tokens.access) throw new Error('Missing session');
  } catch {
    if (localStorage.getItem(KEY) === raw) localStorage.setItem(KEY, JSON.stringify({ ...record, failures: (record.failures || 0) + 1 }));
    throw new Error((record.failures || 0) >= 4 ? 'برای ادامه با کد پیامکی وارد شوید.' : 'PIN اشتباه است.');
  }
  if (generation !== started || localStorage.getItem(KEY) !== raw) throw new Error('نشست تغییر کرده است. دوباره تلاش کنید.');
  localStorage.setItem(KEY, JSON.stringify({ ...record, failures: 0 }));
  vaultKey = key;
  unlockedTokens = tokens;
  erasePlaintext();
  notify();
}
export function disablePin() {
  if (isPinLocked()) throw new Error('ابتدا قفل برنامه را باز کنید.');
  const tokens = readSessionTokens();
  // Write before removing the vault so a storage failure keeps the session protected.
  try {
    if (tokens.access) localStorage.setItem(ACCESS, tokens.access);
    if (tokens.refresh) localStorage.setItem(REFRESH, tokens.refresh);
  } catch (error) { erasePlaintext(); throw error; }
  localStorage.removeItem(KEY);
  vaultKey = null;
  unlockedTokens = null;
  notify();
}
export function lockPin() {
  generation += 1;
  if (!hasPin()) return;
  vaultKey = null;
  unlockedTokens = null;
  erasePlaintext();
  notify();
}
