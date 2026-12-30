import * as T from 'three';

const tire=new T.CylinderGeometry(1,1,1,20);
const sphere=new T.SphereGeometry(1,16,12);
const visor=new T.SphereGeometry(1,14,8,0,Math.PI,Math.PI*.30,Math.PI*.30);
const steel=new T.MeshStandardMaterial({color:0x9ba3a4,metalness:.66,roughness:.35});
const rubber=new T.MeshStandardMaterial({color:0x191b1b,roughness:.94});
const glass=new T.MeshStandardMaterial({color:0x2d4b55,metalness:.36,roughness:.23});
const cargoRib=new T.BoxGeometry(.084,2.43,.092);
const cargoRibPaint=new T.MeshStandardMaterial({roughness:.85});

function mesh(parent, geometry, material,x,y,z,sx,sy,sz) {
  const part=new T.Mesh(geometry,material);
  part.position.set(x,y,z);
  part.scale.set(sx,sy,sz);
  parent.add(part);
  return part;
}

function wheel(parent,x,y,z,radius,width,hub=true) {
  const tread=mesh(parent,tire,rubber,x,y,z,radius,width,radius);
  tread.rotation.x=Math.PI/2;
  if(hub) {
    const rim=mesh(parent,tire,steel,x,y,z+Math.sign(z||1)*(width*.48),radius*.58,.045,radius*.58);
    rim.rotation.x=Math.PI/2;
    const center=mesh(parent,tire,rubber,x,y,z+Math.sign(z||1)*(width*.48+.025),radius*.20,.05,radius*.20);
    center.rotation.x=Math.PI/2;
  }
}

function profile(parent,surface,sections) {
  const vertices=[],indices=[];
  for(const [x,w,bottom,top] of sections) {
    const height=top-bottom;
    for(const [z,y] of [[-.82,0],[-1,.33],[-.94,.83],[-.76,1],[.76,1],[.94,.83],[1,.33],[.82,0]]) {
      vertices.push(x,bottom+height*y,w*z);
    }
  }
  for(let section=0;section<sections.length-1;section++) for(let side=0;side<8;side++){
    const a=section*8+side,b=section*8+(side+1)%8;
    indices.push(a,b,a+8,b,b+8,a+8);
  }
  const last=(sections.length-1)*8;
  for(let i=1;i<7;i++) indices.push(0,i+1,i,last,last+i,last+i+1);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  parent.add(new T.Mesh(geometry,surface));
}

function carModel(group,lights,paint,{box,glow,sculpt,material},variant) {
  const mpv=variant%4===0, h=mpv?1.29:1.16, width=mpv?1.88:1.97;
  const dark=material(0x232b2c);
  profile(group,paint,[[-2.36,.83,.39,.94],[-2.13,width*.50,.38,h],[-1.25,width*.54,.37,h],
    [.44,width*.53,.40,h],[1.52,width*.51,.41,1.05],[2.23,.923,.44,.92],[2.38,.79,.45,.83]]);
  const roof=mpv?1.94:1.76;
  profile(group,glass,[[-2.02,.83,h-.12,h+.10],[-1.61,.84,h-.11,roof-.03],
    [-.45,.88,h-.14,roof],[.60,.86,h-.12,roof-.08],[1.29,.89,h-.14,h+.02]]);
  sculpt(group,paint,-.48,roof-.025,0,2.43,.12,1.69);
  for (const side of [-1,1]) {
    const z=side*.865;
    for (const x of [-1.66,-.64,.29,.64]) {
      const pillar=box(group,0x273638,x,(roof+h)/2,z,.078,(roof-h)*.94,.08);
      pillar.rotation.z=x>.4?-.32:x<-1.3?.25:0;
    }
    box(group,0xabb3a9,-.43,h-.025,side*.967,2.56,.045,.036);
    const mirror=sculpt(group,dark,1.04,1.30,side*1.055,.31,.18,.24);
    mirror.rotation.y=side*.20;
    for(const x of [-1.12,.02]) box(group,0xb4b4a5,x,h-.14,side*.982,.172,.045,.041);
    for(const x of [-1.46,1.44]){
      const r=mpv?.405:.43;
      const arch=mesh(group,new T.TorusGeometry(r+.016,.038,7,21,Math.PI),dark,x,r,side*.991,1,1,1);
      arch.rotation.y=side<0?Math.PI:0;
      wheel(group,x,r,side*.89,r,.263);
    }
    sculpt(group,material(0xe6e8d3),2.29,.93,side*.68,.22,.15,.48);
    sculpt(group,material(0xa43537),-2.23,.98,side*.69,.17,.25,.34);
    glow(lights,0xffefd9,2.397,.93,side*.68,.045,.09,.26);
    glow(lights,0xec4438,-2.35,.98,side*.69,.035,.16,.20);
  }
  sculpt(group,dark,2.29,.590,0,.22,.24,width*.89);
  sculpt(group,dark,-2.25,.56,0,.28,.23,width*.95);
  box(group,0x263236,2.406,.80,0,.07,.185,1.05);
  for(const y of [.743,.801,.854]) box(group,0xa8afa8,2.449,y,0,.034,.030,1.05);
  box(group,0x303636,2.481,.62,0,.024,.127,.36);
  box(group,0x292e2b,-2.429,.70,0,.040,.115,.36);
}

