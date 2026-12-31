import * as T from 'three';
import { boulevardSection, drivableSurface, perumnasBoulevard, perumnasJunction, perumnasTower } from './corridor.js';

const {west:medianWest,east,landscapeWest:west}=perumnasBoulevard;

function groundBand(group, sections, limits, y, surface) {
  const positions=[], uv=[], indices=[];
  sections.forEach((p,i)=>{
    for (const z of limits(p)) {
      positions.push(p.x,y,z);
      uv.push(p.x*.19,z*.19);
    }
    const j=i*2;
    if (i>0) indices.push(j-2,j-1,j,j-1,j+1,j);
  });
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  group.add(new T.Mesh(geometry,surface));
}

function speckledGround(soil, colors, random) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=soil;
  ctx.fillRect(0,0,128,128);
  for(let i=0;i<2850;i++){
    ctx.fillStyle=colors[i%colors.length];
    ctx.fillRect(random()*128,random()*128,.8+random()*3,.5+random()*2.2);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=4;
  const bump=map.clone();
  bump.colorSpace=T.NoColorSpace;
  return new T.MeshStandardMaterial({map,bumpMap:bump,bumpScale:.034,roughness:.94});
}

const limbShape=new T.CylinderGeometry(.60,1,1,8);
const vertical=new T.Vector3(0,1,0);
function limb(group, start, end, thickness, bark) {
  const span=end.clone().sub(start);
  const wood=new T.Mesh(limbShape,bark);
  wood.position.copy(start).lerp(end,.5);
  wood.scale.set(thickness,span.length(),thickness);
  wood.quaternion.setFromUnitVectors(vertical,span.normalize());
  wood.castShadow=true;
  group.add(wood);
}

function avenueTree(group,root,height,lean,trees,bark,random) {
  const fork=root.clone().add(new T.Vector3(.2,height*.37,lean*.21));
  limb(group,root,fork,height*.055,bark);
  const count=6;
  for(let i=0;i<count;i++){
    const angle=i*Math.PI*2/count+random()*.47;
    const spread=height*(.24+random()*.24);
    const rise=height*(.70+random()*.26);
    const dx=Math.cos(angle)*spread, dz=Math.sin(angle)*spread;
    const bend=fork.clone().add(new T.Vector3(dx*.47,rise*.32,dz*.47+lean*.31));
    const tip=root.clone().add(new T.Vector3(dx,rise,dz+lean));
    limb(group,fork,bend,height*.026,bark);
    limb(group,bend,tip,height*.015,bark);
    for(let j=0;j<4;j++){
      const twig=bend.clone().lerp(tip,.27+j*.26);
      const spray=tip.clone().add(new T.Vector3((random()-.5)*height*.55,
        (random()-.42)*height*.35,(random()-.5)*height*.55));
      limb(group,twig,spray,height*.006,bark);
      for(let k=0;k<3;k++){
        const crown=new T.Mesh(trees.leaf,trees.foliage);
        crown.position.copy(spray).add(new T.Vector3((random()-.5)*1.9,
          (random()-.55)*1.65,(random()-.5)*1.9));
        const size=height*(.103+random()*.10);
        crown.scale.set(size*1.17,size,1);
        crown.rotation.set((random()-.5)*2.3,k*1.12+i*.33,(random()-.5)*2);
        group.add(crown);
      }
    }
  }
}

