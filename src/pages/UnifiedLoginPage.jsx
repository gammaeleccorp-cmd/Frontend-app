import { Link } from 'react-router-dom';
import GammaLogo from '../components/GammaLogo';

export default function UnifiedLoginPage({ onPinLogin, onForgotPin, mobile, onMobileChange, onSubmit, rememberMe = false, onRememberMeChange, onRegister, loading = false, error = '', intro = 'done' }) {
  const valid = /^09\d{9}$/.test(mobile);
  return <main className="shell center auth-shell" data-intro={intro}><section className="auth-card login-options" aria-hidden={intro === 'playing' ? true : undefined}>
    <GammaLogo /><p className="eyebrow">GAMMA VEHICLE SYSTEM</p><h1>ورود / ثبت‌نام</h1>
    <p className="auth-description">برای دریافت کد ورود، شماره موبایل خود را وارد کنید.</p>
    <label htmlFor="mobile">شماره موبایل</label>
    <input id="mobile" value={mobile} onChange={(event) => onMobileChange(event.target.value)} placeholder="09xxxxxxxxx" inputMode="numeric" autoComplete="tel" dir="ltr" disabled={loading} />
    {mobile && !valid && <p className="form-error" role="alert">شماره موبایل باید ۱۱ رقمی و با 09 شروع شود.</p>}
    {error && <div className="form-error auth-message" role="alert">{error}</div>}
    <label className="check-row"><input type="checkbox" checked={rememberMe} onChange={(event) => onRememberMeChange(event.target.checked)} disabled={loading} /><span>من را به خاطر بسپار</span></label>
    <div className="auth-login-actions">
      <button className="primary-btn full-btn" type="button" disabled={!valid || loading} onClick={onSubmit}>{loading ? 'در حال ارسال...' : 'دریافت کد تأیید'}</button>
      {onPinLogin && <button className="secondary-btn full-btn" type="button" disabled={loading} onClick={onPinLogin}>ورود با PIN</button>}
      {onForgotPin && <button className="link-btn" type="button" disabled={loading} onClick={onForgotPin}>فراموشی PIN</button>}
    </div>
    <div className="auth-footer-links"><button className="link-btn" type="button" disabled={loading} onClick={onRegister}>ثبت‌نام</button><Link className="link-btn" to="/vendor">ورود نمایندگان</Link></div>
  </section></main>;
}
