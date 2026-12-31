import { bdamiApproach, bdamiLaneBlend, bdamiWorks, beforeLebakRealignmentById, beforeNovotelMedianById, beforePerumnasFrontageById, beforePerumnasTurnById, beforeRoundedJunctionsById, beforeShellExitById, beforeStraightLebakById, beforeWiderTurnsById, closestLoop, drivableSurface, fieldRoute, legacyRoute, nearbyDividerBodies, originalLoopById, previousLoopById, roadById, roadPose, roadWidth, projectOnRoad } from './corridor.js';
import { containerDimensions, mixVehicleAngle, mixVehiclePose, vehicleBodies, vehicleMotionFraction, vehiclesOverlap } from './vehicle-collision.js';
import { trafficProfile } from './traffic-profile.js';

export const roadLayout=11;
export { containerDimensions };

export const barrier = { length: 1.42, width: .49, spacing: 1.49, laneShift: 3.25 };

export const mission = {
  id: 'kiic-karawang',
  title: 'Loop Karawang · 1–26',
  startMinute: 390,
  clockRate: 100,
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
const modelOf=car=>trafficModels[car.type]??trafficModels.car;
const waitingLimit=4;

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

function bodyInterval(body,axis,station,dir,speed=0) {
  const cos=Math.cos(axis.yaw),sin=Math.sin(axis.yaw);
  const along=body.cos*cos+body.sin*sin,across=body.sin*cos-body.cos*sin;
  const depth=Math.abs(along)*body.halfLength+Math.abs(across)*body.halfWidth;
  const width=Math.abs(across)*body.halfLength+Math.abs(along)*body.halfWidth;
  const dx=body.x-axis.x,dz=body.z-axis.z;
  const s=station+(dx*cos+dz*sin)*dir,side=-dx*sin+dz*cos;
  return {station:s,front:s+depth,rear:s-depth,left:side-width,right:side+width,speed};
}

function planTrafficLane(car,hop,road,obstacles,model) {
  const s=car.s,base=laneOffset(road,hop.dir,car),current=base+car.offset;
  const bike=car.type==='bike';
  const width=Math.max(model.width,model.mirrors?.width??0)/2+(bike?.08:.10);
  const bodyWidth=model.width/2+.06;
  const rear=model.trailer?containerDimensions.hinge+containerDimensions.trailerRear:model.rear;
  const front=model.front;
  const look=Math.max(14,car.speed*2.2);
  const station=hop.dir>0?s:road.length-s;
  const edge=roadWidth(road,station)/2-width-.12;
  const min=road.oneWay || hop.dir>0?-edge:width+.08;
  const max=road.oneWay || hop.dir<0?edge:-width-.08;
  const clamp=value=>Math.max(min,Math.min(max,value));
  const overlaps=(block,side)=>side+width>block.left && side-width<block.right;
  const relevant=obstacles.filter(block=>block.front>s-rear-2 && block.rear<s+front+look);
  const blocking=relevant.filter(block=>block.front>s-rear+.08 &&
    (block.speed<cruiseSpeed(car)-1.2 || block.rear<s+front+3));
  const open=side=>blocking.every(block=>!overlaps(block,side));
  const baseLane=clamp(base);
  let lane=clamp(current);
  if(open(lane) && open(baseLane) && Math.abs(baseLane-lane)>.04 &&
    relevant.every(block=>block.front<s-rear || block.rear>s+front+7 ||
      block.right<=Math.min(lane,baseLane)-width || block.left>=Math.max(lane,baseLane)+width)) {
    lane=baseLane;
  } else if(!open(lane)) {
    const choices=[baseLane,min,max,(min+max)/2,-road.width*.22,road.width*.22];
    for(const block of blocking) choices.push(block.left-width-.09,block.right+width+.09);
    const changeClear=side=>relevant.every(block=>block.front<=s-rear+.04 || block.rear>=s+front+.5 ||
      block.right<=Math.min(current,side)-width || block.left>=Math.max(current,side)+width ||
      overlaps(block,current) && (current-(block.left+block.right)/2)*(side-current)>0);
    const available=choices.filter(side=>side>=min && side<=max && open(side) && changeClear(side));
    available.sort((a,b)=>Math.abs(a-current)-Math.abs(b-current));
    lane=available[0]??lane;
  }

  let target=Infinity;
  for(const block of relevant) {
    if(block.front<=s || block.station<=s+.2 || current+bodyWidth<=block.left || current-bodyWidth>=block.right) continue;
    const free=block.rear-s-front;
    const standstill=bike?.38:.72;
    target=Math.min(target,Math.max(0,(free-standstill)*1.35+block.speed*.88));
  }
  return {lateral:lane,speed:target,min,max};
}

function spawn(state,dt) {
  const profile=trafficProfile(clock(state));
  trafficRoutes.forEach((_, i) => {
    state.credit[i]=Math.min(1,state.credit[i]+dt*profile.rates[i%3]/60);
    if(state.credit[i]<1 || state.cars.length>=profile.population || state.wait[i].length>=waitingLimit) return;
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
  for (const car of state.cars) list(trafficRoutes[car.route][car.leg]).push(car);
  for (const cars of lanes.values()) cars.sort((a,b) => b.s-a.s);
  const world=new Map(state.cars.map(car=>{
    const p=trafficPose(car);
    return [car,{...p,bodies:trafficBodies(car,p)}];
  }));
  const barrierBodies=barriers.map(item=>vehicleBodies({...item,yaw:item.yaw??0},
    {front:barrier.length/2,rear:barrier.length/2,width:barrier.width})[0]);
  const completed = new Set();
  for (const car of state.cars.slice().sort((a,b) => b.s-a.s)) {
    const path=trafficRoutes[car.route];
    const hop=path[car.leg],road=roadById[hop.road],next=path[car.leg+1];
    const nextRoad=next && roadById[next.road];
    const cars=list(hop),entering=next?list(next):[];
    const work=workBlend(road,car),model=modelOf(car);
    const lateral=laneOffset(road,hop.dir,car)+car.offset;
    const remaining=road.length-car.s;
    const before=world.get(car),obstacles=[],blockers=[];
    const node=hop.dir>0?road.to:road.from;
    const slot=next && workBlend(nextRoad,{...car,s:0})>.72?node+':'+bridgeLane(car):node;
    const mustYield=Boolean(next && (state.junctions[slot]??0)>state.time);
    const physicalNearby=body=>Math.abs(body.x-before.pose.x)<34 && Math.abs(body.z-before.pose.z)<34 &&
      Math.abs(body.y-before.pose.y)<1.5;
    const addFixedObstacle=body=>{
      if(!physicalNearby(body)) return;
      const projection=projectOnRoad(road,body);
      const station=hop.dir>0?projection.s:road.length-projection.s;
      obstacles.push(bodyInterval(body,roadPose(road,projection.s),station,hop.dir));
      blockers.push(body);
    };
    for(const body of driverBodies) addFixedObstacle(body);
    for(const body of barrierBodies) addFixedObstacle(body);
    blockers.push(...nearbyDividerBodies(before.pose));
    for(const [other,current] of world) {
      if(other===car || Math.abs(current.pose.x-before.pose.x)>44 || Math.abs(current.pose.z-before.pose.z)>44 ||
        Math.abs(current.pose.y-before.pose.y)>2.05) continue;
      blockers.push(...current.bodies);
      const otherHop=trafficRoutes[other.route][other.leg];
      if(otherHop.road===hop.road && otherHop.dir===hop.dir && Math.abs(other.s-car.s)<42) {
        const axis=roadPose(road,hop.dir>0?other.s:road.length-other.s);
        for(const body of current.bodies) obstacles.push(bodyInterval(body,axis,other.s,hop.dir,other.speed));
      } else if(next && otherHop.road===next.road && otherHop.dir===next.dir && remaining+other.s<33) {
        const axis=roadPose(nextRoad,next.dir>0?other.s:nextRoad.length-other.s);
        for(const body of current.bodies) obstacles.push(bodyInterval(body,axis,road.length+other.s,next.dir,other.speed));
      }
    }

    const maneuver=planTrafficLane(car,hop,road,obstacles,model);
    const rate=car.type==='bike'?2.7:car.type==='container'?1.28:1.8;
    const shift=Math.max(-rate*dt,Math.min(rate*dt,maneuver.lateral-lateral));
    const free=cruiseSpeed(car);
    const max=free+(Math.min(free,4.8+(car.id%4)*.52)-free)*work;
    const corner=remaining<17 && road.bend?(car.type==='container'?5.5:7):max;
    const speed=Math.min(max,corner,maneuver.speed,car.speed+dt*3);
    const evaluate=(shift,steer,velocity=speed)=>{
      const advance=mustYield?Math.min(velocity*dt,remaining):velocity*dt;
      const moveAt=fraction=>{
        const distance=advance*fraction;
        const crosses=!mustYield && next && distance>=remaining && (distance>0 || velocity>.02);
        const along=car.s+distance;
        const move={...car,leg:car.leg+Number(Boolean(crosses)),s:crosses?along-road.length:Math.min(along,road.length)};
        move.offset=lateral+shift*fraction-laneOffset(crosses?nextRoad:road,crosses?next.dir:hop.dir,move);
        move.steer=(car.steer??0)+(steer-(car.steer??0))*fraction;
        return move;
      };
      const after=trafficPose(moveAt(1));
      const fraction=vehicleMotionFraction(before.pose,after.pose,model,blockers,[before.angle,after.angle],
        t=>t===1?after:trafficPose(moveAt(t)));
      return {move:moveAt(fraction),fraction,advance,velocity};
    };
    const steer=Math.atan2(shift/dt,Math.max(7,speed))*hop.dir;
    let motion=evaluate(shift,steer);
    if(motion.fraction<.999 && speed>.02) {
      // A safe forward path takes priority over an unnecessary merge into occupied space.
      const straight=evaluate(0,0);
      if(straight.fraction>motion.fraction) motion=straight;
      if(motion.fraction<.1) {
        const preferred=Math.sign(shift)||car.escapeSide||1;
        for(const direction of [preferred,-preferred]) {
          const step=direction*rate*dt*.48;
          if(direction<0 && lateral+step<maneuver.min || direction>0 && lateral+step>maneuver.max) continue;
          const escape=evaluate(step,0);
          if(escape.fraction>motion.fraction) motion=escape;
        }
        if(motion.fraction<.1) {
          // Adjacent bodies can touch on a narrowing curve. Open a gap before advancing.
          for(const direction of [preferred,-preferred]) {
            const step=direction*rate*dt*.38;
            if(direction<0 && lateral+step<maneuver.min || direction>0 && lateral+step>maneuver.max) continue;
            const escape=evaluate(step,0,0);
            if(escape.fraction<.6) continue;
            motion=escape;
            car.escapeSide=direction;
            break;
          }
        }
      }
    }
    const {move,fraction,advance,velocity}=motion;
    car.speed=fraction<1 || mustYield && advance>=remaining?0:velocity;
    if(move.leg!==car.leg) {
      cars.splice(cars.indexOf(car),1);
      entering.push(car);
      state.junctions[slot]=state.time+.35;
    }
    Object.assign(car,{leg:move.leg,s:move.s,offset:move.offset,steer:move.steer});
    if(!next && car.s>=road.length-.001 && fraction===1) {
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
  const population=trafficProfile(clock(state)).population;
  state.wait.forEach((waiting,i) => {
    state.delay += waiting.length*dt;
    const lane = list(trafficRoutes[i][0]);
    const last = lane.at(-1);
    if (waiting.length && state.cars.length<population && (!last || last.s > gap(last)+2)) {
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

function moveFromPreviousLayout(p,oldRoads,keepPavedPosition=false) {
  if(keepPavedPosition && drivableSurface(p,-.2)) return p;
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
  const wait=state.wait.map(queue=>queue.slice(0,waitingLimit));
  const cancelled=(state.cancelled??0)+state.wait.reduce((total,queue,index)=>total+queue.length-wait[index].length,0);
  return {...state,cars,wait,cancelled};
}

export function upgradeSession(saved) {
  if (saved.version===3) {
    if(saved.roadLayout===roadLayout) return saved;
    const layouts={2:previousLoopById,3:beforePerumnasTurnById,4:beforePerumnasFrontageById,
      5:beforeLebakRealignmentById,6:beforeStraightLebakById,7:beforeNovotelMedianById,8:beforeShellExitById,9:beforeRoundedJunctionsById,10:beforeWiderTurnsById};
    const oldRoads=layouts[saved.roadLayout]??originalLoopById;
    const keepPavedPosition=saved.roadLayout===10;
    return {...saved,roadLayout,driver:moveFromPreviousLayout(saved.driver,oldRoads,keepPavedPosition),
      cones:saved.cones.map(cone=>moveFromPreviousLayout(cone,oldRoads,keepPavedPosition)),
      live:moveTrafficFromPreviousLayout(saved.live,oldRoads),
      reference:moveTrafficFromPreviousLayout(saved.reference,oldRoads)};
  }
  const locate=p=>saved.version===1?legacyRoadPoint(p.x,p.z,p.yaw):p;
  const driver=migratedPose(locate(saved.driver),2.65).pose;
  const cones=saved.cones.map(cone=>migratedPose(locate(cone),2.65).pose);
  return {...saved,version:3,roadLayout,driver:{...driver,speed:0},cones,
    live:migrateTraffic(saved.live,saved.version),reference:migrateTraffic(saved.reference,saved.version)};
}