function cab(group,lights,paint,{box,glow,sculpt,material},container) {
  const cabin=container?1.29:1.79, front=container?2.55:3.19;
  const dark=material(0x273034);
  sculpt(group,dark,-.07,.64,0,container?4.9:6.08,.41,2.18);
  sculpt(group,paint,cabin,1.34,0,2.48,1.37,2.38);
  sculpt(group,glass,cabin+.45,2.20,0,1.58,.76,2.31);
  sculpt(group,paint,cabin-.99,2.19,0,.47,.87,2.36);
  sculpt(group,paint,cabin,2.63,0,2.43,.16,2.34);
  sculpt(group,paint,front-.17,2.18,0,.27,.093,2.28);
  for(const side of [-1,1]) {
    for(const x of [cabin-.33,cabin+1.19]) box(group,0x52605d,x,2.21,side*1.149,.076,.74,.103);
    box(group,0x475254,cabin+.45,2.11,side*1.171,.08,.60,.073);
    box(group,0x9aa1a0,cabin-.45,1.67,side*1.205,.19,.055,.039);
    box(group,0x232d30,cabin+.85,2.19,side*1.28,.12,.083,.30);
    box(group,0x252e31,cabin+.99,2.21,side*1.48,.12,.36,.172);
    for(const y of [.66,.87]) box(group,0x808b8c,cabin-.35,y,side*1.163,.52,.106,.30);
    sculpt(group,material(0xe1e1cb),front,.96,side*.85,.12,.225,.39);
    glow(lights,0xffe8c2,front+.08,.965,side*.85,.038,.15,.31);
  }
  sculpt(group,dark,front,1.33,0,.22,.39,1.60);
  for(const y of [1.23,1.34,1.45]) box(group,0x818d8f,front+.116,y,0,.032,.034,1.45);
  sculpt(group,dark,front,.75,0,.30,.31,2.41);
  for (const x of container?[-1.49,1.55]:[-2.02,2.19]) {
    for (const side of [-1,1]) {
      wheel(group,x,.59,side*1.015,.59,.285);
      if(x<0) wheel(group,x,.59,side*.744,.59,.259,false);
    }
  }
  return front;
}

function cargoTruck(group,lights,paint,tools) {
  const {box,glow,sculpt,material}=tools;
  cab(group,lights,paint,tools,false);
  sculpt(group,material(0xb7b9ab),-1.27,2.13,0,3.83,2.42,2.44);
  for (const side of [-1,1]) {
    for(let i=0;i<7;i++) box(group,0x929890,-3.00+i*.57,2.13,side*1.223,.046,2.30,.036);
    box(group,0x444f50,-3.19,1.0,side*.80,.22,.15,.29);
    glow(lights,0xe63934,-3.30,1.025,side*.84,.043,.12,.22);
  }
  for (const z of [-.57,.57]) box(group,0x626865,-3.200,2.12,z,.073,2.15,.053);
  box(group,0x333f40,-3.30,.74,0,.16,.19,2.44);
}

function containerTruck(group,lights,paint,tools) {
  const {box,glow,sculpt,material}=tools;
  cab(group,lights,paint,tools,true);
  const trailer=new T.Group();
  trailer.position.set(-1.45,0,0);
  group.add(trailer);
  group.userData.trailer=trailer;
  const trailerLights=new T.Group();
  group.userData.trailerLights=trailerLights;
  trailer.add(trailerLights);
  box(trailer,0x29343a,-5.13,.91,0,11.0,.37,2.36);
  sculpt(trailer,material(0x8d4636),-5.35,2.53,0,11.45,2.65,2.47);
  const ribs=new T.InstancedMesh(cargoRib,cargoRibPaint,80);
  const matte=new T.Color(0x9c5140),dark=new T.Color(0x844334);
  const matrix=new T.Matrix4();
  for (const side of [-1,1]) {
    for(let i=0;i<40;i++) {
      const index=i+(side===1?40:0);
      ribs.setMatrixAt(index,matrix.makeTranslation(-10.9+i*.28,2.54,side*1.244));
      ribs.setColorAt(index,i%5?matte:dark);
    }
    for(const y of [1.24,3.79]) box(trailer,0x703e32,-5.35,y,side*1.248,11.44,.117,.092);
    for(const x of [-8.55,-9.57,-10.57]) {
      wheel(trailer,x,.54,side*1.035,.54,.257);
      wheel(trailer,x,.54,side*.785,.54,.240,false);
    }
    box(trailer,0x4d4640,-11.057,2.51,side*.55,.082,2.33,.059);
    glow(trailerLights,0xe84a35,-11.234,1.035,side*.88,.041,.13,.31);
    box(trailer,0xe3ad56,-9.75,.92,side*1.23,.22,.083,.039);
  }
  trailer.add(ribs);
  box(trailer,0x343f43,-11.16,.77,0,.16,.18,2.49);
  for(const z of [-.93,-.55,-.17,.21,.59,.97]) box(trailer,Math.round(z*100)%2?0xd2d4c7:0xb64338,-11.257,.75,z,.034,.109,.24);
}

