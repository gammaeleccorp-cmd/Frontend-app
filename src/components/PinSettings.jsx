import { useRef, useState } from 'react';
import { disablePin, hasPin, normalizePin, readSessionTokens, setPin, unlockPin } from '../services/pinVault.mjs';

export default function PinSettings() {
  const [enabled, setEnabled] = useState(hasPin);
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [pin, setValue] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const pending = useRef(false);
  if (!readSessionTokens().access) return null;
  const reset = () => { setOpen(false); setCurrent(''); setValue(''); setConfirm(''); setError(''); };
  const save = async (event, remove = false) => {
    event.preventDefault();
    if (pending.current) return;
    setError(''); setNotice('');
    if (!remove && (!/^\d{4}$/.test(pin) || pin !== confirm)) { setError('PIN چهاررقمی و تکرار آن باید یکسان باشند.'); return; }
    pending.current = true; setBusy(true);
    try {
      if (enabled) await unlockPin(current);
      if (remove) disablePin(); else await setPin(pin);
      setEnabled(!remove); reset(); setNotice(remove ? 'PIN غیرفعال شد.' : 'PIN ذخیره شد.');
    } catch (err) { setError(err.message || 'ذخیره PIN ناموفق بود.'); }
    finally { pending.current = false; setBusy(false); }
  };
  const field = (id, label, value, change) => <label htmlFor={id}>{label}<input id={id} className="pin-input" type="password" inputMode="numeric" autoComplete="off" maxLength={4} value={value} onChange={(event) => change(normalizePin(event.target.value).replace(/\D/g, '').slice(0, 4))} disabled={busy} /></label>;
  return <section className="panel pin-settings" aria-labelledby="pin-settings-title">
    <h3 id="pin-settings-title">تنظیمات PIN</h3>
    <p className="muted">قفل اختیاری برنامه روی همین دستگاه. ورود به حساب در دستگاه جدید با کد پیامکی انجام می‌شود.</p>
    <p>وضعیت: {enabled ? 'فعال' : 'غیرفعال'}</p>
    {!open ? <button className="secondary-btn" type="button" onClick={() => { setOpen(true); setNotice(''); }}>{enabled ? 'تغییر یا غیرفعال‌کردن PIN' : 'تنظیم PIN'}</button> : <form onSubmit={save}>
      {enabled && field('current-pin', 'PIN فعلی', current, setCurrent)}
      {field('new-pin', 'PIN جدید چهاررقمی', pin, setValue)}
      {field('confirm-pin', 'تکرار PIN جدید', confirm, setConfirm)}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="profile-form-actions">
        <button className="primary-btn" disabled={busy}>{busy ? 'در حال ذخیره...' : 'ذخیره PIN'}</button>
        {enabled && <button className="danger-btn" type="button" disabled={busy || current.length !== 4} onClick={(event) => save(event, true)}>غیرفعال‌کردن PIN</button>}
        <button className="ghost-btn" type="button" disabled={busy} onClick={reset}>انصراف</button>
      </div>
    </form>}
    {notice && <p role="status" className="inline-success">{notice}</p>}
  </section>;
}
