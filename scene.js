import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { barrier } from './mission.js';
import { arterialFrontageClearance, arterialSpacing, atNovotelRoundabout, atPerumnasBoulevard, atPerumnasJunction, atPerumnasRoundabout, bdamiLaneBlend, boulevardStations, closestLoop, directionPose, drivableSurface, inArterialReserve, inBdamiWorks, junctionById, network, novotelRoundabout, outsideArterial, perumnasJunction, perumnasRoundabout, perumnasTurnMarking, perumnasTurnPaving, projectOnRoad, roadById, roadPose, roadWidth, roadsideDirections, rollingFootways } from './corridor.js';
import { addAtmosphere, wetReflection } from './atmosphere.js';
import { buildArterialMedian, buildSundaneseGate } from './arterial.js';
import { buildBdamiBridge } from './bdami.js';
import { buildPerumnasBoulevard } from './boulevard.js';
import { buildNovotelRoundabout } from './novotel.js';
import { buildPerumnasNorth } from './perumnas-north.js';
import { buildTrafficVehicle } from './road-vehicles.js';
import { addPerumnasPedestrians } from './pedestrians.js';
import { plantRice, plantVerges } from './vegetation.js';

const materials = new Map();
function material(color) {
  if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, roughness: .83 }));
  return materials.get(color);
}
const cube = new T.BoxGeometry(1, 1, 1);
function box(parent, color, x, y, z, w, h, d) {
  const mesh = new T.Mesh(cube, color.isMaterial ? color : material(color));
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function stripGeometry(road, start, end, width, lateral = 0, lift = 0, planar = false) {
  const positions = [], indices = [], uvs = [];
  const count = Math.max(1, Math.ceil((end-start)/(road.smoothHeading?.5:2)));
  for (let i=0; i<=count; i++) {
    const s = T.MathUtils.lerp(start,end,i/count);
    const half=(typeof width==='function'?width(s):width)/2;
    const center=typeof lateral==='function'?lateral(s):lateral;
    for (const edge of [center-half,center+half]) {
      const p = roadPose(road,s,edge);
      positions.push(...(planar ? [p.x,-p.z,0] : [p.x,p.y+lift,p.z]));
      if(road.worldPaving) uvs.push(p.x/4,-p.z/4);
      else uvs.push(s/4,edge/4);
    }
    if (i < count) indices.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function ribbon(parent, road, start, end, width, surface, lateral = 0, lift = 0) {
  const mesh = new T.Mesh(stripGeometry(road,start,end,width,lateral,lift),
    surface.isMaterial ? surface : material(surface));
  parent.add(mesh);
  return mesh;
}

function inNovotelMouth(road,s) {
  if(!road.arterial) return false;
  return atNovotelRoundabout(roadPose(road,s),4);
}

function paintLebakApproaches(structure, northLimit, southLimit) {
  const north=roadById['loop-24'],south=roadById['loop-25'];
  const before=roadById['loop-23'],after=roadById['loop-2'],link=roadById['lebak-through'];
  const join=projectOnRoad(link,after.points[0]).s;
  const linkStart=projectOnRoad(link,south.points.at(-1)).s;
  const approaches=[
    [[before,northLimit,before.length],[north,0,north.length-36]],
    [[south,36,south.length],[link,linkStart,join],[after,0,southLimit]],
  ];
  const paint=material(0xe7e2d3);
  for(const direction of approaches) {
    let phase=0;
    for(const [road,start,end] of direction) {
      const length=end-start;
      for(let dash=-phase;dash<length;dash+=9) {
        const from=start+Math.max(0,dash),to=start+Math.min(length,dash+3.6);
        if(to>from) ribbon(structure,road,from,to,.13,paint,0,.031);
      }
      phase=(phase+length)%9;
      for(const side of [-1,1]) {
        const edge=s=>side*(roadWidth(road,s)*.5-.25);
        if(side<0 && (road===north || road===south)) {
          const frontage=roadById[road===north?'rosela-slow':'shell-slow'];
          const entrance=projectOnRoad(road,frontage.points[0]).s;
          const exit=projectOnRoad(road,frontage.points.at(-1)).s;
          const from=Math.max(start,entrance+26),to=Math.min(end,exit-26);
          if(to>from) ribbon(structure,road,from,to,.11,paint,edge,.032);
          continue;
        }
        if(side<0 && road===link) continue;
        ribbon(structure,road,side<0 && road===after?start+14:start,end,.11,paint,edge,.032);
      }
    }
  }
  ribbon(structure,perumnasTurnMarking,0,perumnasTurnMarking.length,.16,paint,0,.031);
}

function sign(scene, text, x, z, width = 13, color = '#203c32', mounted = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 768, 128);
  ctx.strokeStyle = '#f1eddf';
  ctx.lineWidth = 5;
  ctx.strokeRect(10, 10, 748, 108);
  ctx.fillStyle = '#fffaf0';
  ctx.font = 'bold 56px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, 384, 83, 715);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  const panel = new T.Mesh(new T.PlaneGeometry(width, width / 6),
    new T.MeshBasicMaterial({ map: texture, side: T.DoubleSide }));
  panel.position.set(x, 4.2, z);
  scene.add(panel);
  if (!mounted) box(scene, 0x777d71, x, 1.7, z, .15, 3.4, .16);
  return panel;
}

function seededRandom(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

function asphaltMaterial() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size);
  const random = seededRandom(819);
  for (let i = 0; i < image.data.length; i += 4) {
    const x = (i / 4) % size, y = Math.floor(i / 4 / size);
    const tone = 61 + random() * 42 + Math.sin(x / 11 + y / 22) * 7;
    image.data.set([tone, tone - 1, tone - 4, 255], i);
  }
  ctx.putImageData(image, 0, 0);
  ctx.strokeStyle = '#383739';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 12; i++) {
    const x = random() * size, y = random() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 8, y - 4);
    ctx.lineTo(x + 16, y + 1);
    ctx.lineTo(x + 22, y + 13);
    ctx.stroke();
  }
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  const detail = map.clone();
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({ map, roughnessMap: detail, bumpMap: detail, bumpScale: .026, roughness: .83 });
}

// Batch repeated static geometry such as awnings, kerbs, railings and foliage.
function instanceScenery(group) {
  const batches = new Map();
  group.updateMatrixWorld(true);
  group.traverse(mesh => {
    if (!mesh.isMesh || mesh.isInstancedMesh || mesh.material.transparent) return;
    const tile = Math.floor(mesh.matrixWorld.elements[12]/165)+'/'+Math.floor(mesh.matrixWorld.elements[14]/165);
    const key = mesh.geometry.id+':'+mesh.material.id+':'+tile;
    if (!batches.has(key)) batches.set(key,[]);
    batches.get(key).push(mesh);
  });
  for (const meshes of batches.values()) {
    if (meshes.length<3) continue;
    const batch=new T.InstancedMesh(meshes[0].geometry,meshes[0].material,meshes.length);
    batch.castShadow=meshes.some(mesh=>mesh.castShadow);
    batch.customDepthMaterial=meshes[0].customDepthMaterial;
    meshes.forEach((mesh,i)=>{
      batch.setMatrixAt(i,mesh.matrixWorld);
      mesh.removeFromParent();
    });
    group.add(batch);
  }
}

function landscapeMaterial(foliage) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const random = seededRandom(foliage ? 564 : 933);
  ctx.fillStyle = '#72835c';
  if (!foliage) ctx.fillRect(0, 0, size, size);
  const colors = foliage ? ['#294b24', '#3d6a29', '#568334', '#69933e', '#9eab56'] :
    ['#78894e', '#70804a', '#566c3a', '#7d8651', '#91a259'];
  const palette = () => colors[Math.floor(random() * colors.length)];
  for (let i = 0; i < (foliage ? 2400 : 8500); i++) {
    const x = random() * size;
    const y = random() * size;
    if (foliage && Math.hypot((x - 128) / 116, (y - 137) / 109) > .85 + random() * .20) continue;
    ctx.fillStyle = palette();
    if (foliage) {
      ctx.beginPath();
      ctx.ellipse(x, y, 2 + random() * 6, 1.5 + random() * 3.2, random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    } else ctx.fillRect(x, y, 1 + random() * 4, 1 + random() * 2.5);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  if (!foliage) {
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(272, 256);
    map.anisotropy = 4;
  }
  return new T.MeshStandardMaterial({
    map, roughness: .92, alphaTest: foliage ? .52 : 0,
    side: foliage ? T.DoubleSide : T.FrontSide,
  });
}

function beam(parent, color, start, end, size) {
  const difference = new T.Vector3().subVectors(end, start);
  const center = start.clone().addScaledVector(difference, .5);
  const mesh = box(parent, color, center.x, center.y, center.z, size, difference.length(), size);
  mesh.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP, difference.normalize());
  return mesh;
}

const glowMaterials = new Map();
function glow(parent, color, x, y, z, w, h, d) {
  if (!glowMaterials.has(color)) glowMaterials.set(color,
    new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(2.35) }));
  const mesh = new T.Mesh(cube, glowMaterials.get(color));
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  parent.add(mesh);
  return mesh;
}

const beamVolume = new T.BoxGeometry(6.4, 6.1, 6.4);
function lampVolumeMaterial() {
  return new T.ShaderMaterial({
    depthWrite: false, transparent: true, blending: T.AdditiveBlending,
    uniforms: { density: { value: 0 } },
    vertexShader: `
      varying vec3 hit, center;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.);
        hit = world.xyz;
        center = modelMatrix[3].xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform float density;
      varying vec3 hit, center;
      void main() {
        vec3 ray = normalize(hit - cameraPosition);
        vec3 front = hit - center;
        vec3 boundary = sign(ray) * vec3(3.2, 3.05, 3.2);
        vec3 exitT = (boundary - front) * sign(ray) / max(abs(ray), vec3(.0001));
        float lengthInVolume = clamp(min(exitT.x, min(exitT.y, exitT.z)), 0., 10.);
        float stride = lengthInVolume / 9.;
        float scatter = 0.;
        for (int i = 0; i < 9; i++) {
          vec3 p = front + ray * (float(i) + .5) * stride;
          float down = clamp((3.05 - p.y) / 6.1, 0., 1.);
          float radius = .12 + 2.8 * down;
          float radial = length(p.xz) / radius;
          float cone = exp(-radial * radial * 5.) * (1. - smoothstep(.58, 1., down));
          scatter += cone * stride;
        }
        gl_FragColor = vec4(.98, .77, .49, min(.65, scatter * density));
      }
    `,
  });
}

const wallColors = [0xb0a595, 0x8c846e, 0x7a9788, 0xb29f88, 0xbbbcaf, 0xa37760];
const shopNames = ['WARUNG NASI', 'BENGKEL MOTOR', 'TOKO SEMBAKO', 'SOTO AYAM', 'APOTEK', 'FOTOKOPI'];
const awningColors = [0x2c6279, 0x883c36, 0x756344, 0x536d45];

