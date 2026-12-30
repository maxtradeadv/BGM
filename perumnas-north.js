import * as T from 'three';
import { drivableSurface, perumnasNorth, roadById, roadPose } from './corridor.js';

function site(parent,{x,z,yaw}) {
  const group=new T.Group();
  group.position.set(x,0,z);
  group.rotation.y=-yaw;
  parent.add(group);
  return group;
}

function shellEmblem() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff8e5';
  ctx.fillRect(0,0,128,128);
  ctx.fillStyle='#ffd42c';
  ctx.strokeStyle='#bc2926';
  ctx.lineWidth=5.5;
  ctx.lineJoin='round';
  ctx.beginPath();
  ctx.moveTo(42,100);
  ctx.lineTo(21,88);
  ctx.bezierCurveTo(9,64,21,33,42,25);
  ctx.bezierCurveTo(54,14,74,14,86,25);
  ctx.bezierCurveTo(107,33,119,64,107,88);
  ctx.lineTo(86,100);
  ctx.lineTo(71,100);
  ctx.quadraticCurveTo(64,107,57,100);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth=3;
  for (const [x,y] of [[23,50],[34,34],[50,24],[64,20],[78,24],[94,34],[105,50]]) {
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(64+(x-64)*.28,95);
    ctx.stroke();
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({map,roughness:.61,side:T.DoubleSide});
}

function panel(parent,surface,x,y,z,width,height) {
  const mesh=new T.Mesh(new T.PlaneGeometry(width,height),surface);
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
}

function fuelStation(structure,night,{box,concrete,glow}) {
  const {forecourt,station}=perumnasNorth;
  const asphalt=concrete.clone();
  asphalt.color.set(0xa69b86);
  const yard=site(structure,forecourt);
  box(yard,asphalt,0,-.083,0,forecourt.width,.154,forecourt.depth);
  const frame=site(structure,station);
  const lit=site(night,station);
  const brand=shellEmblem();
  const white=0xe2dcd0, yellow=0xf8bf1d, red=0xb72224;

  box(frame,white,0,5.07,0,32,.46,13.4);
  for(const side of [-1,1]) {
    box(frame,yellow,0,5.13,side*6.7,32.16,.40,.11);
    box(frame,red,0,4.88,side*6.71,32.18,.14,.11);
    box(frame,yellow,side*16.04,5.13,0,.12,.4,13.44);
    box(frame,red,side*16.05,4.88,0,.12,.14,13.44);
    panel(frame,brand,3.9,5.16,side*6.78,1.33,1.27);
  }
  for(const x of [-11.1,0,10.6]) {
    for(const z of [-3.0,3.5]) {
      box(frame,0xcfc9ba,x,2.48,z,.48,4.96,.49);
      glow(lit,0xfff0ca,x,4.79,z+1.05,1.15,.08,.53);
    }
    box(frame,0x898777,x,.09,.75,1.1,.19,7.0);
    for(const z of [-1.92,3.0]) {
      box(frame,white,x,1.02,z,.69,1.71,.45);
      box(frame,0x2d3434,x,1.33,z-.231,.45,.6,.026);
      box(frame,red,x,.55,z-.239,.68,.23,.037);
      box(frame,yellow,x,1.80,z,.73,.17,.49);
      const hose=new T.CatmullRomCurve3([
        new T.Vector3(x+.35,1.61,z),new T.Vector3(x+.58,.74,z),
        new T.Vector3(x+.48,.37,z),new T.Vector3(x+.26,1.21,z-.23),
      ]);
      frame.add(new T.Mesh(new T.TubeGeometry(hose,9,.019,5,false),new T.MeshStandardMaterial({color:0x242623})));
    }
    for(const z of [-2.65,3.88]) box(frame,yellow,x,.47,z,.14,.92,.14);
  }

  box(frame,white,2,1.67,10.33,26.3,3.34,5.95);
  box(frame,0xbebbb0,2,3.42,10.05,27.0,.31,6.75);
  for(const x of [-8,-4,0,4,8,12]) {
    box(frame,0x444f4c,x,1.26,7.33,3.37,1.96,.13);
    box(frame,red,x,2.59,7.28,3.43,.23,.10);
  }
  for(const x of [-12.8,-8.7,-4.6,-.5,3.6,7.7,11.8]) {
    box(frame,0xe0c367,x,.013,-8.48,.085,.032,4.0);
  }
  box(frame,0xaaa99e,-13.2,2.83,-8.4,.39,5.66,.39);
  box(frame,red,-13.2,5.30,-8.4,1.51,1.71,.27);
  panel(frame,brand,-13.2,5.54,-8.56,1.33,1.21);
  box(frame,0xddd6c2,-13.2,4.73,-8.56,1.25,.24,.075);

  box(frame,0xa3a39b,-17.55,2.73,7.5,.077,5.46,.077);
  box(frame,0xbe3030,-17.04,5.03,7.5,.98,.27,.035);
  box(frame,0xf1ede1,-17.04,4.76,7.5,.98,.27,.035);
}

