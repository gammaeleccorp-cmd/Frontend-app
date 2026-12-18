const { chromium } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [], requests = [], rememberChoices = [];
    let loggedIn = false, management = false, full = true;
    let sessions = [{ id: 'one', label: 'Firefox', current: false }, { id: 'two', label: 'Chrome', current: false }, { id: 'three', label: 'Safari', current: false }];
    page.on('pageerror', err => errors.push(err.message));
    await page.route('https://api.gamma-tech.ir/**', async route => {
      const request = route.request(), url = new URL(request.url()), path = url.pathname;
      requests.push(path);
      assert(path.startsWith('/api/v1/vendor/'), 'Vendor flow must not call customer APIs or OTP');
      let status = 200, body = {};
      if (path.endsWith('/manage/login/')) { assert.equal('remember_me' in request.postDataJSON(), false); management = true; body = { management_only: true }; }
      else if (path.endsWith('/manage/logout/')) { management = false; status = 204; }
      else if (path.endsWith('/login/')) {
        const credentials = request.postDataJSON();
        assert.equal(credentials.code, 'ABBASI');
        assert.equal(typeof credentials.remember_me, 'boolean');
        rememberChoices.push(credentials.remember_me);
        if (credentials.password === 'wrong-password') { status = 401; body = { detail: 'کد یا رمز عبور نادرست است.' }; }
        else if (full) { status = 409; body = { code: 'SESSION_LIMIT', detail: 'سه جایگاه ورود پر است. از مدیریت نشست‌ها یکی را لغو کنید.' }; }
        else loggedIn = true;
      } else if (path.endsWith('/logout/')) { loggedIn = false; status = 204; }
      else if (request.method() === 'DELETE') {
        assert(loggedIn || management);
        sessions = sessions.filter(row => !path.endsWith(`/${row.id}/`)); full = false; status = 204;
      } else if (path.endsWith('/sessions/')) {
        if (loggedIn || (management && path.includes('/manage/'))) body = { results: sessions };
        else { status = 401; body = { detail: 'ورود لازم است.' }; }
      } else if (path.endsWith('/devices/')) {
        assert(loggedIn && !management);
        body = { count: 1, page: 1, page_size: 25, results: [{ device_code: 'NG-0004', first_name: '', last_name: '', mobile: '', activated: false, warranty_start_date: null, warranty_end_date: null }] };
        if (url.searchParams.get('search') === 'مشتری') body.results = [{ ...body.results[0], first_name: 'مشتری', last_name: 'آزمایشی', mobile: '09120000000', activated: true, warranty_start_date: '2026-12-18', warranty_end_date: '2028-02-18' }];
      } else throw Error('Unexpected request '+path);
      await route.fulfill({ status, contentType: 'application/json', body: status === 204 ? '' : JSON.stringify(body) });
    });
    await page.goto((process.env.E2E_BASE || 'http://127.0.0.1:5178') + '/login');
    await page.getByRole('link', { name: 'ورود نمایندگان', exact: true }).click();
    await page.locator('#vendor-code').waitFor();
    assert.equal(await page.getByRole('checkbox', { name: 'من را به خاطر بسپار' }).isChecked(), false);
    assert.equal(await page.getByRole('button', { name: 'خروج از دستگاه‌های دیگر', exact: true }).count(), 0);
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      const card = await page.locator('.auth-card').boundingBox();
      assert(card && card.width <= 420 && Math.abs(card.x + card.width / 2 - width / 2) < 2);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.equal(await page.locator('.vendor-table').count(), 0);
      if (process.env.VENDOR_PREVIEW_DIR) await page.screenshot({path: `${process.env.VENDOR_PREVIEW_DIR}/vendor-login-${width}.png`, fullPage: true});
    }
    await page.locator('#vendor-code').fill('ABBASI');
    await page.locator('#vendor-password').fill('wrong-password');
    await page.getByRole('button', { name: 'ورود نمایندگان', exact: true }).click();
    await page.getByRole('alert').filter({ hasText: 'کد یا رمز عبور نادرست' }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'خروج از دستگاه‌های دیگر', exact: true }).count(), 0);
    await page.locator('#vendor-password').fill('password-for-test');
    await page.getByRole('button', { name: 'ورود نمایندگان', exact: true }).click();
    await page.getByRole('alert').filter({ hasText: 'سه مرورگر' }).waitFor();
    await page.getByRole('checkbox', { name: 'من را به خاطر بسپار' }).check();
    await page.getByRole('button', { name: 'خروج از دستگاه‌های دیگر' }).click();
    await page.getByRole('heading', { name: 'دستگاه‌های واردشده' }).waitFor();
    assert.equal(await page.locator('table').count(), 0);
    assert(!requests.some(path => path.endsWith('/devices/')));
    await page.getByRole('button', { name: 'خروج از دستگاه', exact: true }).first().click();
    await page.getByRole('button', { name: 'بازگشت به ورود' }).click();
    assert.equal(await page.getByRole('checkbox', { name: 'من را به خاطر بسپار' }).isChecked(), true);
    await page.locator('#vendor-password').fill('password-for-test');
    await page.getByRole('button', { name: 'ورود نمایندگان', exact: true }).click();
    await page.getByRole('cell', { name: 'فعال نشده', exact: true }).waitFor();
    assert.equal(await page.locator('.vendor-sessions').getAttribute('open'), null);
    await page.locator('.vendor-sessions summary').click();
    await page.getByRole('button', { name: 'خروج از دستگاه', exact: true }).first().waitFor();
    await page.locator('.vendor-sessions summary').click();
    await page.locator('#vendor-search').fill('مشتری');
    await page.getByRole('button', { name: 'جست‌وجو', exact: true }).click();
    await page.getByRole('cell', { name: 'مشتری آزمایشی' }).waitFor();
    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    assert.equal(await page.evaluate(() => localStorage.getItem('gamma_access_token')), null);
    await page.getByRole('button', { name: 'خروج', exact: true }).click();
    await page.locator('#vendor-password').waitFor();
    assert.equal(await page.locator('table').count(), 0);
    assert.equal(await page.getByRole('checkbox', { name: 'من را به خاطر بسپار' }).isChecked(), false);
    await page.locator('#vendor-password').fill('password-for-test');
    await page.getByRole('button', { name: 'ورود نمایندگان', exact: true }).click();
    await page.getByRole('cell', { name: 'فعال نشده', exact: true }).waitFor();
    assert.deepEqual(rememberChoices, [false, false, true, false]);
    assert.deepEqual(errors, []);
    console.log('Vendor login, fourth-slot recovery, isolation, search, RTL mobile table and logout passed');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
