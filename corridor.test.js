import assert from 'node:assert/strict';
import test from 'node:test';
import { arterialMedianWidth, arterialPlanting, arterialRange, arterialSection, arterialSpacing, arterialWidth, bdamiApproach, bdamiLaneBlend, bdamiWorks, boulevardSection, boulevardStations, drivableSurface, fieldRoute, inArterialReserve, inBdamiWorks, nearbyDividerBodies, network, novotelRoundabout, panoramaPoints, perumnasBoulevard, perumnasJunction, perumnasMedian, perumnasNorth, perumnasRoundabout, perumnasTower, perumnasTurnMarking, plantedDividers, previousLoopById, projectOnRoad, roadById, roadPose, roadWidth, roadsideFootprintClear, sundaneseGate } from './corridor.js';
import { containerDimensions, fleet } from './mission.js';
import { vehicleBodies, vehicleMotionFraction, vehiclesOverlap } from './vehicle-collision.js';

test('the annotated route is a continuous driveable loop including 26 to 1',()=>{
  assert.equal(fieldRoute.length,26);
  for (const [i,hop] of fieldRoute.entries()) {
    const road=roadById[hop.road];
    const next=roadById[fieldRoute[(i+1)%26].road];
    assert.equal(road.to,next.from);
    const end=roadPose(road,road.length);
    const front=roadPose(next,0);
    assert.ok(Math.hypot(end.x-front.x,end.z-front.z)<.001);
    for (let station=0;station<=road.length;station+=4) {
      assert.ok(drivableSurface(roadPose(road,station),-.18),road.id);
    }
  }
  assert.equal(fieldRoute.at(-1).road,'loop-26');
  assert.equal(roadById['loop-26'].to,'pano-01');
});

test('toll and ramps are visible network features outside the playable loop',()=>{
  for (const id of ['national-toll','mbz','toll-ramp-loop','toll-ramp-return','toll-ramp-spur']) {
    assert.ok(network.some(r=>r.id===id && r.closed));
    assert.ok(!fieldRoute.some(hop=>hop.road===id));
  }
  const onMbz=roadPose(roadById.mbz,roadById.mbz.length/2);
  assert.equal(drivableSurface(onMbz),null);
  const onGround=roadPose(roadById['loop-18'],12);
  assert.equal(drivableSurface(onGround).road.id,'loop-18');
});

test('the Perumnas approach and circulation stay paved while the island stays off the road',()=>{
  const {center,rx,rz}=perumnasRoundabout;
  assert.equal(drivableSurface(center),null);
  assert.ok(drivableSurface({...center,x:center.x-35,z:center.z+7}));
  const arc=roadById['loop-26'];
  for (let i=0;i<24;i++) {
    const angle=i*Math.PI/12;
    const island={x:center.x+rx*.96*Math.cos(angle),z:center.z+rz*.96*Math.sin(angle)};
    assert.equal(drivableSurface(island),null);
  }
  for (let station=arc.length-108;station<=arc.length;station+=2) {
    assert.ok(drivableSurface(roadPose(arc,station),-.30));
  }
});

test('panorama points preserve numbering and place each camera on the printed number’s side',()=>{
  assert.deepEqual(panoramaPoints.map(p=>p.no),Array.from({length:26},(_,i)=>i+1));
  for (const p of panoramaPoints) {
    const dx=p.camera.x-p.point.x,dz=p.camera.z-p.point.z;
    const sameSide=dx*(p.label.x-p.point.x)+dz*(p.label.z-p.point.z);
    assert.ok(sameSide>0,`camera #${p.no}`);
    assert.equal(p.camera.y,p.point.y+1.72);
  }
});