function apartments(parent,box) {
  for(const plan of perumnasNorth.towers) {
    const frame=site(parent,plan);
    const {width,depth,floors,color}=plan;
    const step=2.8,total=floors*step;
    box(frame,color,0,total/2,0,width,total,depth);
    box(frame,0xadb0a4,0,total+.42,0,width+.35,.84,depth+.35);
    box(frame,0x9f9a89,width*.21,total+.95,0,4.5,1.9,5.2);
    for(let floor=1;floor<floors;floor++) {
      const y=floor*step;
      for(const side of [-1,1]) {
        box(frame,0xbab6a6,0,y+.08,side*(depth/2+.17),width,.14,.49);
        for(let bay=-3;bay<=3;bay++) {
          const x=bay*width/7.4;
          box(frame,0x586960,x,y+1.20,side*(depth/2+.04),width*.084,1.47,.10);
          box(frame,0x9c998a,x,y+.48,side*(depth/2+.31),width*.105,.32,.16);
        }
        for(let bay=-2;bay<=2;bay++) {
          box(frame,0x697369,side*(width/2+.055),y+1.31,bay*depth/5.8,.13,1.43,depth*.082);
        }
      }
    }
  }
}

function unfinishedApartment(parent,box) {
  const plan=perumnasNorth.construction;
  const frame=site(parent,plan);
  const {width,depth,floors}=plan;
  const step=3.08;
  const bays=[-15.7,-10.5,-5.2,0,5.2,10.5,15.7];
  for(let floor=0;floor<=floors;floor++) {
    const y=floor*step;
    const slab=floor%3===0?0x928e82:0x9a978c;
    box(frame,slab,0,y-.06,0,width,.34,depth);
    for (const z of [-8.1,0,8.1]) {
      box(frame,0x888479,0,y-.31,z,width-.55,.37,.47);
      if (floor===floors) continue;
      for (const x of bays) box(frame,0xa6a295,x,y+step*.47,z,.52,step+.12,.62);
    }
    if (floor<floors && floor>1) box(frame,0x8e8b81,13.8,y+1.41,2.4,3.64,2.82,3.1);
    if (floor>=floors-2) for(const x of [-14.4,-7.9,.35,8.4,14.8]) {
      box(frame,0x625d51,x,y+.52,-8.85,.032,1.3,.04).rotation.x=-.20;
      box(frame,0x625d51,x+.17,y+.38,8.54,.033,.86,.034).rotation.x=.17;
    }
  }
}

function riceBanks(parent,{box,material}) {
  const water=new T.MeshPhysicalMaterial({color:0x828b68,roughness:.33,metalness:.26});
  for(const [i,plot] of perumnasNorth.paddies.entries()) {
    const {width,depth}=plot;
    const frame=site(parent,plot);
    const mud=material(i%3===1?0x77724c:0x716446);
    box(frame,mud,0,-.135,0,width,.10,depth);
    box(frame,water,0,-.074,0,width-2.3,.023,depth-2.3);
    for(const side of [-1,1]) {
      box(frame,0x7a7a51,side*(width/2-.51),-.005,0,1.04,.23,depth);
      box(frame,0x777342,0,-.005,side*(depth/2-.51),width-2.05,.23,1.04);
    }
    if (width>30) box(frame,0x7f774f,0,-.008,0,.81,.21,depth-1.62);
  }
}

