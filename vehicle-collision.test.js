import assert from 'node:assert/strict';
import test from 'node:test';
import { mixVehiclePose, vehicleBodies, vehicleMotionFraction, vehiclesOverlap } from './vehicle-collision.js';

const pickup={front:2.24,rear:2.24,width:1.87};
const bike={front:1.1,rear:1.04,width:.74};
const articulated={front:2.73,rear:2.5,width:2.49,trailer:true};
const pose=(x,z=0,yaw=0,y=0)=>({x,y,z,yaw});

test('a swept body stops at a bumper and can pass in the adjacent lane',()=>{
  const obstacles=vehicleBodies(pose(9),pickup);
  const start=pose(0),end=pose(20);
  const fraction=vehicleMotionFraction(start,end,pickup,obstacles);
  const stopped=mixVehiclePose(start,end,fraction);
  assert.ok(Math.abs(stopped.x-4.52)<.025);
  assert.ok(!vehiclesOverlap(vehicleBodies(stopped,pickup),obstacles));
  assert.equal(vehicleMotionFraction(pose(0,3.2),pose(20,3.2),pickup,obstacles),1);
  assert.equal(vehicleMotionFraction(pose(0),pose(20),pickup,vehicleBodies(pose(9,0,0,5),pickup)),1);
});

test('the side of a turned trailer blocks vehicles at a junction',()=>{
  const obstacles=vehicleBodies(pose(10),articulated,-Math.PI/2);
  const fraction=vehicleMotionFraction(pose(-3,-7),pose(15,-7),bike,obstacles);
  assert.ok(fraction>0 && fraction<1);
  assert.ok(!vehiclesOverlap(vehicleBodies(mixVehiclePose(pose(-3,-7),pose(15,-7),fraction),bike),obstacles));
});

test('a pickup cannot steer into the side of a parallel trailer',()=>{
  const obstacles=vehicleBodies(pose(10),articulated);
  const from=pose(2,2.8),to=pose(3.5,1.7,-.3);
  const fraction=vehicleMotionFraction(from,to,pickup,obstacles);
  assert.ok(fraction>0 && fraction<1);
  assert.ok(!vehiclesOverlap(vehicleBodies(mixVehiclePose(from,to,fraction),pickup),obstacles));
  assert.equal(vehicleMotionFraction(from,pose(3.5,2.8),pickup,obstacles),1);
});

test('a previously overlapping saved vehicle can back away',()=>{
  const obstacles=vehicleBodies(pose(4),pickup);
  assert.ok(vehiclesOverlap(vehicleBodies(pose(0),pickup),obstacles));
  assert.equal(vehicleMotionFraction(pose(0),pose(-4),pickup,obstacles),1);
  assert.equal(vehicleMotionFraction(pose(0),pose(2),pickup,obstacles),0);
});

test('interpolated vehicle headings take the short arc across the angle wrap',()=>{
  const p=mixVehiclePose(pose(0,0,Math.PI-.1),pose(8,2,-Math.PI+.1,4),.5);
  assert.deepEqual({x:p.x,y:p.y,z:p.z},{x:4,y:2,z:1});
  assert.ok(Math.abs(p.yaw-Math.PI)<.001);
});
