import { bdamiApproach, bdamiLaneBlend, bdamiWorks, beforeLebakRealignmentById, beforeNovotelMedianById, beforePerumnasFrontageById, beforePerumnasTurnById, beforeShellExitById, beforeStraightLebakById, closestLoop, fieldRoute, legacyRoute, originalLoopById, previousLoopById, roadById, roadPose, projectOnRoad } from './corridor.js';
import { containerDimensions, mixVehicleAngle, mixVehiclePose, vehicleBodies, vehicleMotionFraction, vehiclesOverlap } from './vehicle-collision.js';

export const roadLayout=9;
export { containerDimensions };

export const barrier = { length: 1.42, width: .49, spacing: 1.49, laneShift: 3.25 };

export const mission = {
  id: 'kiic-karawang',
  title: 'Loop Karawang · 1–26',
  startMinute: 390,
  clockRate: 100,
  profiles: [
    { until: 420, rates: [19, 12, 10], bikes: .48 },
    { until: 480, rates: [32, 17, 24], bikes: .58 },
    { until: 540, rates: [25, 16, 15], bikes: .50 },
    { until: 960, rates: [14, 12, 9], bikes: .38 },
    { until: 1140, rates: [18, 32, 16], bikes: .58 },
    { until: 1440, rates: [9, 10, 5], bikes: .34 },
  ],
};

export const fleet = {
  pickup: { name: 'Pickup Kun', capacity: 16, speed: 17, halfLength: 2.1, channel: 1.05, dropWidth: 2.15,
    body:{front:2.24,rear:2.24,width:2.05} },
  truck: { name: 'Truk Kun', capacity: 36, speed: 13, halfLength: 3.1, channel: 1.35, dropWidth: 2.25,
    body:{front:3.23,rear:3.23,width:2.57} },
};

const trafficModels={
  car:{front:2.49,rear:2.45,width:2.10,mirrors:{front:1.24,rear:.83,width:2.42}},
  truck:{front:3.43,rear:3.44,width:2.45,mirrors:{front:2.91,rear:2.60,width:3.16}},
  bike:{front:1.10,rear:1.04,width:.74},
  container:{front:2.73,rear:2.5,width:2.49,trailer:true,mirrors:{front:2.41,rear:2.10,width:3.16}},
};

const legacyPatterns = [
  ['perumnas','toyota-north',['sedana','rolling']],
  ['toyota-east','perumnas',['rolling','sedana']],
  ['sedana-west','toyota-east',['interchange-s','rolling']],
  ['perumnas','sandiego',['tol-n','ramp-n','interchange-s']],
  ['toyota-north','lebak',['sandiego','rolling']],
  ['pasarjati','toyota-east',['novotel-n','sedana','sandiego']],
  ['lebak','sandiego-gate',['perumnas','interchange-s','underpass-west','rolling']],
  ['international-north','rolling-driveway',['novotel-n','interchange-s']],
  ['jalur-lambat-hotel','sedana-west',['novotel-w','novotel-s']],
];
const oldRoutes=legacyPatterns.map(([from,to,via])=>legacyRoute(from,to,via));
export const trafficRoutes=[0,8,16].map(start=>[...fieldRoute.slice(start),...fieldRoute.slice(0,start)]);
const routeLengths=trafficRoutes.map(route=>route.map(hop=>roadById[hop.road].length));

const laneKey = (hop) => hop.road + ':' + hop.dir;
const bridgeRoads=new Set(['loop-3','loop-4','loop-21','loop-22']);
const bridgeLane=car=>car.id%3-1;

function workBlend(road,car) {
  return bridgeRoads.has(road.id)?bdamiLaneBlend(roadPose(road,car.s).z):0;
}

function laneOffset(road,dir,car) {
  if(!road.oneWay) return -dir*road.width*.22;
  const perumnasAvenue=road.id==='loop-24' || road.id==='loop-25';
  if(!road.arterial && !perumnasAvenue) return 0;
  const enter=perumnasAvenue || ['loop-2','loop-15'].includes(road.id)?car.s:16;
  const exit=perumnasAvenue || ['loop-7','loop-23'].includes(road.id)?road.length-car.s:16;
  const blend=Math.min(1,Math.max(0,Math.min(enter,exit)/16));
  const base=(car.id%4===0?1:-1)*road.width*.18*blend;
  const work=workBlend(road,car);
  return base+(bridgeLane(car)*bdamiWorks.laneSpacing-base)*work;
}
const cruiseSpeed = car=>car.type==='container'?8.2:car.type==='truck'?9:car.type==='bike'?13:11;
const gap = car=>car.type==='container'?15.2:car.type==='truck'?7:car.type==='bike'?2.4:5.1;
const vehicleHalfWidth=car=>car.type==='container'?1.28:car.type==='truck'?1.23:car.type==='bike'?.37:1.04;

