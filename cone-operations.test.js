import assert from 'node:assert/strict';
import test from 'node:test';
import { barrier,fleet } from './mission.js';
import { roadById,roadPose } from './corridor.js';
import { dropPath,freeRoad,guideContact,localPoint,pushTarget } from './cone-operations.js';

const pickup=fleet.pickup;
const driver=roadPose(roadById['loop-9'],46,-2.2);
const position=(p,forward,lateral)=>localPoint(p,forward,lateral);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

test('automatic deployment follows the rear chute and keeps the barriers close', () => {
  const {start,end}=dropPath(driver,pickup);
  assert.ok(distance(start,end)>1.5);
  assert.ok(freeRoad(end,[]));
  const advance=d=>({...driver,...position(driver,d,0)});
  assert.equal(freeRoad(dropPath(advance(1),pickup).end,[end]),null);
  assert.ok(freeRoad(dropPath(advance(barrier.spacing),pickup).end,[end]));
});

test('front-right guide pushes only while advancing and mirrors with vehicle heading', () => {
  const left=position(driver,2.6,-pickup.channel);
  const right=position(driver,2.6,pickup.channel);
  assert.equal(guideContact(driver,.2,pickup,'move',[left,right]),right);
  assert.equal(guideContact(driver,-.2,pickup,'move',[right]),null);
  const center=roadPose(roadById['loop-9'],50);
  const forward=pushTarget(center,{...driver,yaw:center.yaw},[]);
  const reverse=pushTarget(center,{...driver,yaw:center.yaw+Math.PI},[]);
  assert.ok(Math.abs(distance(center,forward)-3.26)<.05);
  assert.ok(Math.abs(distance(forward,reverse)-6.52)<.1);
});

test('the rear pickup catches the nearest barrier first on the same level', () => {
  const near=position(driver,-2.5,pickup.channel);
  const far=position(driver,-2.8,pickup.channel);
  const lower={...near,y:near.y-3};
  assert.equal(guideContact(driver,-.3,pickup,'take',[far,lower,near]),near);
  assert.equal(guideContact(driver,.3,pickup,'take',[near]),null);
});