test('the boulevard median and tower sit between the two playable directions',()=>{
  for(const id of ['loop-1','loop-26']) {
    const [start,end]=boulevardStations(roadById[id]);
    assert.ok(start>=0 && end>start && end<=roadById[id].length);
  }
  for (let x=perumnasBoulevard.west+6;x<perumnasBoulevard.east-6;x+=5) {
    const p=boulevardSection(x);
    assert.equal(drivableSurface({x,z:p.north}).road.id,'loop-26');
    assert.equal(drivableSurface({x,z:p.south}).road.id,'loop-1');
    assert.equal(drivableSurface({x,z:(p.parkNorth+p.parkSouth)/2}),null);
  }
  for (const x of [-1.82,1.82]) for (const z of [-1.28,1.28]) {
    const {yaw}=perumnasTower;
    assert.equal(drivableSurface({
      x:perumnasTower.x+x*Math.cos(yaw)-z*Math.sin(yaw),
      z:perumnasTower.z+x*Math.sin(yaw)+z*Math.cos(yaw),
    },.25),null);
  }
  assert.deepEqual(panoramaPoints[1].views.map(view=>view.name),['Taman','Menara','Pertigaan','Lebak Sari','Arteri','Gapura','SPBU Shell']);
  for (const {camera} of panoramaPoints[1].views) assert.ok(drivableSurface(camera));
});

test('both main carriageways have two usable lanes and a continuous low median',()=>{
  for(let z=arterialRange.start+72;z<arterialRange.end-38;z+=17){
    if(z>=novotelRoundabout.approachNorth && z<=novotelRoundabout.approachSouth) continue;
    const {west,east,xScale}=arterialSection(z);
    assert.ok(Math.abs((east.x-west.x)/xScale-arterialSpacing)<.01);
    for (const p of [west,east]) for(const offset of [-2,2]) {
      const surface=drivableSurface({x:p.x+offset,z,y:p.y});
      assert.ok(surface?.road.arterial, `unavailable through lane at ${z}`);
    }
    const median={x:(west.x+east.x)/2,z,y:west.y};
    assert.equal(drivableSurface(median),null);
    assert.ok(inArterialReserve(median,8));
    const [strip]=arterialPlanting(z);
    if(z>=bdamiWorks.opening-2 && z<=bdamiWorks.closing+2) assert.equal(strip,null);
    else assert.ok(Math.abs((strip.east-strip.west)/xScale-arterialMedianWidth)<.01);
  }
});

test('BDAMI carries three tight lanes each way while the new brick deck stays closed',()=>{
  assert.equal(bdamiLaneBlend(bdamiWorks.laneStart),0);
  assert.equal(bdamiLaneBlend(bdamiWorks.laneEnd),0);
  for(const z of [-26,6,44]){
    assert.equal(bdamiLaneBlend(z),1);
    for(const southbound of [true,false]){
      const {road,s}=bdamiApproach(z,southbound);
      for(const offset of [-bdamiWorks.laneSpacing,0,bdamiWorks.laneSpacing]){
        assert.equal(drivableSurface(roadPose(road,s,offset)).road.id,road.id);
      }
    }
    const {west,xScale}=arterialSection(z);
    const construction={x:west.x-(arterialWidth/2+bdamiWorks.outerGap+4)*xScale,z,y:west.y};
    assert.ok(inBdamiWorks(construction));
    assert.equal(drivableSurface(construction),null);
  }
  const views=panoramaPoints[3].views;
  assert.deepEqual(views.map(view=>view.name),['Ke KIIC','Ke Novotel']);
  assert.ok(Math.cos(views[0].camera.yaw-views[1].camera.yaw)<-.95);
  assert.ok(views.every(view=>drivableSurface(view.camera)));
});