export function point(car) {
  const hop = trafficRoutes[car.route][car.leg];
  const road = roadById[hop.road];
  const s = hop.dir === 1 ? car.s : road.length-car.s;
  const p = roadPose(road,s,laneOffset(road,hop.dir,car)+car.offset);
  p.yaw += (hop.dir < 0 ? Math.PI : 0)+(car.steer ?? 0);
  return p;
}

export function trailerAngle(car, tractor) {
  const route=trafficRoutes[car.route];
  let leg=car.leg;
  let station=car.s-containerDimensions.trailerAxle-containerDimensions.hinge;
  while(station<0){
    leg=(leg+route.length-1)%route.length;
    station+=roadById[route[leg].road].length;
  }
  const hop=route[leg],road=roadById[hop.road];
  const rear=roadPose(road,station,laneOffset(road,hop.dir,{...car,s:station})+car.offset);
  const x=tractor.x-Math.cos(tractor.yaw)*containerDimensions.hinge;
  const z=tractor.z-Math.sin(tractor.yaw)*containerDimensions.hinge;
  const yaw=Math.atan2(z-rear.z,x-rear.x);
  return Math.atan2(Math.sin(tractor.yaw-yaw),Math.cos(tractor.yaw-yaw));
}

function trafficPose(car) {
  const pose=point(car);
  const angle=car.type==='container'?trailerAngle(car,pose):0;
  return {pose,angle};
}

export function trafficBodies(car,p=trafficPose(car)) {
  return vehicleBodies(p.pose,trafficModels[car.type]??trafficModels.car,p.angle);
}

export function nearbyTrafficBodies(cars,location,previous,alpha=1) {
  return cars.flatMap(car=>{
    const pose=point(car);
    if(Math.abs(pose.x-location.x)>22 || Math.abs(pose.z-location.z)>22) return [];
    const angle=car.type==='container'?trailerAngle(car,pose):0;
    const prior=previous?.get(car.id);
    return trafficBodies(car,prior?{pose:mixVehiclePose(prior.pose,pose,alpha),
      angle:mixVehicleAngle(prior.angle,angle,alpha)}:{pose,angle});
  });
}

export function initialTraffic(includeBridgeQueue=false) {
  const state={ time: 0, delay: 0, passed: 0, id: 0, cars: [], wait:trafficRoutes.map(()=>[]),
    credit:trafficRoutes.map(()=>0), junctions: {}, seed: 42891 };
  if(includeBridgeQueue) {
    seedBdamiQueue(state,true,[
      [-23,['container','car','car']],[-1,['bike','truck','car']],
      [16,['car','bike','truck']],[31,['truck','car','bike']],
    ]);
    seedBdamiQueue(state,false,[
      [13,['bike','truck','bike']],[-2,['bike','car','bike']],
      [-15,['car','bike','truck']],[-34,['car','truck','car']],
    ]);
  }
  return state;
}

function seedBdamiQueue(state,southbound,rows) {
  const route=southbound?0:1;
  for(const [z,types] of rows) types.forEach((type,i)=>{
    const approach=bdamiApproach(z+(i-1)*1.27,southbound);
    const leg=trafficRoutes[route].findIndex(hop=>hop.road===approach.road.id);
    state.cars.push({id:++state.id,type,route,leg,s:approach.s,speed:1.35+i*.43,offset:0});
  });
}

function random(state) {
  state.seed = (Math.imul(state.seed, 1664525) + 1013904223) >>> 0;
  return state.seed / 4294967296;
}

export function clock(state) {
  return (mission.startMinute + Math.floor(state.time * mission.clockRate / 60)) % 1440;
}

function obstaclesFor(road, barriers) {
  const obstacles = [];
  for (const barrier of barriers) {
    const projection = projectOnRoad(road, barrier);
    if (projection.distance > road.width/2 || Math.abs((barrier.y ?? projection.y)-projection.y) > 1.3) continue;
    const heading = roadPose(road,projection.s).yaw;
    obstacles.push({ s: projection.s, lateral: projection.lateral, yaw: (barrier.yaw ?? heading)-heading });
  }
  return obstacles;
}

