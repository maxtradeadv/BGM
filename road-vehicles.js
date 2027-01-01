import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const roundedBox=new RoundedBoxGeometry(1,1,1,2,.095);
const cylinder=new T.CylinderGeometry(1,1,1,20);
const oval=new T.SphereGeometry(1,16,12);
const tire=new T.LatheGeometry([
  [0,-.5],[.83,-.5],[.93,-.48],[.98,-.36],[1,-.22],[1,.22],[.98,.36],[.93,.48],[.83,.50],[0,.5],
].map(([x,y])=>new T.Vector2(x,y)),24);
const trim=new T.MeshStandardMaterial({color:0x22292e,roughness:.63});
const rubber=new T.MeshStandardMaterial({color:0x16181a,roughness:.9});
const rimPaint=new T.MeshStandardMaterial({color:0xadb7bd,metalness:.68,roughness:.27,envMapIntensity:.68});
const darkRim=new T.MeshStandardMaterial({color:0x41474b,metalness:.52,roughness:.39,envMapIntensity:.5});
const glass=new T.MeshPhysicalMaterial({color:0x192a38,roughness:.17,metalness:.34,
  clearcoat:.72,clearcoatRoughness:.20,side:T.DoubleSide,envMapIntensity:.62});
const shellPaint=new Map(), plateMaterials=new Map();
let reflections;

