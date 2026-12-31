import * as T from 'three';
import { novotelHotel, novotelRoundabout, novotelTerraces } from './corridor.js';

function groundRing(group,inner,outer,y,surface) {
  const geometry=new T.RingGeometry(inner,outer,128);
  const uv=geometry.getAttribute('uv');
  const position=geometry.getAttribute('position');
  for(let i=0;i<uv.count;i++) uv.setXY(i,position.getX(i)*.24,position.getY(i)*.24);
  const mesh=new T.Mesh(geometry,surface);
  mesh.rotation.x=-Math.PI/2;
  mesh.position.y=y;
  group.add(mesh);
}

function planter(group,box,material,geometry,radius,count,colors,height) {
  for(let i=0;i<count;i++){
    const a=i/count*Math.PI*2;
    const r=radius+.26*Math.sin(i*1.98);
    const bush=new T.Mesh(geometry,material(colors[i%colors.length]));
    bush.position.set(Math.cos(a)*r,height,Math.sin(a)*r);
    bush.scale.set(.82+.20*Math.sin(i),.34+.075*Math.cos(i),.72);
    group.add(bush);
    if(i%2===0){
      const vase=box(group,0xbbad8b,Math.cos(a)*(r-1),.27,Math.sin(a)*(r-1),.42,.47,.42);
      vase.rotation.y=-a;
    }
  }
}

function monument(group,box,material) {
  const frame=new T.Group();
  frame.rotation.y=2.61;
  group.add(frame);
  const cream=0xe0d7be, aged=0xbdb39d, relief=0x9b5d4d;
  box(frame,0x777468,0,1.51,0,13.6,.28,10.6);
  for(const x of [-5.05,5.05]) for(const z of [-4.0,4.0]){
    box(frame,0x4c5148,x,1.94,z,.44,.79,.43);
    box(frame,cream,x,15.71,z,1.55,24.82,1.48);
    box(frame,aged,x+Math.sign(x)*.79,15.72,z,.054,24.73,1.53);
    box(frame,relief,x-Math.sign(x)*.79,15.71,z,.064,22.84,1.13);
    box(frame,relief,x,15.71,z-Math.sign(z)*.755,1.11,22.84,.051);
    for(let j=0;j<19;j++){
      const y=5.05+j*1.18;
      const tone=[0xb7836c,0xa86e5a,0x645c4f,0xbd9278][j%4];
      box(frame,tone,x-Math.sign(x)*.825,y,z+.25*Math.sin(j*1.9),.018,.53,.33);
      box(frame,tone,x+.25*Math.cos(j*1.65),y,z-Math.sign(z)*.783,.35,.53,.018);
    }
  }
  for(const side of [-1,1]){
    box(frame,cream,0,29.04,side*4.0,11.64,1.92,1.54);
    box(frame,cream,side*5.05,29.04,0,1.56,1.92,8.0);
    box(frame,relief,0,28.05,side*4.0,8.49,.072,1.19);
    box(frame,relief,side*5.05,28.05,0,1.19,.072,6.45);
    box(frame,cream,0,2.82,side*4.0,11.58,1.21,1.56);
    box(frame,cream,side*5.05,2.82,0,1.57,1.21,8.0);
    box(frame,0xb17a61,0,3.45,side*4.0,8.62,.064,1.20);
    box(frame,0xb17a61,side*5.05,3.45,0,1.18,.064,6.57);
  }
}

function roundedMass(group,width,depth,height,r,y,surface) {
  const x=width/2, z=depth/2;
  const outline=new T.Shape();
  outline.moveTo(-x+r,-z);
  outline.lineTo(x-r,-z);outline.quadraticCurveTo(x,-z,x,-z+r);
  outline.lineTo(x,z-r);outline.quadraticCurveTo(x,z,x-r,z);
  outline.lineTo(-x+r,z);outline.quadraticCurveTo(-x,z,-x,z-r);
  outline.lineTo(-x,-z+r);outline.quadraticCurveTo(-x,-z,-x+r,-z);
  const geometry=new T.ExtrudeGeometry(outline,{depth:height,bevelEnabled:false,curveSegments:8});
  const mesh=new T.Mesh(geometry,surface);
  mesh.rotation.x=-Math.PI/2;
  mesh.position.y=y;
  mesh.castShadow=true;
  group.add(mesh);
}