function perumnasTurnSign(parent,box) {
  const road=roadById['loop-24'];
  const p=roadPose(road,road.length-22,-road.width/2-1.3);
  const frame=site(parent,{...p,yaw:p.yaw+Math.PI/2});
  box(frame,0x77776c,0,1.27,0,.083,2.54,.083);
  const board=new T.Mesh(new T.PlaneGeometry(.86,.86),new T.MeshStandardMaterial({color:0x26589a,side:T.DoubleSide}));
  board.position.y=2.41;
  frame.add(board);
  const arrow=new T.Shape();
  arrow.moveTo(.23,-.25);
  arrow.lineTo(.23,.08);
  arrow.bezierCurveTo(.23,.38,-.21,.38,-.21,.08);
  arrow.lineTo(-.21,-.03);
  arrow.lineTo(-.33,-.03);
  arrow.lineTo(-.15,-.26);
  arrow.lineTo(.03,-.03);
  arrow.lineTo(-.09,-.03);
  arrow.lineTo(-.09,.08);
  arrow.bezierCurveTo(-.09,.22,.10,.22,.10,.08);
  arrow.lineTo(.10,-.25);
  arrow.closePath();
  const icon=new T.Mesh(new T.ShapeGeometry(arrow),new T.MeshStandardMaterial({color:0xf7f2df,side:T.DoubleSide}));
  icon.position.set(0,2.41,.009);
  frame.add(icon);
}

function stationTrees(group,{box,trees,beam}) {
  for(const [x,z,h] of [[220,-434,6.4],[218,-416,7.7],[236,-413,8.9],[250,-420,7.2],[259,-425,7.9]]) {
    const base=new T.Vector3(x,0,z);
    box(group,0x777642,x,.07,z,3.5,.21,1.65);
    beam(group,0x685a3d,base,new T.Vector3(x+.24,h*.78,z+.51),h*.046);
    for(let i=0;i<6;i++) {
      const crown=new T.Mesh(trees.leaf,trees.foliage);
      crown.position.set(x+Math.sin(i*2.1)*1.72,h*.67+(i%3)*.50,z+Math.cos(i*2.1)*1.52);
      crown.scale.set(1.7,.98,1.2);
      crown.rotation.set(i*.34,i*1.83,.4);
      group.add(crown);
    }
  }
}

function utilityWires(parent,box) {
  const poles=[{x:200,z:-502,height:9.9},{x:233,z:-474,height:9.3},{x:276,z:-457,height:9.6}];
  const points=[];
  for(const [i,p] of poles.entries()) {
    box(parent,0x74766b,p.x,p.height/2,p.z,.17,p.height,.22);
    box(parent,0x6c6d61,p.x,p.height-.42,p.z,.14,.13,1.03);
    if(i===0) continue;
    const q=poles[i-1];
    for(const offset of [-.42,0,.42]) {
      const start=new T.Vector3(q.x,q.height-.34,q.z+offset);
      const end=new T.Vector3(p.x,p.height-.34,p.z+offset);
      const slack=t=>start.clone().lerp(end,t).add(new T.Vector3(0,-.68*Math.sin(Math.PI*t),0));
      for(let j=0;j<12;j++) points.push(slack(j/12),slack((j+1)/12));
    }
  }
  parent.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color:0x464941})));
}

export function buildPerumnasNorth(structure,night,deps) {
  riceBanks(structure,deps);
  roselaHospital(structure,deps);
  plantedDividers(structure,night,deps);
  apartments(structure,deps.box);
  unfinishedApartment(structure,deps.box);
  fuelStation(structure,night,deps);
  stationTrees(structure,deps);
  utilityWires(structure,deps.box);
  perumnasTurnSign(structure,deps.box);
}