test('the circular Novotel roundabout has room for a full turn with a container trailer',()=>{
  const {center,radius,islandRadius}=novotelRoundabout;
  assert.equal(drivableSurface(center),null);
  for(let i=0;i<48;i++){
    const angle=i*Math.PI/24;
    const at=(a,r)=>({x:center.x+r*Math.cos(a),z:center.z+r*Math.sin(a),y:center.y});
    const tractor=at(angle,radius+1.8);
    const tangent=angle+Math.PI/2;
    const {width,cabFront,hinge,trailerRear,trailerAxle}=containerDimensions;
    assert.equal(drivableSurface(at(angle,islandRadius-.4)),null);
    const hitch={x:tractor.x-Math.cos(tangent)*hinge,z:tractor.z-Math.sin(tangent)*hinge,y:center.y};
    const axle=at(angle-(trailerAxle+hinge)/(radius+1.8),radius+1.8);
    const yaw=Math.atan2(hitch.z-axle.z,hitch.x-axle.x);
    for(const [origin,direction,longitudinal] of [[tractor,tangent,cabFront],[hitch,yaw,-trailerRear]]){
      for(const side of [-1,1]){
        const lateral=side*width/2;
        const corner={x:origin.x+Math.cos(direction)*longitudinal-Math.sin(direction)*lateral,
          z:origin.z+Math.sin(direction)*longitudinal+Math.cos(direction)*lateral,y:center.y};
        assert.ok(drivableSurface(corner),`container leaves paving at angle ${angle}`);
      }
    }
  }
});

test('the shorter Novotel and BDAMI approaches run straight into wider roundabout entries',()=>{
  assert.ok(roadById['loop-2'].length<previousLoopById['loop-2'].length*.69);
  assert.ok(Math.abs(roadById['loop-3'].length/previousLoopById['loop-3'].length-2/3)<.03);
  const {center,approachNorth,approachSouth}=novotelRoundabout;
  for(const [start,end] of [[approachNorth-83,approachNorth-8],[approachSouth+8,180]]){
    for(const side of ['east','west']) {
      const a=arterialSection(start)[side],b=arterialSection(end)[side];
      for(let z=start+5;z<end;z+=5) {
        const expected=a.x+(b.x-a.x)*(z-start)/(end-start);
        assert.ok(Math.abs(arterialSection(z)[side].x-expected)<.05);
      }
    }
  }
  for(const [id,z] of [['loop-2',center.z-42],['loop-3',center.z+39]]){
    const road=roadById[id];
    const {s}=projectOnRoad(road,arterialSection(z).east);
    assert.ok(roadWidth(road,s)>arterialWidth+3);
    assert.ok(drivableSurface(roadPose(road,s,-6.5),-.15));
  }
  assert.ok(panoramaPoints[2].views.every(({camera})=>drivableSurface(camera)));
});

test('frontage lanes split and rejoin, with planted strips under the outer gate piers',()=>{
  for(const id of ['frontage-east','frontage-west']){
    const road=roadById[id];
    for(let s=15;s<road.length-10;s+=6) assert.ok(drivableSurface(roadPose(road,s)));
    for(const s of [0,road.length]){
      const p=roadPose(road,s);
      assert.ok(drivableSurface(p).road.arterial);
    }
  }
  const z=sundaneseGate.z;
  const [,left,right]=arterialPlanting(z);
  for(const strip of [left,right]) {
    assert.ok(strip.east-strip.west>2);
    assert.equal(drivableSurface({x:(strip.west+strip.east)/2,z,y:strip.y},.35),null);
  }
});

test('the junction pavement connects both straight approaches without extending through Lebak Sari',()=>{
  const {center,pavilion,kiosk}=perumnasJunction;
  for(let x=center.x;x<perumnasBoulevard.west-1;x+=2.1){
    for(const z of [center.z-9,center.z,center.z+10]) assert.ok(drivableSurface({x,z}));
  }
  assert.equal(drivableSurface({x:center.x-45,z:center.z}),null);
  for(const [localX,localZ,width,depth] of [[6.8,-.15,20.6,8.85],[-15.95,-1.35,8.5,7.2],
    [-19,13.7,.72,.86],[-8.1,13.7,.72,.86],[-5,15,4,3],[10,15,21,3]]) {
    const cos=Math.cos(pavilion.yaw),sin=Math.sin(pavilion.yaw);
    const x=pavilion.x+localX*cos-localZ*sin,z=pavilion.z+localX*sin+localZ*cos;
    assert.ok(roadsideFootprintClear({x,z,width,depth,yaw:pavilion.yaw}));
  }
  assert.ok(roadsideFootprintClear({...kiosk,width:9,depth:7}));
});