function avoidBarrier(car, hop, road, obstacles, nearbyTraffic) {
  const base = laneOffset(road,hop.dir,car);
  const halfWidth=vehicleHalfWidth(car);
  const clearance = halfWidth + barrier.width / 2 + .09;
  const front=car.type==='container'?4.3:car.type==='truck'?4.1:car.type==='bike'?2:3.05;
  const rear=car.type==='container'?13.5:front;
  const forward = Math.max(16,car.speed*2.35);
  const nearby = [];
  for (const item of obstacles) {
    const distance = (hop.dir === 1 ? item.s : road.length-item.s)-car.s;
    if (distance < -rear || distance > forward) continue;
    nearby.push({ distance, offset: item.lateral-base, width: clearance+
      (barrier.length-barrier.width)/2*Math.abs(Math.sin(item.yaw)) });
  }
  const clear = value => nearby.every(item => Math.abs(item.offset-value) >= item.width);
  const space = value => nearbyTraffic.every(item=>
    Math.abs(item.lateral-(base+value))>=halfWidth+item.halfWidth+.16);
  if (clear(0)) return { offset: space(0)?0:car.offset, limit: Infinity };
  const edge = road.width/2-halfWidth-.055;
  const mid = halfWidth+.04;
  const min = (road.oneWay || hop.dir > 0 ? -edge : mid)-base;
  const max = (road.oneWay || hop.dir < 0 ? edge : -mid)-base;
  const choices = [car.offset,min,max].filter(value => value >= min && value <= max && clear(value) && space(value));
  const limit = nearby.reduce((value,item) => item.distance >= -.7 && Math.abs(item.offset-car.offset) < item.width
    ? Math.min(value,item.distance-front) : value, Infinity);
  choices.sort((a,b) => Math.abs(a-car.offset)-Math.abs(b-car.offset));
  return { offset: choices[0] ?? car.offset, limit };
}

function spawn(state,dt) {
  const profile = mission.profiles.find(({ until }) => clock(state) < until);
  trafficRoutes.forEach((_, i) => {
    state.credit[i] += dt*profile.rates[i%3]/60;
    if (state.credit[i] < 1) return;
    state.credit[i] -= 1;
    const draw = random(state);
    const type=draw<profile.bikes?'bike':draw<profile.bikes+.055?'container':draw<profile.bikes+.20?'truck':'car';
    state.wait[i].push({ id: ++state.id,type,route:i,leg:0,s:0,speed:0,offset:0 });
  });
}