function roselaHospital(parent,{box,material,concrete,vehicle,beam,trees}) {
  const frame=site(parent,perumnasNorth.hospital);
  const pale=0xe1ded3,green=0x72a957,frameGreen=0x3f7c62;
  const pavement=concrete.clone();
  pavement.color.set(0xb1a58b);
  box(frame,pavement,0,-.065,7.9,42,.12,12.3);
  box(frame,pale,1.3,6.26,-4.1,38.5,12.52,13.2);
  box(frame,0xc5c4b6,-18.05,5.95,-5.18,3.24,11.9,10.94);
  for(const y of [3.22,6.38,9.58,12.52]) {
    box(frame,green,1.33,y,2.63,38.51,.23,.29);
    box(frame,frameGreen,-15.3,y,3.09,6.8,.36,2.18);
    if(y<10) {
      box(frame,0xbcc1ad,-15.3,y+.76,4.14,6.7,.15,.11);
      for(let x=-18.4;x<-12;x+=.87) box(frame,0xc7cabe,x,y+.44,4.16,.081,.63,.08);
    }
  }
  for(const x of [-9,-4,0,3,9,13,17]) {
    for(const y of [5,8.22,11.27]) box(frame,0x7b8177,x,y,2.56,.68,.33,.10);
    box(frame,0x505b50,x,1.55,2.63,2.05,2.08,.12);
    box(frame,pale,x-1.14,1.54,2.70,.18,2.54,.27);
  }
  box(frame,0x619183,4.5,6.63,2.67,4.2,11.75,.32);
  for(const y of [2.10,4.29,6.48,8.67,10.86]) {
    box(frame,0x547974,4.5,y,2.852,4.1,.061,.11);
  }
  box(frame,green,16.1,3.32,3.12,8.6,.28,1.55);
  box(frame,0xb3ad9d,-14.8,1.56,3.66,.32,3.12,.36);
  for(const side of [-1,1]) {
    box(frame,0x8c735d,-15.1,12.39,-5.0+side*3.05,11.6,.24,6.95).rotation.x=side*.41;
  }

  const canvas=document.createElement('canvas');
  canvas.width=640;canvas.height=100;
  const ctx=canvas.getContext('2d');
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 79px Arial';
  ctx.shadowColor='#4b5749';ctx.shadowOffsetY=3;
  ctx.fillStyle='#f5f1d8';ctx.fillText('RS ROSELA',320,52);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  panel(frame,new T.MeshStandardMaterial({map,roughness:.84,alphaTest:.4}),-2.55,13.16,2.79,9.55,1.45);

  for(const [x,z,paint] of [[-5.7,7.75,0xe2e3db],[1.3,7.85,0x2d4c4c],[11.8,7.9,0xd8d8cb],[16.7,7.85,0xa9adab]]) {
    const parked=vehicle('car',paint,false,Math.round(x+7));
    parked.rotation.y=Math.PI/2;
    parked.position.set(x,.015,z);
    parked.remove(parked.userData.lights);
    frame.add(parked);
    box(frame,0xcac098,x-1.36,.006,z,.09,.023,4.82);
  }

  const steel=0x6f7770;
  for(const x of [-25.8,-23.25]) {
    const pole=box(frame,0xa5a292,x,4.72,14.6,.22,9.44,.24);
    pole.rotation.z=(x<-24?-.04:.03);
    for(const y of [2.75,5.50,8.25]) box(frame,steel,x,y,14.62,.29,.105,.34);
  }
  box(frame,steel,-24.5,4.92,14.58,3.22,.17,1.13);
  box(frame,0x8e978d,-24.5,5.51,14.62,1.69,1.07,.89);
  for(let x=-25.24;x<=-23.7;x+=.13) box(frame,steel,x,5.49,15.10,.046,.86,.13);
  for(const x of [-24.88,-24.48,-24.09]) box(frame,0x6e6049,x,6.09,14.59,.091,.33,.10);
  box(frame,0x718c7d,-25.05,1.13,14.3,.89,1.55,.53);
  const cables=[];
  for(const [x,y] of [[-24.5,8.35],[-23.0,8.16],[-21.5,8.04]]) {
    const a=new T.Vector3(x,y,14.58),b=new T.Vector3(22,y-.51,14.01);
    const sag=t=>a.clone().lerp(b,t).add(new T.Vector3(0,-.67*Math.sin(Math.PI*t),0));
    for(let i=0;i<15;i++) cables.push(sag(i/15),sag((i+1)/15));
  }
  box(frame,steel,22,4.38,14.02,.16,8.77,.18);
  frame.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(cables),new T.LineBasicMaterial({color:0x494a40})));
  for(const [x,z,h] of [[-25.5,8.4,9.6],[26,4.4,8.2]]) plantSmallTree(frame,{x,y:0,z},h,{beam,trees});
}

