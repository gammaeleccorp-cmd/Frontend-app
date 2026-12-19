import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isPinLocked, lockPin, normalizePin, unlockPin } from '../services/pinVault.mjs';
import * as repo from '../services/gammaRepository';

export default function PinGate({ children }) {
  const [locked, setLocked] = useState(isPinLocked);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const navigate = useNavigate();
  useEffect(() => {
    const update = () => { setLocked(isPinLocked()); setPin(''); setError(''); };
    const hide = () => { if (document.visibilityState === 'hidden') lockPin(); };
    const otherTab = (event) => { if (!event.key || ['gamma_pin_v1', 'gamma_access_token'].includes(event.key)) { lockPin(); window.location.reload(); } };
    window.addEventListener('gamma-pin-change', update);
    window.addEventListener('storage', otherTab);
    window.addEventListener('pagehide', lockPin);
    document.addEventListener('visibilitychange', hide);
    return () => {
      window.removeEventListener('gamma-pin-change', update);
      window.removeEventListener('storage', otherTab);
      window.removeEventListener('pagehide', lockPin);
      document.removeEventListener('visibilitychange', hide);
    };
  }, []);
  if (!locked) return children;
  const submit = async (event) => {
    event.preventDefault();
    if (pending.current) return;
    pending.current = true; setBusy(true); setError('');
    try { await unlockPin(pin); setLocked(false); }
    catch (err) { setError(err.message || 'بازکردن قفل ناموفق بود.'); setPin(''); }
    finally { pending.current = false; setBusy(false); }
  };
  const recover = () => { repo.logout(); navigate('/login/pin', { replace: true, state: { recovery: true } }); };
  return <main className="app-shell" dir="rtl"><section className="panel pin-lock">
    <h1>بازکردن قفل گاما</h1>
    <p>PIN چهاررقمی این دستگاه را وارد کنید.</p>
    <form onSubmit={submit}>
      <label htmlFor="unlock-pin">PIN</label>
      <input id="unlock-pin" className="pin-input" type="password" inputMode="numeric" autoComplete="off" maxLength={4} pattern="[0-9]{4}" value={pin} onChange={(e) => setPin(normalizePin(e.target.value).replace(/\D/g, '').slice(0, 4))} disabled={busy} autoFocus required />
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="primary-btn" disabled={busy || pin.length !== 4}>{busy ? 'در حال بررسی...' : 'بازکردن قفل'}</button>
      <button type="button" className="ghost-btn" disabled={busy} onClick={recover}>فراموشی PIN / ورود با کد پیامکی</button>
    </form>
  </section></main>;
}