function shop(group, night, x, side, i, random, frontage) {
  const h = (frontage?7:4.7)+random()*4;
  const w = frontage ? 6.2 : 6.9;
  const z = (frontage ? 10.3 : 13.7) * side;
  const ground = -.07;
  const facade = z - side * 3.6;
  box(group, wallColors[i % wallColors.length], x, ground + h / 2, z, w, h, 7.2);
  const roof = box(group, i % 3 ? 0x593b31 : 0x687574, x, ground + h + .15, z, w + .38, .28, 8);
  roof.rotation.x = side * (i % 3 ? .19 : .06);
  box(group, 0xb9ae99, x, ground + .13, facade - side * .8, w + .3, .25, 2);
  box(group, 0x242e30, x, ground + 1.36, facade - side * .03, w * .84, 2.35, .16);
  for (const dx of [-w * .36, 0, w * .36]) {
    box(group, 0xc5c0ac, x + dx, ground + 1.35, facade - side * .11, .12, 2.55, .14);
    for (let y = 4.2; y < h - .35; y += 2.5) {
      box(group, 0x374c51, x + dx, ground + y, facade - side * .065, .88, 1.22, .17);
      box(group, 0xa6a79d, x + dx, ground + y - .63, facade - side * .15, 1.05, .11, .26);
    }
  }
  const awning = box(group, awningColors[i % awningColors.length], x, ground + 2.68,
    facade - side * .85, w * .95, .12, 1.85);
  awning.rotation.x = -side * .14;
  glow(night, i % 3 ? 0xffbf82 : 0xb1d9ff, x, ground + 2.55, facade - side * .51, w * .56, .08, .12);
  if (i % 2 === 0) {
    const board = sign(group, shopNames[i % shopNames.length], x, facade - side * .16, w * .82,
      ['#7b2d27', '#214d4c', '#664429'][i % 3], true);
    board.position.set(x, ground + 3.12, facade - side * .16);
    board.rotation.y = side > 0 ? Math.PI : 0;
  }
}

