const { chromium } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    const errors = [], requests = [], unexpected = [];
    let responseMode = 'success';
    let releaseResponse;
    const destination = [35.71657, 51.38528];
    const stamp = '2026-12-14T09:00:00Z';
    const payload = origin => ({ origin, destination, coordinates: [origin, [35.72, 51.39], destination],
      distance_m: 1500, duration_s: 301, destination_recorded_at: stamp });
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      localStorage.setItem('gamma_access_token', 'isolated-test-token');
      localStorage.setItem('gamma_product', 'NEGAHBAN');
      window.__gpsMode = 'success';
      window.__gpsCalls = [];
      Object.defineProperty(navigator, 'geolocation', { configurable: true, value: {
        getCurrentPosition(success, failure) {
          if (window.__gpsMode === 'denied') failure({ code: 1 });
          else if (window.__gpsMode === 'delayed') window.__gpsCalls.push(success);
          else success({ coords: { latitude: 35.74, longitude: 51.42 } });
        },
      } });
    });
    const tile = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=', 'base64');
    await page.route(/https:\/\/(.*\.)?tile\.openstreetmap\.org\//, route => route.fulfill({ contentType: 'image/png', body: tile }));
    await page.route('https://api.gamma-tech.ir/**', async route => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      let data;
      if (path.endsWith('/directions/')) {
        assert.equal(path, '/api/v1/devices/NG-0001/directions/');
        assert.equal(request.method(), 'POST');
        assert.equal(request.headers().authorization, 'Bearer isolated-test-token');
        const body = request.postDataJSON();
        assert.deepEqual(Object.keys(body), ['origin']);
        assert.equal(body.origin.length, 2);
        assert.ok(body.origin.every(Number.isFinite));
        requests.push(body);
        const mode = responseMode;
        if (mode === 'deferred') await new Promise(resolve => { releaseResponse = resolve; });
        if (mode === 'throttle') return route.fulfill({ status: 429, json: { detail: 'Too many requests' } });
        if (mode === 'unavailable') return route.fulfill({ status: 503, json: { detail: 'Unavailable' } });
        data = mode === 'malformed' ? { ...payload(body.origin), coordinates: [[999, 51]] } : payload(body.origin);
      } else if (path.endsWith('/vehicles/')) data = [];
      else if (path.endsWith('/devices/')) data = [{ device_code: 'NG-0001', product_type: 'NEGAHBAN' }];
      else if (path.endsWith('/otp/me/')) data = { first_name: 'آزمایش', preferred_product: 'NEGAHBAN' };
      else if (path.endsWith('/notifications/')) data = { items: [], unread_count: 0 };
      else if (path.endsWith('/latest/')) data = null;
      else if (path.endsWith('/history/')) data = [
        { id: 2, latitude: destination[0], longitude: destination[1], recorded_at: stamp, speed: 0 },
        { id: 1, latitude: 35.70857, longitude: 51.37728, recorded_at: '2026-12-14T08:00:00Z', speed: 12 },
      ];
      else if (path.endsWith('/geofence/')) {
        assert.equal(request.method(), 'GET', 'origin selection must never write a geofence');
        data = { configured: false, supports_polygon: true, position: 'UNKNOWN' };
      } else { unexpected.push(path); return route.abort(); }
      await route.fulfill({ json: data });
    });
    const base = process.env.E2E_BASE || 'http://127.0.0.1:5178';
    await page.goto(`${base}/routes`);
    const locate = page.getByRole('button', { name: 'مسیریابی با نشان', exact: true });
    const manual = page.getByRole('button', { name: 'انتخاب مبدأ روی نقشه', exact: true });
    const summary = page.locator('.directions-summary');
    const line = page.locator('.vehicle-directions-line');
    await locate.waitFor();
    assert.equal(requests.length, 0, 'loading the page makes no paid routing request');
    const originalPoints = await page.locator('.route-recorded-point').count();
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await locate.click();
      await summary.waitFor();
      assert.deepEqual(requests.at(-1), { origin: [35.74, 51.42] });
      assert.equal(new URL(page.url()).pathname, '/routes');
      assert.equal(await line.count(), 1);
      assert.match(await summary.innerText(), /۱٫۵ کیلومتر/);
      assert.match(await summary.innerText(), /۶ دقیقه/);
      assert.equal(await summary.locator('time').getAttribute('datetime'), stamp);
      assert.equal(await page.locator('.route-recorded-point').count(), originalPoints);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      const before = requests.length;
      await page.getByRole('button', { name: 'محاسبهٔ مجدد مسیر', exact: true }).click();
      await page.waitForFunction(() => !!document.querySelector('.directions-summary'));
      assert.equal(requests.length, before + 1);
      await page.getByRole('button', { name: 'بستن مسیر', exact: true }).click();
      assert.equal(await line.count(), 0);
    }
    // Permission denial offers an in-map origin; it never submits a missing origin.
    await page.evaluate(() => { window.__gpsMode = 'denied'; });
    const beforeDenied = requests.length;
    await locate.click();
    await page.getByRole('alert').filter({ hasText: 'موقعیت گوشی دریافت نشد' }).waitFor();
    assert.equal(requests.length, beforeDenied);
    await page.getByRole('button', { name: 'ابزارهای GEO' }).click();
    await page.getByText('۰ از ۶ نقطه', { exact: true }).waitFor();
    await manual.click();
    assert.equal(await page.getByRole('button', { name: 'ابزارهای GEO' }).isDisabled(), true);
    const map = page.locator('.full-map .leaflet-container');
    await map.click({ position: { x: 70, y: 80 } });
    await summary.waitFor();
    assert.equal(await page.locator('.geo-summary').innerText(), '۰ از ۶ نقطه');
    const manualOrigin = requests.at(-1).origin;
    await page.getByRole('button', { name: 'محاسبهٔ مجدد مسیر', exact: true }).click();
    await summary.waitFor();
    assert.deepEqual(requests.at(-1).origin, manualOrigin, 'manual recalculation preserves the chosen origin');
    await page.getByRole('button', { name: 'بستن مسیر', exact: true }).click();
    await page.getByRole('button', { name: 'ابزارهای GEO' }).click();

    await page.evaluate(() => { window.__gpsMode = 'success'; });
    for (const [mode, message] of [
      ['throttle', 'تعداد درخواست‌های مسیریابی زیاد است'], ['unavailable', 'سرویس مسیریابی فعلاً در دسترس نیست'],
      ['malformed', 'پاسخ مسیریابی معتبر نیست'],
    ]) {
      responseMode = mode;
      const count = requests.length;
      await locate.click();
      await page.getByRole('alert').filter({ hasText: message }).waitFor();
      assert.equal(requests.length, count + 1, 'provider errors do not trigger retry loops');
      assert.equal(await line.count(), 0);
    }
    responseMode = 'success';
    // A GPS callback arriving after cancellation cannot submit a routing request.
    await page.evaluate(() => { window.__gpsMode = 'delayed'; });
    const beforeCancel = requests.length;
    await locate.click();
    await page.getByRole('button', { name: 'انصراف', exact: true }).click();
    await page.evaluate(() => window.__gpsCalls.shift()({ coords: { latitude: 35, longitude: 51 } }));
    assert.equal(requests.length, beforeCancel);
    // A cancelled provider response cannot restore the cleared route.
    await page.evaluate(() => { window.__gpsMode = 'success'; });
    responseMode = 'deferred';
    await locate.click();
    await page.waitForFunction(() => document.querySelector('.vehicle-directions')?.getAttribute('aria-busy') === 'true');
    for (let attempt = 0; !releaseResponse && attempt < 50; attempt++) await new Promise(resolve => setTimeout(resolve, 20));
    assert.ok(releaseResponse);
    await page.getByRole('button', { name: 'انصراف', exact: true }).click();
    const finished = new Promise(resolve => page.once('requestfinished', resolve));
    releaseResponse();
    await Promise.race([finished, new Promise(resolve => setTimeout(resolve, 200))]);
    assert.equal(await line.count(), 0);
    assert.equal(await summary.count(), 0);
    assert.deepEqual(errors, []);
    assert.deepEqual(unexpected, []);
    console.log('PASS: in-map routing 320/390/1280, authenticated requests, route/ETA, original history, GPS denial/manual origin, GEO isolation, recalculation, errors, cancelled GPS and cancelled responses');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
