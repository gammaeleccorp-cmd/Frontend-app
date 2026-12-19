import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

test('legacy local PIN migrates only its verified account; save must be confirmed by server', async () => {
  const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
  const originalStorage = globalThis.localStorage;
  const originalFetch = globalThis.fetch;
  const values = new Map();
  globalThis.localStorage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), removeItem: key => values.delete(key) };
  try {
    const api = await server.ssrLoadModule('/src/api/pinApi.js');
    const client = await server.ssrLoadModule('/src/api/client.js');
    const vault = await server.ssrLoadModule('/src/services/pinVault.mjs');
    await client.setTokens({ access: 'legacy-access', refresh: 'legacy-refresh' });
    await vault.setPin('0123'); vault.lockPin();
    let configured = false;
    let confirmed = true;
    let logins = 0;
    globalThis.fetch = async (url, options) => {
      const body = options.body ? JSON.parse(options.body) : {};
      if (url.endsWith('/me/')) return Response.json({ mobile: '09120000000' });
      if (url.endsWith('/pin/device/')) {
        if (options.method === 'PUT') {
          configured = true;
          assert.equal(body.pin, '0123');
          return Response.json({ device_id: 'device-1', device_secret: 'x'.repeat(43) });
        }
        assert.equal(body.device_id, 'device-1');
        return Response.json({ enabled: confirmed, state: confirmed ? 'active' : 'missing', mobile: '09120000000' });
      }
      if (url.endsWith('/pin/login/')) {
        assert.ok(configured);
        assert.equal(body.mobile, '09120000000');
        assert.equal(body.pin, '0123');
        logins++;
        return Response.json({ access: 'new-access', refresh: 'new-refresh' });
      }
      throw new Error('Unexpected request');
    };
    await assert.rejects(api.loginWithDevicePin('09121111111', '0123'), /یکسان نیست/);
    assert.equal(configured, false);
    assert.equal(vault.isPinLocked(), true);
    await api.loginWithDevicePin('۰۹۱۲۰۰۰۰۰۰۰', '0123');
    assert.equal(logins, 1);
    assert.equal(vault.readSessionTokens().access, 'new-access');
    assert.ok(api.rememberedPinDevice('+98 912 000 0000'));
    client.clearTokens();
    assert.ok(api.rememberedPinDevice('09120000000'), 'account logout preserves the registered browser');
    await client.setTokens({ access: 'otp-access', refresh: 'otp-refresh' });
    confirmed = false;
    await assert.rejects(api.configureDevicePin('09120000000', '0123'), /تأیید نشد/);
  } finally {
    globalThis.localStorage = originalStorage; globalThis.fetch = originalFetch;
    await server.close();
  }
});