function hotelSign(group, color, name, x,y,z,width) {
  const canvas=document.createElement('canvas');
  canvas.width=640;canvas.height=120;
  const ctx=canvas.getContext('2d');
  ctx.font='bold 96px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle=color;
  ctx.fillText(name,320,60,605);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const plane=new T.Mesh(new T.PlaneGeometry(width,width*.1875),new T.MeshStandardMaterial({map,alphaTest:.47,roughness:.78}));
  plane.position.set(x,y,z);
  group.add(plane);
}

function buildHotel(group,box,material,bush) {
  const h=new T.Group();
  const {x,z,yaw}=novotelHotel;
  h.position.set(x,0,z);
  h.rotation.y=-yaw;
  group.add(h);
  const ivory=0xc9c4af, gold=0xa49b7b, blue=0x4b637b;
  const glass=new T.MeshStandardMaterial({color:0x496d69,roughness:.35,metalness:.24});
  roundedMass(h,29,19.8,8.02,3.2,0,material(0xadb1a5));
  roundedMass(h,26.2,17.4,26.9,3.4,8,material(ivory));
  for(const y of [7.96,16.4,25.4,34.8]){
    roundedMass(h,y<8?29.4:26.8,y<8?20.1:17.85,.60,3.25,y,material(blue));
  }
  for(let col=-6;col<=6;col++){
    const x=col*1.95;
    box(h,glass,x,3.88,9.91,1.79,6.1,.15);
    box(h,0x97a193,x-.84,3.92,9.97,.085,6.3,.17);
    box(h,0x637d78,x,4.86,9.97,1.79,.11,.17);
  }
  for(let row=0;row<9;row++){
    const y=9.6+row*2.80;
    for(let col=-5;col<=5;col++){
      const x=col*1.94;
      box(h,row%3===0?0x597e79:0x426964,x,y,8.735,1.42,1.66,.12);
      box(h,gold,x-.87,y-.10,8.77,.16,2.54,.24);
      box(h,0xd2cdbb,x,y-.86,8.79,1.53,.17,.22);
    }
    for(const side of [-1,1]){
      for(let i=0;i<3;i++){
        const a=(i+.5)/3*Math.PI/2;
        const x=side*(9.6+Math.sin(a)*3.47),z=5.25+Math.cos(a)*3.47;
        const p=box(h,row%2?0x486e6b:0x55716d,x,y,z,1.45,1.67,.14);
        p.rotation.y=side*a;
        const rib=box(h,gold,x-side*.64,y-.1,z+.08,.10,2.49,.20);
        rib.rotation.y=side*a;
      }
      for(let col=-2;col<=2;col++) box(h,glass,side*13.14,y,col*2.45,.12,1.62,1.48);
    }
  }
  roundedMass(h,25.55,16.95,.46,3.1,35.45,material(0x7f8b8a));
  hotelSign(h,'#465877','NOVOTEL',0,7.24,10.082,12.2);
  for(let i=-10;i<=10;i++){
    const plant=new T.Mesh(bush,material(i%3?0x647744:0x7f8b54));
    plant.position.set(i*1.17,.74,13.25+Math.cos(i*.52)*.64);
    plant.scale.set(.81,.47+i%2*.15,.71);
    h.add(plant);
  }
  box(h,0x9ba29a,0,.13,12,27.5,.24,4.2);
}