test('Lebak Sari has a paved entrance on its side of the continuous divider',()=>{
  const gate=perumnasJunction.pavilion;
  for(let t=11;t<=27;t+=1.25) {
    for(const along of [-16,-13.55,-11]) {
      const x=gate.x+Math.cos(gate.yaw)*along-Math.sin(gate.yaw)*t;
      const z=gate.z+Math.sin(gate.yaw)*along+Math.cos(gate.yaw)*t;
      assert.ok(drivableSurface({x,z},-.08));
    }
  }
  for(let x=110;x<=130;x+=2) {
    assert.ok(drivableSurface({x,z:-307-(x-110)*.26},-.1));
  }
  const throughJunction=arterialPlanting(perumnasJunction.center.z)[0];
  assert.ok(throughJunction);
  assert.equal(drivableSurface({x:(throughJunction.west+throughJunction.east)/2,z:perumnasJunction.center.z}),null);
});

test('the Perumnas U-turn is paved throughout and clears the nearby buildings and paddy banks',()=>{
  const {construction,towers,paddies}=perumnasNorth;
  for(const footprint of [construction,...towers,...paddies]) {
    assert.ok(roadsideFootprintClear(footprint),`footprint at ${footprint.x}, ${footprint.z}`);
  }
  const roads=['loop-24','loop-25','loop-26'].map(id=>roadById[id]);
  for(const [i,road] of roads.slice(0,2).entries()) {
    const next=roads[i+1];
    const incoming=roadPose(road,road.length),outgoing=roadPose(next,0);
    assert.ok(Math.cos(incoming.yaw-outgoing.yaw)>.95);
    for(const [link,start,end] of [[road,road.length-17,road.length],[next,0,17]]) {
      for(let s=start;s<=end;s+=1.5) for(const offset of [-2.7,0,2.7]) {
        assert.ok(drivableSurface(roadPose(link,s,offset),-.12));
      }
    }
  }
  for(let s=-22;s<=-4;s++) {
    for(const offset of [-2.5,0,2.5]) assert.ok(drivableSurface(roadPose(perumnasMedian,s,offset),-.4));
  }
  for(const [road,start,end] of [[roads[0],roads[0].length-38,roads[0].length],[roads[1],0,38]]) {
    for(let s=start;s<end-.5;s+=.5) {
      const a=roadPose(road,s),b=roadPose(road,s+.5);
      const delta=b.yaw-a.yaw;
      assert.ok(Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))<.065);
      assert.equal(vehiclesOverlap(vehicleBodies(a,fleet.truck.body),nearbyDividerBodies(a)),false);
    }
  }
  assert.ok(panoramaPoints.slice(24).every(mark=>mark.views.every(({camera:{x,z}})=>drivableSurface({x,z}))));
});

test('the U-turn guide has straight parallel ends and a constant-radius bend on the pavement',()=>{
  const guide=perumnasTurnMarking;
  const entry=roadPose(guide,0),exit=roadPose(guide,guide.length);
  assert.ok(Math.cos(entry.yaw-exit.yaw)<-.999);
  const a=guide.points[1],b=guide.points.at(-2);
  const x=(a.x+b.x)/2,z=(a.z+b.z)/2,radius=Math.hypot(a.x-x,a.z-z);
  for(const point of guide.points.slice(1,-1)) {
    assert.ok(Math.abs(Math.hypot(point.x-x,point.z-z)-radius)<.001);
  }
  for(let s=0;s<=guide.length;s+=.4) {
    for(const edge of [-.08,.08]) assert.ok(drivableSurface(roadPose(guide,s,edge),-.15));
  }
});

