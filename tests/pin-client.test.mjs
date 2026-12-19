import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

test('API refresh persists rotated tokens in PIN vault and lock blocks requests without logging out', async () => {
  const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
  const originalStorage = globalThis.localStorage;
  const originalFetch = globalThis.fetch;
  const values = new Map();
  globalThis.localStorage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), removeItem: key => values.delete(key) };
  try {
    const client = await server.ssrLoadModule('/src/api/client.js');
    const vault = await server.ssrLoadModule('/src/services/pinVault.mjs');
    await client.setTokens({ access: 'old', refresh: 'refresh-old' });
    await vault.setPin('123412');
    let requests = 0;
    globalThis.fetch = async (url, options) => {
      requests++;
      if (url.endsWith('/refresh/')) return Response.json({ access: 'new', refresh: 'refresh-new' });
      if (options.headers.Authorization === 'Bearer old') return Response.json({}, { status: 401 });
      assert.equal(options.headers.Authorization, 'Bearer new');
      return Response.json({ ok: true });
    };
    assert.deepEqual(await client.apiRequest('/example'), { ok: true });
    assert.equal(requests, 3);
    vault.lockPin();
    await assert.rejects(client.apiRequest('/example'), error => error.status === 423);
    assert.equal(requests, 3);
    assert.equal(vault.hasPin(), true);
    await vault.unlockPin('123412');
    assert.deepEqual(vault.readSessionTokens(), { access: 'new', refresh: 'refresh-new' });
    assert.equal(localStorage.getItem('gamma_access_token'), null);
    client.clearTokens();
    assert.equal(vault.hasPin(), false);
  } finally {
    globalThis.localStorage = originalStorage;
    globalThis.fetch = originalFetch;
    await server.close();
  }
});
