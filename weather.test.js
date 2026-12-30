import assert from 'node:assert/strict';
import test from 'node:test';
import { skyAt } from './weather.js';

test('city time controls the daylight cycle across midnight', () => {
  assert.equal(skyAt(0, 817).daylight, 0);
  assert.ok(skyAt(370, 817).daylight > 0 && skyAt(370, 817).daylight < 1);
  assert.equal(skyAt(720, 817).daylight, 1);
  assert.equal(skyAt(1250, 817).daylight, 0);
  assert.equal(skyAt(2160, 817).daylight, 1);
});

test('the saved seed gives repeatable forecasts and gradual changes', () => {
  const seed = 329;
  const forecast = Array.from({ length: 145 }, (_, index) => skyAt(index * 10, seed));
  assert.deepEqual(forecast, Array.from({ length: 145 }, (_, index) => skyAt(index * 10, seed)));
  assert.deepEqual(new Set(forecast.map(weather => weather.label)), new Set(['Cerah', 'Mendung', 'Hujan']));
  assert.notDeepEqual(forecast, Array.from({ length: 145 }, (_, index) => skyAt(index * 10, 11)));
  assert.ok(Math.abs(skyAt(419.99, seed).rain - skyAt(420.01, seed).rain) < .001);
  assert.ok(forecast.some(weather => weather.rain === 0 && weather.wet > 0));
});
