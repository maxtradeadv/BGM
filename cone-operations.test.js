import assert from 'node:assert/strict';
import test from 'node:test';
import { freeRoad, guideContact, localPoint, slidePath } from './cone-operations.js';
import { fleet } from './mission.js';

const pickup = fleet.pickup;
const driver = { x: 87, z: -3.7, yaw: 0 };

test('the chute lands behind the vehicle on the selected side and follows its heading', () => {
  const { end } = slidePath(driver, pickup, 1);
  assert.deepEqual(end, { x: 83.5, z: 0 });
  assert.ok(freeRoad(end, []));
  assert.equal(freeRoad(end, [end]), false);
  assert.equal(freeRoad(slidePath(driver, pickup, -1).end, []), false);
  const turned = slidePath({ ...driver, yaw: Math.PI }, pickup, 1).end;
  assert.ok(turned.x > driver.x && turned.z < driver.z);
});

test('the front guide contacts cones only while advancing on the selected side', () => {
  const left = localPoint(driver, 2.6, -pickup.channel);
  const right = localPoint(driver, 2.6, pickup.channel);
  assert.equal(guideContact(driver, .2, pickup, 1, 'move', [left, right]), right);
  assert.equal(guideContact(driver, -.2, pickup, 1, 'move', [right]), null);
});

test('the rear pickup catches the nearest cone first while reversing', () => {
  const near = localPoint(driver, -2.5, pickup.channel);
  const far = localPoint(driver, -2.8, pickup.channel);
  assert.equal(guideContact(driver, -.3, pickup, 1, 'take', [far, near]), near);
  assert.equal(guideContact(driver, .3, pickup, 1, 'take', [near]), null);
});
