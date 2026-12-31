import * as T from 'three';
import { arterialPlanting, arterialSection, plantedDividers, sundaneseGate } from './corridor.js';

export function buildArterialMedian(group,{box,material,sway}) {
  const shrubs=[];
  for(const {sections,service} of plantedDividers) {
    const positions=[],indices=[];
    function curb(a,b,light) {
      const dx=b.x-a.x,dz=b.z-a.z;
      if(Math.hypot(dx,dz)<.035) return;
      const block=box(group,light?0xd3d0c0:0x424744,(a.x+b.x)/2,(a.y+b.y)/2+.07,
        (a.z+b.z)/2,Math.hypot(dx,dz)+.018,.15,.13);
      block.rotation.y=-Math.atan2(dz,dx);
    }
    for(const [i,p] of sections.entries()) {
      positions.push(p.west,p.y+.097,p.z,p.east,p.y+.097,p.z);
      const edge=(section,key)=>({x:section[key]+Math.min(.065,(section.east-section.west)/2)*(key==='west'?1:-1),
        y:section.y,z:section.z});
      if(i>0) {
        const previous=sections[i-1],v=i*2;
        indices.push(v-2,v,v-1,v-1,v,v+1);
        for(const side of ['west','east']) curb(edge(previous,side),edge(p,side),i%2===0);
      }
      if(i===0 || i===sections.length-1) curb(edge(p,'west'),edge(p,'east'),true);
      if(service && i>0 && i<sections.length-1 && p.east-p.west>.53) shrubs.push(p);
    }
    const mesh=new T.BufferGeometry();
    mesh.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    mesh.setIndex(indices);
    mesh.computeVertexNormals();
    group.add(new T.Mesh(mesh,material(0x79844d)));
  }
  if(!shrubs.length) return;
  const foliage=material(0xf0f1d9).clone();
  sway(foliage,'transformed.x += (position.y + 0.5) * wave * windStrength * 0.085;');
  const plants=new T.InstancedMesh(new T.IcosahedronGeometry(.5,1),foliage,shrubs.length*3);
  const plant=new T.Object3D();
  const greens=[0x668548,0x8ba45a,0x9bab62].map(color=>new T.Color(color));
  shrubs.forEach(({west,east,y,z},i)=>{
    const width=east-west;
    for(let j=0;j<3;j++) {
      const size=.86+.14*Math.sin(i*1.3+j*2.2);
      plant.position.set((east+west)/2+(j-1)*width*.20,y+.22+(j===1?.055:0),z+(1-j)*.36);
      plant.rotation.y=i+j*.8;
      plant.scale.set(Math.min(.6,width*.50)*size,(j===1?.44:.31)*size,.62*size);
      plant.updateMatrix();
      plants.setMatrixAt(i*3+j,plant.matrix);
      plants.setColorAt(i*3+j,greens[(i+j)%greens.length]);
    }
  });
  group.add(plants);
}

function gateArtwork(kind) {
  const canvas=document.createElement('canvas');
  canvas.width=kind==='placard'?1024:512;
  canvas.height=kind==='greeting'?100:288;
  const ctx=canvas.getContext('2d');
  if(kind==='greeting'){
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 56px Arial';
    ctx.lineWidth=6;ctx.strokeStyle='#696042';ctx.strokeText('SELAMAT JALAN',256,54);
    ctx.fillStyle='#c6a85b';ctx.fillText('SELAMAT JALAN',256,52);
  } else if(kind==='lattice'){
    ctx.fillStyle='#b1afa0';ctx.fillRect(0,0,512,288);
    ctx.lineWidth=3;
    for(let y=0;y<300;y+=22) for(let x=0;x<530;x+=22){
      const cx=x+(y%44?11:0);
      ctx.beginPath();ctx.moveTo(cx-10,y);ctx.lineTo(cx,y-11);ctx.lineTo(cx+10,y);
      ctx.lineTo(cx,y+11);ctx.closePath();
      ctx.fillStyle='#7e7c70';ctx.fill();
      ctx.strokeStyle='#dedacc';ctx.stroke();
      ctx.beginPath();ctx.ellipse(cx,y,5.6,3.2,Math.PI/4,0,Math.PI*2);ctx.stroke();
    }
  } else {
    const fields=[['CORPORATE','GATHERING','#576698'],['SCHOOL','PACKAGE','#304b78'],
      ['MANASIK','HAJI','#375361'],['WISATA','KARAWANG','#697c57']];
    fields.forEach(([a,b,color],i)=>{
      const x=i*256;
      ctx.fillStyle=color;ctx.fillRect(x,0,256,288);
      ctx.fillStyle=['#a9b475','#8ea46e','#bca17a','#a5ba83'][i];ctx.fillRect(x,93,256,195);
      ctx.fillStyle='#697b58';
      for(let j=0;j<7;j++){
        const y=92+17*Math.sin(j*3+i);
        ctx.beginPath();ctx.arc(x+j*43,y,25+j%3*5,0,Math.PI*2);ctx.fill();
      }
      if(i===2){
        ctx.fillStyle='#e0c8a4';ctx.fillRect(x+80,135,99,87);
        ctx.fillStyle='#36342c';ctx.fillRect(x+91,127,79,77);
        ctx.fillStyle='#b5a464';ctx.fillRect(x+91,145,79,7);
      }else{
        ctx.fillStyle='#d0bd90';ctx.fillRect(x+57,137,152,72);
        ctx.fillStyle='#765848';
        ctx.beginPath();ctx.moveTo(x+42,146);ctx.lineTo(x+125,101);ctx.lineTo(x+225,147);ctx.fill();
      }
      for(let j=0;j<27;j++){
        const px=x+16+(j*31)%223,py=206+(j*17)%76;
        ctx.fillStyle=['#d3af51','#586c91','#984a3a','#e0d8b9'][j%4];ctx.fillRect(px,py,7,12);
        ctx.fillStyle='#8f6e4f';ctx.beginPath();ctx.arc(px+3.5,py-2,3.1,0,Math.PI*2);ctx.fill();
      }
      ctx.fillStyle='#ede8cd';ctx.font='bold 24px Arial';
      ctx.fillText(a,x+20,32);ctx.fillText(b,x+20,58);
      if(i>0){
        ctx.strokeStyle='#e7e0c9';ctx.lineWidth=5;
        ctx.beginPath();ctx.moveTo(x+11,0);ctx.lineTo(x-8,288);ctx.stroke();
      }
    });
  }
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}

