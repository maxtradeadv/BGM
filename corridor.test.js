import assert from 'node:assert/strict';
import test from 'node:test';
import { drivableSurface, fieldRoute, network, panoramaPoints, perumnasRoundabout, roadById, roadPose } from './corridor.js';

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
