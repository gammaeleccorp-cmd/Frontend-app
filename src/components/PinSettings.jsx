import { configurePin, pinStatus, removePin } from "../api/pinApi";
import { useEffect, useRef, useState } from 'react';
import { disablePin, hasPin, normalizePin, readSessionTokens, setPin } from '../services/pinVault.mjs';

export default function PinSettings({ initialOpen = false, mobile, onReset }) {
  const [state, setState] = useState('checking');
  const enabled = state === 'active';
  const [canEnroll, setCanEnroll] = useState(false);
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
    if (!readSessionTokens().access || !mobile) { setState('missing'); return; }
    setState('checking');
    pinStatus(mobile).then((status) => {
      if (!disposed) { setCanEnroll(status.can_enroll); setState(status.state); }
    }).catch(() => { if (!disposed) setState('unknown'); });
    return () => { disposed = true; };
  }, [mobile]);
  if (!readSessionTokens().access) return null;
  const reset = () => { setOpen(false); setCurrent(''); setValue(''); setConfirm(''); setError(''); };
  const save = async (event, remove = false) => {
    event.preventDefault();
    if (pending.current) return;
    setError(''); setNotice('');
    if (!remove && (!/^\d{6}$/.test(pin) || pin !== confirm)) { setError('PIN شش‌رقمی و تکرار آن باید یکسان باشند.'); return; }
    pending.current = true; setBusy(true);
    try {
      if (enabled && current.length !== 6) throw new Error('PIN فعلی را وارد کنید.');
      if (remove) {
        await removePin(current);
        if (hasPin()) disablePin();
      } else {
        await configurePin(mobile, pin, current);
        await setPin(pin);
      }
      setState(remove ? 'missing' : 'active'); reset(); setNotice(remove ? 'PIN غیرفعال شد.' : 'PIN ذخیره شد.');
    } catch (err) { setError(err.message || 'ذخیره PIN ناموفق بود.'); }
    finally { pending.current = false; setBusy(false); }
  };
  const field = (id, label, value, change) => <label htmlFor={id}>{label}<input id={id} className="pin-input" type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={value} onChange={(event) => change(normalizePin(event.target.value).replace(/\D/g, '').slice(0, 6))} disabled={busy} /></label>;
  return <section ref={panel} className="panel pin-settings" aria-labelledby="pin-settings-title">
    <h3 id="pin-settings-title">تنظیمات PIN</h3>
    <p className="muted">شماره حساب <bdi dir="ltr">{mobile}</bdi></p>
    <p role="status">وضعیت ورود با PIN: {state === 'checking' ? 'در حال بررسی...' : enabled ? 'ثبت‌شده و فعال' : state === 'locked' ? 'تا ۱۵ دقیقه قفل است' : state === 'expired' ? 'منقضی شده است' : state === 'unknown' ? 'قابل تأیید نیست' : 'ثبت نشده'}</p>
    {onReset && <button className="ghost-btn" type="button" disabled={busy} onClick={() => onReset(false)}>ریست PIN با پیامک</button>}
    {state === 'missing' && !canEnroll && <button type="button" className="secondary-btn" onClick={() => onReset(true)}>تأیید پیامکی و تنظیم PIN</button>}
    {(enabled || (state === 'missing' && canEnroll)) && (!open ? <button className="secondary-btn" type="button" disabled={state === 'checking'} onClick={() => { setOpen(true); setNotice(''); }}>{enabled ? 'تغییر یا غیرفعال‌کردن PIN' : 'تنظیم PIN'}</button> : <form onSubmit={save}>
      {enabled && <p className="muted">تغییر یا حذف PIN، سایر نشست‌ها را می‌بندد.</p>}
      {enabled && field('current-pin', 'PIN فعلی', current, setCurrent)}
      {field('new-pin', 'PIN جدید شش‌رقمی', pin, setValue)}
      {field('confirm-pin', 'تکرار PIN جدید', confirm, setConfirm)}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="pin-actions">
        <button className="primary-btn" type="submit" disabled={busy}>{busy ? 'در حال ذخیره...' : 'ذخیره PIN'}</button>
        {enabled && <button className="pin-disable" type="button" disabled={busy || current.length !== 6} onClick={(event) => save(event, true)}>غیرفعال‌کردن PIN حساب</button>}
        <button className="ghost-btn" type="button" disabled={busy} onClick={reset}>انصراف</button>
      </div>
    </form>)}
    {notice && <p role="status" className="inline-success">{notice}</p>}
  </section>;
}
