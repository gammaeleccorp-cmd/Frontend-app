import { configureDevicePin, devicePinStatus, rememberedPinDevice, removeDevicePin } from "../api/pinApi";
import { useEffect, useRef, useState } from 'react';
import { disablePin, hasPin, normalizePin, readSessionTokens, setPin, unlockPin } from '../services/pinVault.mjs';

export default function PinSettings({ initialOpen = false, mobile, onReset }) {
  const [state, setState] = useState('checking');
  const enabled = state === 'active';
  const legacy = hasPin() && !rememberedPinDevice(mobile);
  const [open, setOpen] = useState(initialOpen);
  const [current, setCurrent] = useState('');
  const [pin, setValue] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const panel = useRef(null);
  useEffect(() => {
    if (initialOpen) panel.current?.scrollIntoView({ block: 'center' });
  }, [initialOpen]);
  const pending = useRef(false);
  useEffect(() => {
    let disposed = false;
    if (!readSessionTokens().access || !mobile || !rememberedPinDevice(mobile)) { setState('missing'); return; }
    setState('checking');
    devicePinStatus(mobile).then((status) => {
      if (!disposed) setState(status?.enabled === true ? 'active' : status?.state || 'missing');
    }).catch(() => { if (!disposed) setState('unknown'); });
    return () => { disposed = true; };
  }, [mobile]);
  if (!readSessionTokens().access) return null;
  const reset = () => { setOpen(false); setCurrent(''); setValue(''); setConfirm(''); setError(''); };
  const save = async (event, remove = false) => {
    event.preventDefault();
    if (pending.current) return;
    setError(''); setNotice('');
    if (!remove && (!/^\d{4}$/.test(pin) || pin !== confirm)) { setError('PIN چهاررقمی و تکرار آن باید یکسان باشند.'); return; }
    pending.current = true; setBusy(true);
    try {
      if (hasPin()) await unlockPin(current);
      if (remove) {
        await removeDevicePin(mobile);
        if (hasPin()) disablePin();
      } else {
        await configureDevicePin(mobile, pin, current);
        await setPin(pin);
      }
      setState(remove ? 'missing' : 'active'); reset(); setNotice(remove ? 'PIN غیرفعال شد.' : 'PIN ذخیره شد.');
    } catch (err) { setState('unknown'); setError(err.message || 'ذخیره PIN ناموفق بود.'); }
    finally { pending.current = false; setBusy(false); }
  };
  const field = (id, label, value, change) => <label htmlFor={id}>{label}<input id={id} className="pin-input" type="password" inputMode="numeric" autoComplete="off" maxLength={4} value={value} onChange={(event) => change(normalizePin(event.target.value).replace(/\D/g, '').slice(0, 4))} disabled={busy} /></label>;
  return <section ref={panel} className="panel pin-settings" aria-labelledby="pin-settings-title">
    <h3 id="pin-settings-title">تنظیمات PIN</h3>
    <p className="muted">شماره حساب <bdi dir="ltr">{mobile}</bdi></p>
    {legacy && <p className="auth-message">PIN قبلی فقط قفل برنامه است و هنوز برای ورود ثبت نشده. آن را دوباره ذخیره کنید یا ریست PIN را بزنید.</p>}
    <p role="status">وضعیت ورود با PIN: {state === 'checking' ? 'در حال بررسی...' : enabled ? 'ثبت‌شده و فعال' : state === 'locked' ? 'قفل‌شده؛ نیاز به ریست' : state === 'expired' ? 'منقضی؛ نیاز به ریست' : state === 'unknown' ? 'قابل تأیید نیست؛ دوباره ذخیره کنید' : 'ثبت نشده'}</p>
    {onReset && <button className="ghost-btn" type="button" disabled={busy} onClick={onReset}>ریست PIN با پیامک</button>}
    {!open ? <button className="secondary-btn" type="button" disabled={state === 'checking'} onClick={() => { setOpen(true); setNotice(''); }}>{enabled || hasPin() ? 'تغییر یا غیرفعال‌کردن PIN' : 'تنظیم PIN'}</button> : <form onSubmit={save}>
      {(enabled || hasPin()) && field('current-pin', 'PIN فعلی', current, setCurrent)}
      {field('new-pin', 'PIN جدید چهاررقمی', pin, setValue)}
      {field('confirm-pin', 'تکرار PIN جدید', confirm, setConfirm)}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="pin-actions">
        <button className="primary-btn" type="submit" disabled={busy}>{busy ? 'در حال ذخیره...' : 'ذخیره PIN'}</button>
        {enabled && <button className="pin-disable" type="button" disabled={busy || current.length !== 4} onClick={(event) => save(event, true)}>غیرفعال‌کردن PIN این دستگاه</button>}
        <button className="ghost-btn" type="button" disabled={busy} onClick={reset}>انصراف</button>
      </div>
    </form>}
    {notice && <p role="status" className="inline-success">{notice}</p>}
  </section>;
}
