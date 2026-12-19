import { Link } from 'react-router-dom';
import GammaLogo from '../components/GammaLogo';

export default function PinLoginPage({ mobile, pin, onMobileChange, onPinChange, onSubmit, onRecover, recovery, loading, error }) {
  const validMobile = /^09\d{9}$/.test(mobile);
  return <main className="shell center auth-shell"><section className="auth-card pin-login-page" dir="rtl">
    <GammaLogo />
    <h1>{recovery ? 'بازیابی PIN' : 'ورود با PIN'}</h1>
    <p className="auth-description">{recovery ? 'کد تأیید به شماره شما پیامک می‌شود. پس از تأیید، PINهای ورود قبلی حساب بازنشانی می‌شوند و می‌توانید PIN جدید تنظیم کنید.' : 'شماره موبایل و PIN چهاررقمی خود را وارد کنید.'}</p>
    <form className="pin-login-form" onSubmit={onSubmit}>
      <label htmlFor="pin-mobile">شماره موبایل</label>
      <input id="pin-mobile" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" placeholder="09xxxxxxxxx" maxLength={11} value={mobile} onChange={(e) => onMobileChange(e.target.value)} disabled={loading} required />
      {!recovery && <><label htmlFor="login-pin">PIN چهاررقمی</label><input id="login-pin" type="password" className="pin-input" inputMode="numeric" autoComplete="off" maxLength={4} value={pin} onChange={(e) => onPinChange(e.target.value)} disabled={loading} required /></>}
      {error && <p className="form-error auth-message" role="alert">{error}</p>}
      <button className="primary-btn full-btn" disabled={loading || !validMobile || (!recovery && pin.length !== 4)}>{loading ? 'در حال بررسی...' : recovery ? 'دریافت کد بازیابی' : 'ورود'}</button>
      {!recovery && <button type="button" className="link-btn" onClick={onRecover} disabled={loading}>فراموشی PIN</button>}
    </form>
    <Link className="link-btn auth-back-link" to="/login">بازگشت به ورود با پیامک</Link>
  </section></main>;
}
