import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeDirections, directionError, routeDistance, routeDuration } from '../src/utils/directions.mjs';

const route = { coordinates: [[35.7, 51.4], [35.8, 51.5]], origin: [35.7, 51.4], destination: [35.8, 51.5],
  distance_m: 1234, duration_s: 123, destination_recorded_at: '2026-12-14T10:00:00Z' };

test('routing accepts decoded Leaflet coordinates and retains destination timestamp', () => {
  assert.deepEqual(normalizeDirections(route), route);
  assert.equal(normalizeDirections({ ...route, provider_secret: 'discard' }).provider_secret, undefined);
});

test('malformed provider data cannot produce a misleading route or ETA', () => {
  for (const change of [
    { coordinates: [] }, { coordinates: [[35, 51]] }, { coordinates: [[91, 51], [35, 51]] },
    { coordinates: [[35, 181], [35, 51]] }, { coordinates: [['35', 51], [35, 51]] },
    { coordinates: [[35, null], [35, 51]] }, { coordinates: [[35, NaN], [35, 51]] },
    { origin: [200, 51] }, { destination: null }, { distance_m: -1 }, { distance_m: '123' },
    { duration_s: Infinity }, { duration_s: null }, { destination_recorded_at: 'bad-date' },
  ]) assert.throws(() => normalizeDirections({ ...route, ...change }), /پاسخ مسیریابی معتبر نیست/);
  assert.throws(() => normalizeDirections(null));
});

test('ETA rounds up and distance units change at one kilometre', () => {
  assert.equal(routeDistance(999), '۹۹۹ متر');
  assert.equal(routeDistance(1000), '۱ کیلومتر');
  assert.equal(routeDistance(1500), '۱٫۵ کیلومتر');
  assert.equal(routeDuration(0), '۱ دقیقه');
  assert.equal(routeDuration(60), '۱ دقیقه');
  assert.equal(routeDuration(61), '۲ دقیقه');
  assert.equal(routeDuration(3600), '۱ ساعت');
  assert.equal(routeDuration(3601), '۱ ساعت و ۱ دقیقه');
});

test('upstream failures are explained without exposing upstream details', () => {
  assert.match(directionError({ status: 429, message: 'private upstream error' }), /کمی بعد/);
  for (const status of [502, 503, 504]) assert.match(directionError({ status, message: 'private upstream error' }), /فعلاً در دسترس نیست/);
  assert.match(directionError({ status: 403 }), /اجازه/);
  assert.match(directionError({ name: 'TimeoutError' }), /بیش از حد/);
});
