import assert from 'node:assert/strict';
import test from 'node:test';
import { clock,fleet,initialTraffic,point,roadLayout,stepTraffic,trafficBodies,trafficRoutes,upgradeSession } from './mission.js';
import { bdamiWorks,beforeLebakRealignmentById,beforeNovotelMedianById,beforePerumnasFrontageById,beforePerumnasTurnById,drivableSurface,originalLoopById,previousLoopById,projectOnRoad,roadById,roadPose } from './corridor.js';
import { vehicleBodies,vehiclesOverlap } from './vehicle-collision.js';
import { trafficProfile } from './traffic-profile.js';

function run(state,steps,cones=[]) {
  for (let i=0;i<steps;i++) stepTraffic(state,.05,cones);
  return state;
}
function seededCar(type,route,id,s,speed=7) {
  const leg=trafficRoutes[route].findIndex(hop=>hop.road===id);
  return { id:1,type,route,leg,s,speed,offset:0 };
}

test('city time changes demand and all registered vehicles remain accounted for', () => {
  const state=run(initialTraffic(),800);
  assert.equal(clock(state),456);
  assert.ok(state.cars.length>0);
  assert.ok(state.cars.every(car=>car.speed<=13));
  assert.equal(state.id,state.passed+state.cars.length+state.wait.flat().length);
});

test('Indonesian traffic periods switch exactly at the requested local times',()=>{
  const expected=[
    [389,'sepi'],[390,'super padat'],[450,'sepi'],[480,'sedang'],[540,'padat'],[600,'sepi'],
    [690,'padat'],[750,'sepi'],[900,'sedang'],[930,'sepi'],[960,'super padat'],[1080,'sepi'],
  ];
  for(const [minute,period] of expected) assert.equal(trafficProfile(minute).period,period);
  assert.equal(trafficProfile(1830).period,'super padat');
  assert.deepEqual([390,540,480,1080].map(minute=>trafficProfile(minute).population),[64,46,30,18]);
});

test('NPCs pass a parked truck when the adjacent lane is wide enough',()=>{
  const road=roadById['loop-24'];
  const parked=vehicleBodies(roadPose(road,69,-road.width*.18),fleet.truck.body);
  for(const type of ['car','truck','bike']) {
    const state=initialTraffic();
    const car=seededCar(type,0,road.id,52);
    state.cars.push(car);
    state.id=1;
    for(let i=0;i<190;i++){
      stepTraffic(state,.05,[],parked);
      assert.equal(vehiclesOverlap(trafficBodies(car),parked),false,type);
    }
    assert.ok(car.s>85,type);
  }
});

test('a motorcycle uses opposite openings in two staggered rows',()=>{
  const road=roadById['loop-25'],state=initialTraffic();
  const bike=seededCar('bike',0,road.id,62,5);
  state.id=1;
  state.cars.push(bike);
  const blockers=[[85,-3.5],[85,-1.35],[85,.8],[111,3.5],[111,1.35],[111,-.8]]
    .flatMap(([s,offset])=>vehicleBodies(roadPose(road,s,offset),fleet.pickup.body));
  const sides=[];
  for(let i=0;i<230;i++) {
    stepTraffic(state,.05,[],blockers);
    assert.equal(vehiclesOverlap(trafficBodies(bike),blockers),false);
    if(Math.abs(bike.s-85)<1 || Math.abs(bike.s-111)<1) sides.push({
      s:bike.s,side:projectOnRoad(road,point(bike)).lateral,
    });
  }
  assert.ok(sides.some(p=>p.s<100 && p.side>1.5));
  assert.ok(sides.some(p=>p.s>100 && p.side<-1.5));
  const route=trafficRoutes[bike.route];
  assert.ok(route[bike.leg].road!==road.id || bike.s>128);
});

test('an unobstructed session clears full laps after the busy morning queue',()=>{
  const state=initialTraffic(true);
  for(let i=0;i<4300;i++) stepTraffic(state,.1,[]);
  assert.ok(state.passed>=3);
  assert.ok(state.cars.length<=64);
  assert.ok(state.wait.every(queue=>queue.length<=4));
});

test('three seeded bridge lanes move independently, including the middle container',()=>{
  const state=initialTraffic(true);
  const outbound=state.cars.slice(0,3);
  const returning=state.cars.slice(12,15);
  assert.equal(outbound[0].type,'container');
  for(const row of [outbound,returning]){
    const laterals=row.map(car=>{
      const road=roadById[trafficRoutes[car.route][car.leg].road];
      return projectOnRoad(road,point(car)).lateral;
    }).sort((a,b)=>a-b);
    for(let i=1;i<laterals.length;i++) assert.ok(Math.abs(laterals[i]-laterals[i-1]-bdamiWorks.laneSpacing)<.18);
  }
  const old=outbound.map(car=>car.s);
  run(state,36);
  assert.ok(outbound.every((car,i)=>car.s-old[i]>2.4));
  assert.equal(state.id,state.passed+state.cars.length+state.wait.flat().length);
});