function palmCrown() {
  const points=[], colors=[];
  for(let i=0;i<14;i++){
    const angle=i*2.399, dx=Math.cos(angle),dz=Math.sin(angle);
    const length=3.25+i%4*.63, drop=i%5*.38+.12;
    const at=t=>new T.Vector3(dx*length*t,.95*Math.sin(Math.PI*t)-drop*t*t,dz*length*t);
    const stem=[];
    for(let j=0;j<=20;j++) stem.push(at(j/20));
    for (let j=1;j<stem.length;j++) {
      const q=stem[j-1],r=stem[j], feather=.069*(1-j/24);
      points.push(q.x-dz*feather,q.y,q.z+dx*feather,q.x+dz*feather,q.y,q.z-dx*feather,r.x,r.y,r.z);
      colors.push(.34,.46,.24,.38,.49,.26,.39,.50,.26);
    }
    for(let j=2;j<21;j++){
      const t=j/22, base=at(t);
      const spread=Math.sin(t*Math.PI)*(.60+i%3*.13);
      for(const side of [-1,1]){
        const m=base.clone().add(new T.Vector3(dx*.27-dz*side*spread*.50,-.08, dz*.27+dx*side*spread*.50));
        const tip=base.clone().add(new T.Vector3(dx*.51-dz*side*spread,-.17-spread*.21,dz*.51+dx*side*spread));
        const leaf=base.clone().lerp(m,.82).add(new T.Vector3(dx*.14,.015,dz*.14));
        for (const p of [base,leaf,tip,base,tip,m]) points.push(p.x,p.y,p.z);
        const greens=i>10?[.31,.33,.19]:[.27,.43,.21];
        for(let k=0;k<6;k++) colors.push(...greens);
      }
    }
  }
  const mesh=new T.BufferGeometry();
  mesh.setAttribute('position',new T.Float32BufferAttribute(points,3));
  mesh.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  mesh.computeVertexNormals();
  return mesh;
}

const palmSway=`
  float tipWeight = smoothstep(.15,4.7,length(position.xz));
  transformed.x += wave * tipWeight * windStrength * .16;
  transformed.y += (wave * .8 + sin(windTime*2.75 + position.z*2.6))
    * tipWeight * windStrength * .14;
  transformed.z += wave * tipWeight * windStrength * .10;
`;

function plantPalms(group, palmMaterial, palmDepth, crown, materials, random) {
  // The south verge is the left side of the westbound view.
  for (const station of [8,20,32,44,56,68,79,89,101,114,124]) {
    const p=boulevardSection(west+station);
    const root=new T.Vector3(p.x,-.10,p.south+7.9+random()*.96);
    const height=station===89?9.2:7.1+random()*2.8;
    const top=root.clone().add(new T.Vector3(.6,height,-1.02));
    const bend=root.clone().lerp(top,.65).add(new T.Vector3(-.18,0,.30));
    limb(group,root,bend,.36,materials[0]);
    limb(group,bend,top,.32,materials[0]);
    for(let segment=1;segment<32;segment++){
      const a=root.clone().lerp(bend,Math.min(1,segment/21));
      if(segment>21) a.copy(bend).lerp(top,(segment-21)/11);
      limb(group,a,a.clone().add(new T.Vector3(.002,.055,0)),.35-segment*.0032,materials[segment%2+1]);
    }
    const fronds=new T.Mesh(crown,palmMaterial);
    fronds.position.copy(top);
    fronds.scale.setScalar(1+random()*.15);
    fronds.rotation.y=station*.27;
    fronds.castShadow=true;
    fronds.customDepthMaterial=palmDepth;
    group.add(fronds);
  }
}

