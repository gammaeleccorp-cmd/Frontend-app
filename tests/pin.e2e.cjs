const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.setDefaultTimeout(15000);
    let device = null;
    let loginRequests = 0;
    let recovered = false;
    await page.route('https://api.gamma-tech.ir/**', async route => {
      const path = new URL(route.request().url()).pathname;
      const method = route.request().method();
      const body = method === 'POST' || method === 'PUT' || method === 'DELETE' ? route.request().postDataJSON() : {};
      let value = [];
      let status = 200;
      if (path.endsWith('/pin/device/')) {
        if (method === 'PUT') {
          device = { pin: body.pin, device_id: 'cd4d9361-3f9f-4203-8f2d-c883c2ad2539', device_secret: 'x'.repeat(43) };
          value = { device_id: device.device_id, device_secret: device.device_secret };
        } else if (method === 'POST') {
          value = { enabled: Boolean(device && body.device_id === device.device_id && body.device_secret === device.device_secret), state: device ? 'active' : 'missing', mobile: '09120000000' };
        } else { device = null; status = 204; }
      } else if (path.endsWith('/pin/login/')) {
        loginRequests++;
        assert.equal(body.mobile, '09120000000');
        if (!device || body.pin !== device.pin || body.device_secret !== device.device_secret) { status = 401; value = { detail: 'شماره یا PIN معتبر نیست.' }; }
        else value = { access: 'pin-access', refresh: 'pin-refresh' };
      } else if (path.endsWith('/verify/')) {
        assert.equal(body.reset_pin, recovered ? undefined : true);
        assert.equal(body.code, '12345');
        if (body.reset_pin) { recovered = true; device = null; }
        value = { access: 'otp-access', refresh: 'otp-refresh' };
      } else if (path.endsWith('/request/')) { status = 201; value = { detail: 'OTP sent' }; }
      else if (path.endsWith('/logout/')) { status = 200; value = { detail: 'Logged out' }; }
      else if (path.endsWith('/me/')) value = { first_name: 'پوریا', last_name: 'آزمایش', mobile: '09120000000', preferred_product: 'NEGAHBAN' };
      await route.fulfill({ status, contentType: 'application/json', ...(status === 204 ? {} : { body: JSON.stringify(value) }) });
    });
    const base = process.env.E2E_BASE || 'http://127.0.0.1:5178';
    await page.goto(base);
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem('gamma_access_token', 'e2e-access'); localStorage.setItem('gamma_refresh_token', 'e2e-refresh'); });
    await page.goto(`${base}/profile`);
    await page.getByRole('button', { name: 'تنظیم PIN', exact: true }).click();
    await page.locator('#new-pin').fill('۰۱۲۳'); await page.locator('#confirm-pin').fill('0123');
    await page.getByRole('button', { name: 'ذخیره PIN', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'PIN ذخیره شد.' }).waitFor();
    await page.getByRole('status').filter({ hasText: 'ثبت‌شده و فعال' }).waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem('gamma_access_token')), null);
    // Reproduce the old local-only PIN state without a remembered-device record.
    await page.evaluate(() => localStorage.removeItem('gamma_pin_device_09120000000'));
    await page.reload();
    await page.locator('#unlock-pin').fill('0123');
    await page.getByRole('button', { name: 'بازکردن قفل', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'وضعیت ورود با PIN: ثبت نشده' }).waitFor();
    await page.getByText('PIN قبلی فقط قفل برنامه است و هنوز برای ورود ثبت نشده.', { exact: false }).waitFor();
    await page.goto(`${base}/login/pin`);
    await page.locator('#pin-mobile').fill('09120000000');
    await page.locator('#login-pin').fill('0123');
    await page.getByRole('button', { name: 'ورود', exact: true }).click();
    await page.waitForURL('**/home');
    await page.getByRole('button', { name: 'پروفایل', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'ثبت‌شده و فعال' }).waitFor();

    await page.getByRole('button', { name: 'خروج از حساب', exact: true }).click();
    await page.waitForURL('**/login');
    assert.ok(await page.evaluate(() => localStorage.getItem('gamma_pin_device_09120000000')));
    assert.equal(await page.locator('.field-hint[role=status]').count(), 0);
    await page.getByRole('button', { name: 'ورود با PIN', exact: true }).click();
    await page.waitForURL('**/login/pin');
    await page.getByRole('heading', { name: 'ورود با PIN', exact: true }).waitFor();
    await page.getByLabel('شماره موبایل', { exact: true }).fill('۰۹۱۲۰۰۰۰۰۰۰');
    await page.getByLabel('PIN چهاررقمی', { exact: true }).fill('9999');
    await page.getByRole('button', { name: 'ورود', exact: true }).click();
    await page.getByRole('alert').waitFor();
    await page.locator('#login-pin').fill('۰۱۲۳');
    await page.getByRole('button', { name: 'ورود', exact: true }).click();
    await page.waitForURL('**/home');
    assert.equal(loginRequests, 3);
    await page.getByRole('button', { name: 'پروفایل', exact: true }).click();
    await page.getByRole('button', { name: 'تغییر یا غیرفعال‌کردن PIN' }).click();
    await page.locator('#current-pin').fill('0123'); await page.locator('#new-pin').fill('5678'); await page.locator('#confirm-pin').fill('5678');
    await page.getByRole('button', { name: 'ذخیره PIN', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'PIN ذخیره شد.' }).waitFor();
    await page.reload();
    await page.locator('#unlock-pin').fill('5678');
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
    await page.locator('#pin-mobile').fill('09120000000'); await page.locator('#login-pin').fill('0123');
    await page.getByRole('button', { name: 'ورود', exact: true }).click();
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
    await page.locator('#new-pin').fill('4321');
    await page.locator('#confirm-pin').fill('4321');
    await page.getByRole('button', { name: 'ذخیره PIN', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'PIN ذخیره شد.' }).waitFor();
    assert.equal(device.pin, '4321');
    await page.getByRole('button', { name: 'خروج از حساب', exact: true }).click();
    await page.getByRole('button', { name: 'ورود با PIN', exact: true }).click();
    await page.locator('#pin-mobile').fill('09120000000');
    await page.locator('#login-pin').fill('4321');
    await page.getByRole('button', { name: 'ورود', exact: true }).click();
    await page.waitForURL('**/home');
    console.log('PIN separate number/PIN page, server login after logout, change, reload, OTP recovery, new device guidance and responsive layout passed');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
