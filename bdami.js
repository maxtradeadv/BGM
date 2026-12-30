import * as T from 'three';
import { arterialSection, arterialWidth, bdamiWorks, drivableSurface } from './corridor.js';

const jerseyGeometry=new T.Shape();
jerseyGeometry.moveTo(-.32,0);
jerseyGeometry.lineTo(.32,0);
jerseyGeometry.lineTo(.29,.17);
jerseyGeometry.lineTo(.14,.75);
jerseyGeometry.lineTo(-.14,.75);
jerseyGeometry.lineTo(-.29,.17);
jerseyGeometry.closePath();
const jersey=new T.ExtrudeGeometry(jerseyGeometry,{depth:2.34,steps:1,bevelEnabled:false});
jersey.translate(0,0,-1.17);
jersey.rotateY(Math.PI/2);

function brickwork() {
  const canvas=document.createElement('canvas');
  canvas.width=256;canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#b3a496';ctx.fillRect(0,0,256,128);
  const colors=['#955440','#a85e47','#a05b47','#9c614f','#ac6853'];
  for(let row=0;row<8;row++) for(let col=-1;col<9;col++){
    const x=col*32+(row%2)*16,y=row*16;
    ctx.fillStyle=colors[(col+row*3+15)%colors.length];
    ctx.fillRect(x+1,y+1,30,14);
    ctx.fillStyle='#dda18a54';ctx.fillRect(x+1,y+1,30,1);
    ctx.fillStyle='#4d332a49';ctx.fillRect(x+1,y+14,30,1);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=4;
  const bump=map.clone();
  bump.colorSpace=T.NoColorSpace;
  return new T.MeshStandardMaterial({map,bumpMap:bump,bumpScale:.029,roughness:.94});
}

function deckEdges(z) {
  const {west,xScale}=arterialSection(z);
  const near=west.x-(arterialWidth/2+bdamiWorks.outerGap)*xScale;
  return {x:near,far:near-bdamiWorks.width*xScale,y:west.y+.10,z};
}

function edgePoint(p,side,lift=0) {
  return new T.Vector3(side===0?p.x:p.far,p.y+lift,p.z);
}

function addStrip(group,points,verticesAt,uvAt,surface) {
  const vertices=[],uv=[],indices=[];
  points.forEach((p,i)=>{
    for (const [j,v] of verticesAt(p).entries()) {
      vertices.push(...v);
      uv.push(...uvAt(p,j));
    }
    const a=i*2;
    if(i>0) indices.push(a-2,a,a-1,a-1,a,a+1);
  });
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  group.add(new T.Mesh(geometry,surface));
}

function signedPanel(text,width,height,background) {
  const canvas=document.createElement('canvas');
  canvas.width=384;canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=background;ctx.fillRect(0,0,384,128);
  ctx.strokeStyle='#292820';ctx.lineWidth=5;ctx.strokeRect(7,7,370,114);
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#282820';ctx.font='bold 35px sans-serif';
  text.forEach((line,i)=>ctx.fillText(line,192,44+i*39,351));
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshStandardMaterial({map,roughness:.85,side:T.DoubleSide}));
}

function workTent(group,box,material) {
  const p=deckEdges(12.5), x=p.far+2.6;
  const tent=new T.Mesh(new T.ConeGeometry(2.88,1.58,4),material(0xe9e5db));
  tent.rotation.y=Math.PI/4;
  tent.position.set(x,p.y+3.24,p.z);
  tent.castShadow=true;
  group.add(tent);
  box(group,0xe0dbce,x,p.y+2.44,p.z,4.10,.226,4.10);
  for(const width of [-1.95,1.95]) for(const length of [-1.95,1.95]) {
    box(group,0xc2c2b8,x+width,p.y+1.23,p.z+length,.082,2.46,.085);
  }
  box(group,0xa7a095,x-.43,p.y+.68,p.z+.35,1.34,.13,.66);
  for(let i=0;i<7;i++) box(group,0x8d6749,x+.12,p.y+.08+i*.07,p.z+4.75+i*.05,2.02,.067,.24);
}

function buildDivider(group,box,material,concrete) {
  const {opening,closing}=bdamiWorks;
  const base=Array.from({length:closing-opening+1},(_,i)=>{
    const z=opening+i;
    const {east,west,xScale}=arterialSection(z);
    const inset=(arterialWidth/2-.04)*xScale;
    return {z,left:west.x+inset,right:east.x-inset,y:(east.y+west.y)/2+.009};
  });
  addStrip(group,base,p=>[[p.left,p.y,p.z],[p.right,p.y,p.z]],(p,j)=>[j*.85,p.z*.29],concrete);
  for(let z=opening+1.1;z<closing;z+=2.5) {
    const p=arterialSection(z),q=arterialSection(z+1);
    const x=(p.east.x+p.west.x)/2+.29*p.xScale;
    const y=(p.east.y+p.west.y)/2;
    const yaw=Math.atan2(1,(q.east.x+q.west.x-p.east.x-p.west.x)/2);
    const block=new T.Mesh(jersey,material(Math.round((z-opening)/2.5)%2?0xae8845:0x585751));
    block.position.set(x,y,z);
    block.rotation.y=-yaw;
    block.castShadow=true;
    group.add(block);
    const reflect=box(group,0xdcb763,x,y+.758,z,.16,.018,.13);
    reflect.rotation.y=-yaw;
  }
}