function reflectionMap() {
  if(reflections) return reflections;
  const canvas=document.createElement('canvas');
  canvas.width=256; canvas.height=128;
  const ctx=canvas.getContext('2d');
  const sky=ctx.createLinearGradient(0,0,0,128);
  for(const [level,color] of [[0,'#5c7a9a'],[.33,'#9aafc1'],[.48,'#d3cbbb'],[.51,'#565451'],[.66,'#37383a'],[1,'#25292a']]) {
    sky.addColorStop(level,color);
  }
  ctx.fillStyle=sky;
  ctx.fillRect(0,0,256,128);
  for(const [x,y,r] of [[6,40,38],[78,47,27],[163,27,32],[214,51,22],[250,40,38]]) {
    const halo=ctx.createRadialGradient(x,y,1,x,y,r);
    halo.addColorStop(0,'#f9e5c4c9');
    halo.addColorStop(1,'#f9e5c400');
    ctx.fillStyle=halo;
    ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  ctx.fillStyle='#393e47';
  for(const [x,y,w] of [[8,56,14],[28,59,18],[49,53,9],[108,57,16],[176,54,12],[208,59,22],[239,57,12]]) {
    ctx.fillRect(x,y,w,66-y);
  }
  reflections=new T.CanvasTexture(canvas);
  reflections.mapping=T.EquirectangularReflectionMapping;
  reflections.colorSpace=T.SRGBColorSpace;
  return reflections;
}

function paintFor(color) {
  if(!shellPaint.has(color)) shellPaint.set(color,new T.MeshPhysicalMaterial({
    color,metalness:.37,roughness:.30,clearcoat:.82,clearcoatRoughness:.23,
    envMap:reflectionMap(),envMapIntensity:.64,
  }));
  return shellPaint.get(color);
}

function mesh(parent, geometry, material,x,y,z,sx=1,sy=1,sz=1) {
  const part=new T.Mesh(geometry,material);
  part.position.set(x,y,z);
  part.scale.set(sx,sy,sz);
  parent.add(part);
  return part;
}

const sculpt=(parent,surface,x,y,z,length,height,width)=>mesh(parent,roundedBox,surface,x,y,z,length,height,width);

function addVehicleGeometry(parent,geometry,surface) {
  const mesh=new T.Mesh(geometry,surface);
  mesh.userData.vehicleGeometry=true;
  parent.add(mesh);
}

export function disposeVehicle(group) {
  group.traverse(part=>{
    if(part.userData.vehicleGeometry) part.geometry.dispose();
  });
}

function joinFixedMeshes(group) {
  const matches=new Map();
  for(const part of group.children) {
    if(!part.isMesh || part.isInstancedMesh || part.material.transparent) continue;
    const key=part.material.id;
    if(!matches.has(key)) matches.set(key,[]);
    matches.get(key).push(part);
  }
  for(const parts of matches.values()) {
    if(parts.length<2) continue;
    const copies=parts.map(part=>{
      part.updateMatrix();
      const shape=part.geometry.index?part.geometry.toNonIndexed():part.geometry.clone();
      return shape.applyMatrix4(part.matrix);
    });
    const geometry=mergeGeometries(copies);
    copies.forEach(shape=>shape.dispose());
    if(!geometry) continue;
    group.remove(...parts);
    for(const part of parts) if(part.userData.vehicleGeometry) part.geometry.dispose();
    addVehicleGeometry(group,geometry,parts[0].material);
  }
}

function wheel(parent,registry,x,y,z,r,w,{front=false,truck=false,inside=false,variant=0}={}) {
  const pivot=new T.Group();
  pivot.position.set(x,y,z);
  parent.add(pivot);
  const spinning=new T.Group();
  pivot.add(spinning);
  const barrel=mesh(spinning,tire,rubber,0,0,0,r,w,r);
  barrel.rotation.x=Math.PI/2;
  if(!inside) {
    const side=Math.sign(z||1);
    const outer=w*.48*side;
    for(const [radius,depth,offset,material] of [[r*.66,.026,0,rimPaint],[r*.53,.025,.019,darkRim],[r*.19,.045,.047,rimPaint]]) {
      const disc=mesh(spinning,cylinder,material,0,0,outer+side*offset,radius,depth,radius);
      disc.rotation.x=Math.PI/2;
    }
    for(let i=0;i<(truck?6:5);i++) {
      const angle=i*Math.PI*2/(truck?6:5);
      if(truck) {
        mesh(spinning,oval,darkRim,Math.cos(angle)*r*.37,Math.sin(angle)*r*.37,outer+side*.038,
          r*.078,r*.078,.018);
      } else {
        const spoke=sculpt(spinning,variant%3===2?darkRim:rimPaint,Math.cos(angle)*r*.35,
          Math.sin(angle)*r*.35,outer+side*.037,r*.42,r*.092,.032);
        spoke.rotation.z=angle;
      }
    }
    joinFixedMeshes(spinning);
  }
  registry.push({pivot,spinning,r,front});
}

// Longitudinal sections of the metal skin. Wheel wells raise the bottom edge
// at each axle, leaving daylight between the tires and the painted fenders.
function skin(parent,surface,sections,wells=[]) {
  const outline=[[-.79,0],[-.94,.10],[-1,.34],[-.99,.65],[-.92,.88],[-.79,1],
    [.79,1],[.92,.88],[.99,.65],[1,.34],[.94,.10],[.79,0]];
  const stations=new Set(sections.map(section=>section[0]));
  for(const [x,r] of wells) for(let i=0;i<=16;i++) stations.add(x+r*Math.cos(Math.PI*i/16));
  const vertices=[],uv=[],indices=[];
  const points=[...stations].filter(x=>x>=sections[0][0] && x<=sections.at(-1)[0]).sort((a,b)=>a-b);
  for(const [i,x] of points.entries()) {
    const end=Math.max(1,sections.findIndex(section=>section[0]>=x));
    const a=sections[end-1],b=sections[end],t=(x-a[0])/(b[0]-a[0]);
    const half=T.MathUtils.lerp(a[1],b[1],t);
    let bottom=T.MathUtils.lerp(a[2],b[2],t);
    const top=T.MathUtils.lerp(a[3],b[3],t);
    for(const [center,r,y] of wells) {
      if(Math.abs(x-center)<=r) bottom=Math.max(bottom,y+Math.sqrt(Math.max(0,r*r-(x-center)**2)));
    }
    const n=outline.length;
    for(const [side,[z,y]] of outline.entries()) {
      vertices.push(x,bottom+(top-bottom)*y,z*half);
      uv.push(x/4,side/n);
      if(i>0) {
        const k=(i-1)*n+side,q=(i-1)*n+(side+1)%n;
        indices.push(k,q,k+n,q,q+n,k+n);
      }
    }
  }
  const n=outline.length,last=(points.length-1)*n;
  for(let i=1;i<n-1;i++) indices.push(0,i+1,i,last,last+i,last+i+1);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  addVehicleGeometry(parent,geometry,surface);
}

function pane(parent,surface,points) {
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
  geometry.setIndex([0,1,2,0,2,3]);
  geometry.computeVertexNormals();
  addVehicleGeometry(parent,geometry,surface);
}

const windowSeal=trim.clone();
windowSeal.side=T.DoubleSide;
function cabin(parent,paint,{rear,front,pillars=[.31,.61],top,base,half,solidCargo=false}) {
  const [rearBase,rearTop]=rear,[frontBase,frontTop]=front;
  const at=(side,t,y)=>{
    const x=T.MathUtils.lerp(T.MathUtils.lerp(rearBase,frontBase,t),T.MathUtils.lerp(rearTop,frontTop,t),y);
    return [x,T.MathUtils.lerp(base,top-.083,y),side*T.MathUtils.lerp(half,half*.835,y)];
  };
  for(const side of [-1,1]) {
    const panel=(surface,start,end,low,high,gap=0)=>{
      const points=[at(side,start,low),at(side,end,low),at(side,end-gap,high),at(side,start+gap,high)];
      if(surface!==windowSeal) for(const point of points) point[2]+=side*.007;
      pane(parent,surface,side>0?points:points.reverse());
    };
    panel(windowSeal,0,1,0,1);
    const split=[0,...pillars,1];
    for(let i=1;i<split.length;i++) {
      panel(solidCargo && i<split.length-1?paint:glass,split[i-1]+.019,split[i]-.019,.061,.936,.003);
    }
  }
  for(const end of [0,1]) {
    const frame=[at(-1,end,0),at(1,end,0),at(1,end,1),at(-1,end,1)];
    const along=(side,t)=>{const [x,y,z]=at(side,end,t);return [x+(end?1:-1)*.005,y,z*.945];};
    pane(parent,windowSeal,frame);
    pane(parent,solidCargo && end===0?paint:glass,[along(-1,.057),along(1,.057),along(1,.946),along(-1,.946)]);
  }
  skin(parent,paint,[[rearTop-.095,half*.828,top-.111,top-.045],
    [rearTop+.18,half*.865,top-.10,top],
    [frontTop-.12,half*.86,top-.095,top-.003],
    [frontTop+.075,half*.819,top-.115,top-.057]]);
}

const whiteLens=new T.MeshPhysicalMaterial({color:0xbfc8c8,metalness:.17,clearcoat:1,roughness:.20});
const redLens=new T.MeshPhysicalMaterial({color:0x9e1d24,clearcoat:.88,roughness:.28,emissive:0x430407,emissiveIntensity:.18});
const signal=new T.MeshStandardMaterial({color:0xb96d27,roughness:.28});
const brakeGlow=new T.MeshBasicMaterial({color:new T.Color(0xff4a29).multiplyScalar(4.4)});
function lightUnit(parent,lamps,brakes,glow,x,y,z,width,height,tail=false) {
  sculpt(parent,trim,x,y,z,.105,height+.035,width+.045);
  const face=x+Math.sign(x)*.035;
  sculpt(parent,tail?redLens:whiteLens,face,y,z,.077,height,width);
  sculpt(parent,tail?signal:whiteLens,face+Math.sign(x)*.036,y-height*.08,z,.014,height*.26,width*.76);
  const color=tail?0xff321d:0xfff1d3;
  glow(lamps,color,face+Math.sign(x)*.046,y+(tail?height*.21:0),z,.014,height*.28,width*.72);
  if(tail) sculpt(brakes,brakeGlow,face-.050,y-height*.10,z,.017,height*.44,width*.78);
}

function plateSurface(label,commercial) {
  const key=label+commercial;
  if(!plateMaterials.has(key)) {
    const canvas=document.createElement('canvas');
    canvas.width=256; canvas.height=88;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle=commercial?'#e6b250':'#e5e4da';
    ctx.fillRect(0,0,256,88);
    ctx.strokeStyle='#323637';ctx.lineWidth=5;ctx.strokeRect(4,4,248,80);
    ctx.fillStyle='#24282b';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 45px sans-serif';
    ctx.fillText(label,128,39,239);
    ctx.font='12px sans-serif';ctx.fillText('08 • 29',128,69);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    plateMaterials.set(key,new T.MeshStandardMaterial({map,roughness:.52}));
  }
  return plateMaterials.get(key);
}

const platePlane=new T.PlaneGeometry(1,1);
function plate(parent,label,x,y,width,commercial=false) {
  sculpt(parent,trim,x,y,0,.045,width*.31+.022,width+.035);
  const sign=mesh(parent,platePlane,plateSurface(label,commercial),x+Math.sign(x)*.027,y,0,width,width*.31,1);
  sign.rotation.y=Math.sign(x)*Math.PI/2;
}

const carStyles=[
  // sedan, tall MPV, SUV, compact hatch, delivery van
  {roof:{rear:[-1.94,-1.10],front:[1.15,.37],top:1.58,base:1.05,half:.86},height:1.03,w:.98,r:.36},
  {roof:{rear:[-2.18,-1.87],front:[1.64,.88],top:1.95,base:1.13,half:.91,pillars:[.27,.60]},height:1.13,w:.975,r:.365},
  {roof:{rear:[-2.17,-1.87],front:[1.22,.65],top:1.99,base:1.22,half:.92,pillars:[.31,.61]},height:1.22,w:1.005,r:.405},
  {roof:{rear:[-2.16,-1.56],front:[1.03,.43],top:1.67,base:1.05,half:.85,pillars:[.39,.65]},height:1.06,w:.94,r:.36},
  {roof:{rear:[-2.22,-2.06],front:[1.66,1.26],top:2.11,base:1.23,half:.93,pillars:[.50,.71],solidCargo:true},height:1.20,w:.995,r:.37,van:true},
];

function carModel(group,lamps,brakes,paint,tools,variant,label,wheels) {
  const {box,glow}=tools,{roof,height,w,r,van}=carStyles[variant%carStyles.length];
  const hood=height-.08, axles=[-1.46,1.44];
  skin(group,paint,[[-2.40,w*.84,.45,height-.17],[-2.19,w*.98,.40,height],[-1.83,w,.39,height+.046],
    [-1.24,w,.38,height+.025],[.39,w,.4,height],[1.27,w,.42,hood+.047],[2.15,w*.98,.44,hood],
    [2.39,w*.86,.47,hood-.08]],axles.map(x=>[x,r+.060,r-.015]));
  cabin(group,paint,roof);
  sculpt(group,trim,0,.43,0,3.95,.19,w*1.50);
  sculpt(group,trim,2.31,.57,0,.23,.20,w*1.88);
  sculpt(group,trim,-2.33,.52,0,.26,.21,w*1.89);
  sculpt(group,trim,2.413,.78,0,.057,.23,w*1.22);
  for(const y of [.71,.765,.82]) box(group,rimPaint,2.452,y,0,.027,.019,w*1.06);
  if(van) sculpt(group,trim,-2.245,1.59,0,.033,.724,.025);
  for(const side of [-1,1]) {
    const z=side*w;
    for(const x of axles) wheel(group,wheels,x,r,side*(w-.145),r,.266,{front:x>0,variant});
    sculpt(group,trim,0,.50,z,.98,.12,.055);
    box(group,trim,-.48,height-.246,z,.020,.43,.019);
    box(group,trim,.63,height-.23,z,.019,.42,.023);
    for(const x of [-1.03,.15]) sculpt(group,paint,x,height-.12,z*1.008,.19,.045,.046);
    sculpt(group,trim,.91,height+.12,z*1.038,.18,.09,.18);
    sculpt(group,paint,.91,height+.225,z*1.085,.24,.13,.16);
    lightUnit(group,lamps,brakes,glow,2.385,hood-.04,side*.67,.41,.145);
    const tall=variant%5===1||variant%5===2||van;
    lightUnit(group,lamps,brakes,glow,-2.354,height-(tall?.06:.09),side*.73,tall?.235:.35,tall?.31:.17,true);
    if(variant%5===2) sculpt(group,trim,-.30,roof.top+.027,side*.61,2.39,.062,.085);
  }
  plate(group,label,2.445,.61,.38);
  plate(group,label,-2.466,.67,.40);
}

function truckCab(group,lamps,paint,tools,wheels,{front,back,width,axle}) {
  const {box,glow}=tools,w=width/2;
  skin(group,paint,[[back,w*.92,.67,1.91],[back+.20,w,.60,1.97],
    [front-.37,w,.59,1.96],[front-.086,w*.96,.65,1.91],[front,w*.90,.71,1.84]], [[axle,.581,.51]]);
  cabin(group,paint,{rear:[back+.05,back+.23],front:[front-.048,front-.42],base:1.83,top:2.69,
    half:w*.94,pillars:[.46]});
  sculpt(group,trim,front-.053,.711,0,.224,.27,width*.94);
  sculpt(group,trim,front+.012,1.316,0,.075,.60,width*.71);
  for(const y of [1.16,1.27,1.38,1.49]) box(group,rimPaint,front+.061,y,0,.030,.034,width*.66);
  for(const side of [-1,1]) {
    lightUnit(group,lamps,null,glow,front-.045,1.00,side*w*.76,width*.163,.216);
    sculpt(group,trim,front-.26,1.99,side*(w+.061),.16,.082,.20);
    sculpt(group,trim,front-.27,2.034,side*(w+.255),.135,.30,.142);
    sculpt(group,rimPaint,front-.352,2.045,side*(w+.27),.021,.22,.106);
    for(const y of [.61,.77]) sculpt(group,darkRim,front-1.15,y,side*(w-.01),.45,.065,.20);
    sculpt(group,trim,back+.38,1.54,side*(w*.995),.203,.055,.052);
    box(group,trim,back+.16,1.44,side*(w*.99),.026,.47,.03);
    wheel(group,wheels,axle,.51,side*(w-.14),.51,.278,{truck:true,front:true});
  }
}

function rearAxle(group,wheels,x,width,r=.51) {
  for(const side of [-1,1]) {
    wheel(group,wheels,x,r,side*(width/2-.14),r,.273,{truck:true});
    wheel(group,wheels,x,r,side*(width/2-.405),r,.246,{truck:true,inside:true});
    sculpt(group,trim,x-.42,r+.27,side*(width/2-.17),.066,.35,.35);
  }
}

function cargoTruck(group,lamps,brakes,paint,tools,variant,label,wheels,container) {
  const {box,glow,material}=tools;
  const front=container?2.55:3.19;
  truckCab(group,lamps,paint,tools,wheels,{front,back:front-2.36,width:2.38,axle:front-1.02});
  sculpt(group,trim,container?-.05:-.10,.70,0,container?4.82:6.10,.28,2.13);
  rearAxle(group,wheels,container?-1.49:-2.02,2.36);
  plate(group,label,front+.12,.784,.422,true);
  let load=group,tail=-3.32,l=3.84,center=-1.28,base=1.01,height=2.32,loadLamps=lamps,loadBrakes=brakes;
  if(container) {
    load=new T.Group();load.position.x=-1.45;group.add(load);group.userData.trailer=load;
    loadLamps=new T.Group();load.add(loadLamps);group.userData.trailerLights=loadLamps;
    loadBrakes=new T.Group();loadBrakes.visible=false;load.add(loadBrakes);group.userData.trailerBrakes=loadBrakes;
    tail=-11.17;l=11.42;center=-5.38;base=1.22;height=2.54;
    sculpt(load,trim,-5.13,.87,0,11.06,.30,2.24);
    for(const x of [-8.55,-9.57,-10.57]) rearAxle(load,wheels,x,2.42,.52);
  }
  const color=container?[0x963f34,0x405e6d,0xaaa18b,0x5b6b68][variant%4]:
    [0xbbc1c4,0xb39973,0x607376,0xd6d4c8][variant%4];
  const cargo=material(color);
  sculpt(load,cargo,center,base+height/2,0,l,height,2.40);
  sculpt(load,rimPaint,center,base+height+.02,0,l-.12,.049,2.31);
  for(const side of [-1,1]) {
    const z=side*1.205;
    for(let i=1;i<(container?35:8);i++) {
      const x=tail+.17+i*(l-.33)/(container?35:8);
      box(load,container?cargo:rimPaint,x,base+height*.49,z,.055,height-.24,.044);
    }
    box(load,darkRim,center,base+.06,z,l-.10,.091,.055);
    box(load,rimPaint,center,base+height-.055,z,l-.10,.073,.047);
    for(const x of [tail+.6,tail+l*.62]) box(load,signal,x,.98,z,.20,.064,.036);
    const tailz=side*.90;
    lightUnit(load,loadLamps,loadBrakes,glow,tail-.035,.90,tailz,.39,.147,true);
    box(load,darkRim,tail-.06,base+height*.52,side*.55,.075,height*.89,.05);
    for(const y of [.25,.77]) box(load,rimPaint,tail-.081,base+height*y,side*.48,.046,.073,.23);
  }
  sculpt(load,trim,tail-.040,.715,0,.188,.205,2.39);
  for(let i=-4;i<=4;i++) box(load,material(i%2?0xd8d4be:0x9b3834),tail-.137,.71,i*.245,.014,.073,.20);
  plate(load,label,tail-.16,.873,.43,true);
  if(container) joinFixedMeshes(load);
}

let workDecal;
function workBrand() {
  if(workDecal) return workDecal;
  const canvas=document.createElement('canvas'); canvas.width=512;canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#242b2f';ctx.fillRect(0,0,512,128);
  ctx.fillStyle='#e5b83f';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(107,0);ctx.lineTo(70,128);ctx.lineTo(0,128);ctx.fill();
  ctx.fillStyle='#f8f3e5';ctx.font='bold 45px sans-serif';ctx.textBaseline='middle';ctx.fillText('BIKIN GAK MACET',113,64,380);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  workDecal=new T.MeshStandardMaterial({map,roughness:.52});
  return workDecal;
}

function workVehicle(group,lamps,brakes,paint,tools,wheels,truck) {
  const {box,glow,beam,material}=tools;
  const l=truck?6.2:4.2,w=truck?2.36:1.82,deck=truck?1.0:.61,tail=-l/2,front=l/2;
  const bedFront=truck?.75:.19;
  if(truck) {
    truckCab(group,lamps,paint,tools,wheels,{front:3.09,back:.72,width:w,axle:2.17});
    rearAxle(group,wheels,-1.98,w);
  } else {
    const r=.367,axles=[-1.31,1.31];
    skin(group,paint,[[tail,.865,.38,.80],[-1.9,.92,.37,.83],[-.8,.92,.37,.84],
      [.3,.916,.38,1.06],[.91,.92,.395,1.04],[1.78,.89,.42,.97],[front,.78,.47,.87]],
      axles.map(x=>[x,r+.058,r-.015]));
    cabin(group,paint,{rear:[-.36,-.26],front:[1.37,.76],base:1.035,top:1.85,half:.845,pillars:[.47]});
    sculpt(group,trim,front-.035,.563,0,.233,.205,1.71);
    sculpt(group,trim,front+.062,.777,0,.064,.24,1.02);
    for(const y of [.72,.778,.832]) box(group,rimPaint,front+.104,y,0,.019,.022,.92);
    for(const side of [-1,1]) {
      const z=side*w/2;
      for(const x of axles) wheel(group,wheels,x,r,side*.786,r,.28,{front:x>0});
      sculpt(group,paint,.82,1.27,z*1.033,.241,.15,.184);
      sculpt(group,trim,-.06,.918,z*1.009,.163,.044,.035);
      box(group,trim,.32,.797,z*1.008,.023,.353,.018);
      box(group,trim,-.31,.813,z*1.007,.024,.342,.017);
      lightUnit(group,lamps,brakes,glow,front-.047,.923,side*.636,.315,.134);
    }
  }
  const bedLen=bedFront-tail;
  const floor=deck+(truck?.12:.255);
  sculpt(group,trim,(bedFront+tail)/2,floor,0,bedLen-.08,.095,w*.85);
  for(let i=-4;i<=4;i++) {
    box(group,darkRim,(bedFront+tail)/2,floor+.054,i*w*.082,bedLen-.20,.012,.022);
  }
  sculpt(group,trim,tail+.018,deck-.09,0,.209,.173,w*.99);
  sculpt(group,paint,tail+.074,deck+.231,0,.136,.302,w*.949);
  sculpt(group,trim,tail-.005,deck+.288,0,.039,.047,w*.52);
  for(const side of [-1,1]) {
    const z=side*w*.472;
    sculpt(group,paint,(bedFront+tail)/2,deck+.24,z,bedLen-.02,.306,.123);
    sculpt(group,trim,(bedFront+tail)/2,deck+.408,z,bedLen+.01,.046,.143);
    sculpt(group,trim,(bedFront+tail)/2,deck+.7,z*.961,bedLen-.21,.057,.067);
    for(const x of [tail+.16,bedFront-.13]) sculpt(group,trim,x,deck+.51,z*.961,.068,.38,.07);
    const brand=mesh(group,platePlane,workBrand(),(tail+bedFront)/2,deck+.244,side*w*.511,bedLen*.76,.24,1);
    brand.rotation.y=side<0?Math.PI:0;
    lightUnit(group,lamps,brakes,glow,tail-.02,deck+.246,side*w*.396,truck?.27:.18,truck?.205:.254,true);
  }
  const label=truck?'T 4063 KM':'T 1427 KM';
  plate(group,label,front+.12,deck+.011,truck?.43:.37);
  plate(group,label,tail-.10,deck+.076,truck?.43:.37);

  const cabTop=truck?2.72:1.88,beaconX=truck?1.82:.34;
  sculpt(group,trim,beaconX,cabTop,0,.173,.08,w*.55);
  sculpt(group,signal,beaconX,cabTop+.059,0,.143,.087,w*.51);
  for(const side of [-1,1]) glow(lamps,0xffb027,beaconX,cabTop+.098,side*w*.146,.101,.038,w*.18);

  // A helmeted operator rides in the bed alongside the working guide.
  const x=tail+.54,base=deck+.18;
  const uniform=material(0x414f50),skinTone=material(0xba8258);
  sculpt(group,trim,x-.055,base+.22,0,.45,.31,.39);
  mesh(group,oval,uniform,x+.009,base+.53,0,.17,.27,.227);
  sculpt(group,signal,x-.144,base+.60,0,.025,.056,.236);
  for(const side of [-1,1]) {
    beam(group,0x495556,new T.Vector3(x+.06,base+.60,side*.17),
      new T.Vector3(x+.27,base+.45,side*.236),.106);
    mesh(group,oval,trim,x+.286,base+.45,side*.236,.059,.061,.046);
  }
  mesh(group,oval,skinTone,x+.053,base+.813,0,.12,.139,.116);
  mesh(group,oval,paint,x+.036,base+.882,0,.146,.108,.139);
  sculpt(group,paint,x+.091,base+.858,0,.216,.039,.274);
  const guide=new T.Group();guide.position.set(-l*.46,deck+.18,0);group.add(guide);
  sculpt(guide,darkRim,0,0,0,.78,.065,w*1.12);
  for(const offset of [-.35,.35]) sculpt(guide,signal,offset,.085,0,.066,.162,w*1.12);
  group.userData.guide=guide;
  group.userData.front=box(group,0xe1ac36,front+.28,.24,0,.86,.13,.15);
  const hook=new T.Group();hook.position.set(tail-.24,.2,0);group.add(hook);
  for (const side of [-1,1]) sculpt(hook,trim,0,0,side*.23,.66,.15,.10);
  group.userData.hook=hook;
}

function motorcycle(group,lamps,brakes,paint,tools,variant,wheels) {
  const {beam,glow,material}=tools;
  const scooter=variant%2===0, jacket=material([0x59677b,0x506b55,0x614c47][variant%3]);
  const r=scooter?.294:.318;
  for(const x of [.735,-.727]) wheel(group,wheels,x,r,0,r,.122,{front:x>0,variant});
  for(const side of [-1,1]) {
    const z=side*.103;
    beam(group,0xb8bdc2,new T.Vector3(.73,.34,z),new T.Vector3(.44,1.00,z),.043);
    beam(group,0x5b5c5d,new T.Vector3(-.73,.35,z),new T.Vector3(-.30,.64,z),.044);
    sculpt(group,darkRim,-.60,.402,z*1.84,.59,.109,.104);
  }
  sculpt(group,paint,-.34,.642,0,.94,.32,scooter?.388:.322);
  sculpt(group,trim,-.28,.813,0,.80,.131,.368);
  sculpt(group,paint,scooter?.424:.184,.726,0,scooter?.39:.626,scooter?.58:.339,.393).rotation.z=-.2;
  if(scooter) {
    sculpt(group,trim,-.096,.467,0,.62,.078,.392);
    sculpt(group,paint,-.59,.664,0,.397,.287,.385);
    sculpt(group,rimPaint,-.71,.788,0,.35,.063,.302);
  } else {
    sculpt(group,rimPaint,.06,.525,0,.320,.267,.33);
    sculpt(group,paint,-.44,.759,0,.45,.155,.308);
  }
  sculpt(group,paint,.70,r+.30,0,.49,.083,.22);
  lightUnit(group,lamps,brakes,glow,.64,.866,0,.253,.10);
  lightUnit(group,lamps,brakes,glow,-.880,.699,0,.230,.093,true);
  plate(group,variant%2?'T 3791 CX':'B 5836 KD',-.905,.547,.218);
  beam(group,0x353c40,new T.Vector3(.432,1.059,-.34),new T.Vector3(.432,1.059,.34),.038);
  for(const side of [-1,1]) {
    const z=side*.319;
    beam(group,0x484e51,new T.Vector3(.45,1.025,z),new T.Vector3(.43,1.235,z*1.13),.023);
    sculpt(group,trim,.420,1.235,z*1.13,.098,.070,.142);
    const knee=new T.Vector3(scooter?.24:.09,.700,side*.244);
    const foot=new T.Vector3(scooter?.21:-.11,.443,side*.235);
    beam(group,0x3d4651,new T.Vector3(-.29,.879,side*.142),knee,.144);
    beam(group,0x3d4651,knee,foot,.109);
    sculpt(group,trim,foot.x+.046,foot.y,foot.z,.230,.085,.126);
    const shoulder=new T.Vector3(-.12,1.303,side*.191),elbow=new T.Vector3(.161,1.14,side*.295);
    const hand=new T.Vector3(.435,1.065,side*.331);
    beam(group,jacket,shoulder,elbow,.104);
    beam(group,jacket,elbow,hand,.081);
    mesh(group,oval,trim,hand.x,hand.y,hand.z,.061,.050,.052);
  }
  sculpt(group,jacket,-.21,1.124,0,.414,.457,.403).rotation.z=-.27;
  const helmet=paintFor([0xe5e1da,0x343d46,0x8f4e3a,0x63786c][variant%4]);
  mesh(group,oval,helmet,-.119,1.548,0,.159,.174,.149);
  mesh(group,oval,glass,-.018,1.559,0,.086,.080,.126);
  sculpt(group,helmet,-.033,1.459,0,.147,.078,.194);
}

export function buildRoadVehicle(type,color,work,variant,tools) {
  const group=new T.Group(),lamps=new T.Group(),brakes=new T.Group(),wheels=[];
  lamps.visible=brakes.visible=false;
  group.add(lamps,brakes);
  Object.assign(group.userData,{lights:lamps,brakes,wheels});
  glass.envMap=reflectionMap();
  rimPaint.envMap=reflections;
  darkRim.envMap=reflections;
  const paint=paintFor(color);
  const registration=variant%48;
  const label=(registration%2?'T':'B')+' '+(1300+(registration*193)%7901)+' '+['KP','LT','JM','RS','FK','DZ'][registration%6];
  if(work) {
    workVehicle(group,lamps,brakes,paint,tools,wheels,type==='truck');
  } else if(type==='truck'||type==='container') {
    cargoTruck(group,lamps,brakes,paint,tools,variant,label,wheels,type==='container');
  } else if(type==='bike') {
    motorcycle(group,lamps,brakes,paint,tools,variant,wheels);
  } else {
    carModel(group,lamps,brakes,paint,tools,variant,label,wheels);
  }
  // Keep the moving pusher as its own mesh.
  if(group.userData.front) group.remove(group.userData.front);
  joinFixedMeshes(group);
  if(group.userData.front) group.add(group.userData.front);
  return group;
}

export function animateVehicle(group,distance,steer,lamps,brake) {
  const {wheels,lights,brakes,trailerLights,trailerBrakes}=group.userData;
  lights.visible=lamps;
  brakes.visible=brake;
  if(trailerLights) {
    trailerLights.visible=lamps;
    trailerBrakes.visible=brake;
  }
  for(const {pivot,spinning,r,front} of wheels) {
    spinning.rotation.z=(spinning.rotation.z-distance/r)%(2*Math.PI);
    if(front) pivot.rotation.y=steer;
  }
}