function swayMaterial(material, wind, deformation) {
  material.onBeforeCompile = shader => {
    shader.uniforms.windTime = wind.time;
    shader.uniforms.windStrength = wind.strength;
    shader.vertexShader = 'uniform float windTime, windStrength;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec3 anchor = vec3(0.);
      #ifdef USE_INSTANCING
        anchor = instanceMatrix[3].xyz;
      #endif
      anchor = (modelMatrix * vec4(anchor, 1.)).xyz;
      float wave = sin(windTime * 1.7 + anchor.x * .15 + anchor.z * .31);
      wave += .43 * sin(windTime * 2.8 + anchor.x * .63 - anchor.z * .45);
      ${deformation}
    `);
  };
  material.customProgramCacheKey = () => deformation;
}

const leafSway = `
  float stiffness = smoothstep(-1., .82, position.y) * (.65 + abs(position.x) * .32);
  transformed.x += wave * stiffness * windStrength * .10;
  transformed.z += (wave + sin(windTime * 4.5 + position.x * 5.2)) * stiffness * windStrength * .16;
`;

function perumnasApronGeometry() {
  const {center,rx,rz,apron}=perumnasRoundabout;
  const shape=new T.Shape(apron.map(([x,z])=>new T.Vector2(x,-z)));
  const island=new T.Path();
  island.absellipse(0,0,rx,rz,0,Math.PI*2,true);
  shape.holes.push(island);
  const geometry=new T.ShapeGeometry(shape,32);
  const uv=geometry.getAttribute('uv');
  for (let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)/4,uv.getY(i)/4);
  geometry.translate(center.x,-center.z,0);
  return geometry;
}

function perumnasJunctionGeometry(outline) {
  const shape=new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z)));
  const geometry=new T.ShapeGeometry(shape);
  const uv=geometry.getAttribute('uv');
  for (let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)/4,uv.getY(i)/4);
  return geometry;
}

function roadsideFrame(parent, p) {
  const frame = new T.Group();
  frame.position.set(p.x,p.y,p.z);
  frame.rotation.y = -p.yaw;
  parent.add(frame);
  return frame;
}

function checkpointSign(parent, text, road, closeToExit = false) {
  const s = closeToExit ? road.length-19 : 16;
  const p = roadPose(road,s,road.width/2+1.0);
  const frame = roadsideFrame(parent,outsideArterial(p,1.1));
  const label = sign(frame,text,0,0,8,'#2c5347');
  label.rotation.y = -Math.PI/2;
}

function buildBuildings(structure, night, road, random) {
  for (let s=18; s<road.length-16; s+=road.district === 'town' ? 8.8 : 29) {
    const p = roadPose(road,s);
    const side = road.arterial || Math.floor(s/8.8)%2 ? -1 : 1;
    const frontage=road.arterial?arterialFrontageClearance(p.z):0;
    const lot = roadPose(road,s,side*((road.district==='town' ? (road.arterial?12.8:11) : 22)+frontage));
    const clearance=road.district==='town'?4.25:10.5;
    if (atPerumnasRoundabout(lot,72) || atPerumnasJunction(lot,47) || atPerumnasBoulevard(lot,3) || atNovotelRoundabout(lot,45) || inBdamiWorks(lot,6) ||
      inArterialReserve(lot,clearance) || drivableSurface(lot,road.arterial?clearance:5.8)) continue;
    const anchor=road.arterial && road.district==='town'?roadPose(road,s,side*(2.5+frontage)):p;
    const frame = roadsideFrame(structure,anchor);
    if (road.district === 'town') {
      shop(frame,roadsideFrame(night,anchor),0,side,Math.floor(s/8.8),random,true);
      continue;
    }
    box(frame,0xa6aeab,0,3.3,side*23,23,6.6,18);
    const roof = box(frame,0x5e6b6d,0,6.72,side*23,24,.55,19);
    roof.rotation.x = side*.07;
    box(frame,0x345358,0,2.1,side*13.88,19,2.3,.17);
  }
}

// Group the shopfronts on the approaches and leave open verges along BDAMI.
const roadsideStalls=[
  ['loop-2',35,94,8],['loop-2',111,153,9],
  ['loop-4',127,186,13],['loop-5',18,56,12],
  ['loop-21',16,47,11],['loop-23',112,128,10],['loop-23',151,169,10],
];
const surveyedFrontage=new Set(['loop-1','loop-2','loop-3','loop-4','loop-5',
  'loop-21','loop-22','loop-23','loop-24','loop-25','loop-26']);

function buildRoadsideStalls(structure,night) {
  const random=seededRandom(119);
  const walls=[0x989787,0xb3aa93,0x777d68,0x9e967f];
  const roofs=[0x85857a,0x777872,0xa09887,0x744d40];
  const names=['WARUNG JAMU','WARUNG NASI','BENGKEL MOTOR','TOKO SEMBAKO','ES KELAPA'];
  for (const [id,start,end,spacing] of roadsideStalls) {
    const road=roadById[id];
    for (let s=start;s<Math.min(road.length-15,end);s+=spacing) {
      const axis=roadPose(road,s);
      const frontage=road.arterial?arterialFrontageClearance(axis.z):0;
      const offset=roadWidth(road,s)/2+frontage+5.9+random()*1.1;
      const p=roadPose(road,s,-offset);
      if (atPerumnasJunction(p,39) || atNovotelRoundabout(p,14) || inBdamiWorks(p,6) ||
        inArterialReserve(p,3.1) || drivableSurface(p,3.3)) continue;
      const i=Math.floor(random()*20);
      const width=Math.min(spacing-1,5.3+random()*3.1);
      const height=2.85+random()*.93;
      const frame=roadsideFrame(structure,{...p,y:Math.min(p.y,.17)});
      box(frame,0xa29c8b,0,.04,1.5,width+.38,.16,6.45);
      box(frame,walls[i%walls.length],0,height/2,-.8,width,height,3.65);
      box(frame,0x433e34,0,1.37,1.05,width*.84,2.23,.07);
      box(frame,0x847257,-width*.18,.98,1.22,width*.48,.17,.54);
      box(frame,awningColors[i%awningColors.length],width*.25,1.36,1.13,width*.29,2.29,.11);
      box(frame,roofs[i%roofs.length],0,height+.10,-.87,width+.34,.17,4.14).rotation.x=.086;
      const canopy=box(frame,roofs[(i+1)%roofs.length],0,2.46,2.12,width+.35,.10,2.35);
      canopy.rotation.x=.11;
      for(let rib=-width/2+.14;rib<width/2;rib+=.35) {
        box(frame,roofs[i%roofs.length],rib,2.518,2.12,.039,.042,2.34).rotation.x=.11;
      }
      for(const x of [-width*.44,width*.44]) box(frame,0x7a776a,x,1.18,2.91,.087,2.33,.087);
      const board=sign(frame,names[i%names.length],0,1.17,width*.76,
        ['#785448','#326258','#8a463a','#475f63'][i%4],true);
      board.position.y=2.77;
      const lit=roadsideFrame(night,{...p,y:frame.position.y});
      glow(lit,0xffcb91,0,2.31,1.55,width*.52,.064,.08);
    }
  }
}

function buildTrees(structure, wind, random) {
  const leaf = new T.PlaneGeometry(2,2,3,3);
  const foliage = landscapeMaterial(true);
  swayMaterial(foliage,wind,leafSway);
  const depth = new T.MeshDepthMaterial({ depthPacking:T.RGBADepthPacking,map:foliage.map,
    alphaTest:foliage.alphaTest,side:T.DoubleSide });
  swayMaterial(depth,wind,leafSway);
  for (const road of network) {
    if (road.closed || road.oneWay && !road.annotated || road.id==='loop-24' || road.id==='loop-25') continue;
    const spacing = road.district === 'town' || road.district === 'industrial' ? 29 : 13;
    for (let s=19; s<road.length-15; s+=spacing) {
      const side = road.arterial || random()>.46 ? -1 : 1;
      const p = roadPose(road,s,side*(road.width/2+2.9+random()*8));
      if (atPerumnasRoundabout(p,55) || atPerumnasJunction(p,39) || atPerumnasBoulevard(p) || inBdamiWorks(p,1) || drivableSurface(p,2.6)) continue;
      const base = p.y*.26-.12, h = 4.2+random()*5.6;
      const fork = new T.Vector3(p.x,base+h*.52,p.z);
      beam(structure,0x5a513d,new T.Vector3(p.x,base,p.z),fork,h*.062);
      for (let j=0;j<3;j++) {
        const crown = new T.Vector3(p.x+(j-1)*h*.29,base+h*(.76+random()*.20),p.z+(j%2?-.8:1.05));
        beam(structure,0x514c38,fork,crown,h*.025);
        for (let k=0;k<3;k++) {
          const canopy = new T.Mesh(leaf,foliage);
          canopy.position.copy(crown);
          canopy.scale.set(h*(.32+random()*.1),h*.31,1);
          canopy.rotation.set((k-1)*.49,j+k*Math.PI/3,(j-1)*.18);
          structure.add(canopy);
        }
      }
    }
  }
  return { foliage, depth, leaf };
}

function stoneAndConcrete(kind) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const random = seededRandom(kind === 'stone' ? 921 : 817);
  ctx.fillStyle = kind === 'stone' ? '#6f695b' : '#b8b1a0';
  ctx.fillRect(0,0,size,size);
  if (kind === 'stone') {
    for (let row=0;row<13;row++) {
      for (let col=-1;col<11;col++) {
        const x=col*27+(row%2)*13+random()*4, y=row*21+random()*4;
        const tone=105+Math.floor(random()*60);
        ctx.fillStyle=`rgb(${tone},${tone-6},${tone-16})`;
        ctx.beginPath();
        ctx.moveTo(x,y+5);
        ctx.lineTo(x+5,y+1);
        ctx.lineTo(x+22,y);
        ctx.lineTo(x+25,y+8);
        ctx.lineTo(x+21,y+18);
        ctx.lineTo(x+4,y+20);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (kind==='pavement') {
    ctx.fillStyle='#746f6649';
    ctx.fillRect(0,0,size,2);
    ctx.fillStyle='#ded4bd49';
    ctx.fillRect(0,2,size,2);
    ctx.fillStyle='#8f918457';
    ctx.fillRect(0,126,size,1);
  } else {
    ctx.fillStyle='#706b5c55';
    ctx.fillRect(0,0,size,1);
    ctx.fillRect(0,0,2,size);
    for (let i=0;i<32;i++) {
      const x=random()*256;
      const drip=ctx.createLinearGradient(x,0,x,256);
      drip.addColorStop(0,'#56544555');
      drip.addColorStop(1,'#56544500');
      ctx.fillStyle=drip;
      ctx.fillRect(x,0,1+random()*6,25+random()*210);
    }
  }
  for (let i=0;i<2800;i++) {
    ctx.fillStyle=i%2 ? '#403c3238' : '#ebe2cb34';
    ctx.fillRect(random()*256,random()*256,.6+random()*3,.6+random()*2);
  }
  const map=new T.CanvasTexture(canvas);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  const relief=map.clone();
  map.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({map,bumpMap:relief,bumpScale:kind==='stone'?.12:.028,roughness:.86});
}

function directionPanel(rows) {
  const canvas=document.createElement('canvas');
  canvas.width=676;
  canvas.height=248;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#2c674e';
  ctx.fillRect(0,0,676,248);
  ctx.strokeStyle='#e6eee2';
  ctx.lineWidth=5;
  ctx.strokeRect(7,7,662,234);
  const lineCount=rows.reduce((sum,row)=>sum+row.length-1,0);
  const gap=Math.min(54,179/lineCount);
  let y=(248-gap*lineCount)*.5+gap*.75;
  for (const [arrow,...lines] of rows) {
    ctx.fillStyle='#f7faed';
    ctx.font=`bold ${Math.min(54,gap*1.07)}px sans-serif`;
    ctx.fillText(arrow,22,y);
    for (const text of lines) {
      ctx.font=`bold ${Math.min(49,gap*.88)}px sans-serif`;
      ctx.fillText(text,88,y,563);
      y+=gap;
    }
    if (rows.length>1 && y<213) {
      ctx.strokeStyle='#e9efe3aa';
      ctx.lineWidth=1.8;
      ctx.beginPath();
      ctx.moveTo(17,y-gap*.72);
      ctx.lineTo(659,y-gap*.72);
      ctx.stroke();
    }
  }
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return new T.Mesh(new T.PlaneGeometry(4.55,1.67),new T.MeshBasicMaterial({map:texture,side:T.FrontSide}));
}

function trafficDisc(kind) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.translate(64,64);
  if (kind==='curve') {
    ctx.rotate(Math.PI/4);
    ctx.fillStyle='#e4ab37';
    ctx.fillRect(-43,-43,86,86);
    ctx.strokeStyle='#292923';
    ctx.lineWidth=4;
    ctx.strokeRect(-39,-39,78,78);
    ctx.rotate(-Math.PI/4);
    ctx.strokeStyle='#242723';
    ctx.lineWidth=11;
    ctx.beginPath();
    ctx.moveTo(16,31);
    ctx.lineTo(16,0);
    ctx.quadraticCurveTo(15,-15,-19,-21);
    ctx.stroke();
    ctx.fillStyle='#242723';
    ctx.beginPath();
    ctx.moveTo(-32,-23);ctx.lineTo(-10,-36);ctx.lineTo(-10,-9);ctx.fill();
  } else {
    ctx.fillStyle=kind==='no-entry'?'#b83c30':'#2b5f9d';
    ctx.beginPath();ctx.arc(0,0,59,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#edead7';ctx.lineWidth=4;ctx.stroke();
    ctx.fillStyle='#f8f7ea';
    if (kind==='no-entry') ctx.fillRect(-34,-8,68,16);
    else if (kind==='roundabout') {
      for (let i=0;i<3;i++) {
        ctx.rotate(Math.PI*2/3);
        ctx.lineWidth=7;
        ctx.beginPath();ctx.arc(0,0,27,-1,.54);ctx.stroke();
        ctx.beginPath();ctx.moveTo(14,9);ctx.lineTo(22,25);ctx.lineTo(39,18);ctx.fill();
      }
    }
    else {
      ctx.rotate((kind==='left'?1:-1)*Math.PI/4);
      ctx.fillRect(-7,-31,14,51);
      ctx.beginPath();ctx.moveTo(-23,9);ctx.lineTo(0,37);ctx.lineTo(23,9);ctx.fill();
    }
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return new T.Mesh(new T.PlaneGeometry(.76,.76),new T.MeshBasicMaterial({map,alphaTest:.55,side:T.FrontSide}));
}

function lowerSign(parent, kind, forward, lateral, height=1.4) {
  const disc=trafficDisc(kind);
  disc.position.set(forward,height,lateral);
  disc.rotation.y=-Math.PI/2;
  parent.add(disc);
}

function buildDirectionalSigns(structure) {
  for (const sign of roadsideDirections) {
    const p=outsideArterial(directionPose(sign),1.35);
    const frame=roadsideFrame(structure,p);
    for (const [i,rows] of sign.boards.entries()) {
      const panel=directionPanel(rows);
      panel.position.set(0,5.95,(i===0?-1:1)*2.62);
      panel.rotation.y=-Math.PI/2;
      frame.add(panel);
    }
    box(frame,0x727a76,.16,3.1,0,.24,6.2,.24);
    box(frame,0x707771,.14,5.98,0,.17,.18,7.2);
    box(frame,0x686d66,.13,.19,0,.85,.38,.89);
    if (sign.splitter) {
      lowerSign(frame,'left',-.14,-.46,1.6);
      lowerSign(frame,'right',-.14,.46,1.6);
      for (let i=0;i<7;i++) {
        const z=.23+i*.053;
        box(frame,0xdad9c7,-7.2+i*.81,.025,0,.12,.035,z*2);
      }
    }
    if (sign.chevron) {
      box(frame,0xb99539,-.17,.77,0,.11,.73,.34);
      for (const side of [-1,1]) {
        const stripe=box(frame,0x373930,-.235,.78,side*.083,.022,.55,.065);
        stripe.rotation.x=side*.62;
      }
    }
  }
  const approach=roadsideFrame(structure,roadPose(roadById['sandiego-north'],48,-6.5));
  box(approach,0x7d8779,0,1.05,0,.08,2.1,.08);
  lowerSign(approach,'curve',-.06,0,1.91);
}

function edgeWall(road,start,end,lateral,top,material) {
  const pts=[], indices=[], uvs=[];
  const count=Math.ceil((end-start)/1.5);
  for (let i=0;i<=count;i++) {
    const s=start+(end-start)*i/count;
    const p=roadPose(road,s,lateral);
    pts.push(p.x,p.y,p.z,p.x,p.y+top(s),p.z);
    uvs.push(s/4,0,s/4,top(s)/2.5);
    if (i<count) indices.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,material);
  mesh.castShadow=true;
  return mesh;
}

const tunnelWallStart=4, tunnelEntry=26, tunnelExit=47, tunnelWallEnd=71, tunnelClearance=4.55;
const tunnelWallHeight=s=>tunnelClearance*Math.min(1,(s-tunnelWallStart)/(tunnelEntry-tunnelWallStart),
  (tunnelWallEnd-s)/(tunnelWallEnd-tunnelExit));

function grassOnTunnelBank(road,s,distance) {
  if (road.id!=='loop-18' || s<tunnelWallStart || s>tunnelWallEnd) return null;
  const inset=distance-road.width/2-.38;
  if (inset<0 || inset>9.8) return null;
  return T.MathUtils.lerp(roadPose(road,s).y+tunnelWallHeight(s),
    roadPose(road,s).y-.15,inset/9.8)-.017;
}

function buildTunnel(structure, deck, rock, hillside) {
  const road=roadById['loop-18'];
  const entry=tunnelEntry, exit=tunnelExit, wallEnd=tunnelWallEnd;
  const clearance=tunnelClearance, top=tunnelWallHeight;
  deck.side=rock.side=T.DoubleSide;
  for (const side of [-1,1]) {
    const edge=side*(road.width/2+.38)+(side>0?arterialSpacing:0);
    structure.add(edgeWall(road,tunnelWallStart,entry,edge,top,rock));
    structure.add(edgeWall(road,entry,exit,edge,top,deck));
    structure.add(edgeWall(road,exit,wallEnd,edge,top,rock));
    const verts=[],indices=[],uv=[];
    for (let s=tunnelWallStart;s<=wallEnd;s++) {
      const from=roadPose(road,s,edge);
      const to=roadPose(road,s,edge+side*9.8);
      verts.push(from.x,from.y+top(s),from.z,to.x,to.y-.15,to.z);
      uv.push(s/45,0,s/45,.25);
      const i=(s-tunnelWallStart)*2;
      if (s<wallEnd) indices.push(i,i+1,i+2,i+1,i+3,i+2);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const lawn=hillside.clone();
    lawn.side=T.DoubleSide;
    structure.add(new T.Mesh(geometry,lawn));
  }
  const slabWidth=road.width+arterialSpacing+2.3;
  const slab=ribbon(structure,road,entry,exit,slabWidth,deck,arterialSpacing*.5,clearance);
  slab.castShadow=true;
  for (const s of [entry,exit]) {
    const frame=roadsideFrame(structure,roadPose(road,s));
    box(frame,0x817d70,0,clearance+.28,arterialSpacing*.5,.73,.65,slabWidth+.2);
  }
  const crossing=roadsideFrame(structure,roadPose(road,(entry+exit)/2));
  box(crossing,0x4e5351,0,clearance+.36,0,11.8,.16,64);
  box(crossing,0x84877f,-5.6,clearance+.85,0,.19,.82,64);
}

function palm(parent, p, size) {
  const bark = new T.Vector3(p.x,p.y,p.z);
  const crown = new T.Vector3(p.x+size*.12,p.y+size,p.z+size*.09);
  beam(parent,0x8f8164,bark,crown,size*.055);
  const leaves=[],indices=[];
  for (let i=0;i<9;i++) {
    const angle=i*Math.PI*2/9+.18;
    const dx=Math.cos(angle),dz=Math.sin(angle),span=size*(.34+i%3*.045);
    const v=leaves.length/3;
    leaves.push(0,0,0,dx*span*.47-dz*.21,span*.18,dz*span*.47+dx*.21,
      dx*span,-span*.23,dz*span,dx*span*.43+dz*.25,span*.07,dz*span*.43-dx*.25);
    indices.push(v,v+1,v+2,v,v+2,v+3);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(leaves,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const green=material(0x526f38);
  green.side=T.DoubleSide;
  const fronds=new T.Mesh(geo,green);
  fronds.position.copy(crown);
  fronds.castShadow=true;
  parent.add(fronds);
}

function cornerIsland(parent, first, second) {
  const vertices=[],indices=[];
  for (let station=8;station<=55;station+=3) {
    const a=roadPose(first,station),b=roadPose(second,station);
    if(inArterialReserve(a,1.2) || inArterialReserve(b,1.2)) continue;
    const d=Math.hypot(b.x-a.x,b.z-a.z);
    const wa=first.width/2+.36,wb=second.width/2+.36;
    if (d<=wa+wb+.32) continue;
    const dx=(b.x-a.x)/d,dz=(b.z-a.z)/d;
    const index=vertices.length/3;
    vertices.push(a.x+dx*wa,a.y+.095,a.z+dz*wa,b.x-dx*wb,b.y+.095,b.z-dz*wb);
    if (index) indices.push(index-2,index-1,index,index-1,index+1,index);
  }
  if (indices.length<3) return;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const green=material(0x738746);
  green.side=T.DoubleSide;
  parent.add(new T.Mesh(geo,green));
}

function buildPhotoLandmarks(structure) {
  const c=novotelRoundabout.center;
  const hotel=roadsideFrame(structure,outsideArterial({x:c.x-83,z:c.z+48,y:0,yaw:-1.78},18));
  box(hotel,0xe5e0d4,0,5.7,0,27,11.4,12);
  for (let i=-4;i<=4;i++) for (const y of [2.2,5.4,8.7]) {
    box(hotel,0x59707a,i*2.7,y,6.04,2.13,1.67,.12);
  }
  const hotelBadge=sign(hotel,'ASIALINK PREMIER',0,6.1,15,'#515a57',true);
  hotelBadge.position.y=10.2;
  hotelBadge.rotation.y=0;

  cornerIsland(structure,roadById['arteri-south'],roadById['rolling-frontage']);
  cornerIsland(structure,roadById['sandiego-north'],roadById['rolling-east']);
  for (const [id,station,side] of [['approach',10,-1],['kiic-entry',23,1],['sandiego-north',21,-1],
    ['rolling-east',38,1],['sandiego-south',22,-1]]) {
    const road=roadById[id];
    for (let j=0;j<3;j++) {
      const p=roadPose(road,station+j*6.8,side*(road.width/2+2.4));
      if (!drivableSurface(p,.42)) palm(structure,p,6.3+j*.64);
    }
  }
}

function brickPavers() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  const random=seededRandom(124);
  const palette=['#946150','#a27361','#a36c5b','#8b6656','#b4806b','#936f61','#815c4f'];
  ctx.fillStyle='#756e62';
  ctx.fillRect(0,0,256,256);
  for (let row=0;row<24;row++) for (let col=-1;col<13;col++) {
    const x=col*21+(row%2)*10.5,y=row*10.7;
    ctx.fillStyle=palette[Math.floor(random()*palette.length)];
    ctx.fillRect(x+.58,y+.58,19.82,9.48);
    ctx.fillStyle='#e2c6a42b';
    ctx.fillRect(x+.65,y+.6,19.61,.53);
  }
  for (let i=0;i<1250;i++) {
    ctx.fillStyle=i%2?'#5a413952':'#eee1c644';
    ctx.fillRect(random()*256,random()*256,1.8,.8+random()*1.2);
  }
  const map=new T.CanvasTexture(canvas);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=6;
  const bump=map.clone();
  map.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({map,bumpMap:bump,bumpScale:.035,roughness:.91});
}

function buildRollingGardens(structure) {
  const brick=brickPavers();
  const leaf=new T.IcosahedronGeometry(1,2);
  const random=seededRandom(683);
  const shades=[0x637638,0x6e8140,0x577039,0x84934a];
  for (const walk of rollingFootways) {
    const road=roadById[walk.road];
    const side=walk.side, edge=road.width/2;
    ribbon(structure,road,walk.start,walk.end,2.36,brick,side*(edge+2.07),.135);
    ribbon(structure,road,walk.start,walk.end,.22,0xa5a294,side*(edge+.85),.155);
    ribbon(structure,road,walk.start,walk.end,.17,0x8c8b79,side*(edge+3.28),.125);
    ribbon(structure,road,walk.start,walk.end,.68,0x75864b,side*(edge+.39),.032);
    for (let station=walk.start+10;station<walk.end-9;station+=19) {
      const bed=roadPose(road,station,side*(edge+6.6));
      if (drivableSurface(bed,2.15)) continue;
      const frame=roadsideFrame(structure,bed);
      const edging=box(frame,0x93907d,0,.105,0,5.5,.22,2.5);
      edging.castShadow=true;
      box(frame,0x69784a,0,.23,0,5.24,.11,2.25);
      for (let j=-2;j<=2;j++) {
        const bush=new T.Mesh(leaf,material(shades[(j+2)%shades.length]));
        bush.position.set(j*.91,.46,Math.sin(j)*.35);
        bush.scale.set(.43,.34,.43);
        bush.castShadow=true;
        frame.add(bush);
        for (const side of [-1,1]) {
          const flower=new T.Mesh(leaf,material(j%2?0xc1795c:0xbca759));
          flower.position.set(j*.91,.56,Math.sin(j)*.35+side*.26);
          flower.scale.set(.102,.071,.095);
          frame.add(flower);
        }
      }
    }
    for (let station=walk.start+3;station<walk.end-2;station+=1.46) {
      const p=roadPose(road,station,side*(edge+4.03));
      if (drivableSurface(p,.52)) continue;
      const hedge=new T.Mesh(leaf,material(shades[Math.floor(random()*shades.length)]));
      hedge.scale.set(.85+random()*.48,.34+random()*.14,.48+random()*.16);
      hedge.rotation.y=-p.yaw;
      hedge.position.set(p.x,p.y+.24,p.z);
      hedge.castShadow=true;
      structure.add(hedge);
      if (Math.floor(station/3.6)%3!==0) continue;
      for (let flower=0;flower<5;flower++) {
        const q=roadPose(road,station+random()*.8,side*(edge+3.56+random()*.54));
        const blossom=new T.Mesh(leaf,material([0xd3a24c,0xbe6a4c,0xc6b569][flower%3]));
        blossom.position.set(q.x,q.y+.35+random()*.14,q.z);
        blossom.scale.set(.10,.065,.092);
        structure.add(blossom);
      }
    }
  }
}

const coniferSway=`
  float crownWeight=pow(max(0.,position.y),1.6);
  transformed.x+=wave*crownWeight*windStrength*.041;
  transformed.z+=sin(windTime*1.3 +anchor.z*.21)*crownWeight*windStrength*.036;
`;

function coniferGeometry(random) {
  const positions=[], indices=[], colors=[];
  for (let row=0;row<12;row++) {
    const height=.19+row*.064;
    const radius=(1-height)*(.16+.023*Math.sin(row*1.28));
    const points=18, leanX=(random()-.5)*.035, leanZ=(random()-.5)*.03;
    const first=positions.length/3;
    positions.push(leanX,height+.17,leanZ);
    colors.push(.95,1.12,.76);
    for (let i=0;i<points;i++) {
      const angle=i/points*Math.PI*2+row*.67;
      const jagged=(i%2===0?1:.63)*(.71+random()*.50);
      positions.push(leanX+Math.cos(angle)*radius*jagged,height-random()*.065,leanZ+Math.sin(angle)*radius*jagged);
      const light=.62+random()*.31;
      colors.push(light,light*1.08,light*.72);
      indices.push(first,first+1+i,first+1+(i+1)%points);
    }
    const base=positions.length/3;
    positions.push(0,height-.078,0);
    colors.push(.48,.60,.34);
    for (let i=0;i<points;i++) indices.push(base,first+1+(i+1)%points,first+1+i);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildSanDiegoConifers(structure,wind) {
  const random=seededRandom(591);
  const geometry=coniferGeometry(random);
  const foliage=new T.MeshStandardMaterial({color:0x537543,vertexColors:true,roughness:.90,side:T.DoubleSide});
  const depth=new T.MeshDepthMaterial({ side:T.DoubleSide });
  swayMaterial(foliage,wind,coniferSway);
  swayMaterial(depth,wind,coniferSway);
  const trunk=new T.CylinderGeometry(.11,.28,1,8);
  const bark=material(0x675d48);
  for (const id of ['loop-12','loop-13','loop-14']) {
    const road=roadById[id];
    for (let s=9;s<road.length-7;s+=8.9) for (const side of [-1,1]) {
      if (random()<.19) continue;
      const p=roadPose(road,s+random()*3.4,side*(road.width/2+3.1+random()*4.1));
      if (drivableSurface(p,2)) continue;
      const height=13.2+random()*7.5, spread=.78+random()*.49;
      const stem=new T.Mesh(trunk,bark);
      stem.position.set(p.x,height*.40-.16,p.z);
      stem.scale.set(spread,height*.80,spread);
      stem.castShadow=true;
      structure.add(stem);
      const crown=new T.Mesh(geometry,foliage);
      crown.position.set(p.x,-.16,p.z);
      crown.scale.set(height*spread,height,height*spread);
      crown.rotation.y=random()*Math.PI*2;
      crown.castShadow=true;
      structure.add(crown);
    }
  }
  return {foliage,depth,trunk};
}

function roundaboutTree(parent, trees, random) {
  const wood = new T.CylinderGeometry(.53,1,1,9);
  function limb(start,end,radius,color) {
    const axis=end.clone().sub(start);
    const trunk=new T.Mesh(wood,material(color));
    trunk.position.copy(start).lerp(end,.5);
    trunk.scale.set(radius,axis.length(),radius);
    trunk.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP,axis.normalize());
    trunk.castShadow=true;
    parent.add(trunk);
  }
  const root=new T.Vector3(2,.20,-.7);
  const fork=new T.Vector3(2.4,3.6,-.75);
  limb(root,fork,.91,0x605947);
  for (let branch=0;branch<12;branch++) {
    const angle=branch*2.399;
    const spread=branch===0?1.4:4+random()*2.2;
    const x=Math.cos(angle),z=Math.sin(angle);
    const branchHeight=branch===0?16.4:branch>=7?6.9+random()*3.55:10.8+random()*4.8;
    const elbow=new T.Vector3(fork.x+x*spread*.51,(fork.y+branchHeight)*.53,fork.z+z*spread*.51);
    const crown=new T.Vector3(fork.x+x*spread,branchHeight,fork.z+z*spread);
    limb(fork,elbow,.36,0x746a55);
    limb(elbow,crown,.23,0x827661);
    for (let twig=0;twig<6;twig++) {
      const phi=angle+(twig-2)*.87;
      const reach=.85+random()*2.15;
      const shoulder=elbow.clone().lerp(crown,.38+twig*.115);
      const branchlet=new T.Vector3(shoulder.x+Math.cos(phi)*reach,shoulder.y+(random()-.20)*3.6,shoulder.z+Math.sin(phi)*reach);
      limb(shoulder,branchlet,.077,0x7e7359);
      for (let frond=0;frond<6;frond++) {
        const canopy=new T.Mesh(trees.leaf,trees.foliage);
        canopy.position.copy(branchlet).add(new T.Vector3((random()-.5)*3.35,(random()-.63)*2.66,(random()-.5)*3.35));
        const size=.96+random()*.89;
        canopy.scale.set(size*1.23,size,1);
        canopy.rotation.set((random()-.5)*1.73,random()*Math.PI,(random()-.5)*1.40);
        parent.add(canopy);
      }
    }
  }
}

function kebunBuahSign(parent) {
  const canvas=document.createElement('canvas');
  canvas.width=768;canvas.height=192;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#c27842';ctx.fillRect(0,0,768,192);
  ctx.fillStyle='#a44433';ctx.fillRect(0,0,768,11);
  ctx.fillStyle='#594c30';ctx.fillRect(0,181,768,11);
  ctx.lineWidth=1;ctx.strokeStyle='#dda269';
  for (let y=15;y<181;y+=11) {ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(768,y);ctx.stroke();}
  ctx.fillStyle='#79a93b';ctx.beginPath();ctx.ellipse(107,103,29,27,-.16,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#b3cf52';ctx.beginPath();ctx.ellipse(119,72,19,8,-.8,0,Math.PI*2);ctx.fill();
  ctx.font='bold 91px Arial';ctx.fillStyle='#faf3d8';ctx.textBaseline='middle';
  ctx.fillText('kebunbuah',151,102);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const board=new T.Mesh(new T.PlaneGeometry(13.5,3.37),new T.MeshStandardMaterial({map,roughness:.86}));
  board.rotation.y=Math.PI;
  board.position.set(0,5.47,-4.29);
  parent.add(board);
}

function buildPerumnasGate(structure, concrete) {
  const {center}=perumnasRoundabout;
  const frame=roadsideFrame(structure,{x:center.x-2.5,y:0,z:center.z-31,yaw:.68});
  const halfSpan=5.55;
  const archHeight=x=>4.85-1.63*(x/halfSpan)**2;
  for (const side of [-1,1]) {
    const x=side*halfSpan;
    box(frame,0x8f5f5a,x,.21,0,1.39,.42,1.26);
    box(frame,0xe4d4c0,x,1.67,0,.95,3.10,.86);
    box(frame,0xa14b49,x,1.72,.445,.61,2.67,.13);
    box(frame,0xd5baa8,x,2.93,0,1.13,.22,1);
    box(frame,0xa85150,x,3.12,0,.99,.23,.94);
  }
  function archBand(thickness, rise, color, depth, offset) {
    const shape=new T.Shape();
    for (let i=0;i<=40;i++) {
      const x=T.MathUtils.lerp(-halfSpan-.48,halfSpan+.48,i/40);
      if (i===0) shape.moveTo(x,archHeight(x)+rise);
      else shape.lineTo(x,archHeight(x)+rise);
    }
    for (let i=40;i>=0;i--) {
      const x=T.MathUtils.lerp(-halfSpan-.48,halfSpan+.48,i/40);
      shape.lineTo(x,archHeight(x)+rise-thickness);
    }
    shape.closePath();
    const beam=new T.Mesh(new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,steps:1}),material(color));
    beam.position.z=offset;
    beam.castShadow=true;
    frame.add(beam);
  }
  archBand(.55,.25,0x9b4948,.76,-.38);
  archBand(.08,.24,0xbc6860,.80,-.40);
  archBand(.075,-.26,0xc27768,.79,-.40);

  const canvas=document.createElement('canvas');
  canvas.width=768;canvas.height=144;
  const ctx=canvas.getContext('2d');
  ctx.font='bold 37px Arial';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillStyle='#eddcc3';
  const lettering='SELAMAT DATANG';
  [...lettering].forEach((letter,index)=>{
    const x=(index-(lettering.length-1)/2)*41;
    ctx.save();
    ctx.translate(384+x,56+54*(x/324)**2);
    ctx.rotate(.33*x/324);
    ctx.fillText(letter,0,0);
    ctx.restore();
  });
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const nameplate=new T.Mesh(new T.PlaneGeometry(6.8,1.28),
    new T.MeshStandardMaterial({map,alphaTest:.46,roughness:.9}));
  nameplate.position.set(0,4.74,.404);
  frame.add(nameplate);
  box(frame,concrete,0,-.065,-7,10.1,.18,21);
}

function buildPerumnasShops(structure,night) {
  const { center }=perumnasRoundabout;
  const frontages=[];
  const fruit={x:center.x+26,y:0,z:center.z-24,yaw:.18-Math.PI/2};
  const market=roadsideFrame(structure,fruit);
  const marketNight=roadsideFrame(night,fruit);
  box(market,0xd4c5a5,0,2.09,0,14.1,4.18,8.4);
  box(market,0xa36a43,0,5.33,-4.15,14.24,3.4,.23);
  box(market,0x7a4f34,0,3.66,-5.49,15.4,.24,2.46);
  box(market,0xaea18b,0,.07,-5.6,16.2,.20,3.5);
  box(market,0x293a31,0,1.72,-4.23,13.2,3.18,.13);
  kebunBuahSign(market);
  for (const x of [-6.4,-3.22,0,3.22,6.4]) {
    box(market,0x68914f,x,1.64,-4.62,.20,3.28,.25);
    box(market,0x537341,x,.46,-5.04,1.9,.67,.74);
    for (let i=-2;i<=2;i++) box(market,i%2?0xbd833b:0xa8a653,x+i*.30,.85,-5.07,.27,.18,.52);
  }
  glow(marketNight,0xffeed0,0,3.15,-4.56,11.6,.086,.24);
  frontages.push(
    {frame:market,x:-3.6,z:-6.64,floor:.17,range:2.5,shelter:true},
    {frame:market,x:1.7,z:-6.09,floor:.17,inside:true},
    {frame:market,x:5.67,z:-5.97,floor:.17,inside:true},
  );

  const ruko={x:center.x+24,y:0,z:center.z+29,yaw:-1.15};
  const row=roadsideFrame(structure,ruko);
  const rowNight=roadsideFrame(night,ruko);
  box(row,0xcac9bb,0,6.17,0,29.4,12.34,8);
  box(row,0xc4c3b7,0,12.5,0,29.8,.38,8.24);
  box(row,0x958d7c,0,.07,-5,31.2,.23,2.7);
  for (let bay=-5;bay<=5;bay++) {
    const x=bay*2.54;
    for (const y of [5.64,9.24]) {
      box(row,0x596365,x,y,-4.08,1.48,2.93,.12);
      box(row,0xa6a69b,x+.14,y,-4.15,.10,2.95,.12);
      box(row,0xe1ded0,x-.91,y,-4.22,.37,3.05,.43);
    }
    box(row,bay%3?0x344143:0x8a8578,x,1.59,-4.10,2.34,2.94,.15);
    if (bay%2===0) {
      const board=sign(row,['PERLENGKAPAN','TOKO HARIAN','GROSIR'][Math.abs(bay)%3],x,-4.22,2.32,
        ['#487584','#b35642','#b18e47'][Math.abs(bay)%3],true);
      board.position.y=4.18;
      board.rotation.y=Math.PI;
    }
  }
  for (const [y,tint] of [[3.28,0xa65135],[3.10,0xd8b348],[2.92,0x375c85]]) {
    box(row,tint,-2,y,-4.5,14.9,.18,.82);
  }
  glow(rowNight,0xe4e7c1,-2,2.76,-4.65,13.9,.08,.33);
  frontages.push(
    {frame:row,x:-6.1,z:-6.04,floor:.185,range:4.45,shelter:true},
    {frame:row,x:3.4,z:-5.82,floor:.185,range:3.3},
    {frame:row,x:10.5,z:-5.14,floor:.185,inside:true},
    {frame:row,x:13.2,z:-5.36,floor:.185,inside:true},
  );

  const random=seededRandom(908);
  const stalls=[
    [-28,-21,.11,0x467c85,'POM MINI',3.6],[-20,-24.8,.14,0xa47a57,'WARUNG',4.2],
    [-20,-33,.14,0xaea28b,'ALAM SARI',5.5],[3,-37,.11,0x8f594d,'TOKO PULSA',4.9],
    [11,-31,.23,0x7c8a80,'TOKO SEMBAKO',6.7],[26,-39,0,0xa59d7e,'KEDAI',4.3],
    [33,-29,0,0x726a5a,'BENGKEL',6.1],[40,-29,.11,0x83958e,'TOKO HARIAN',5.0],
    [-11,28,.18,0x91624a,'BENGKEL',4.6],[-4,28,.15,0x84715e,'KIOS',3.9],
    [3,29,.15,0x82775e,'WARUNG',5.2],[10,31,.15,0x9d6253,'TOKO',4.5],
    [47,-24,-Math.PI/2,0xa39580,'GROSIR',6.2,1],[47,-17,-Math.PI/2,0x657875,'APOTEK',7.9,1],
    [46,-2,-Math.PI/2,0xb3a082,'TOKO ROTI',6.8,1],[45,5,-Math.PI/2,0x925a49,'RUMAH MAKAN',5.7,1],
    [45,12,-Math.PI/2,0x7a8c94,'ELEKTRONIK',8.1,1],[46,19,-Math.PI/2,0xa39c84,'WARUNG',4.8,1],
  ];
  for (const [x,z,yaw,color,name,height,side=Math.sign(z)] of stalls) {
    const p={x:center.x+x,y:0,z:center.z+z,yaw};
    const kiosk=roadsideFrame(structure,p), lit=roadsideFrame(night,p);
    const face=-side*2.15;
    const width=6.55+random()*.36;
    box(kiosk,color,0,height/2,0,width,height,4.3);
    const cap=box(kiosk,height>5?0x6d655b:0x8b5b46,0,height+.10,0,width+.22,.22,4.65);
    cap.rotation.x=height>5?.025:side*.12;
    box(kiosk,0x404542,0,1.37,face,width*.88,2.41,.10);
    for (const frame of [-1.82,0,1.82]) box(kiosk,0xb9b09c,frame,1.36,face-side*.085,.13,2.42,.10);
    if (height>4.5) {
      for (const bay of [-1.57,1.57]) {
        box(kiosk,0x4d5e5d,bay,height-.94,face-side*.07,1.18,1.32,.14);
        box(kiosk,0xb5b0a1,bay,height-1.62,face-side*.18,1.41,.14,.29);
      }
    }
    const awning=box(kiosk,color,0,2.73,face-side*.81,width+.32,.16,1.85);
    awning.rotation.x=side*.13;
    box(kiosk,0xb1a796,0,.08,face-side*.98,width+.20,.16,2);
    for (const x of [-width*.43,width*.43]) box(kiosk,0x9a9287,x,1.25,face-side*1.5,.13,2.5,.13);
    const board=sign(kiosk,name,0,face-side*.16,5.55,side<0?'#6d704e':'#9c5344',true);
    board.position.y=3.35;
    board.rotation.y=side>0?Math.PI:0;
    glow(lit,0xffd19a,0,2.50,face-side*.36,width*.7,.07,.20);
    if (['POM MINI','TOKO SEMBAKO','APOTEK','ELEKTRONIK','RUMAH MAKAN','KIOS'].includes(name)) {
      frontages.push({frame:kiosk,x:name==='POM MINI'?1.0:0,z:face-side*1.80,
        floor:.16,range:1.55,shelter:name==='ELEKTRONIK'});
    }
    if (name==='WARUNG' && z<0) {
      frontages.push({frame:kiosk,x:1.15,z:face+1.79,floor:.16,range:1.52,shelter:true});
    }
    if (['TOKO SEMBAKO','RUMAH MAKAN','WARUNG'].includes(name)) {
      frontages.push({frame:kiosk,x:-2.3,z:face-side*.91,floor:.16,inside:true});
    }
  }
  for (const [x,z,w,h,color] of [[54,-30,22,5,0xa39580],[64,-22,15,6,0x7f8177],
    [64,13,19,8,0xa7a393],[54,31,16,5.6,0x8c8174]]) {
    box(structure,color,center.x+x,h/2,center.z+z,10,h,w);
    box(structure,0x665b50,center.x+x,h+.20,center.z+z,10.6,.38,w+.64);
  }
  const billboard=roadsideFrame(structure,{x:center.x+14,y:0,z:center.z-17.8,yaw:-Math.PI/2});
  box(billboard,0x767a72,0,3.33,.5,.13,6.66,.17);
  const panel=sign(billboard,'ALAM SARI',0,0,3.6,'#47798c',true);
  panel.position.y=6.9;
  panel.rotation.y=Math.PI;
  return frontages;
}

function buildPerumnasRoundabout(structure, night, trees, terrain, concrete, lampPositions) {
  const {center,rx,rz}=perumnasRoundabout;
  const frame=roadsideFrame(structure,{...center,yaw:0});
  const random=seededRandom(106);
  const islandMaterial=terrain.clone();
  islandMaterial.map=terrain.map.clone();
  islandMaterial.map.repeat.set(2.8,2.4);
  const lawn=new T.Mesh(new T.CircleGeometry(1,64),islandMaterial);
  lawn.rotation.x=-Math.PI/2;
  lawn.position.y=.185;
  lawn.scale.set(rx,rz,1);
  frame.add(lawn);
  const edging=new T.IcosahedronGeometry(.17,1);
  const bed=new T.Mesh(new T.CylinderGeometry(2.66,2.66,.16,32),material(0x827b56));
  bed.position.set(2,.21,-.7);
  frame.add(bed);
  for (let i=0;i<64;i++) {
    const angle=i*Math.PI/32, x=rx*Math.cos(angle), z=rz*Math.sin(angle);
    const curb=box(frame,i%2?0x303333:0xd4d0bc,x,.10,z,1.29,.31,.49);
    curb.rotation.y=-Math.atan2(rz*Math.cos(angle),-rx*Math.sin(angle));
    const flower=new T.Mesh(edging,material(i%3?0xa4a43c:0xcebe62));
    flower.position.set(2+2.52*Math.cos(angle),.31+random()*.18,-.7+2.52*Math.sin(angle));
    frame.add(flower);
  }
  box(frame,concrete,-4,.19,-.24,15,.06,.66);
  box(frame,concrete,1.1,.19,6.36,.54,.06,10.2);
  const signs=roadsideFrame(frame,{x:-9.3,y:.21,z:0,yaw:0});
  box(signs,0x767c78,0,1.18,-1.7,.095,2.36,.095);
  const round=trafficDisc('roundabout');
  round.position.set(-.06,2.37,-1.7);
  round.rotation.y=-Math.PI/2;
  signs.add(round);
  box(signs,0x6c7066,1.45,.9,2.4,.08,1.8,.08);
  const warning=new T.Mesh(new T.CircleGeometry(.36,24),material(0xb88342));
  warning.position.set(1.38,1.84,2.4);
  warning.rotation.y=-Math.PI/2;
  signs.add(warning);
  roundaboutTree(frame,trees,random);

  const poles=[[-21,-17],[-.8,9.4],[22,22],[43,32]];
  const wire=[];
  for (const [x,z] of poles) {
    const p=new T.Vector3(center.x+x,0,center.z+z);
    box(structure,0x777970,p.x,4.85,p.z,.21,9.7,.23);
    box(structure,0x5b5d57,p.x,8.90,p.z,.18,.17,3.1);
    if (z<0 || z>15) {
      const head=p.clone().add(new T.Vector3(0,7.2,-Math.sign(z)*3.6));
      beam(structure,0x636b6a,p.clone().setY(6.83),head,.081);
      glow(night,0xffd1a0,head.x,head.y,head.z,.37,.12,.54);
      lampPositions.push(head);
    }
  }
  for (let i=1;i<poles.length;i++) for (const strand of [-1.27,0,1.27]) {
    const [ax,az]=poles[i-1],[bx,bz]=poles[i];
    const point=t=>new T.Vector3(center.x+T.MathUtils.lerp(ax,bx,t),
      9.1-.72*Math.sin(Math.PI*t),center.z+T.MathUtils.lerp(az,bz,t)+strand);
    for (let j=0;j<16;j++) wire.push(point(j/16),point((j+1)/16));
  }
  structure.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(wire),new T.LineBasicMaterial({color:0x424640})));
  buildPerumnasGate(structure,concrete);
  return buildPerumnasShops(structure,night);
}

function buildLandmarks(structure) {
  const entry=roadsideFrame(structure,outsideArterial(roadPose(roadById['arteri-north'],24),15));
  const welcome=sign(entry,'SELAMAT DATANG · KIIC',0,0,9.8,'#285745',true);
  welcome.position.y=5.9;
  welcome.rotation.y=-Math.PI/2;
  for (const side of [-1,1]) box(entry,0x68736f,0,2.9,side*5.85,.18,5.8,.18);
  box(entry,0xd2cbb7,5,1.48,9.2,4.8,2.96,4);
  box(entry,0x3e647e,5,3.07,9.2,5.6,.32,4.8);
  box(entry,0x466068,5,1.72,7.18,3.0,1.05,.13);

  const south=roadById['arteri-south'];
  const plaza=roadsideFrame(structure,outsideArterial(roadPose(south,south.length-58,-14),29));
  for (let i=-4;i<=4;i++) {
    box(plaza,0xd3d4c5,i*5.7,3.6,0,5.58,7.2,12);
    box(plaza,0x575f60,i*5.7,7.43,0,5.7,.44,12.6);
    for (const level of [1.65,5.10]) {
      box(plaza,0x3f5659,i*5.7,level,6.06,4.65,2.7,.14);
      box(plaza,0xbebeb1,i*5.7,level,6.14,.18,2.7,.11);
    }
  }
  const rolling=sign(plaza,'ROLLING HILLS',0,6.24,14,'#526247',true);
  rolling.position.y=3.45;

  const hills=roadsideFrame(structure,roadPose(roadById['sandiego-north'],roadById['sandiego-north'].length-22,-10.4));
  const memorial=sign(hills,'SAN DIEGO HILLS',0,0,9,'#455344',true);
  memorial.position.y=2.2;
  memorial.rotation.y=-Math.PI/2;
  box(hills,0xaca497,0,.58,0,1.15,1.15,7.8);

  const engine=roadsideFrame(structure,roadPose(roadById['permata-toyota'],roadById['permata-toyota'].length-18,-29));
  box(engine,0xb5bdbd,0,4.5,0,45,9,29);
  box(engine,0x617377,0,9.2,0,45.8,.42,30.2);
  box(engine,0x415661,0,4.8,14.6,40,2.36,.24);
  const plant=sign(engine,'TOYOTA ENGINE · P#3',0,14.77,17,'#87342f',true);
  plant.position.y=7.25;
}

export function createScene() {
  const scene = new T.Scene();
  const structure = new T.Group();
  scene.add(structure);
  const atmosphere = addAtmosphere(scene);
  const night = atmosphere.nightElements;
  const random = seededRandom(67);
  const asphalt = asphaltMaterial();
  const concrete = stoneAndConcrete('concrete');
  const pavement = stoneAndConcrete('pavement');
  const perumnasDeck = pavement.clone();
  perumnasDeck.color.set(0xa3a7aa);
  const masonry = stoneAndConcrete('stone');
  const wind = { time:{ value:0 }, strength:{ value:.75 }, sunlight:{ value:0 } };
  const terrain = new T.Mesh(new T.PlaneGeometry(5150,5100),landscapeMaterial(false));
  terrain.rotation.x = -Math.PI/2;
  terrain.position.set(280,-.17,470);
  structure.add(terrain);
  const apronGeometry=perumnasApronGeometry();
  const apron=new T.Mesh(apronGeometry,perumnasDeck);
  apron.rotation.x=-Math.PI/2;
  apron.position.y=-.024;
  structure.add(apron);
  const turn=new T.Mesh(perumnasJunctionGeometry(perumnasTurnPaving),asphalt);
  turn.rotation.x=-Math.PI/2;
  turn.position.y=-.021;
  structure.add(turn);
  const junctionSurfaces=[perumnasJunction.outline,perumnasJunction.crossing,perumnasJunction.slowLaneApron].map(perumnasJunctionGeometry);
  for(const [i,geometry] of junctionSurfaces.entries()) {
    const junction=new T.Mesh(geometry,asphalt);
    junction.rotation.x=-Math.PI/2;
    junction.position.y=-.014+i*.005;
    structure.add(junction);
  }
  const drawGrass=plantVerges(structure,seededRandom(72),wind,grassOnTunnelBank);
  const lampPositions = [];
  const junctionDeck = new T.CircleGeometry(1,32);
  const northPaintStart=roadById['loop-23'].length-48,southPaintEnd=48;
  paintLebakApproaches(structure,northPaintStart,southPaintEnd);
  for (const road of network) {
    if (road.closed) {
      ribbon(structure,road,0,road.length,road.width,road.visualRamp?0x555a58:0x626765);
      if (road.visualRamp) {
        const p=roadPose(road,12);
        const base=roadsideFrame(structure,p);
        for (const z of [-2.25,-.75,.75,2.25]) {
          const block=box(base,0x9f8770,0,.34,z,.42,.68,1.45);
          block.rotation.y=.04;
        }
      }
      const slab = material(0x828780);
      slab.side = T.DoubleSide;
      const deck = ribbon(structure,road,0,road.length,road.width+.9,slab,0,-.75);
      deck.castShadow = road.id === 'mbz';
      for (const side of [-1,1]) ribbon(structure,road,0,road.length,.21,0xaea9a1,side*road.width*.49,.12);
      if (road.id === 'mbz') for (let s=28;s<road.length;s+=34) {
        const p=roadPose(road,s);
        if (!drivableSurface({ ...p,y:undefined },2)) box(structure,0x888986,p.x,4.6,p.z,2.7,9.2,2.7);
      }
      continue;
    }
    const perumnas=road.id==='loop-1' || road.id==='loop-26';
    const ruralAvenue=road.id==='loop-24' || road.id==='loop-25';
    const shellMerge=road.id==='shell-slow'?
      projectOnRoad(road,roadById['lebak-slow-turn'].points[0]).s-4:null;
    const surface = perumnas?perumnasDeck:road.deck==='concrete'?pavement:asphalt;
    const width=s=>roadWidth(road,s);
    if (road.access) {
      ribbon(structure,road,0,road.length,road.width,surface,0,-.004);
      const end=roadPose(road,road.length);
      const cap=new T.Mesh(junctionDeck,surface);
      cap.rotation.x=-Math.PI/2;
      cap.scale.setScalar(road.width/2);
      cap.position.set(end.x,end.y-.01,end.z);
      structure.add(cap);
      continue;
    }
    for (const s of [0,road.length]) {
      const p = roadPose(road,s);
      const apron = new T.Mesh(junctionDeck,surface);
      apron.rotation.x = -Math.PI/2;
      apron.scale.setScalar(roadWidth(road,s)/2);
      apron.position.set(p.x,p.y-.006,p.z);
      structure.add(apron);
    }
    const boulevard=perumnas?boulevardStations(road):null;
    if (boulevard) {
      const [start,end]=boulevard;
      if(start>.01) ribbon(structure,road,0,start,width,road.id==='loop-26'?asphalt:surface);
      ribbon(structure,road,start,end,width,asphalt);
      ribbon(structure,road,end,road.length,width,road.id==='loop-1'?asphalt:surface);
    } else if(shellMerge!==null) {
      ribbon(structure,road,0,shellMerge,width,surface,0,-.012);
      ribbon(structure,road,shellMerge,road.length,width,asphalt,0,-.011);
    } else ribbon(structure,road,0,road.length,width,surface,0,road.frontage?-.011:0);
    if (perumnas) {
      for (let s=road.id==='loop-26'?boulevard[0]+6:10;s<road.length-7;s+=10.4) {
        ribbon(structure,road,s,s+3.8,.115,0xc4c1b2,0,.025);
      }
    }
    if (!road.oneWay || road.arterial) {
      // Build every dash into a single geometry rather than a draw per marking.
      const lines = new T.BufferGeometry(), vertices = [], indices = [];
      const inset=road.apron?17:8;
      for (let s=inset;s<road.length-inset;s+=10) {
        if(road.id==='loop-2' && s<southPaintEnd || road.id==='loop-23' && s+3.8>northPaintStart ||
          inNovotelMouth(road,s) || inNovotelMouth(road,s+3.8)) continue;
        const blend=road.arterial?bdamiLaneBlend(roadPose(road,s).z):0;
        const markings=blend>.53?[-1.73*blend,1.73*blend]:
          road.lanePaint==='arterial'?[-road.width*.24,0,road.width*.24]:[0];
        for (const line of markings) {
          const p=roadPose(road,s,line-.065), q=roadPose(road,s,line+.065);
          const a=roadPose(road,s+3.8,line-.065), b=roadPose(road,s+3.8,line+.065);
          const i=vertices.length/3;
          for (const mark of [p,q,a,b]) vertices.push(mark.x,mark.y+.026,mark.z);
          indices.push(i,i+1,i+2,i+1,i+3,i+2);
        }
      }
      lines.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      lines.setIndex(indices);
      lines.computeVertexNormals();
      structure.add(new T.Mesh(lines,material(0xd4d0bd)));
    }
    for (const side of [-1,1]) {
      if (!perumnas && !ruralAvenue && road.length>36 && !road.arterial && !(road.slowLane && side>0)) {
        const lateral=side*(road.width/2-.22);
        const inset=road.apron?30:road.frontage?20:6;
        const end=shellMerge??road.length-inset;
        if(end>inset) ribbon(structure,road,inset,end,.105,0xd7d2c0,lateral,.027);
      }
      if(road.arterial) {
        const edge=s=>side*(roadWidth(road,s)/2-.25);
        let start=road.id==='loop-2'?southPaintEnd:6;
        const end=road.id==='loop-23'?northPaintStart:road.length-6;
        for(let s=start;s<end;s+=3){
          if(!inNovotelMouth(road,s)) continue;
          if(s>start+3) ribbon(structure,road,start,s,.105,0xd7d2c0,edge,.027);
          start=s+3;
        }
        if(end>start+3) ribbon(structure,road,start,end,.105,0xd7d2c0,edge,.031);
      }
      if (road.frontage || road.arterial && (side>0 || road.id==='loop-2' || road.id==='loop-23')) continue;
      if (ruralAvenue) continue;
      if (road.district === 'town' || road.district === 'industrial') {
        const start=road.id==='loop-1'?60:road.id==='loop-2'?46:5;
        const end=road.length-(road.id==='loop-26'?165:road.id==='loop-25'?36:5);
        if (boulevard) {
          const before=Math.min(end,boulevard[0]), after=Math.max(start,boulevard[1]);
          if (before>start && road.id!=='loop-26') ribbon(structure,road,start,before,1.3,0x867f71,side*(road.width/2+.64),.095);
          if (road.id==='loop-26' && end>after) ribbon(structure,road,after,end,1.3,0x867f71,side*(road.width/2+.64),.095);
        } else if (end>start) ribbon(structure,road,start,end,1.3,0x867f71,side*(road.width/2+.64),.095);
      }
    }
    if (!road.frontage && !surveyedFrontage.has(road.id) && (road.district === 'town' || road.district === 'industrial')) {
      buildBuildings(structure,night,road,random);
    }
    if (ruralAvenue || road.frontage || road.oneWay && !road.annotated) continue;
    for (let s=25;s<road.length-9;s+=34) {
      if (road.id==='loop-18' && s<tunnelWallEnd) continue;
      const side = !road.arterial && Math.floor(s/34)%2 ? 1 : -1;
      const edge = roadPose(road,s,side*(road.width/2+1.1));
      if (atPerumnasRoundabout(edge,48) || inBdamiWorks(edge,.70) || drivableSurface(edge,.4)) continue;
      const head = roadPose(road,s,side*(road.width/2-1.65));
      box(structure,0x626969,edge.x,edge.y+3.15,edge.z,.13,6.3,.13);
      beam(structure,0x626969,new T.Vector3(edge.x,edge.y+5.9,edge.z),
        new T.Vector3(head.x,head.y+6.3,head.z),.09);
      box(structure,0x394145,head.x,head.y+6.27,head.z,.39,.13,.54);
      glow(night,0xffd1a0,head.x,head.y+6.17,head.z,.28,.1,.43);
      lampPositions.push(new T.Vector3(head.x,head.y+6.06,head.z));
    }
  }

  for (const maxRadius of [28]) {
    const names=['kiic-n','kiic-s','kiic-e','kiic-w'];
    const middle=names.reduce((acc,key) => acc.add(new T.Vector3(junctionById[key].point.x,0,junctionById[key].point.z)),
      new T.Vector3()).multiplyScalar(.25);
    if(inArterialReserve(middle,2.6)) continue;
    const radius=Math.min(maxRadius,closestLoop(middle).distance-5.4);
    if (radius<2) continue;
    const island = new T.Mesh(new T.CylinderGeometry(radius,radius+.6,.43,32),material(0x657a48));
    island.position.copy(middle).add(new T.Vector3(0,.03,0));
    structure.add(island);
    const cuts=Math.round(radius*2*Math.PI/1.75);
    for (let i=0;i<cuts;i++) {
      const angle=i/cuts*Math.PI*2;
      const curb=box(structure,i%2?0x292c29:0xcdcec0,middle.x+Math.cos(angle)*radius,.19,
        middle.z+Math.sin(angle)*radius,.4,.33,1.78);
      curb.rotation.y=-angle;
    }
  }

  const bdami=roadById.bdami;
  const canal=roadPose(bdami,bdami.length-9);
  const water=box(structure,0x637c70,canal.x,-.085,canal.z,1000,.13,11);
  water.rotation.y=-.05;
  for (let s=bdami.length-32;s<bdami.length;s+=1.45) for (const side of [-1,1]) {
    const p=roadPose(bdami,s,side*5.35);
    if(inArterialReserve(p,.28)) continue;
    const block=box(structure,Math.round(s/1.45)%2?0x303332:0xcca245,p.x,p.y+.24,p.z,1.39,.5,.35);
    block.rotation.y=-p.yaw;
  }
  const signRoads=['north','bdami','approach','kiic-entry','sedana','arteri-crossing',
    'arteri-south','sandiego-north','permata','permata-toyota'];
  const signNames=['Perumnas · Lebak Sari','Novotel Karawang','Jembatan BDAMI','Pertigaan Tol',
    'Sedana Golf','Keluaran Tol','Rolling Hills','San Diego Hills','Bundaran KIIC','Toyota Engine P#3'];
  signRoads.forEach((id,i) => {
    if(id!=='bdami') checkpointSign(structure,signNames[i],roadById[id],[0,5,6,8,9].includes(i));
  });
  buildLandmarks(structure);
  buildRollingGardens(structure);
  buildPhotoLandmarks(structure);
  buildRoadsideStalls(structure,night);
  buildDirectionalSigns(structure);
  buildArterialMedian(structure,{box,material,sway:(m,shape)=>swayMaterial(m,wind,shape)});
  buildBdamiBridge(structure,{box,material,beam,concrete});
  buildSundaneseGate(structure,{box,material,beam});
  buildNovotelRoundabout(structure,{box,material,asphalt});
  buildTunnel(structure,concrete,masonry,terrain.material);
  const trees=buildTrees(structure,wind,random);
  const frontages=buildPerumnasRoundabout(structure,night,trees,terrain.material,concrete,lampPositions);
  buildPerumnasBoulevard(structure,trees,{box,material,vehicle,random:seededRandom(4320),sway:(m,shape)=>swayMaterial(m,wind,shape)});
  buildPerumnasNorth(structure,night,{box,ribbon,material,beam,glow,concrete,trees,vehicle,lampPositions,random:seededRandom(169)});
  plantRice(structure,seededRandom(247),wind);
  const updatePedestrians=addPerumnasPedestrians(scene,frontages);
  const conifers=buildSanDiegoConifers(structure,wind);
  instanceScenery(structure);
  instanceScenery(night);
  structure.traverse(mesh => {
    if (!mesh.isMesh || !mesh.material.isMeshStandardMaterial) return;
    mesh.receiveShadow=true;
    mesh.castShadow ||= mesh.geometry===cube || mesh.geometry===trees.leaf;
    if (mesh.material===trees.foliage) mesh.customDepthMaterial=trees.depth;
    if (mesh.material===conifers.foliage) {
      mesh.customDepthMaterial=conifers.depth;
      mesh.castShadow=true;
    }
    if (mesh.geometry===conifers.trunk) mesh.castShadow=true;
  });

  const volumeMat=lampVolumeMaterial();
  const lightPool=Array.from({length:4},() => {
    const light=new T.PointLight(0xffcf9d,0,23,2);
    scene.add(light);
    const volume=new T.Mesh(beamVolume,volumeMat);
    volume.layers.set(1);
    night.add(volume);
    return {light,volume};
  });
  const reflectionRoads=[['loop-1','loop-26'],['loop-8'],['loop-9'],['loop-12'],['loop-14']];
  const reflections=reflectionRoads.map(ids => {
    const road=roadById[ids[0]];
    const surface=ids.length>1?mergeGeometries([apronGeometry,junctionSurfaces[0],...ids.map(id=>{
      const lane=roadById[id];
      return stripGeometry(lane,...boulevardStations(lane),lane.width-.27,0,0,true);
    })]):stripGeometry(road,5,road.length-5,road.width-.35,0,0,true);
    const mesh=wetReflection(surface,512,288);
    mesh.rotation.x=-Math.PI/2;
    mesh.position.y=.022;
    mesh.layers.set(2);
    scene.add(mesh);
    return {ids,mesh};
  });

  return {scene,update(dt,camera,weather,focus) {
    const {lamp,wet}=atmosphere.setWeather(weather);
    volumeMat.uniforms.density.value=lamp*(.018+weather.rain*.09+weather.cloud*.033);
    const near=[...lampPositions].sort((a,b)=>a.distanceToSquared(focus)-b.distanceToSquared(focus));
    lightPool.forEach(({light,volume},i)=>{
      light.position.copy(near[i]);
      volume.position.copy(near[i]);
      volume.position.y-=2.76;
      light.intensity=43*lamp;
    });
    asphalt.roughness=.93-wet*.66;
    perumnasDeck.roughness=.93-wet*.50;
    const surface=drivableSurface(focus,5);
    for (const {ids,mesh} of reflections) {
      const inApproach=ids.length>1 && atPerumnasJunction(focus,56);
      mesh.visible=wet>.05 && (inApproach || ids.includes(surface?.road.id));
      mesh.material.uniforms.wetness.value=ids.includes('loop-26')?wet*.72:wet;
    }
    atmosphere.update(dt,camera,focus);
    wind.time.value+=dt;
    const gust=.5+.5*Math.sin(wind.time.value*.89);
    wind.strength.value=.58+.20*gust+.18*weather.cloud+.52*weather.rain;
    wind.sunlight.value=weather.daylight*(1-.66*weather.cloud);
    updatePedestrians(dt,camera,weather.rain);
    drawGrass(camera);
    return lamp;
  }};
}

const shell = new RoundedBoxGeometry(1, 1, 1, 2, .10);
const tireGeometry = new T.CylinderGeometry(1, 1, 1, 16);
const glass = new T.MeshStandardMaterial({ color: 0x263f4e, roughness: .22, metalness: .38 });
const bodyPaint = new Map();
function sculpt(parent, surface, x, y, z, length, height, width) {
  const mesh = new T.Mesh(shell, surface);
  mesh.position.set(x, y, z);
  mesh.scale.set(length, height, width);
  parent.add(mesh);
  return mesh;
}

export function vehicle(type, color, work = false, variant=0) {
  const group = new T.Group();
  const truck = type === 'truck';
  const length = truck ? 6.2 : 4.2;
  const width = truck ? 2.36 : 1.82;
  const deck = truck ? 1.0 : .61;
  if (!bodyPaint.has(color)) bodyPaint.set(color, new T.MeshStandardMaterial({
    color, roughness: .33, metalness: .28,
  }));
  const paint = bodyPaint.get(color);
  const lights = new T.Group();
  group.userData.lights = lights;
  group.add(lights);
  if(!work) {
    buildTrafficVehicle(group,lights,type,paint,{box,glow,sculpt,material,beam},variant);
    return group;
  }
  const shadow = new T.Mesh(new T.CircleGeometry(1, 16),
    new T.MeshBasicMaterial({ color: 0x16211a, transparent: true, opacity: .24, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = .035;
  shadow.scale.set(length * .63, width * .69, 1);
  group.add(shadow);
  const tires = [-length * .32, length * .32];
  for (const x of tires) {
    for (const z of [-width * .47, width * .47]) {
      const radius = truck?.51:.41;
      const wheel = new T.Mesh(tireGeometry, material(0x1a1e20));
      wheel.scale.set(radius, .31, radius);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(x, radius, z);
      group.add(wheel);
      {
        const hub = new T.Mesh(tireGeometry, material(0x889398));
        hub.scale.set(.19, .034, .19);
        hub.rotation.x = Math.PI / 2;
        hub.position.set(x, radius, z + Math.sign(z) * .158);
        group.add(hub);
      }
    }
  }

  sculpt(group, paint, 0, deck, 0, length, .49, width);
  const cabX = length * .25;
  const cabLength = length * .40;
  const cabY = deck + (truck ? .72 : .43);
  sculpt(group, glass, cabX, cabY, 0, cabLength, truck ? .93 : .67, width * .91);
  sculpt(group, paint, cabX - .04, cabY + (truck ? .48 : .35), 0, cabLength * .94, .16, width * .94);
  for (const z of [-width * .50, width * .50]) {
    box(group, 0x202a2d, cabX + cabLength * .29, cabY, z, .18, .16, .12);
    box(group, 0xa4a8a4, cabX - cabLength * .17, deck + .13, z, .17, .035, .025);
  }
  sculpt(group, material(0x333d42), length * .49, deck - .12, 0, .18, .18, width * .95);
  sculpt(group, material(0x30383d), -length * .49, deck - .11, 0, .16, .18, width * .97);
  box(group, 0xaeb9b6, length * .508, deck + .046, 0, .055, .12, width * .40);
  box(group, 0xe3ddcc, -length * .508, deck + .011, 0, .055, .13, width * .31);
  for (const z of [-width * .35, width * .35]) {
    box(group, 0xf6ead9, length * .50, deck + .09, z, .07, .12, width * .19);
    box(group, 0xa32d28, -length * .50, deck + .09, z, .07, .16, width * .14);
    glow(lights, 0xffe9b9, length * .514, deck + .10, z, .047, .095, width * .17);
    glow(lights, 0xf03c30, -length * .514, deck + .11, z, .047, .12, width * .12);
  }
  {
    const driverSide = -width * .465;
    box(group, 0x1e3437, cabX + .12, cabY, driverSide, cabLength * .76, .39, .035);
    box(group, 0xdad1ab, cabX + .16, cabY - .09, driverSide - .019, .24, .19, .027);
    box(group, 0xcd9b75, cabX + .2, cabY + .072, driverSide - .019, .135, .14, .027);
    box(group, 0xd7a22a, cabX, cabY + (truck ? .62 : .47), 0, .28, .16, width * .74);
    glow(lights, 0xffa830, cabX, cabY + (truck ? .63 : .48), 0, .24, .065, width * .71);
    box(group, 0x292e2d, -length * .26, deck + .35, 0, length * .4, .38, width * .93);
    for (const z of [-width * .43, width * .43]) {
      box(group, 0xd4d1ba, -length * .23, deck + .84, z, length * .43, .08, .08);
    }
    const operatorX = -length * .37;
    sculpt(group, material(0xdca52a), operatorX, deck + .65, 0, .32, .49, .39);
    sculpt(group, material(0xe4b28d), operatorX + .04, deck + .99, 0, .22, .23, .21);
    const helmet = new T.Mesh(new T.SphereGeometry(.14, 12, 8, 0, Math.PI * 2, 0, Math.PI * .53), material(0xf1c652));
    helmet.position.set(operatorX + .04, deck + 1.06, 0);
    group.add(helmet);
    for (const side of [-1, 1]) {
      const arm = sculpt(group, material(0x414d4c), operatorX + .13, deck + .69, side * .24, .33, .14, .15);
      arm.rotation.z = -.35;
      box(group, 0xdaccab, operatorX - .02, deck + .64, side * .17, .07, .31, .055);
    }
    const ramp = new T.Group();
    ramp.position.set(-length * .46, deck + .18, 0);
    group.add(ramp);
    box(ramp, 0xacb3a6, 0, 0, 0, .78, .07, width * 1.32);
    for (const x of [-.35, .35]) box(ramp, 0xe2b44c, x, .09, 0, .075, .16, width * 1.32);
    group.userData.guide = ramp;
    group.userData.front = box(group, 0xe1ac36, length / 2 + .28, .24, 0, .86, .13, .15);
    const hook = new T.Group();
    hook.position.set(-length / 2 - .24, .2, 0);
    group.add(hook);
    for (const z of [-.23, .23]) box(hook, 0x383f37, 0, 0, z, .66, .15, .10);
    group.userData.hook = hook;
    for (const z of [-width * .508, width * .508]) {
      const label = sign(group, 'BIkin Gak Macet', 0, z, length * .67, '#343b2e', true);
      label.position.y = deck + .12;
      label.rotation.y = z < 0 ? Math.PI : 0;
    }
  }
  return group;
}

const concreteSection = new T.Shape();
concreteSection.moveTo(-barrier.width / 2, 0);
concreteSection.lineTo(barrier.width / 2, 0);
concreteSection.lineTo(barrier.width / 2 - .04, .14);
concreteSection.lineTo(.12, .52);
concreteSection.lineTo(-.12, .52);
concreteSection.lineTo(-barrier.width / 2 + .04, .14);
concreteSection.closePath();
const concrete = new T.ExtrudeGeometry(concreteSection, { depth: barrier.length, bevelEnabled: false });
concrete.translate(0, 0, -barrier.length / 2);
concrete.rotateY(Math.PI / 2);
let stripeMaterial;
export function barrierMesh() {
  const group = new T.Group();
  group.add(new T.Mesh(concrete, material(0xa99d83)));
  if (!stripeMaterial) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#d5a73c';
    ctx.fillRect(0, 0, 256, 96);
    ctx.fillStyle = '#222524';
    for (let x = -55; x < 270; x += 86) {
      ctx.beginPath();
      ctx.moveTo(x + 45, 0);
      ctx.lineTo(x + 84, 0);
      ctx.lineTo(x + 39, 96);
      ctx.lineTo(x, 96);
      ctx.fill();
    }
    const random = seededRandom(541);
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = i % 2 ? '#69584445' : '#d9c69c38';
      ctx.fillRect(random() * 256, random() * 96, random() * 7, 1 + random() * 2);
    }
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    stripeMaterial = new T.MeshStandardMaterial({ map, roughness: .86, side: T.DoubleSide });
  }
  for (const side of [-1,1]) {
    const panel = new T.Mesh(barrierPanel, stripeMaterial);
    panel.scale.z = side;
    group.add(panel);
  }
  return group;
}

const barrierPanel = new T.BufferGeometry();
const panelEnd = barrier.length * .495;
const panelBase = barrier.width / 2 - .024;
barrierPanel.setAttribute('position', new T.Float32BufferAttribute([
  -panelEnd,.085,panelBase, panelEnd,.085,panelBase, -panelEnd,.52,.122, panelEnd,.52,.122,
],3));
barrierPanel.setAttribute('uv', new T.Float32BufferAttribute([0,0,1,0,0,1,1,1],2));
barrierPanel.setIndex([0,1,2,1,3,2]);
barrierPanel.computeVertexNormals();
