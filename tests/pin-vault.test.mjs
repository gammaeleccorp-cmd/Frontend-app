import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as vault from '../src/services/pinVault.mjs';

const values = new Map();
globalThis.localStorage = {
  getItem: (key) => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, String(value)),
  removeItem: (key) => values.delete(key),
};

test('PIN encrypts the saved session, survives lock, rotates, limits attempts and recovers with OTP', async () => {
  await vault.saveSessionTokens({ access: 'first-access', refresh: 'first-refresh' });
  await assert.rejects(vault.setPin('123'), /شش/);
  await vault.setPin('۱۲۳۴۱۲');
  assert.equal(localStorage.getItem('gamma_access_token'), null);
  assert.equal(localStorage.getItem('gamma_refresh_token'), null);
  assert.ok(!localStorage.getItem('gamma_pin_v2').includes('first-access'));
  assert.equal(vault.readSessionTokens().access, 'first-access');
  await vault.saveSessionTokens({ access: 'rotated-access' });
  vault.lockPin();
  assert.equal(vault.isPinLocked(), true);
  assert.deepEqual(vault.readSessionTokens(), {});
  await assert.rejects(vault.saveSessionTokens({ access: 'bad' }));
  await assert.rejects(vault.unlockPin('999999'), /اشتباه/);
  await vault.unlockPin('١٢٣٤١٢');
  assert.deepEqual(vault.readSessionTokens(), { access: 'rotated-access', refresh: 'first-refresh' });
  await vault.setPin('567856');
  vault.lockPin();
  await assert.rejects(vault.unlockPin('123412'));
  await vault.unlockPin('567856');
  vault.disablePin();
  assert.equal(vault.hasPin(), false);
  assert.equal(localStorage.getItem('gamma_access_token'), 'rotated-access');
  await vault.setPin('123412');
  vault.lockPin();
  for (let i = 0; i < 5; i++) await assert.rejects(vault.unlockPin('999999'));
  await assert.rejects(vault.unlockPin('123412'), /پیامکی/);
  vault.clearSessionTokens();
  await vault.saveSessionTokens({ access: 'otp-access', refresh: 'otp-refresh' });
  assert.equal(vault.hasPin(), false);
  assert.equal(vault.readSessionTokens().access, 'otp-access');
  await vault.setPin('123412');
  vault.lockPin();
  const pending = vault.unlockPin('123412');
  vault.clearSessionTokens();
  await assert.rejects(pending);
  assert.deepEqual(vault.readSessionTokens(), { access: null, refresh: null });
});
