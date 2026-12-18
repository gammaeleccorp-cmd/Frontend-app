import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import GammaLogo from '../components/GammaLogo';
import { vendorRequest } from '../api/vendorApi';

function date(value) {
  return value ? new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran' }).format(new Date(`${value}T12:00:00Z`)) : '—';
}

export default function VendorPage() {
  const [mode, setMode] = useState('checking');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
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
    try { await task(); } catch (err) { setError(err.message); }
    finally { lock.current = false; setBusy(false); }
  };

  const login = (management) => action(async () => {
    await vendorRequest(management ? 'manage/login/' : 'login/', { method: 'POST', body: { code, password } });
    setPassword('');
    const value = await vendorRequest(management ? 'manage/sessions/' : 'sessions/');
    setSessions(value.results); setPage(1); setQuery(''); setSearch(''); setMode(management ? 'manage' : 'panel');
  });

  const revoke = (id) => action(async () => {
    await vendorRequest(`${mode === 'manage' ? 'manage/' : ''}sessions/${id}/`, { method: 'DELETE' });
    const current = sessions.find(item => item.id === id)?.current;
    if (current) { setData(null); setSessions([]); setMode('login'); return; }
    setSessions((rows) => rows.filter(item => item.id !== id));
  });

  const logout = () => action(async () => {
    await vendorRequest('logout/', { method: 'POST' });
    setData(null); setSessions([]); setMode('login');
  });

  if (mode === 'checking') return <main className="shell center" dir="rtl"><p role="status">در حال بررسی نشست…</p></main>;

  return <main className="shell vendor-shell" dir="rtl"><section className="panel"><GammaLogo /><h1>پنل نمایندگان</h1>
    {error && <p className="form-error" role="alert">{error}</p>}
    {mode === 'login' ? <form onSubmit={event => { event.preventDefault(); login(false); }}>
      <label htmlFor="vendor-code">کد نمایندگی</label><input id="vendor-code" autoComplete="username" dir="ltr" value={code} maxLength={40} onChange={event => setCode(event.target.value)} required disabled={busy} />
      <label htmlFor="vendor-password">رمز عبور</label><input id="vendor-password" type="password" autoComplete="current-password" value={password} maxLength={1024} onChange={event => setPassword(event.target.value)} required disabled={busy} />
      <button className="primary-btn full-btn" disabled={busy || !code.trim() || !password}>ورود نمایندگان</button>
      <button className="secondary-btn full-btn" type="button" disabled={busy || !code.trim() || !password} onClick={() => login(true)}>مدیریت نشست‌ها و آزادکردن جایگاه</button>
      <p className="muted">حداکثر سه مرورگر می‌توانند هم‌زمان وارد باشند. با کد و رمز خود می‌توانید از این صفحه یکی از نشست‌ها را لغو کنید.</p>
      <Link to="/login">ورود مشتریان</Link>
    </form> : <>
      {mode === 'panel' && <><button className="secondary-btn" disabled={busy} onClick={logout}>خروج</button>
        <form className="vendor-search" onSubmit={event => { event.preventDefault(); setPage(1); setQuery(search.trim()); }}><label htmlFor="vendor-search">جست‌وجوی دستگاه، نام یا موبایل مشتری</label><input id="vendor-search" value={search} maxLength={100} onChange={event => setSearch(event.target.value)} /><button className="secondary-btn">جست‌وجو</button></form>
        {!data ? <p role="status">در حال دریافت اطلاعات…</p> : <><div className="vendor-table-wrap"><table className="vendor-table"><caption>دستگاه‌های تخصیص‌یافته ({data.count})</caption><thead><tr>{['شماره دستگاه', 'نام و نام خانوادگی مشتری', 'موبایل مشتری', 'شروع گارانتی', 'پایان گارانتی', 'وضعیت'].map(title => <th key={title} scope="col">{title}</th>)}</tr></thead><tbody>{data.results.map(row => <tr key={row.device_code}><td dir="ltr">{row.device_code}</td><td>{`${row.first_name} ${row.last_name}`.trim() || '—'}</td><td dir="ltr">{row.mobile || '—'}</td><td>{date(row.warranty_start_date)}</td><td>{date(row.warranty_end_date)}</td><td>{row.activated ? 'فعال شده' : 'فعال نشده'}</td></tr>)}</tbody></table></div>{data.results.length === 0 && <p>دستگاهی یافت نشد.</p>}<nav aria-label="صفحه‌بندی"><button className="secondary-btn" disabled={page === 1} onClick={() => setPage(value => value - 1)}>قبلی</button><span> صفحه {page} </span><button className="secondary-btn" disabled={page * data.page_size >= data.count} onClick={() => setPage(value => value + 1)}>بعدی</button></nav></>}
      </>}
      <h2>نشست‌های ثبت‌شده</h2><p className="muted">هر مرورگر یا پروفایل مرورگر یک جایگاه است. خروج، لغو یا انقضای نشست جایگاه را آزاد می‌کند.</p>
      <ul>{sessions.map(session => <li key={session.id}><span>{session.label}{session.current ? ' (این مرورگر)' : ''}</span> <button className="secondary-btn" disabled={busy} onClick={() => revoke(session.id)}>لغو نشست</button></li>)}</ul>
      {sessions.length === 0 && <p>نشست فعالی وجود ندارد.</p>}
      {mode === 'manage' && <><p>این بخش فقط برای لغو نشست‌هاست. پس از آزادکردن جایگاه دوباره وارد شوید.</p><button className="primary-btn" disabled={busy} onClick={() => action(async () => { await vendorRequest('manage/logout/', { method: 'POST' }); setSessions([]); setMode('login'); })}>بازگشت به ورود</button></>}
    </>}
  </section></main>;
}