function parkTower(group,box,material,random) {
  const tower=new T.Group();
  tower.position.set(perumnasTower.x,perumnasTower.y,perumnasTower.z);
  tower.rotation.y=-perumnasTower.yaw;
  group.add(tower);

  const opening=1.02, spring=1.93, halfWidth=1.82;
  const wall=new T.Shape();
  wall.moveTo(-halfWidth,0);
  wall.lineTo(-halfWidth,3.77);
  wall.lineTo(halfWidth,3.77);
  wall.lineTo(halfWidth,0);
  wall.lineTo(opening,0);
  wall.lineTo(opening,spring);
  wall.absarc(0,spring,opening,0,Math.PI,false);
  wall.lineTo(-opening,0);
  wall.closePath();
  const plaster=speckledGround('#d5cfc2',['#d9d2c6','#cbc5b8','#ded9ce'],random);
  plaster.map.repeat.set(.8,.7);
  plaster.bumpMap.repeat.copy(plaster.map.repeat);
  const block=new T.Mesh(new T.ExtrudeGeometry(wall,{depth:2.56,steps:1,bevelEnabled:false}),plaster);
  block.position.z=-1.28;
  block.castShadow=true;
  tower.add(block);

  const ring=new T.Shape();
  ring.absarc(0,spring,1.49,0,Math.PI,false);
  ring.lineTo(-opening,spring);
  ring.absarc(0,spring,opening,Math.PI,0,true);
  ring.closePath();
  const arch=new T.ExtrudeGeometry(ring,{depth:.095,steps:1,bevelEnabled:false});
  for(const side of [-1,1]){
    const rim=new T.Mesh(arch,material(0xd5cbbb));
    rim.position.z=side>0?1.282:-1.377;
    rim.castShadow=true;
    tower.add(rim);
    for(const x of [-1.44,1.44]){
      box(tower,0x414543,x,1.90,side*1.289,.79,.105,.12);
      box(tower,plaster,x,.115,0,.84,.23,2.67);
    }
  }

  box(tower,0x373c3b,0,3.81,0,3.94,.19,2.80);
  box(tower,plaster,0,5.03,0,3.12,2.32,2.21);
  for(const x of [-1.55,1.55]) for(const z of [-1.115,1.115]){
    box(tower,0x494a44,x,5.04,z,.151,2.36,.156);
  }
  for(const side of [-1,1]){
    for(let y=0;y<7;y++) for(let x=0;x<5;x++){
      box(tower,[0xbeb8aa,0xc8c3b4,0xaead9e,0xc2baaa][(x+y*3)%4],
        (x-2)*.370,4.12+y*.295,side*1.117,.364,.287,.028);
    }
    for(const x of [-.94,.94]) box(tower,0x3f4039,x,5.01,side*1.134,.069,2.18,.044);
    box(tower,0x56534b,side*1.56,5.13,0,.04,2.15,.10);
  }
  box(tower,0x333b3a,0,6.23,0,3.83,.23,2.98);
  box(tower,0x6e5745,0,6.48,0,3.28,.29,2.49);

  const eaves=[[-2.04,6.57,-1.65],[2.04,6.57,-1.65],[2.04,6.57,1.65],[-2.04,6.57,1.65]]
    .map(p=>new T.Vector3(...p));
  const left=new T.Vector3(-.77,7.58,0),right=new T.Vector3(.77,7.58,0);
  const sides=[[eaves[0],eaves[1],left,right],[eaves[1],eaves[2],right,right],
    [eaves[2],eaves[3],right,left],[eaves[3],eaves[0],left,left]];
  for (const [a,b,c,d] of sides) {
    const slope=new T.BufferGeometry().setFromPoints([a,c,b,b,c,d]);
    slope.computeVertexNormals();
    const roof=new T.Mesh(slope,new T.MeshStandardMaterial({color:0x724638,side:T.DoubleSide,roughness:.94}));
    roof.castShadow=true;
    tower.add(roof);
    for(let row=0;row<7;row++){
      const t=row/7,next=(row+1.13)/7;
      const p=a.clone().lerp(c,t),q=b.clone().lerp(d,t);
      const p2=a.clone().lerp(c,Math.min(1,next)),q2=b.clone().lerp(d,Math.min(1,next));
      const tiles=Math.max(2,Math.ceil(p.distanceTo(q)/.225));
      for(let tile=0;tile<tiles;tile++){
        const u=(tile+.5)/tiles;
        const bottom=p.clone().lerp(q,u).add(new T.Vector3(0,.027,0));
        const top=p2.clone().lerp(q2,u).add(new T.Vector3(0,.069,0));
        limb(tower,bottom,top,.108,material([0x92533e,0x7d4939,0x8a4a36,0x9b5d46][(tile+row)%4]));
      }
    }
  }
  limb(tower,left.clone().add(new T.Vector3(-.15,.06,0)),right.clone().add(new T.Vector3(.15,.06,0)),.115,material(0x864a37));
}