export function stepTraffic(state, dt, barriers, driverBodies=[]) {
  state.time += dt;
  spawn(state,dt);
  const lanes = new Map();
  const list = hop => {
    const key = laneKey(hop);
    if (!lanes.has(key)) lanes.set(key,[]);
    return lanes.get(key);
  };
  const projected = new Map();
  for (const car of state.cars) list(trafficRoutes[car.route][car.leg]).push(car);
  for (const cars of lanes.values()) cars.sort((a,b) => b.s-a.s);
  const world=new Map(state.cars.map(car=>{
    const p=trafficPose(car);
    return [car,{...p,bodies:trafficBodies(car,p)}];
  }));
  const completed = new Set();
  for (const car of state.cars.slice().sort((a,b) => b.s-a.s)) {
    const path = trafficRoutes[car.route];
    const hop = path[car.leg];
    const road = roadById[hop.road];
    const cars = list(hop);
    const work=workBlend(road,car);
    const lateral=laneOffset(road,hop.dir,car)+car.offset;
    const nearbyTraffic=[];
    let ahead=cars[cars.indexOf(car)-1];
    if(work>.025) {
      ahead=null;
      for(const other of cars) {
        if(other===car) continue;
        const side=laneOffset(road,hop.dir,other)+other.offset;
        const halfWidth=vehicleHalfWidth(other);
        const distance=other.s-car.s;
        if(distance>0 && Math.abs(side-lateral)<halfWidth+vehicleHalfWidth(car)+.20 &&
          (!ahead || other.s<ahead.s)) ahead=other;
        if(distance>=-gap(other) && distance<=gap(car)) nearbyTraffic.push({lateral:side,halfWidth});
      }
    }
    const next = path[car.leg+1];
    const node = hop.dir > 0 ? road.to : road.from;
    const incoming=next && workBlend(roadById[next.road],{...car,s:0})>.72;
    const slot=incoming?node+':'+bridgeLane(car):node;
    const reserved = (state.junctions[slot] ?? 0) > state.time;
    const entering=next?list(next):[];
    const entry=incoming?entering.find(other=>bridgeLane(other)===bridgeLane(car) && other.s<gap(other)+2):entering.at(-1);
    const mustYield = Boolean(next && (reserved || entry && entry.s < gap(entry)+2));
    const remaining = road.length-car.s;
    let limit = ahead ? ahead.s-car.s-Math.max(gap(ahead),gap(car)) : Infinity;
    if (mustYield) limit = Math.min(limit,remaining);
    if (!projected.has(road.id)) projected.set(road.id,obstaclesFor(road,barriers));
    const obstacles = projected.get(road.id);
    const maneuver = avoidBarrier(car,hop,road,obstacles,nearbyTraffic);
    const shift = Math.max(-2.45*dt,Math.min(2.45*dt,maneuver.offset-car.offset));
    limit = Math.min(limit,maneuver.limit);
    const free=cruiseSpeed(car);
    const max=free+(Math.min(free,4.8+(car.id%4)*.52)-free)*work;
    const separated = road.merge && obstacles.filter(item =>
      Math.abs(item.lateral)<1.25 && (hop.dir>0 ? road.length-item.s : item.s)<24).length>=2;
    const corner=next && remaining<13 ? road.merge ? (separated?8:5.2) : road.bend?7:max : max;
    const target = Math.min(max,corner,Math.max(0,limit*1.35));
    const speed=Math.min(target,car.speed+dt*3);
    const distance=speed*dt;
    const exits=!mustYield && car.s+distance>=road.length-.08;
    const steer=Math.atan2(shift/dt,Math.max(3,speed))*hop.dir;
    const inLane=fraction=>({...car,s:Math.min(car.s+distance*fraction,road.length),offset:car.offset+shift*fraction,
      steer:(car.steer??0)+(steer-(car.steer??0))*fraction});
    const candidate=inLane(1);
    if(exits && next) Object.assign(candidate,{leg:car.leg+1,s:0,offset:0,steer:0});
    const before=world.get(car),after=trafficPose(candidate);
    const vehicles=[...driverBodies];
    for(const [other,current] of world) {
      if(other!==car && Math.abs(current.pose.x-before.pose.x)<25 && Math.abs(current.pose.z-before.pose.z)<25) {
        vehicles.push(...current.bodies);
      }
    }
    const fraction=vehicleMotionFraction(before.pose,after.pose,trafficModels[car.type]??trafficModels.car,
      vehicles,[before.angle,after.angle],t=>t===1?after:trafficPose(inLane(t)));
    car.speed=fraction<1?0:speed;
    if(!exits || fraction<1) {
      const move=inLane(fraction);
      car.s=move.s;
      car.offset=move.offset;
      car.steer=move.steer;
    } else if (next) {
      cars.splice(cars.indexOf(car),1);
      car.s = 0;
      car.leg++;
      car.offset = car.steer = 0;
      list(next).push(car);
      state.junctions[slot] = state.time + .62;
    } else {
      completed.add(car);
      cars.splice(cars.indexOf(car),1);
      world.delete(car);
      state.passed++;
    }
    if(!completed.has(car)) {
      const p=trafficPose(car);
      world.set(car,{...p,bodies:trafficBodies(car,p)});
    }
    state.delay += dt*(1-car.speed/max);
  }
  state.cars = state.cars.filter(car => !completed.has(car));
  state.wait.forEach((waiting,i) => {
    state.delay += waiting.length*dt;
    const lane = list(trafficRoutes[i][0]);
    const last = lane.at(-1);
    if (waiting.length && (!last || last.s > gap(last)+2)) {
      const spawnBodies=trafficBodies(waiting[0]);
      if(vehiclesOverlap(spawnBodies,driverBodies) || [...world.values()].some(p=>vehiclesOverlap(spawnBodies,p.bodies))) return;
      const car = waiting.shift();
      lane.push(car);
      state.cars.push(car);
      const p=trafficPose(car);
      world.set(car,{...p,bodies:spawnBodies});
    }
  });
}

// Posisi simpanan prototipe dipindahkan ke ruas yang sesuai di koridor baru.
export function legacyRoadPoint(x,z,yaw = 0) {
  const spans = [[61,'bdami'],[105,'approach'],[135,'kiic-entry'],[174,'arteri-north'],
    [218,'arteri-crossing'],[460,'arteri-south']];
  let start = 0;
  for (const [end,id] of spans) {
    if (x <= end || end === 460) {
      const road = roadById[id];
      const distance = (x-start)/(end-start)*road.length;
      const point = roadPose(road,distance,z);
      return { ...point, yaw: point.yaw+yaw };
    }
    start = end;
  }
}

