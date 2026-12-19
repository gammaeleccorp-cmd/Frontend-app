const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    let page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.setDefaultTimeout(15000);
    async function checkSquares(id) {
      const cells = page.locator('#' + id + ' ~ .pin-cell');
      await cells.first().waitFor();
      assert.equal(await cells.count(), 6);
      assert.ok(await cells.evaluateAll(items => items.every(item => {
        const box = item.getBoundingClientRect();
        return box.width > 24 && Math.abs(box.width - box.height) < 1 && box.left >= 0 && box.right <= innerWidth;
      })));
    }
    let account = null;
    let loginRequests = 0;
    let recovered = false;
    const handleApi = async route => {
      const path = new URL(route.request().url()).pathname;
      const method = route.request().method();
      const body = method === 'POST' || method === 'PUT' || method === 'DELETE' ? route.request().postDataJSON() : {};
      let value = [];
      let status = 200;
      if (path.endsWith('/pin/account/')) {
        if (method === 'PUT') {
          if (account) assert.equal(body.current_pin, account.pin);
          account = { pin: body.pin };
          value = { enabled: true };
        } else if (method === 'GET') {
          value = { enabled: Boolean(account), state: account ? 'active' : 'missing', mobile: '09120000000', can_enroll: true };
        } else { account = null; status = 204; }
      } else if (path.endsWith('/pin/login/')) {
        loginRequests++;
        assert.equal(body.mobile, '09120000000');
        assert.deepEqual(Object.keys(body).sort(), ['mobile', 'pin']);
        if (!account || body.pin !== account.pin) { status = 401; value = { detail: 'شماره یا PIN معتبر نیست.' }; }
        else value = { access: 'pin-access', refresh: 'pin-refresh' };
      } else if (path.endsWith('/verify/')) {
        assert.equal(body.reset_pin, recovered ? undefined : true);
        assert.equal(body.code, '12345');
        if (body.reset_pin) { recovered = true; account = null; }
        value = { access: 'otp-access', refresh: 'otp-refresh' };
      } else if (path.endsWith('/request/')) { status = 201; value = { detail: 'OTP sent' }; }
      else if (path.endsWith('/logout/')) { status = 200; value = { detail: 'Logged out' }; }
      else if (path.endsWith('/me/')) value = { first_name: 'پوریا', last_name: 'آزمایش', mobile: '09120000000', preferred_product: 'NEGAHBAN' };
      await route.fulfill({ status, contentType: 'application/json', ...(status === 204 ? {} : { body: JSON.stringify(value) }) });
    };
    await page.route('https://api.gamma-tech.ir/**', handleApi);
    const base = process.env.E2E_BASE || 'http://127.0.0.1:5178';
    await page.goto(base);
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem('gamma_access_token', 'e2e-access'); localStorage.setItem('gamma_refresh_token', 'e2e-refresh'); });
    await page.goto(`${base}/profile`);
    await page.getByRole('button', { name: 'تنظیم PIN', exact: true }).click();
    await checkSquares('new-pin');
    await checkSquares('confirm-pin');
    await page.locator('#new-pin').fill('۰۱۲۳۰۱'); await page.locator('#confirm-pin').fill('012301');
    await page.getByRole('button', { name: 'ذخیره PIN', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'PIN ذخیره شد.' }).waitFor();
    await page.getByRole('status').filter({ hasText: 'ثبت‌شده و فعال' }).waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem('gamma_access_token')), null);
    await page.close();
    page = await browser.newPage({ viewport: { width: 320, height: 844 } });
    page.setDefaultTimeout(15000);
    await page.route('https://api.gamma-tech.ir/**', handleApi);
    await page.goto(`${base}/login/pin`);
    await page.locator('#pin-mobile').fill('09120000000');
    await checkSquares('login-pin');
    const loginPin = page.locator('#login-pin');
    await loginPin.pressSequentially('012300');
    await loginPin.press('Backspace');
    assert.equal(await page.locator('.pin-cell[data-filled="true"]').count(), 5);
    await loginPin.press('1');
    assert.equal(await loginPin.inputValue(), '012301');
    await page.getByRole('button', { name: 'ورود', exact: true }).click();
    await page.waitForURL('**/home');
    await page.getByRole('button', { name: 'پروفایل', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'ثبت‌شده و فعال' }).waitFor();

    await page.getByRole('button', { name: 'خروج از حساب', exact: true }).click();
    await page.waitForURL('**/login');
    assert.equal(await page.evaluate(() => localStorage.getItem('gamma_pin_device_09120000000')), null);
    assert.equal(await page.locator('.field-hint[role=status]').count(), 0);
    await page.getByRole('button', { name: 'ورود با PIN', exact: true }).click();
    await page.waitForURL('**/login/pin');
    await page.getByRole('heading', { name: 'ورود با PIN', exact: true }).waitFor();
    await page.getByLabel('شماره موبایل', { exact: true }).fill('۰۹۱۲۰۰۰۰۰۰۰');
    await page.getByLabel('PIN شش‌رقمی', { exact: true }).fill('999999');
    await page.getByRole('button', { name: 'ورود', exact: true }).click();
    await page.getByRole('alert').waitFor();
    await page.locator('#login-pin').fill('۰۱۲۳۰۱');
    await page.getByRole('button', { name: 'ورود', exact: true }).click();
    await page.waitForURL('**/home');
    assert.equal(loginRequests, 3);
    await page.getByRole('button', { name: 'پروفایل', exact: true }).click();
    await page.getByRole('button', { name: 'تغییر یا غیرفعال‌کردن PIN' }).click();
    await checkSquares('current-pin');
    await page.locator('#current-pin').fill('012301'); await page.locator('#new-pin').fill('567856'); await page.locator('#confirm-pin').fill('567856');
    await page.getByRole('button', { name: 'ذخیره PIN', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'PIN ذخیره شد.' }).waitFor();
    await page.reload();
    await checkSquares('unlock-pin');
    await page.locator('#unlock-pin').fill('567856');
    await page.getByRole('button', { name: 'بازکردن قفل', exact: true }).click();
    await page.getByRole('button', { name: 'ریست PIN با پیامک', exact: true }).click();
    await page.waitForURL('**/login/pin');
    assert.equal(await page.locator('#pin-mobile').inputValue(), '09120000000');
    await page.getByRole('heading', { name: 'بازیابی PIN' }).waitFor();
    await page.getByRole('button', { name: 'دریافت کد بازیابی' }).click();
    await page.waitForURL('**/otp');
    const inputs = page.locator('.otp');
    if (await inputs.count()) {
      const count = await inputs.count();
      if (count === 1) await inputs.fill('12345');
      else for (let i=0;i<5;i++) await inputs.nth(i).fill('12345'[i]);
    } else await page.locator('input[autocomplete="one-time-code"]').fill('12345');
    await page.getByRole('button', { name: 'ورود به داشبورد', exact: true }).click();
    await page.waitForURL('**/profile');
    assert.equal(recovered, true);
    assert.equal(await page.evaluate(() => localStorage.getItem('gamma_pin_device_09120000000')), null);
    await page.getByRole('button', { name: 'خروج از حساب', exact: true }).click();
    for (const width of [320,390,1280]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      assert.equal(await page.locator('.auth-login-actions .link-btn').evaluate(el => getComputedStyle(el).fontSize), '15px');
    }
    await page.getByRole('button', { name: 'ورود با PIN', exact: true }).click();
    await page.locator('#pin-mobile').fill('09120000000'); await page.locator('#login-pin').fill('012301');
    await page.getByRole('button', { name: 'تبدیل PIN چهاررقمی به شش‌رقمی', exact: true }).click();
    await page.getByRole('button', { name: 'دریافت کد فعال‌سازی' }).click();
    await page.waitForURL('**/otp');
    const codes = page.locator('.otp');
    if (await codes.count()) {
      const count = await codes.count();
      if (count === 1) await codes.fill('12345');
      else for (let i=0;i<5;i++) await codes.nth(i).fill('12345'[i]);
    } else await page.locator('input[autocomplete="one-time-code"]').fill('12345');
    await page.getByRole('button', { name: 'ورود به داشبورد', exact: true }).click();
    await page.waitForURL('**/profile');
    await page.locator('#new-pin').fill('432143');
    await page.locator('#confirm-pin').fill('432143');
    await page.getByRole('button', { name: 'ذخیره PIN', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'PIN ذخیره شد.' }).waitFor();
    assert.equal(account.pin, '432143');
    await page.getByRole('button', { name: 'خروج از حساب', exact: true }).click();
    await page.getByRole('button', { name: 'ورود با PIN', exact: true }).click();
    await page.locator('#pin-mobile').fill('09120000000');
    await page.locator('#login-pin').fill('432143');
    await page.getByRole('button', { name: 'ورود', exact: true }).click();
    await page.waitForURL('**/home');
    console.log('PIN separate number/PIN page, server login after logout, change, reload, OTP recovery, fresh browser login and responsive layout passed');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