function buildVerge(group, sections, box, material, random) {
  const shoulder=speckledGround('#827e70',['#a39c89','#625e52','#b4a788'],random);
  groundBand(group,sections,p=>[p.south+5.14,p.south+9.4+Math.sin(p.x*.21)*.52],-.022,shoulder);
  const screen=[];
  for(let x=west+15;x<east-5;x+=5.1){
    const p=boulevardSection(x), z=p.south+10.1;
    const next=boulevardSection(x+2.2);
    const wallYaw=-Math.atan2(next.south-p.south,2.2);
    const bay=new T.Group();
    bay.position.set(x,.02,z);
    bay.rotation.y=wallYaw;
    group.add(bay);
    box(bay,0xc8c4ad,0,.57,0,5.07,1.14,.32);
    box(bay,0xa6a792,-2.50,1.75,0,.32,3.5,.38);
    box(bay,0x767f70,0,2.93,-.01,5.1,.085,.15);
    box(bay,0x454a41,0,2.61,.95,4.99,4.1,.22);
    box(bay,0x535b56,0,4.6,1.35,5.18,.24,3.95).rotation.x=.095;
    const grid=new T.BufferGeometry();
    const lines=[];
    for(let i=0;i<24;i++){
      const bar=-2.48+i*.214;
      lines.push(bar,1.17,-.07,bar,2.96,-.07);
    }
    for(let h=1.23;h<2.96;h+=.18) lines.push(-2.5,h,-.074,2.5,h,-.074);
    grid.setAttribute('position',new T.Float32BufferAttribute(lines,3));
    bay.add(new T.LineSegments(grid,new T.LineBasicMaterial({color:0x707968})));

    const fence=boulevardSection(x).north-9.1;
    box(group,0x42594a,x,.96,fence,5.07,1.92,.17).rotation.y=-Math.atan2(next.north-p.north,2.2);
    box(group,0x66796a,x-2.48,.99,fence,.16,1.98,.24);
    const rock=new T.Mesh(new T.DodecahedronGeometry(1,0),material(0x928d7d));
    rock.position.set(x+(random()-.5)*2,.07,p.south+7.5+random()*1.2);
    rock.scale.set(.12+random()*.33,.07+random()*.115,.09+random()*.22);
    group.add(rock);
    if(Math.round((x-west-2)/5.1)%4===0){
      box(group,0x777b70,x,3.3,z-.64,.16,6.6,.15);
      box(group,0x61645b,x,6.48,z-.64,1.05,.11,.17);
      screen.push(new T.Vector3(x,6.52,z-.64));
    }
  }
  const cables=[];
  for(let i=1;i<screen.length;i++) for(const offset of [-.39,0,.39]){
    const a=screen[i-1],b=screen[i];
    const at=t=>a.clone().lerp(b,t).add(new T.Vector3(offset,-.73*Math.sin(t*Math.PI),0));
    for(let j=0;j<9;j++) cables.push(at(j/9),at((j+1)/9));
  }
  group.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(cables),
    new T.LineBasicMaterial({color:0x3a3c34})));

  for(const [distance,width,height,color] of [[4.3,4.4,2.38,0x6b7a76],[9.35,4.8,2.74,0x6a6162],[14.1,4.1,2.55,0x788764]]){
    const p=boulevardSection(west+distance);
    const stall=new T.Group();
    stall.position.set(p.x,-.03,p.south+10.15);
    stall.rotation.y=-.18;
    group.add(stall);
    box(stall,color,0,height*.47,.35,width,height*.94,3.84);
    box(stall,0x35413a,0,1.23,-1.59,width*.83,1.91,.11);
    box(stall,0xaea393,0,.12,-2.5,width+.23,.22,2.1);
    box(stall,distance<7?0x465f86:0x62715f,0,2.27,-2.45,width+.31,.11,2.18).rotation.x=.16;
    for(const x of [-width*.42,width*.42]) box(stall,0xa79980,x,1.16,-3.32,.10,2.32,.11);
    for(let i=0;i<3;i++) box(stall,[0xb65972,0xc69755,0x8b8463][i],(i-1)*width*.28,2.03,-3.46,width*.25,.29,.05);
  }
  const utility=boulevardSection(west+13.6);
  for(const x of [-.74,.74]) box(group,0x888078,utility.x+x,3.8,utility.south+9.05,.15,7.6,.17).rotation.z=x*.06;
  box(group,0x6b625a,utility.x,6.73,utility.south+9.05,2.07,.115,.15);
  box(group,0x8b8d82,utility.x,5.55,utility.south+9.06,1.01,.71,.52);
}