function migratedPose(p,lateralLimit) {
  const match=closestLoop(p);
  const lateral=Math.max(-lateralLimit,Math.min(lateralLimit,match.lateral));
  const pose=roadPose(match.road,match.s,lateral);
  return { pose, road:match.road, s:match.s };
}

function migrateTraffic(previous, version) {
  const state=initialTraffic();
  Object.assign(state,{ time:previous.time,delay:previous.delay,passed:previous.passed,
    id:previous.id,seed:previous.seed });
  for (const car of previous.cars) {
    const route=version===1?(car.lane??0)%trafficRoutes.length:car.route%trafficRoutes.length;
    const path=trafficRoutes[route];
    const hop=version===2?oldRoutes[car.route]?.[car.leg]:null;
    let oldPosition;
    if (hop) {
      const road=roadById[hop.road];
      oldPosition=roadPose(road,hop.dir>0?car.s:road.length-car.s,laneOffset(road,hop.dir,car)+car.offset);
    } else oldPosition=version===1?legacyRoadPoint(car.x,car.offset??0):roadPose(roadById[path[0].road],1);
    const match=migratedPose(oldPosition,0);
    const leg=path.findIndex(entry=>entry.road===match.road.id);
    state.cars.push({id:car.id,type:car.type,route,leg,s:Math.min(match.s,routeLengths[route][leg]),
      speed:car.speed,offset:0});
  }
  previous.wait.forEach((cars,index)=>{
    const route=index%trafficRoutes.length;
    state.wait[route].push(...cars.map(({id,type})=>({id,type,route,leg:0,s:0,speed:0,offset:0})));
    state.credit[route]+=previous.credit[index]??0;
  });
  return state;
}

function roadChanged(old,next) {
  const before=old.points[0],after=next.points[0];
  return Math.abs(old.length-next.length)>.001 || Math.hypot(before.x-after.x,before.z-after.z)>.001;
}

function moveFromPreviousLayout(p,oldRoads) {
  const candidates=Object.values(oldRoads).map(road=>{
    const match=projectOnRoad(road,p);
    return {...match,score:match.distance+2.4*Math.abs(match.y-(p.y??match.y))};
  });
  const match=candidates.reduce((a,b)=>a.score<=b.score?a:b);
  const next=roadById[match.road.id];
  if(!roadChanged(match.road,next)) return p;
  const oldHeading=roadPose(match.road,match.s).yaw;
  const lateral=Math.max(-3.9,Math.min(3.9,match.lateral));
  const nextPose=roadPose(next,match.s/match.road.length*next.length,lateral);
  return {...p,...nextPose,yaw:nextPose.yaw+(p.yaw??oldHeading)-oldHeading};
}

function moveTrafficFromPreviousLayout(state,oldRoads) {
  const cars=state.cars.map(car=>{
    const hop=trafficRoutes[car.route][car.leg];
    const next=roadById[hop.road];
    const old=oldRoads[hop.road];
    if(!roadChanged(old,next)) return car;
    return {...car,s:Math.min(next.length,car.s/old.length*next.length),offset:0};
  });
  return {...state,cars};
}

export function upgradeSession(saved) {
  if (saved.version===3) {
    if(saved.roadLayout===roadLayout) return saved;
    const layouts={2:previousLoopById,3:beforePerumnasTurnById,4:beforePerumnasFrontageById,
      5:beforeLebakRealignmentById,6:beforeStraightLebakById,7:beforeNovotelMedianById,8:beforeShellExitById};
    const oldRoads=layouts[saved.roadLayout]??originalLoopById;
    return {...saved,roadLayout,driver:moveFromPreviousLayout(saved.driver,oldRoads),
      cones:saved.cones.map(cone=>moveFromPreviousLayout(cone,oldRoads)),
      live:moveTrafficFromPreviousLayout(saved.live,oldRoads),
      reference:moveTrafficFromPreviousLayout(saved.reference,oldRoads)};
  }
  const locate=p=>saved.version===1?legacyRoadPoint(p.x,p.z,p.yaw):p;
  const driver=migratedPose(locate(saved.driver),2.65).pose;
  const cones=saved.cones.map(cone=>migratedPose(locate(cone),2.65).pose);
  return {...saved,version:3,roadLayout,driver:{...driver,speed:0},cones,
    live:migrateTraffic(saved.live,saved.version),reference:migrateTraffic(saved.reference,saved.version)};
}