export function buildSundaneseGate(group,{box,material,beam}) {
  const z=sundaneseGate.z;
  const here=arterialSection(z), ahead=arterialSection(z+3);
  const x=(here.east.x+here.west.x)/2;
  const frame=new T.Group();
  frame.position.set(x,(here.east.y+here.west.y)/2,z);
  frame.rotation.y=-Math.atan2(3,(ahead.east.x+ahead.west.x)/2-x);
  group.add(frame);
  const cream=0xe4e0d2, recess=0xc7c1ae, white=0xf1ecda, dark=0x71685b;
  const fronts=arterialPlanting(z);
  const pillar=(fronts[2].west+fronts[2].east)/2-x;
  const span=pillar/here.xScale;
  const screen=gateArtwork('lattice');
  const board=gateArtwork('placard');
  const lettering=gateArtwork('greeting');
  function panel(map,depth,y,across,width,height,face=1) {
    const plane=new T.Mesh(new T.PlaneGeometry(width,height),
      new T.MeshStandardMaterial({map,alphaTest:map===lettering?.40:0,roughness:.94}));
    plane.rotation.y=face*Math.PI/2;
    plane.position.set(depth,y,across);
    frame.add(plane);
  }
  for(const side of [-1,1]){
    const at=side*span;
    box(frame,recess,0,.16,at,3.4,.32,2.09);
    box(frame,cream,0,.44,at,3.06,.30,1.91);
    box(frame,cream,0,3.26,at,2.52,5.62,1.61);
    for(const x of [-1.23,1.23]){
      box(frame,white,x,3.29,at,.18,5.5,1.48);
      box(frame,recess,x*1.08,5.6,at,.19,.26,1.82);
    }
    const wingWidth=4.27;
    box(frame,cream,0,6.8,side*(span-1.44),2.75,1.23,wingWidth);
    for(let step=0;step<4;step++){
      const width=wingWidth-step*.69, y=7.42+step*.65;
      const across=side*(span-1.57-step*.50);
      box(frame,cream,0,y,across,2.15,.67,width);
      box(frame,white,0,y+.30,across,2.31,.20,width+.29);
      box(frame,recess,0,y+.15,across,2.36,.105,width+.35);
    }
    for(const face of [-1,1]) panel(screen,face*1.345,7.82,side*(span-3.22),1.72,1.65,face);

    // Small pavilion at the front of each outer pier.
    const porch=-3.26;
    box(frame,recess,porch,.25,at,1.91,.50,1.83);
    box(frame,cream,porch,1.48,at,1.48,2.56,1.49);
    box(frame,white,porch,2.91,at,1.78,.24,1.69);
    const turret=new T.Mesh(new T.CylinderGeometry(.58,.68,.93,12),material(cream));
    turret.position.set(porch,3.39,at);
    turret.castShadow=true;
    frame.add(turret);
    for(let i=0;i<7;i++){
      const a=i*Math.PI*2/7;
      const window=new T.Mesh(new T.CapsuleGeometry(.081,.26,3,7),material(dark));
      window.scale.z=.38;
      window.rotation.y=a;
      window.position.set(porch+Math.sin(a)*.647,3.40,at+Math.cos(a)*.647);
      frame.add(window);
    }
    const dome=new T.Mesh(new T.SphereGeometry(.72,14,8,0,Math.PI*2,0,Math.PI/2),material(white));
    dome.scale.y=.94;
    dome.position.set(porch,3.89,at);
    dome.castShadow=true;
    frame.add(dome);
    panel(screen,porch-.755,1.65,at,.75,1.52,-1);
  }
  const crossing=span*2-.5;
  box(frame,recess,0,6.44,0,1.71,.19,crossing);
  box(frame,cream,0,6.86,0,1.87,.74,crossing);
  box(frame,white,0,7.28,0,2.03,.20,crossing+.17);
  box(frame,cream,0,8.73,0,1.36,2.96,span*1.58);
  box(frame,recess,0,10.25,0,1.53,.22,span*1.63);
  for(const face of [-1,1]){
    panel(lettering,face*.945,6.87,0,7.25,1.17,face);
    panel(board,face*.693,8.78,0,span*1.30,2.69,face);
    for(const side of [-1,1]){
      box(frame,white,face*.74,8.78,side*span*.667,.17,2.88,.27);
      panel(screen,face*.696,8.75,side*span*.729,1.34,2.42,face);
    }
    for(const y of [7.4,10.14]) box(frame,recess,face*.72,y,0,.19,.16,span*1.42);
  }
  for(const z of [-6.4,-2.15,2.15,6.4]){
    const a=new T.Vector3(-.18,10.21,z),b=new T.Vector3(-1.54,11.27,z+.24);
    beam(frame,0x555c57,a,b,.07);
    beam(frame,0x686c62,a.clone().add(new T.Vector3(.40,0,0)),b,.034);
    box(frame,0x555a51,b.x,b.y,b.z,.25,.10,.19);
  }
}