function junctionBillboard(group,box,x,z,small) {
  const board=new T.Group();
  board.position.set(x,0,z);
  board.rotation.y=small?1.42:1.12;
  group.add(board);
  const w=small?4.3:5.85, h=small?5.5:7.2, y=small?6.65:9.2;
  for(const post of [-w*.35,w*.35]) box(board,0x686e69,post,y/2,-.16,.22,y,.21);
  box(board,0x717575,0,y,-.09,w+.12,h+.12,.15);
  const canvas=document.createElement('canvas');
  canvas.width=320;
  canvas.height=400;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=small?'#79a5b2':'#ece4d6';ctx.fillRect(0,0,320,400);
  ctx.fillStyle=small?'#3f6c77':'#465787';ctx.fillRect(0,0,52,400);ctx.fillRect(0,338,320,62);
  ctx.font='bold 38px Georgia';ctx.textAlign='center';
  ctx.fillStyle=small?'#fbefd2':'#395271';
  ctx.fillText(small?'LEBAK SARI':'Move On',184,68);
  ctx.fillStyle=small?'#5a7768':'#b3c6c7';ctx.fillRect(62,96,251,148);
  ctx.fillStyle=small?'#d4c6ac':'#ded5bf';ctx.fillRect(85,157,203,78);
  ctx.fillStyle=small?'#5c584b':'#6a6a67';
  ctx.beginPath();ctx.moveTo(77,163);ctx.lineTo(154,118);ctx.lineTo(301,154);ctx.lineTo(294,172);ctx.fill();
  ctx.fillStyle='#677e78';
  for(let i=0;i<5;i++) ctx.fillRect(103+i*34,181,22,29);
  ctx.fillStyle='#817d58';ctx.fillRect(62,225,251,19);
  ctx.fillStyle=small?'#f3e7ca':'#536879';ctx.font='bold 23px sans-serif';
  ctx.fillText(small?'KARAWANG':'LANGSUNG AKAD',185,289);
  ctx.fillStyle='#faf0dc';ctx.font='bold 17px sans-serif';
  ctx.fillText(small?'Jl. Raya Perumnas':'Cintai Produk Dalam Negeri',189,371);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const face=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map,roughness:.85}));
  face.position.set(0,y,0);
  board.add(face);
}

function lebakSariSign(width,height,rows,background) {
  const canvas=document.createElement('canvas');
  canvas.width=768;
  canvas.height=Math.round(768*height/width);
  const ctx=canvas.getContext('2d');
  if(background) {
    ctx.fillStyle=background;
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.strokeStyle='#a8c0c9';
    ctx.lineWidth=5;
    ctx.strokeRect(9,9,canvas.width-18,canvas.height-18);
  }
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  for(const [label,y,size,color] of rows) {
    ctx.font=`bold ${size}px Arial`;
    ctx.fillStyle=color;
    ctx.fillText(label,384,canvas.height*y,canvas.width-40);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshStandardMaterial({map,roughness:.8,alphaTest:.4}));
}

