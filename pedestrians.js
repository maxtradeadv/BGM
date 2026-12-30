import * as T from 'three';
import { atPerumnasRoundabout } from './corridor.js';

const topColors=[0x546d82,0xa15b50,0xd3b178,0x739173,0x675772,0xe0dad0];
const skinColors=[0x986d50,0xaf7c55,0xbb8d66,0x805938];

export function addPerumnasPedestrians(scene, frontages) {
  const crowd=new T.Group();
  scene.add(crowd);
  const paint=new T.MeshStandardMaterial({roughness:.87});
  const sphere=new T.SphereGeometry(1,10,7);
  const cloth=new T.CylinderGeometry(.87,1,1,8);
  const canopy=new T.SphereGeometry(1,12,5,0,Math.PI*2,0,Math.PI*.41);
  const parts=new Map();
  const handles=[];
  function piece(parent, geometry, color, x,y,z, sx,sy,sz) {
    const joint=new T.Object3D();
    joint.position.set(x,y,z);
    joint.scale.set(sx,sy,sz);
    parent.add(joint);
    if (!parts.has(geometry)) parts.set(geometry,[]);
    parts.get(geometry).push({joint,color:new T.Color(color)});
    return joint;
  }
  function pivot(parent,x,y,z) {
    const joint=new T.Object3D();
    joint.position.set(x,y,z);
    parent.add(joint);
    return joint;
  }

  for (const {frame,x,z,floor,range=0,inside=false,shelter=false} of frontages) {
    const i=handles.length;
    const entry=pivot(crowd,frame.position.x,frame.position.y+floor,frame.position.z);
    entry.rotation.y=frame.rotation.y;
    const root=pivot(entry,x,0,z);
    root.scale.setScalar(.89+(i%5)*.043);
    const skin=skinColors[i%skinColors.length], shirt=topColors[i%topColors.length];
    const trousers=i%3===0?0x444744:0x283945;
    piece(root,cloth,shirt,0,1.17,0,.235,.46,.125);
    piece(root,sphere,trousers,0,.91,0,.185,.12,.12);
    piece(root,cloth,skin,0,1.42,0,.052,.12,.054);
    const head=pivot(root,0,1.57,0);
    piece(head,sphere,skin,0,0,0,.111,.137,.107);
    piece(head,sphere,skin,0,-.018,.095,.032,.033,.029);
    const hair=i%4===0?0x594d65:0x242320;
    piece(head,sphere,hair,0,.057,-.022,.115,.104,.103);
    const legs=[],arms=[];
    for (const side of [-1,1]) {
      const hip=pivot(root,side*.100,.89,0);
      const knee=pivot(hip,0,-.398,0);
      piece(hip,cloth,trousers,0,-.208,0,.077,.42,.075);
      piece(knee,cloth,trousers,0,-.193,0,.061,.40,.063);
      piece(knee,sphere,0x272925,0,-.42,.044,.071,.045,.129);
      const arm=pivot(root,side*.222,1.34,0);
      piece(arm,cloth,shirt,0,-.102,0,.062,.22,.066);
      piece(arm,cloth,skin,0,-.286,0,.043,.19,.043);
      piece(arm,sphere,skin,0,-.388,0,.044,.062,.042);
      legs.push({hip,knee});
      arms.push(arm);
    }
    if (i%4===2) piece(root,sphere,0x5a4537,-.18,1.19,-.087,.105,.22,.103);

    let umbrella;
    if (shelter) {
      umbrella=pivot(root,.14,1.91,.24);
      piece(umbrella,canopy,i%2?0x4d697e:0x806354,0,0,0,.60,.24,.60);
      piece(umbrella,cloth,0x363939,0,-.37,0,.016,.80,.016);
    }
    const outward=Math.sign(z);
    handles.push({root,head,legs,arms,umbrella,x,range,outward,inside,phase:i*2.28,pace:1.52+(i%4)*.1});
  }

  const models=[];
  for (const [geometry,items] of parts) {
    const mesh=new T.InstancedMesh(geometry,paint,items.length);
    mesh.castShadow=true;
    mesh.receiveShadow=true;
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    items.forEach(({color},index)=>mesh.setColorAt(index,color));
    crowd.add(mesh);
    models.push({mesh,items});
  }
  const hiddenMatrix=new T.Matrix4().makeTranslation(0,-10000,0);
  let time=0;
  return (dt,camera,rain)=>{
    crowd.visible=atPerumnasRoundabout(camera.position,125);
    if (!crowd.visible) return;
    time+=dt;
    for (const person of handles) {
      const {root,head,legs,arms,umbrella,x,range,outward,inside,phase,pace}=person;
      const walkTime=time*pace/(range||1)+phase;
      const drive=Math.cos(walkTime);
      const moving=Math.min(1,Math.abs(drive*range));
      const stride=time*7.8+phase;
      const swing=Math.sin(stride)*.47*moving;
      const covered=Boolean(umbrella && rain>.26);
      root.position.x=x+Math.sin(walkTime)*range;
      root.rotation.y=range?Math.atan2(drive,outward*.23):(outward*(inside?-1:1)>0?0:Math.PI);
      root.position.y=.052*Math.abs(Math.sin(stride))*moving;
      head.rotation.y=Math.sin(time*.77+phase)*.26;
      for (const [i,{hip,knee}] of legs.entries()) {
        const step=i===0?swing:-swing;
        hip.rotation.x=step;
        knee.rotation.x=Math.max(0,-step)*1.28;
        arms[i].rotation.x=covered && i===1?-1.12:-step*.91;
      }
      if (umbrella) umbrella.visible=covered;
    }
    crowd.updateMatrixWorld(true);
    for (const {mesh,items} of models) {
      items.forEach(({joint},i)=>mesh.setMatrixAt(i,joint.parent.visible?joint.matrixWorld:hiddenMatrix));
      mesh.instanceMatrix.needsUpdate=true;
    }
  };
}
