import assert from 'node:assert/strict';
import test from 'node:test';
import { clock, initialTraffic, stepTraffic } from './mission.js';

function run(state, steps, cones = []) {
  for (let i = 0; i < steps; i++) stepTraffic(state, .05, cones);
  return state;
}

test('the rush profile changes with the city clock while cars drive at normal speed', () => {
  const state = run(initialTraffic(), 800);
  assert.equal(clock(state), 456);
  assert.ok(state.cars.length > 0);
  assert.ok(state.cars.every(car => car.speed <= 13));
  assert.equal(state.id, state.passed + state.cars.length + state.wait.flat().length);
});

test('dividing the merge can save time, while blocking a through lane worsens delay', () => {
  const reference = run(initialTraffic(), 5000);
  const guided = run(initialTraffic(), 5000, [90, 95, 100].map(x => ({ x, z: 0 })));
  const obstructed = run(initialTraffic(), 5000, [{ x: 111, z: -2.2 }]);
  assert.equal(reference.id, guided.id);
  assert.ok(guided.delay < reference.delay);
  assert.ok(guided.passed > reference.passed);
  assert.ok(obstructed.delay > reference.delay);
  assert.ok(obstructed.wait[0].length > reference.wait[0].length);
});

test('a serialized session continues with the same traffic and arrival schedule', () => {
  const original = run(initialTraffic(), 1000);
  const restored = JSON.parse(JSON.stringify(original));
  assert.deepEqual(run(restored, 1000), run(original, 1000));
});