function lebakSariRestaurant(group,{box,material,palms,palmDepth,crown,trees,random,vehicle}) {
  const {pavilion}=perumnasJunction;
  const site=new T.Group();
  site.position.set(pavilion.x,0,pavilion.z);
  site.rotation.y=-pavilion.yaw;
  group.add(site);
  const stone=0xc1b8a5;
  const ivory=0xe0dbcd;
  const blue='#226ca1';
  const drive=material(0x9d9784);

  box(site,drive,-13,-.067,7.38,11.8,.13,16.6);
  box(site,drive,-13,-.073,-1.1,19.7,.11,14.6);
  for(const x of [-19.0,-8.1]) {
    box(site,stone,x,1.89,13.7,.72,3.8,.86);
    box(site,ivory,x,.19,13.7,1.06,.39,1.12);
    box(site,ivory,x,3.77,13.7,.97,.27,1.06);
  }
  box(site,0x6d6e66,-13.55,4.01,13.7,11.2,.38,.54);
  const gate=lebakSariSign(10.3,2.15,[['RESTAURANT',.25,33,'#f6de9c'],
    ['LEBAK SARI INDAH',.51,57,'#ffdfa0'],['Khas Sunda & Chinese Food',.77,31,'#fff2cc']],blue);
  gate.position.set(-13.55,4.0,14.03);
  site.add(gate);

  for(const x of [-6.1,-2.25]) box(site,0x6b6c64,x,4.33,12.18,.22,8.7,.25);
  box(site,0x8b8b7e,-4.2,8.28,12.24,4.4,6.3,.25);
  const tall=lebakSariSign(4.24,6.2,[['RESTAURANT',.14,77,'#f6e4ad'],
    ['LEBAK SARI',.25,104,'#ffdf9d'],['INDAH',.35,103,'#ffdf9d'],
    ['Khas Sunda & Chinese Food',.5,49,'#f1e8c8'],['Ruang Makan',.64,53,'#f1e8c8'],
    ['Acara Keluarga',.74,53,'#f1e8c8'],['Telukjambe • Karawang',.88,48,'#f3e4a7']],blue);
  tall.position.set(-4.2,8.28,12.39);
  site.add(tall);
  for(const x of [-5.85,-4.21,-2.56]) {
    const base=new T.Vector3(x,11.22,12.3),tip=new T.Vector3(x,12.18,14.82);
    limb(site,base,tip,.076,material(0x4a504d));
    limb(site,base.clone().add(new T.Vector3(0,-.57,0)),tip,.054,material(0x4a504d));
    box(site,0x535653,x,12.14,14.86,.29,.17,.43);
  }

  box(site,ivory,6.8,3.67,-.15,20.6,7.34,8.85);
  box(site,0xd1c7b3,6.8,4.65,4.44,20.94,.23,.86);
  box(site,0xd2cdbb,6,1.5,5.8,14.5,.31,4.75);
  for(const x of [-1.7,2.4,6.5,10.6,14.7]) {
    box(site,0x526361,x,5.69,4.30,1.7,1.55,.13);
    box(site,0xa39d90,x,4.90,4.40,1.85,.17,.3);
    box(site,0xddd6c8,x,1.5,8,.26,3.0,.28);
    box(site,0x566260,x,1.90,4.33,2.7,2.45,.17);
  }
  for(const side of [-1,1]) {
    const roof=box(site,0x6f736b,6.8,8.02,side*2.45-.15,22.3,.22,5.55);
    roof.rotation.x=side*.32;
  }
  const frontGable=new T.Shape([new T.Vector2(-5,0),new T.Vector2(5,0),new T.Vector2(0,3.24)]);
  const pediment=new T.Mesh(new T.ShapeGeometry(frontGable),material(ivory));
  pediment.position.set(6.7,6.75,5.02);
  site.add(pediment);
  for(const side of [-1,1]) {
    box(site,0x77766c,6.7+side*2.55,8.36,5.08,6.11,.15,.5).rotation.z=-side*.575;
  }
  const gableName=lebakSariSign(5.9,1.21,[['LEBAK SARI INDAH',.5,88,'#854736']]);
  gableName.position.set(6.7,8.03,5.17);
  site.add(gableName);
  box(site,0xb4ad9e,-15.95,1.48,-1.35,8.5,2.95,7.2);
  box(site,0x888574,-15.99,3.08,-.35,9.1,.27,9.55);

  const front=14.1;
  for (const [a,b] of [[-23,-19.5],[-7.6,24]]) {
    box(site,stone,(a+b)/2,.21,front,b-a,.44,.41);
    for(let x=a+.30;x<=b-.27;x+=3.2) box(site,ivory,x,.74,front,.47,1.48,.52);
    for(let x=a+.40;x<=b-.30;x+=.27) box(site,0x424b43,x,.82,front,.038,.86,.04);
    for(const y of [.48,1.21]) box(site,0x434b43,(a+b)/2,y,front,b-a,.044,.059);
  }
  box(site,ivory,11.7,.44,front+.17,14.45,.55,1.11);
  const letters=lebakSariSign(13.8,2.0,[]);
  const ctx=letters.material.map.image.getContext('2d');
  ctx.textBaseline='middle';
  ctx.textAlign='left';
  ctx.font='bold 86px Arial';
  ctx.fillStyle='#507d34';
  ctx.fillText('I',22,ctx.canvas.height*.54);
  ctx.fillText('LEBAK SARI',155,ctx.canvas.height*.54);
  ctx.fillStyle='#ae3328';
  ctx.beginPath();
  ctx.moveTo(106,91);
  ctx.bezierCurveTo(47,55,74,15,106,42);
  ctx.bezierCurveTo(139,14,165,56,106,91);
  ctx.fill();
  letters.material.map.needsUpdate=true;
  letters.position.set(11.7,1.62,front+.68);
  site.add(letters);

  for(const [x,z,h] of [[-5,6.4,7.8],[1.7,9.05,9.1],[7.1,8.6,8.5],[11.8,8.3,8.8],[16.15,8,7.9]]) {
    const root=new T.Vector3(x,.01,z);
    const top=root.clone().add(new T.Vector3((x%3)*.13,h,-.27));
    const knee=root.clone().lerp(top,.55).add(new T.Vector3(-.18,0,.12));
    limb(site,root,knee,.32,material(0x7a6e53));
    limb(site,knee,top,.25,material(0x7a6e53));
    const fronds=new T.Mesh(crown,palms);
    fronds.position.copy(top);
    fronds.scale.setScalar(.91+(x%4)*.07);
    fronds.rotation.y=x*.4;
    fronds.castShadow=true;
    fronds.customDepthMaterial=palmDepth;
    site.add(fronds);
  }
  for(const [x,z,h] of [[-20,3.5,7.3],[-10,4.9,5.9],[19,5.2,9.4],[24,8.5,12.2],[29,4.0,10.9]]) {
    avenueTree(site,new T.Vector3(x,.03,z),h,.25,trees,material(0x5d5441),random);
  }
  const hedge=new T.IcosahedronGeometry(1,2);
  for(let x=-5.4;x<24;x+=1.07) {
    const shrub=new T.Mesh(hedge,material(Math.round(x)%6?0x567336:0x885b3d));
    shrub.position.set(x,.38+random()*.30,front-1.8-random()*.6);
    shrub.scale.set(.62+random()*.28,.49+random()*.26,.63);
    site.add(shrub);
  }
  for(const [i,[x,z,paint]] of [[-17,7,0x292c31],[-9.6,4,0xdbddd7],[-17,-.15,0xc4c5bc]].entries()) {
    const car=vehicle('car',paint,false,i);
    car.position.set(x,.015,z);
    car.rotation.y=i===1?1.62:-1.55;
    car.remove(car.userData.lights);
    site.add(car);
  }
}