test('the Shell exit connects the forecourt to the slow lane with a rounded downstream merge',()=>{
  const entry=roadById['shell-access'],exit=roadById['shell-exit'],slow=roadById['shell-slow'];
  const forecourt=roadPose(entry,entry.length),start=roadPose(exit,0);
  for(let i=0;i<=20;i++) {
    const t=i/20,x=forecourt.x+(start.x-forecourt.x)*t,z=forecourt.z+(start.z-forecourt.z)*t;
    assert.ok(drivableSurface({x,z},-.3),`forecourt at ${x}, ${z}`);
  }
  for(let s=0;s<=exit.length;s+=.8) for(const offset of [-2.4,0,2.4]) {
    assert.ok(drivableSurface(roadPose(exit,s,offset),-.15));
  }
  const merge=roadPose(exit,exit.length),match=projectOnRoad(slow,merge);
  assert.ok(match.distance<slow.width/2-1);
  assert.ok(Math.cos(merge.yaw-roadPose(slow,match.s).yaw)>.99);
});

test('Shell and Rosela use paved slow lanes outside a half-meter planted median',()=>{
  const {hospital,station}=perumnasNorth;
  for(const [site,localX,localZ,width,depth] of [[hospital,1.3,-4.1,38.5,13.2],
    [hospital,-24.5,13.36,3.24,1.16],[station,0,0,32,13.4],[station,2,10.33,26.3,5.95]]) {
    const cos=Math.cos(site.yaw),sin=Math.sin(site.yaw);
    const x=site.x+localX*cos-localZ*sin,z=site.z+localX*sin+localZ*cos;
    assert.ok(roadsideFootprintClear({x,z,width,depth,yaw:site.yaw}));
  }
  const north=roadById['loop-24'],south=roadById['loop-25'],through=roadById['lebak-through'];
  for(let s=6;s<perumnasMedian.length-6;s+=11){
    const p=roadPose(perumnasMedian,s);
    const east=p.z<south.points.at(-1).z-3?south:through;
    const gap=[north,east].reduce((width,road)=>width+projectOnRoad(road,p).distance-road.width/2,0);
    assert.ok(Math.abs(gap-.50)<.025);
    assert.equal(drivableSurface(p,.45),null);
    if(p.z>=-342) continue;
    for(const [main,slow] of [[north,roadById['rosela-slow']],[south,roadById['shell-slow']]]) {
      const a=roadPose(main,projectOnRoad(main,p).s);
      const b=roadPose(slow,projectOnRoad(slow,p).s);
      assert.ok(drivableSurface(a,-.01));
      assert.ok(drivableSurface(b,-.01));
    }
  }
  for(const [access,lane] of [['rosela-access','rosela-slow'],['shell-access','shell-slow']]){
    const driveway=roadById[access];
    const frontage=roadById[lane];
    const start=roadPose(driveway,0),end=roadPose(driveway,driveway.length);
    assert.ok(projectOnRoad(frontage,start).distance<frontage.width/2);
    assert.equal(drivableSurface(end).road.id,access);
    assert.ok(Math.cos(start.yaw-end.yaw)<.9);
    for(let s=0;s<=driveway.length;s+=1.15) for(const offset of [-1.8,0,1.8]) {
      assert.ok(drivableSurface(roadPose(driveway,s,offset),-.1));
    }
  }
  assert.equal(drivableSurface(panoramaPoints[23].views[0].camera).road.id,north.id);
});

test('the median runs on one straight line from the U-turn to the Novotel entry',()=>{
  const start=perumnasMedian.points[0];
  const end=novotelRoundabout.approachNorth;
  const last=arterialPlanting(end)[0];
  const endX=(last.west+last.east)/2;
  for(let z=start.z;z<end;z+=2.5) {
    const section=arterialPlanting(z)[0];
    const expected=start.x+(endX-start.x)*(z-start.z)/(end-start.z);
    assert.ok(Math.abs((section.west+section.east)/2-expected)<.001);
    assert.equal(drivableSurface({x:expected,z},.45),null);
  }
  assert.equal(arterialPlanting(end+.01)[0],null);
});