export function buildBdamiBridge(group,{box,material,beam,concrete}) {
  const {deckStart,deckEnd}=bdamiWorks;
  const count=Math.ceil((deckEnd-deckStart)/1.5);
  const sections=Array.from({length:count+1},(_,i)=>deckEdges(T.MathUtils.lerp(deckStart,deckEnd,i/count)));
  const deck=concrete.clone();
  deck.side=T.DoubleSide;
  addStrip(group,sections,p=>[[p.far,p.y,p.z],[p.x,p.y,p.z]],(p,j)=>[j*2.5,p.z*.29],deck);
  const shoulder=sections.map(p=>({
    ...p,roadEdge:p.x+(bdamiWorks.outerGap+.04)*arterialSection(p.z).xScale,
  }));
  addStrip(group,shoulder,p=>[[p.x,p.y-.088,p.z],[p.roadEdge,p.y-.088,p.z]],(p,j)=>[j*.51,p.z*.29],deck);
  const brick=brickwork();
  brick.side=T.DoubleSide;
  for(const side of [0,1]) {
    const x=p=>side===0?p.x:p.far;
    addStrip(group,sections,p=>[[x(p),p.y-.57,p.z],[x(p),p.y-.03,p.z]],(p,j)=>[p.z*.34,j*.51],deck);
    addStrip(group,sections,p=>[[x(p),p.y,p.z],[x(p),p.y+.59,p.z]],(p,j)=>[p.z*.44,j],brick);
    const span=(deckEnd-deckStart)/30;
    for(let i=0;i<30;i++) {
      const a=edgePoint(deckEdges(deckStart+i*span),side);
      const b=edgePoint(deckEdges(deckStart+(i+1)*span),side);
      const foot=a.clone().lerp(b,.5);
      const axis=b.clone().sub(a);
      const phi=Math.atan2(axis.z,axis.x);
      const sill=box(group,0xb8b3a3,foot.x,foot.y+.609,foot.z,axis.length()+.018,.073,.29);
      sill.rotation.y=-phi;
      box(group,0xedeae0,a.x,a.y+1.00,a.z,.127,.847,.132);
      beam(group,0xe2e2d7,a.clone().add(new T.Vector3(0,.70,0)),b.clone().add(new T.Vector3(0,.70,0)),.047);
      const arch=t=>a.clone().lerp(b,t).add(new T.Vector3(0,1.09+.30*Math.sin(t*Math.PI),0));
      for(let j=0;j<9;j++) beam(group,0xefeee4,arch(j/9),arch((j+1)/9),.054);
      for(let j=1;j<9;j++) {
        const t=j/9;
        beam(group,0xe8e8df,a.clone().lerp(b,t).add(new T.Vector3(0,.699,0)),arch(t),.037);
      }
    }
    const end=edgePoint(deckEdges(deckEnd),side);
    box(group,0xe8e5d9,end.x,end.y+1.00,end.z,.127,.847,.132);
  }
  for(const z of [deckStart+.38,deckEnd-.38]){
    const p=deckEdges(z),mid=(p.x+p.far)/2;
    box(group,0xa3a091,mid,p.y*.14,z,p.x-p.far,p.y*.95,.60);
    box(group,0xb8b6ac,mid,p.y-.20,z,p.x-p.far,.40,1.53);
    for(let i=-2;i<=2;i++){
      const gateX=mid+i*1.30;
      const block=new T.Mesh(jersey,material(i%2?0xa88647:0x585751));
      block.rotation.y=.12;
      block.scale.set(.54,.78,1);
      block.position.set(gateX,p.y,z);
      group.add(block);
    }
    const near=z===deckStart;
    const sign=signedPanel(['KONSTRUKSI','JEMBATAN'],2.34,.78,near?'#e9ad4b':'#dbb368');
    sign.position.set(p.x-1.13,p.y+1.48,z+(near?1:-1));
    sign.rotation.y=near?Math.PI:0;
    group.add(sign);
    box(group,0x726f62,sign.position.x,p.y+.62,sign.position.z,.085,1.23,.091);
  }
  for(let z=deckStart-10;z<=deckEnd+10;z+=2.51) {
    const p=arterialSection(z);
    const x=p.west.x-(arterialWidth/2+.56)*p.xScale;
    if(drivableSurface({x,z,y:p.west.y},.10)) continue;
    const q=arterialSection(z+1);
    const block=new T.Mesh(jersey,material(Math.floor(z/2.51)%2?0xa19365:0x716f61));
    block.position.set(x,p.west.y,z);
    block.rotation.y=-Math.atan2(1,q.west.x-p.west.x);
    block.scale.y=.84;
    block.castShadow=true;
    group.add(block);
  }
  buildDivider(group,box,material,deck);
  workTent(group,box,material);
}