test('traffic crosses point 26 to point 1 and is counted after a lap', () => {
  const state=initialTraffic(), road=roadById['loop-26'];
  const returning=seededCar('car',1,road.id,road.length-2);
  const finishing={...seededCar('bike',0,road.id,road.length-19),id:2};
  state.cars.push(returning,finishing); state.id=2;
  run(state,180);
  assert.equal(trafficRoutes[returning.route][returning.leg].road,'loop-1');
  assert.ok(state.passed>0);
});

test('cars, trucks and motorcycles bypass a row and continue around the loop', () => {
  const road=roadById['loop-9'];
  for (const type of ['car','truck','bike']) for (const route of [0,1]) {
    const state=initialTraffic(), car=seededCar(type,route,road.id,18);
    state.cars.push(car); state.id=1;
    const barriers=Array.from({length:8},(_,i) => roadPose(road,33+i*1.5));
    let moved=false;
    for (let i=0;i<170;i++) {
      stepTraffic(state,.05,barriers);
      assert.ok(car.speed>1,`${type} stopped next to a clear bypass`);
      moved ||= Math.abs(car.offset)>.5;
    }
    assert.ok(moved);
    assert.ok(car.s>67);
    assert.ok(Number.isFinite(point(car).x));
  }
});

test('a complete barrier row increases delay where no bypass remains', () => {
  const road=roadById['loop-5'];
  function setup() {
    const state=initialTraffic();
    state.cars.push(seededCar('truck',0,road.id,38));
    state.id=1;
    return state;
  }
  const row=[-4.65,-3.1,-1.55,0,1.55,3.1,4.65].map(offset=>roadPose(road,53,offset));
  assert.ok(run(setup(),90,row).delay>run(setup(),90).delay);
});

test('traffic brakes for the player and resumes when the road clears',()=>{
  const road=roadById['loop-12'];
  const state=initialTraffic();
  const truck=seededCar('truck',0,road.id,28,8);
  state.cars.push(truck);
  state.id=1;
  const parked=vehicleBodies(roadPose(road,40),fleet.pickup.body);
  for(let i=0;i<95;i++) {
    stepTraffic(state,.05,[],parked);
    assert.equal(vehiclesOverlap(trafficBodies(truck),parked),false);
  }
  assert.ok(truck.s>32 && truck.s<36);
  assert.ok(truck.speed<.05);
  run(state,70);
  assert.ok(truck.s>42);
});

test('existing saves follow the corrected arterial without losing positions or traffic',()=>{
  const road=originalLoopById['loop-2'];
  const driver=roadPose(road,road.length*.65,-1.9);
  const live=initialTraffic();
  live.cars.push(seededCar('car',0,road.id,road.length*.75));
  const saved={version:3,driver,cones:[roadPose(road,road.length*.55,1.65)],live,reference:live};
  const upgraded=upgradeSession(saved);
  assert.equal(upgraded.roadLayout,roadLayout);
  assert.notEqual(upgraded.driver.x,driver.x);
  assert.equal(drivableSurface(upgraded.driver).road.id,road.id);
  assert.equal(drivableSurface(upgraded.cones[0]).road.id,road.id);
  assert.equal(drivableSurface(point(upgraded.live.cars[0])).road.id,road.id);
  assert.equal(upgradeSession(upgraded),upgraded);
});

test('production saves keep their road and relative progress after the Novotel approaches shrink',()=>{
  const id='loop-3';
  const previous=previousLoopById[id],road=roadById[id];
  const live=initialTraffic();
  live.cars.push(seededCar('truck',0,id,previous.length*.6));
  const saved={version:3,roadLayout:2,driver:roadPose(previous,previous.length*.7),
    cones:[roadPose(previous,previous.length*.6,1.2)],live,reference:live};
  const updated=upgradeSession(saved);
  assert.equal(updated.roadLayout,roadLayout);
  assert.ok(Math.abs(projectOnRoad(road,updated.driver).s/road.length-.7)<.001);
  assert.equal(drivableSurface(updated.cones[0]).road.id,id);
  assert.ok(Math.abs(updated.live.cars[0].s/road.length-.6)<.001);
  assert.equal(updated.live.cars[0].leg,live.cars[0].leg);
});