function motorcycle(group,lights,paint,{box,beam,glow,sculpt,material},variant) {
  const black=material(0x252b2c), jacket=material(variant%2?0x445f52:0x5c677e);
  const gloves=material(0x30373c);
  const front=.76,back=-.73;
  for(const x of [front,back]){
    wheel(group,x,.315,0,.315,.116);
    const rim=mesh(group,new T.TorusGeometry(.212,.019,7,21),steel,x,.315,0,1,1,1);
    for(let j=0;j<5;j++){
      const a=j*Math.PI*2/5;
      beam(group,0x6b7777,new T.Vector3(x,.315,0),
        new T.Vector3(x+Math.cos(a)*.209,.315+Math.sin(a)*.209,0),.017);
    }
  }
  for(const z of [-.13,.13]){
    beam(group,0xa4aaa4,new T.Vector3(front,.34,z),
      new T.Vector3(.47,1.03,z),.049);
    beam(group,0x626c6c,new T.Vector3(back,.36,z),new T.Vector3(-.32,.68,z),.052);
    sculpt(group,black,-.60,.45,z,.47,.107,.099);
  }
  sculpt(group,paint,-.20,.61,0,1.21,.34,.39);
  sculpt(group,paint,.44,.72,0,.48,.53,.39).rotation.z=-.24;
  sculpt(group,black,-.31,.83,0,.79,.15,.40);
  sculpt(group,paint,.67,.66,0,.39,.103,.21);
  sculpt(group,material(0xdbdece),.685,.87,0,.14,.12,.27);
  beam(group,0x353c40,new T.Vector3(.44,1.06,-.36),new T.Vector3(.44,1.06,.36),.046);
  for(const side of [-1,1]){
    const z=side*.32;
    beam(group,0x41494c,new T.Vector3(.44,1.04,z),new T.Vector3(.44,1.21,z*1.18),.031);
    sculpt(group,black,.42,1.21,z*1.18,.106,.076,.15);
    beam(group,0x555d66,new T.Vector3(-.40,.86,z*.58),new T.Vector3(.10,.69,z*.87),.151);
    beam(group,0x555d66,new T.Vector3(.10,.69,z*.87),new T.Vector3(-.13,.44,z*.83),.112);
    sculpt(group,black,-.02,.43,z*.81,.26,.095,.116);
  }
  sculpt(group,jacket,-.23,1.13,0,.39,.52,.43).rotation.z=-.25;
  for(const side of [-1,1]){
    const shoulder=new T.Vector3(-.14,1.32,side*.204);
    const elbow=new T.Vector3(.18,1.14,side*.31);
    const hand=new T.Vector3(.435,1.065,side*.333);
    beam(group,variant%2?0x445f52:0x5c677e,shoulder,elbow,.101);
    beam(group,variant%2?0x445f52:0x5c677e,elbow,hand,.082);
    mesh(group,sphere,gloves,hand.x,hand.y,hand.z,.060,.043,.053);
  }
  const helmet=material([0xe3dfce,0x363e43,0x884638,0xa7afa5][variant%4]);
  mesh(group,sphere,helmet,-.12,1.53,0,.146,.177,.151);
  sculpt(group,helmet,-.025,1.467,0,.15,.106,.23);
  const face=mesh(group,visor,glass,-.106,1.553,0,.158,.110,.153);
  face.rotation.y=0;
  glow(lights,0xffe8c3,.774,.872,0,.037,.09,.22);
  glow(lights,0xf6473a,-.89,.716,0,.041,.088,.204);
}

export function buildTrafficVehicle(group,lights,type,paint,tools,variant) {
  if(type==='bike') motorcycle(group,lights,paint,tools,variant);
  else if(type==='truck') cargoTruck(group,lights,paint,tools);
  else if(type==='container') containerTruck(group,lights,paint,tools);
  else carModel(group,lights,paint,tools,variant);
}