function plantSmallTree(parent,p,height,{beam,trees}) {
  const root=new T.Vector3(p.x,p.y,p.z);
  const fork=root.clone().add(new T.Vector3(.19,height*.67,.26));
  beam(parent,0x675e46,root,fork,.28);
  for(let i=0;i<7;i++) {
    const crown=new T.Mesh(trees.leaf,trees.foliage);
    crown.position.copy(fork).add(new T.Vector3(Math.sin(i*2.1)*height*.22,(i%3)*height*.12,Math.cos(i*2.1)*height*.23));
    crown.scale.set(height*.29,height*.23,1);
    crown.rotation.set(i*.34,i*1.83,.21);
    parent.add(crown);
  }
}

function plantedDividers(structure,night,{box,material,beam,glow,lampPositions,trees,random}) {
  const leaves=new T.IcosahedronGeometry(1,1);
  const greens=[0x6b843e,0x738842,0x5b793d,0x7b8a4c];
  for(const [index,strip] of perumnasNorth.dividers.entries()) {
    const road=roadById[strip.road],edge=road.width/2+.38;
    for(let s=strip.start;s+1.92<=strip.end;s+=1.92) {
      const p=roadPose(road,s+.96,edge);
      if(drivableSurface(p,.17)) continue;
      box(structure,Math.round(s/1.92)%2?0xd2cebb:0x41463f,p.x,p.y+.062,p.z,1.94,.22,.24).rotation.y=-p.yaw;
      const inner=roadPose(road,s+.96,edge+1.09);
      box(structure,0x6c7748,inner.x,inner.y-.065,inner.z,1.94,.21,1.98).rotation.y=-p.yaw;
      if(random()<.18) continue;
      const bush=new T.Mesh(leaves,material(greens[Math.floor(random()*greens.length)]));
      bush.position.set(inner.x,inner.y+.23,inner.z);
      bush.scale.set(.58+random()*.28,.19+random()*.16,.33+random()*.17);
      structure.add(bush);
    }
    for(let s=strip.start+11;s<strip.end-7;s+=24) {
      const p=roadPose(road,s,index?edge+1.59:edge+1.28);
      if(!drivableSurface(p,.38)) plantSmallTree(structure,p,4.6+random()*1.9,{beam,trees});
    }
    for(let s=strip.start+23;s<strip.end-3;s+=44) {
      const p=roadPose(road,s,edge+.49);
      if(drivableSurface(p,.3)) continue;
      const top=new T.Vector3(p.x,p.y+6.64,p.z);
      beam(structure,0x737b79,new T.Vector3(p.x,p.y,p.z),top,.12);
      for(const side of [-1,1]) {
        const mid=roadPose(road,s,edge+.49+side*.73);
        const tip=roadPose(road,s,edge+.49+side*1.75);
        beam(structure,0x737b79,top,new T.Vector3(mid.x,p.y+7.28,mid.z),.091);
        beam(structure,0x737b79,new T.Vector3(mid.x,p.y+7.28,mid.z),new T.Vector3(tip.x,p.y+7.49,tip.z),.079);
        box(structure,0x616a66,tip.x,p.y+7.45,tip.z,.39,.12,.25);
        glow(night,0xffe2a9,tip.x,p.y+7.39,tip.z,.28,.067,.17);
        lampPositions.push(new T.Vector3(tip.x,p.y+7.22,tip.z));
      }
    }
  }
}