test('a saved driver and traffic can finish the rebuilt Perumnas turn',()=>{
  const id='loop-25';
  const previous=beforePerumnasTurnById[id];
  const live=initialTraffic();
  live.cars.push(seededCar('car',0,id,previous.length-4));
  const saved={version:3,roadLayout:3,driver:roadPose(previous,previous.length-7),
    cones:[],live,reference:live};
  const updated=upgradeSession(saved);
  assert.ok(drivableSurface(updated.driver,-.15));
  assert.ok(drivableSurface(point(updated.live.cars[0]),-.15));
  run(updated.live,80);
  assert.equal(trafficRoutes[0][updated.live.cars[0].leg].road,'loop-26');
});

test('the previous layout restores vehicles onto the narrowed corridor and its revised access roads',()=>{
  const former=beforePerumnasFrontageById['loop-24'];
  const driveway=beforePerumnasFrontageById['shell-access'];
  const live=initialTraffic();
  live.cars.push(seededCar('car',0,former.id,former.length*.53));
  const saved={version:3,roadLayout:4,driver:roadPose(driveway,driveway.length-.5),
    cones:[roadPose(former,former.length*.46,1.15)],live,reference:live};
  const updated=upgradeSession(saved);
  assert.equal(updated.roadLayout,roadLayout);
  assert.equal(drivableSurface(updated.driver).road.id,driveway.id);
  assert.equal(drivableSurface(updated.cones[0]).road.id,former.id);
  assert.equal(drivableSurface(point(updated.live.cars[0])).road.id,former.id);
  assert.ok(Math.abs(updated.live.cars[0].s/roadById[former.id].length-.53)<.001);
});

test('a saved driver on the Shell slow lane migrates after the Lebak realignment',()=>{
  const road=beforeLebakRealignmentById['shell-slow'];
  const live=initialTraffic();
  const saved={version:3,roadLayout:5,driver:roadPose(road,road.length*.55),cones:[],live,reference:live};
  const migrated=upgradeSession(saved);
  assert.equal(migrated.roadLayout,roadLayout);
  assert.equal(drivableSurface(migrated.driver).road.id,road.id);
});

test('a production save keeps its slow lane and traffic when the planted dividers are added',()=>{
  const shell=beforeNovotelMedianById['shell-slow'];
  const live=initialTraffic();
  const car=seededCar('car',0,'loop-2',62);
  live.cars.push(car);
  const oldRoad=beforeNovotelMedianById['loop-2'];
  const saved={version:3,roadLayout:7,driver:roadPose(shell,shell.length*.48),
    cones:[],live,reference:live};
  const upgraded=upgradeSession(saved);
  assert.equal(upgraded.roadLayout,roadLayout);
  assert.equal(drivableSurface(upgraded.driver).road.id,shell.id);
  const ratio=upgraded.live.cars[0].s/roadById['loop-2'].length;
  assert.ok(Math.abs(ratio-car.s/oldRoad.length)<.001);
});

test('serialized traffic keeps its current routes, arrival schedule and junction state', () => {
  const original=run(initialTraffic(),1000);
  const restored=JSON.parse(JSON.stringify(original));
  assert.deepEqual(run(restored,1000),run(original,1000));
});

test('version one sessions move onto the new road graph and preserve time and demand', () => {
  const previous={ time:72.4,delay:40,passed:12,id:14,seed:393,
    cars:[{id:13,type:'car',lane:0,x:96,speed:5,offset:0}],
    wait:[[{id:14,type:'bike'}],[],[]],credit:[.2,.3,.5] };
  const upgraded=upgradeSession({version:1,driver:{x:87,z:-2.2,yaw:0,speed:2},
    cones:[{x:93,z:0,yaw:0}],live:previous,reference:previous});
  assert.equal(upgraded.version,3);
  assert.equal(upgraded.live.time,previous.time);
  assert.equal(upgraded.live.id,previous.id);
  assert.equal(upgraded.live.passed,12);
  assert.equal(upgraded.cones.length,1);
  assert.equal(upgraded.live.wait.flat().length+upgraded.live.cars.length,2);
  assert.doesNotThrow(()=>stepTraffic(upgraded.live,.05,upgraded.cones));
});

test('old route queues are migrated by ID and credit without losing cars', () => {
  const state=initialTraffic();
  state.credit=[.12,.16,.17,.53,0,0];
  state.wait=[[],[],[],[{id:3,type:'car'}],[],[]];
  state.id=3;
  state.cars=[{id:1,type:'bike',route:0,leg:2,s:5,speed:0,offset:0}];
  const saved={version:2,driver:roadPose(roadById.north,15),cones:[],
    live:structuredClone(state),reference:structuredClone(state)};
  const result=upgradeSession(saved);
  assert.equal(result.version,3);
  assert.equal(result.live.credit[0],.65);
  assert.equal(result.live.wait.flat()[0].id,3);
  assert.equal(result.live.cars[0].id,1);
  assert.equal(result.live.credit.length,trafficRoutes.length);
  assert.doesNotThrow(()=>stepTraffic(result.live,.05,[]));
});