function apartments(group,box,material) {
  const {center}=novotelRoundabout;
  for(const [dx,dz,levels,width] of [[-143,94,20,19],[-113,170,15,14],[-164,144,13,13]]){
    const tower=new T.Group();
    tower.position.set(center.x+dx,0,center.z+dz);
    tower.rotation.y=.65;
    group.add(tower);
    const height=levels*2.73+2.9;
    box(tower,0xb7b29e,0,height*.5,0,width,height,14.2);
    box(tower,0xa5a597,0,height+.47,0,width+1,.91,14.72);
    box(tower,0xbfbba6,0,1.83,0,width+5,3.66,18.1);
    for(let row=0;row<levels;row++){
      const y=4.03+row*2.73;
      for(const face of [-1,1]){
        box(tower,0xc2bfab,0,y-.85,face*7.33,width+.24,.13,1.02);
        for(const bay of [-2,-1,0,1,2]){
          const x=bay*width/5.7;
          box(tower,0x596966,x,y,face*7.12,width*.12,1.43,.13);
          box(tower,0x8e958a,x,y-.62,face*7.67,width*.14,.39,.12);
        }
        for(const bay of [-2,-1,0,1,2]) box(tower,material(row%4?0x636e67:0x55645e),
          face*(width/2+.04),y,bay*2.4,.12,1.4,1.44);
      }
    }
  }
}

export function buildNovotelRoundabout(structure, {box,material,asphalt}) {
  const {center,radius,islandRadius,outerRadius}=novotelRoundabout;
  const frame=new T.Group();
  frame.position.set(center.x,center.y,center.z);
  structure.add(frame);
  groundRing(frame,islandRadius,outerRadius,-.025,asphalt);
  const paint=material(0xd7d2c0);
  const stripeRadius=radius;
  for(let i=0;i<30;i++) {
    const start=i*Math.PI*2/30;
    const dash=new T.Mesh(new T.RingGeometry(stripeRadius-.065,stripeRadius+.065,10,1,start,3.4/stripeRadius),paint);
    dash.rotation.x=-Math.PI/2;
    dash.position.y=.031;
    frame.add(dash);
  }

  const greens=[0x789448,0x7d924b,0x657b43,0x8a964c,0x687941];
  for(const [i,terrace] of novotelTerraces.entries()){
    const bottom=novotelTerraces[i-1]?.height??0;
    const bank=new T.Mesh(new T.CylinderGeometry(terrace.radius,terrace.radius+.20,terrace.height-bottom,112),
      material(greens[i]));
    bank.position.y=(terrace.height+bottom)/2;
    frame.add(bank);
    if(i===0) groundRing(frame,islandRadius-1.07,islandRadius,.201,material(0xa39176));
    else groundRing(frame,terrace.radius-.62,terrace.radius-.20,terrace.height+.017,material(0xaa987b));
  }
  for(let i=0;i<96;i++){
    const a=i/96*Math.PI*2;
    const curb=box(frame,i%2?0xd8d2b9:0x444640,Math.cos(a)*islandRadius,.097,
      Math.sin(a)*islandRadius,islandRadius*Math.PI*2/96+.027,.223,.26);
    curb.rotation.y=-a-Math.PI/2;
  }
  const bush=new T.IcosahedronGeometry(1,2);
  planter(frame,box,material,bush,25.75,110,[0x647c3d,0x779046,0x859647,0x5e7943],.50);
  planter(frame,box,material,bush,21.75,87,[0x657c40,0x7b8a4d,0x718246],.71);
  planter(frame,box,material,bush,16.65,66,[0x607643,0x8b9a4e,0x637d48],1.03);
  planter(frame,box,material,bush,11.35,44,[0x7c894d,0x63783e,0x8d9a56],1.35);
  for(let i=0;i<240;i++){
    const angle=i*2.399;
    const band=i%3;
    const color=[0xc64a3a,0xd65c42,0xddae4e,0xe1b849][Math.floor(i/3)%4];
    const r=[25.78,21.72,16.60][band]+.21*Math.sin(i*2.17);
    const flower=new T.Mesh(bush,material(color));
    flower.position.set(Math.cos(angle)*r,[.77,.96,1.26][band]+.12*Math.sin(i),Math.sin(angle)*r);
    flower.scale.set(.24,.14,.22);
    frame.add(flower);
  }
  monument(frame,box,material);
  buildHotel(structure,box,material,bush);
  apartments(structure,box,material);
}
