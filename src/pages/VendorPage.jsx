import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import GammaLogo from '../components/GammaLogo';
import { vendorRequest } from '../api/vendorApi';

function browserName(label) {
  const browser = /Edg\//.test(label) ? 'اج' : /OPR\//.test(label) ? 'اپرا' : /Firefox/.test(label) ? 'فایرفاکس' : /Chrome/.test(label) ? 'کروم' : /Safari/.test(label) ? 'سافاری' : 'مرورگر';
  const platform = /iPhone/.test(label) ? 'آیفون' : /iPad/.test(label) ? 'آیپد' : /Android/.test(label) ? 'اندروید' : /Windows/.test(label) ? 'ویندوز' : /Macintosh/.test(label) ? 'مک' : /Linux/.test(label) ? 'لینوکس' : '';
  return platform ? `${browser} · ${platform}` : browser;
}

function date(value) {
  return value ? new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran' }).format(new Date(`${value}T12:00:00Z`)) : '—';
}

export default function VendorPage() {
  const [mode, setMode] = useState('checking');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [canRecover, setCanRecover] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [data, setData] = useState(null);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const lock = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    vendorRequest('sessions/', { signal: controller.signal }).then(value => {
      setSessions(value.results); setMode('panel');
    }).catch(err => { if (!controller.signal.aborted) { setMode('login'); if (err.status !== 401) setError(err.message); } });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (mode !== 'panel') return;
    const controller = new AbortController();
    setData(null); setError('');
    vendorRequest(`devices/?search=${encodeURIComponent(query)}&page=${page}`, { signal: controller.signal }).then(setData).catch(err => {
      if (controller.signal.aborted) return;
      setError(err.message);
      if (err.status === 401) { setMode('login'); setData(null); setSessions([]); }
    });
    return () => controller.abort();
  }, [mode, query, page]);

  const action = async (task) => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try { await task(); } catch (err) {
      if (err.code === 'SESSION_LIMIT') {
        setCanRecover(true);
        setError('حساب شما در سه مرورگر وارد شده است. برای ادامه، از یکی از دستگاه‌های دیگر خارج شوید.');
      } else setError(err.message);
    }
    finally { lock.current = false; setBusy(false); }
  };

  const login = (management) => action(async () => {
    await vendorRequest(management ? 'manage/login/' : 'login/', { method: 'POST', body: { code, password, ...(management ? {} : { remember_me: rememberMe }) } });
    setPassword('');
    const value = await vendorRequest(management ? 'manage/sessions/' : 'sessions/');
    setSessions(value.results); setPage(1); setQuery(''); setSearch(''); setCanRecover(false); setMode(management ? 'manage' : 'panel');
  });

  const revoke = (id) => action(async () => {
    await vendorRequest(`${mode === 'manage' ? 'manage/' : ''}sessions/${id}/`, { method: 'DELETE' });
    const current = sessions.find(item => item.id === id)?.current;
    if (current) { setData(null); setSessions([]); setRememberMe(false); setMode('login'); return; }
    setSessions((rows) => rows.filter(item => item.id !== id));
  });

  const logout = () => action(async () => {
    await vendorRequest('logout/', { method: 'POST' });
    setData(null); setSessions([]); setRememberMe(false); setMode('login');
  });

  if (mode === 'checking') return <main className="shell center auth-shell" dir="rtl"><p role="status">در حال بررسی ورود…</p></main>;

  const sessionList = <ul className="vendor-session-list">{sessions.map(session => <li key={session.id}>
    <div><strong>{browserName(session.label)}</strong>{session.current && <span className="muted small-text">این مرورگر</span>}</div>
    <button className="secondary-btn" type="button" disabled={busy} onClick={() => revoke(session.id)}>خروج از دستگاه</button>
  </li>)}</ul>;

  if (mode === 'login' || mode === 'manage') return <main className="shell center auth-shell" dir="rtl"><section className="auth-card vendor-auth">
    <GammaLogo /><p className="eyebrow">GAMMA VEHICLE SYSTEM</p>
    <h1>{mode === 'login' ? 'ورود نمایندگان' : 'دستگاه‌های واردشده'}</h1>
    <p className="muted auth-lead">{mode === 'login' ? 'با کد نمایندگی و رمز عبور خود وارد شوید.' : 'برای ورود در این مرورگر، از یکی از دستگاه‌های زیر خارج شوید.'}</p>
    {error && <p className="form-error" role="alert">{error}</p>}
    {mode === 'login' ? <form onSubmit={event => { event.preventDefault(); login(false); }}>
      <label htmlFor="vendor-code">کد نمایندگی</label><input id="vendor-code" autoComplete="username" autoCapitalize="none" spellCheck={false} dir="ltr" value={code} maxLength={40} onChange={event => { setCode(event.target.value); setCanRecover(false); setError(''); }} required disabled={busy} />
      <label htmlFor="vendor-password">رمز عبور</label><input id="vendor-password" type="password" autoComplete="current-password" dir="ltr" value={password} maxLength={1024} onChange={event => setPassword(event.target.value)} required disabled={busy} />
      <label className="check-row" htmlFor="vendor-remember"><input id="vendor-remember" type="checkbox" checked={rememberMe} onChange={event => setRememberMe(event.target.checked)} disabled={busy} /><span>من را به خاطر بسپار</span></label>
      <button className="primary-btn full-btn" disabled={busy || !code.trim() || !password}>{busy ? 'در حال ورود…' : 'ورود نمایندگان'}</button>
      {canRecover && <button className="secondary-btn full-btn" type="button" disabled={busy || !code.trim() || !password} onClick={() => login(true)}>خروج از دستگاه‌های دیگر</button>}
      <Link className="link-btn auth-switch" to="/login">ورود مشتریان</Link>
    </form> : <>
      {sessionList}
      {sessions.length === 0 && <p className="muted">دستگاهی متصل نیست. می‌توانید وارد شوید.</p>}
      <button className="primary-btn full-btn" type="button" disabled={busy} onClick={() => action(async () => { await vendorRequest('manage/logout/', { method: 'POST' }); setSessions([]); setMode('login'); })}>بازگشت به ورود</button>
    </>}
  </section></main>;

  return <main className="shell vendor-shell" dir="rtl"><section className="panel"><GammaLogo /><h1>پنل نمایندگان</h1>
    {error && <p className="form-error" role="alert">{error}</p>}
    <>
      {mode === 'panel' && <><button className="secondary-btn" disabled={busy} onClick={logout}>خروج</button>
        <form className="vendor-search" onSubmit={event => { event.preventDefault(); setPage(1); setQuery(search.trim()); }}><label htmlFor="vendor-search">جست‌وجوی دستگاه، نام یا موبایل مشتری</label><input id="vendor-search" value={search} maxLength={100} onChange={event => setSearch(event.target.value)} /><button className="secondary-btn">جست‌وجو</button></form>
        {!data ? <p role="status">در حال دریافت اطلاعات…</p> : <><div className="vendor-table-wrap"><table className="vendor-table"><caption>دستگاه‌های تخصیص‌یافته ({data.count})</caption><thead><tr>{['شماره دستگاه', 'نام و نام خانوادگی مشتری', 'موبایل مشتری', 'شروع گارانتی', 'پایان گارانتی', 'وضعیت'].map(title => <th key={title} scope="col">{title}</th>)}</tr></thead><tbody>{data.results.map(row => <tr key={row.device_code}><td dir="ltr">{row.device_code}</td><td>{`${row.first_name} ${row.last_name}`.trim() || '—'}</td><td dir="ltr">{row.mobile || '—'}</td><td>{date(row.warranty_start_date)}</td><td>{date(row.warranty_end_date)}</td><td>{row.activated ? 'فعال شده' : 'فعال نشده'}</td></tr>)}</tbody></table></div>{data.results.length === 0 && <p>دستگاهی یافت نشد.</p>}<nav aria-label="صفحه‌بندی"><button className="secondary-btn" disabled={page === 1} onClick={() => setPage(value => value - 1)}>قبلی</button><span> صفحه {page} </span><button className="secondary-btn" disabled={page * data.page_size >= data.count} onClick={() => setPage(value => value + 1)}>بعدی</button></nav></>}
      </>}
      <details className="vendor-sessions"><summary>دستگاه‌های واردشده ({sessions.length})</summary>
        <p className="muted">می‌توانید از مرورگرهای دیگر خارج شوید تا جای ورود برای دستگاه جدید آزاد شود.</p>
        {sessionList}
        {sessions.length === 0 && <p className="muted">دستگاهی متصل نیست.</p>}
      </details>
    </>
  </section></main>;
}
