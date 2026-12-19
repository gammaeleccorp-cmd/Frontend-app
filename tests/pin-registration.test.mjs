import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

test('account PIN needs no browser credential and save requires matching server confirmation', async () => {
  const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
  const originalStorage = globalThis.localStorage;
  const originalFetch = globalThis.fetch;
  const values = new Map();
  globalThis.localStorage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => {
    assert.ok(!['gamma_access_token', 'gamma_refresh_token'].includes(key));
    values.set(key, String(value));
  }, removeItem: key => values.delete(key) };
  try {
    const api = await server.ssrLoadModule('/src/api/pinApi.js');
    let confirmed = false;
    globalThis.fetch = async (url, options) => {
      if (url.endsWith('/pin/account/')) {
        if (options.method === 'PUT') {
          assert.deepEqual(JSON.parse(options.body), { pin: '012345' });
          return Response.json({ enabled: true });
        }
        return Response.json({ enabled: confirmed, mobile: '09120000000' });
      }
      assert.ok(url.endsWith('/pin/login/'));
      assert.deepEqual(JSON.parse(options.body), { pin: '012345', mobile: '09120000000' });
      return Response.json({ access: 'new-access', refresh: 'new-refresh' });
    };
    await api.loginWithPin('+98 912 000 0000', '۰۱۲۳۴۵');
    assert.ok(values.has('gamma_pin_v2'));
    assert.equal(values.has('gamma_pin_device_09120000000'), false);
    await assert.rejects(api.configurePin('09120000000', '012345'), /تأیید نشد/);
    confirmed = true;
    await api.configurePin('09120000000', '012345');
    await assert.rejects(api.pinStatus('09121111111'), /شماره/);
  } finally {
    globalThis.localStorage = originalStorage; globalThis.fetch = originalFetch;
    await server.close();
  }
});
