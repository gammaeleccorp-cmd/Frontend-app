import { Link } from 'react-router-dom';
import GammaLogo from '../components/GammaLogo';

export default function PinLoginPage({ setup, mobile, pin, onMobileChange, onPinChange, onSubmit, onRecover, recovery, loading, error }) {
  const validMobile = /^09\d{9}$/.test(mobile);
  return <main className="shell center auth-shell"><section className="auth-card pin-login-page" dir="rtl">
    <GammaLogo />
    <h1>{recovery ? 'بازیابی PIN' : setup ? 'فعال‌سازی PIN' : 'ورود با PIN'}</h1>
    <p className="auth-description">{recovery ? 'کد تأیید به شماره شما پیامک می‌شود. پس از تأیید، PIN قبلی حذف می‌شود و سایر نشست‌ها بسته می‌شوند.' : setup ? 'برای تنظیم PIN شش‌رقمی، شماره موبایل خود را با پیامک تأیید کنید.' : 'شماره موبایل و PIN شش‌رقمی خود را وارد کنید.'}</p>
    <form className="pin-login-form" onSubmit={onSubmit}>
      <label htmlFor="pin-mobile">شماره موبایل</label>
      <input id="pin-mobile" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" placeholder="09xxxxxxxxx" maxLength={11} value={mobile} onChange={(e) => onMobileChange(e.target.value)} disabled={loading} required />
      {!recovery && !setup && <><label htmlFor="login-pin">PIN شش‌رقمی</label><input id="login-pin" type="password" className="pin-input" inputMode="numeric" autoComplete="off" maxLength={6} value={pin} onChange={(e) => onPinChange(e.target.value)} disabled={loading} required /></>}
      {error && <p className="form-error auth-message" role="alert">{error}</p>}
      <button className="primary-btn full-btn" disabled={loading || !validMobile || (!recovery && !setup && pin.length !== 6)}>{loading ? 'در حال بررسی...' : recovery ? 'دریافت کد بازیابی' : setup ? 'دریافت کد فعال‌سازی' : 'ورود'}</button>
      {!recovery && !setup && <button type="button" className="link-btn" onClick={() => onRecover()} disabled={loading}>فراموشی PIN</button>}
      {!recovery && !setup && <button type="button" className="link-btn" onClick={() => onRecover(true)} disabled={loading}>تبدیل PIN چهاررقمی به شش‌رقمی</button>}
    </form>
    <Link className="link-btn auth-back-link" to="/login">بازگشت به ورود با پیامک</Link>
  </section></main>;
}