function buildJunctionScenery(group,box,material,palms,palmDepth,crown,trees,random,vehicle) {
  const {center,kiosk:kioskSite}=perumnasJunction;
  lebakSariRestaurant(group,{box,material,palms,palmDepth,crown,trees,random,vehicle});
  junctionBillboard(group,box,center.x+9,center.z+31.3,false);
  for (const [x,z,h] of [[17,37,8.9],[13,34,7.5],[23,35,7.3]]) {
    const root=new T.Vector3(center.x+x,-.09,center.z+z);
    const top=root.clone().add(new T.Vector3(.38,h,-.68));
    limb(group,root,top,.33,material(0x817762));
    const tree=new T.Mesh(crown,palms);
    tree.position.copy(top);
    tree.rotation.y=x;
    tree.castShadow=true;
    tree.customDepthMaterial=palmDepth;
    group.add(tree);
  }
  const kiosk=new T.Group();
  kiosk.position.set(kioskSite.x,0,kioskSite.z);
  kiosk.rotation.y=-kioskSite.yaw;
  group.add(kiosk);
  box(kiosk,0x9f9b7a,0,1.28,-1.35,8.1,2.55,3.12);
  for (const x of [-2.82,2.3]){
    box(kiosk,0x4f5c51,x,1.20,.225,2.19,1.76,.12);
    box(kiosk,0x9b8c79,x,1.12,1.69,.10,2.24,.10);
  }
  box(kiosk,0x636e69,0,2.22,.83,8.34,.13,2.05).rotation.x=.12;
  box(kiosk,0xb9644c,-2.65,2.05,1.75,2.65,.43,.051);
  const upperLines=[];
  for(const n of [-.38,0,.41]){
    const a=new T.Vector3(center.x+12,10.65+n,center.z+31.0);
    const b=new T.Vector3(center.x+12,10.5+n,center.z-32.65);
    const at=t=>a.clone().lerp(b,t).add(new T.Vector3(0,-.67*Math.sin(Math.PI*t),0));
    for(let i=0;i<16;i++) upperLines.push(at(i/16),at((i+1)/16));
  }
  group.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(upperLines),new T.LineBasicMaterial({color:0x49453f})));
  const yPole=new T.Vector3(center.x+18,.02,center.z-26);
  if(!drivableSurface(yPole,.35)){
    const fork=yPole.clone().add(new T.Vector3(0,7,0));
    limb(group,yPole,fork,.12,material(0x707872));
    for(const side of [-1,1]){
      const p=fork.clone().add(new T.Vector3(0,1.1,side*1.43));
      const q=p.clone().add(new T.Vector3(0,.31,side*.88));
      limb(group,fork,p,.069,material(0x707872));
      limb(group,p,q,.065,material(0x707872));
      box(group,0x686f68,q.x,q.y,q.z,.23,.13,.52);
    }
  }
}