test('all four slow lanes have solid dividers and remain playable at both merge ends',()=>{
  const strips=plantedDividers.filter(divider=>divider.service);
  assert.equal(strips.length,4);
  for(const {sections} of strips) {
    const {west,east,y,z}=sections[Math.floor(sections.length/2)];
    const center={x:(west+east)/2,y,z,yaw:0};
    assert.equal(drivableSurface(center,.45),null);
    const a={...center,x:west-4},b={...center,x:east+4};
    assert.ok(vehicleMotionFraction(a,b,fleet.pickup.body,nearbyDividerBodies(center))<1);
  }
  for(const id of ['shell-slow','rosela-slow','frontage-east','frontage-west']) {
    const lane=roadById[id];
    for(let s=0;s<=lane.length;s+=2) {
      for(const side of [-1.8,0,1.8]) assert.ok(drivableSurface(roadPose(lane,s,side),-.12),id);
    }
    assert.ok(drivableSurface(roadPose(lane,lane.length),-.12),id);
  }
});

test('both lanes continue from Shell through Lebak without steering off the straight alignment',()=>{
  const shell=roadById['loop-25'],after=roadById['loop-2'];
  const beforeJunction=projectOnRoad(shell,arterialSection(-443).east).s;
  const straight=roadPose(shell,beforeJunction);
  for(let traveled=0;traveled<=148;traveled++) {
    for(const side of [-2,2]) {
      const p={x:straight.x+Math.cos(straight.yaw)*traveled-Math.sin(straight.yaw)*side,
        z:straight.z+Math.sin(straight.yaw)*traveled+Math.cos(straight.yaw)*side};
      assert.ok(drivableSurface(p,-.55),JSON.stringify(p));
      if(traveled<shell.length-beforeJunction) assert.ok(projectOnRoad(shell,p).s>=beforeJunction-1);
    }
  }
  const link=roadById['lebak-through'];
  const beginning=roadPose(after,0);
  const station=projectOnRoad(link,beginning).s;
  const joining=roadPose(link,station);
  const ahead=roadPose(link,station+2);
  assert.ok(Math.hypot(beginning.x-joining.x,beginning.z-joining.z)<.01);
  assert.ok(Math.abs(beginning.yaw-Math.atan2(ahead.z-joining.z,ahead.x-joining.x))<.005);
});

test('the wider Novotel and Lebak turns fit a truck footprint and keep broad turning radii',()=>{
  const turns=[
    ['loop-1',-51,[0],11],['loop-26',57,[0],13],['lebak-slow-turn',48,[0],18],
    ['loop-2',-105,[-2.1,2.1],14],['loop-3',95,[-2.1,2.1],14],
    ['loop-22',-100,[-2.1,2.1],14],['loop-23',110,[-2.1,2.1],14],
  ];
  for(const [id,span,lanes,minRadius] of turns) {
    const road=roadById[id],start=span<0?road.length+span:0,end=span<0?road.length:Math.min(road.length,span);
    for(let s=start+.65;s<end-.65;s+=.65) {
      const headingChange=roadPose(road,s+.5).yaw-roadPose(road,s-.5).yaw;
      assert.ok(Math.abs(Math.atan2(Math.sin(headingChange),Math.cos(headingChange)))<1/minRadius,id);
      for(const lane of lanes) {
        const pose=roadPose(road,s,lane);
        const bodies=vehicleBodies(pose,fleet.truck.body);
        assert.equal(vehiclesOverlap(bodies,nearbyDividerBodies(pose)),false,id);
        for(const {x,y,z,cos,sin,halfLength,halfWidth} of bodies) {
          for(const front of [-halfLength,halfLength]) for(const side of [-halfWidth,halfWidth]) {
            assert.ok(drivableSurface({x:x+front*cos-side*sin,y,z:z+front*sin+side*cos},-.1),id);
          }
        }
      }
    }
  }
});