export function buildPerumnasBoulevard(group, trees, {box, material, random, sway, vehicle}) {
  const sections=Array.from({length:91},(_,i)=>boulevardSection(T.MathUtils.lerp(medianWest,east,i/90)));
  const soil=speckledGround('#74654b',['#81734e','#a09069','#5b6244','#988055'],random);
  const lawn=speckledGround('#728449',['#839757','#607543','#9b9d5c','#b6a576'],random);
  groundBand(group,sections,p=>[p.parkNorth,p.parkSouth],.15,soil);
  groundBand(group,sections,p=>[T.MathUtils.lerp(p.parkNorth,p.parkSouth,.15),
    T.MathUtils.lerp(p.parkNorth,p.parkSouth,.83)],.169,lawn);

  const hedgeGeometry=new T.IcosahedronGeometry(1,2);
  const foliage=[material(0x526c39),material(0x657d40),material(0x6a853f),material(0x78904c)];
  for(let x=medianWest+.62;x<east-.62;x+=1.34){
    const p=boulevardSection(x), q=boulevardSection(Math.min(east,x+1.37));
    for(const edge of ['parkNorth','parkSouth']){
      if(Math.abs(p.parkSouth-p.parkNorth)<.55) continue;
      const kerb=box(group,Math.round((x-west)/1.34)%7===0?0x91917e:0x787a72,
        (p.x+q.x)/2,.056,(p[edge]+q[edge])/2,Math.hypot(q.x-p.x,q[edge]-p[edge]),.197,.26);
      kerb.rotation.y=-Math.atan2(q[edge]-p[edge],q.x-p.x);
    }
    if(x<west+20 || random()<.16) continue;
    const bush=new T.Mesh(hedgeGeometry,foliage[Math.floor(random()*foliage.length)]);
    bush.position.set(x,.29,p.parkSouth-2.65-random()*.44);
    bush.scale.set(.73+random()*.43,.25+random()*.16,.44+random()*.23);
    group.add(bush);
  }
  for(const station of [26,34,43,53,63,73,83,94,103,113,124]){
    const p=boulevardSection(west+station);
    const rightRow=new T.Vector3(p.x,.15,p.parkSouth-1.45-random()*.72);
    avenueTree(group,rightRow,8.8+random()*2.4,2.5+random()*.52,trees,material(0x564936),random);
    if(station>=34 && station<124){
      const q=boulevardSection(p.x+3.8);
      const farRow=new T.Vector3(q.x,.15,q.parkNorth+1.74+random()*.62);
      avenueTree(group,farRow,7.2+random()*2.5,-1.25,trees,material(0x635747),random);
    }
  }
  for(let x=west+4;x<west+21;x+=1.15){
    const p=boulevardSection(x);
    if(p.parkSouth-p.parkNorth<4.4) continue;
    const bush=new T.Mesh(hedgeGeometry,foliage[2]);
    bush.position.set(x,.33,p.parkNorth+2.18);
    bush.scale.set(.64,.31,.56);
    group.add(bush);
    for(let i=0;i<5;i++){
      const bloom=new T.Mesh(hedgeGeometry,material(i%2?0xdba846:0xd1ba66));
      bloom.position.copy(bush.position).add(new T.Vector3((random()-.5)*.88,.22+random()*.06,(random()-.5)*.55));
      bloom.scale.setScalar(.10);
      group.add(bloom);
    }
  }
  for(let x=west+28;x<east-6;x+=15){
    const p=boulevardSection(x);
    const root=new T.Vector3(x,-.15,p.north-8);
    if(!drivableSurface(root,.33)) avenueTree(group,root,6.1+random()*2.7,-.68,trees,material(0x5a5140),random);
  }

  const palms=new T.MeshStandardMaterial({color:0xc6d8a5,vertexColors:true,roughness:.88,side:T.DoubleSide});
  const palmDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
  sway(palms,palmSway);
  sway(palmDepth,palmSway);
  const crown=palmCrown();
  plantPalms(group,palms,palmDepth,crown,[material(0x746a55),material(0x746d5c),material(0x928571)],random);
  buildVerge(group,sections,box,material,random);
  parkTower(group,box,material,random);
  buildJunctionScenery(group,box,material,palms,palmDepth,crown,trees,random,vehicle);
}
