import * as T from 'three';
import { arterialPlanting, arterialRange, boulevardSection, drivableSurface, inArterialReserve, inBdamiWorks, network, novotelRoundabout, novotelTerraces, perumnasBoulevard, perumnasNorth, perumnasRoundabout, roadPose, roadWidth, rollingFootways } from './corridor.js';

const colors = [0x5b7b35, 0x688b39, 0x7d983f, 0x899e43, 0x98aa50, 0xa6b157]
  .map(color=>new T.Color(color));

function grassGeometry(blades, random, folds) {
  const vertices=[], indices=[], tints=[], tips=[];
  for (let blade=0;blade<blades;blade++) {
    const rootX=(random()-.5)*.66, rootZ=(random()-.5)*.72;
    const angle=random()*Math.PI*2;
    const h=.15+random()*.33;
    const width=.011+random()*.021, bend=.04+random()*.16;
    const dx=Math.cos(angle), dz=Math.sin(angle);
    const light=.76+random()*.24;
    const stride=folds?3:2;
    const rows=folds?[0,.28,.57,.82]:[0,.54];
    const first=vertices.length/3;
    for (const t of rows) {
      const centerX=rootX+dx*bend*t*t, centerZ=rootZ+dz*bend*t*t;
      const w=width*(1-.84*t)*(.86+.18*Math.sin(t*Math.PI));
      const lift=h*(t-.10*t*t*t);
      for (let ridge=0;ridge<stride;ridge++) {
        const edge=folds?ridge-1:ridge*2-1;
        const fold=folds && edge===0 ? w*.23 : 0;
        vertices.push(centerX-dz*w*edge+dx*fold,lift,centerZ+dx*w*edge+dz*fold);
        const tone=light*(.36+t*.66+(edge===0?.06:0));
        tints.push(tone*(.82+t*.37),tone*(1.03+t*.06),tone*(.78-t*.14));
        tips.push(t);
      }
    }
    const last=vertices.length/3;
    vertices.push(rootX+dx*bend,h*.90,rootZ+dz*bend);
    tints.push(1.13*light,1.05*light,.62*light);
    tips.push(1);
    for (let row=0;row<rows.length-1;row++) {
      for (let side=0;side<stride-1;side++) {
        const n=first+row*stride+side;
        indices.push(n,n+1,n+stride,n+1,n+stride+1,n+stride);
      }
    }
    for (let side=0;side<stride-1;side++) indices.push(last-stride+side,last-stride+side+1,last);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  geometry.setAttribute('bladeTip',new T.Float32BufferAttribute(tips,1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function grassMaterial(wind) {
  const material=new T.MeshStandardMaterial({ vertexColors:true, roughness:.87, side:T.DoubleSide });
  material.onBeforeCompile=shader=>{
    shader.uniforms.breezeTime=wind.time;
    shader.uniforms.breezeStrength=wind.strength;
    shader.uniforms.breezeLight=wind.sunlight;
    shader.vertexShader=`
      uniform float breezeTime, breezeStrength;
      attribute float bladeTip;
      varying float leafTip;
    `+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      leafTip=bladeTip;
      vec2 root=instanceMatrix[3].xz;
      vec2 breeze=normalize(vec2(.90,.39));
      vec2 side=vec2(-breeze.y,breeze.x);
      float travel=dot(root,breeze);
      float front=sin(travel*.29 - breezeTime*2.1 + sin(dot(root,side)*.16)*.9);
      float fold=sin(travel*.74 - breezeTime*3.5 + dot(position.xz,vec2(7.,3.)));
      vec2 push=breeze*(.24 + .26*front + .12*fold) + side*(.09*fold);
      vec2 local=vec2(dot(push,normalize(instanceMatrix[0].xz)),dot(push,normalize(instanceMatrix[2].xz)));
      transformed.xz+=local*pow(bladeTip,2.1)*breezeStrength;
      transformed.y-=length(push)*pow(bladeTip,2.6)*breezeStrength*.19;
    `);
    shader.fragmentShader=`uniform float breezeLight; varying float leafTip;\n`+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float edge=pow(1.-abs(normal.z),2.);
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.09,1.,.56)*
        breezeLight*smoothstep(.24,1.,leafTip)*(.075+.23*edge);
    `);
  };
  return material;
}

function vergeSeeds(random, tunnelBank) {
  const result=[];
  for (const road of network) {
    if (road.closed || road.district==='town' || road.district==='industrial') continue;
    for (let s=7;s<road.length-7;s+=.48) {
      const heightFactor=.84+.16*Math.sin(s*.08);
      for (const side of [-1,1]) {
        if (road.arterial && side>0) continue;
        if (road.oneWay && !road.annotated && Math.floor(s)%2) continue;
        for (let band=0;band<3;band++) {
          if (band>0 && random()<(band===1?.30:.57)) continue;
          const nearEdge=roadWidth(road,s)/2;
          const distance=nearEdge+.49+band*1.92+random()*1.82;
          const along=s+random()*.58;
          const p=roadPose(road,along,side*distance);
          const onFootway=rollingFootways.some(walk=>walk.road===road.id && walk.side===side &&
            along>=walk.start-.55 && along<=walk.end+.55 && distance<nearEdge+4.35);
          if (onFootway || inArterialReserve(p,.15) || inBdamiWorks(p,.32) || drivableSurface({...p,y:undefined},.32)) continue;
          const bank=tunnelBank(road,along,distance);
          result.push({...p,y:bank??-.155,
            height:(.64+random()*.62)*heightFactor*(band===0?1.14:1),
            spread:.79+random()*.49,tint:Math.floor(random()*colors.length),yaw:random()*Math.PI*2});
        }
      }
    }
  }
  return result;
}

function roundaboutSeeds(random) {
  const { center, rx, rz } = perumnasRoundabout;
  const seeds=[];
  for (let x=-rx;x<rx;x+=.46) for (let z=-rz;z<rz;z+=.46) {
    const east=x+random()*.38, south=z+random()*.38;
    if (Math.hypot(east/(rx-.64),south/(rz-.64))>1) continue;
    if (Math.abs(south+.25)<.59 || Math.abs(east-1.1)<.51 || Math.hypot(east-2,south+.7)<2.65) continue;
    const short= Math.hypot(east/rx,south/rz) < .78;
    seeds.push({x:center.x+east,y:.19,z:center.z+south,
      height:(short?.42:.66)+random()*.39,spread:.62+random()*.30,
      tint:Math.floor(random()*colors.length),yaw:random()*Math.PI*2});
  }
  return seeds;
}

function boulevardSeeds(random) {
  const seeds=[];
  const {west,east}=perumnasBoulevard;
  for (let x=west+2;x<east-2;x+=.57) {
    const p=boulevardSection(x);
    const margin=.62;
    for(let z=p.parkNorth+margin;z<p.parkSouth-margin;z+=.65) {
      if (random()<.47) continue;
      if (x<west+18 && z>p.parkSouth-4.4 && x>west+7) continue;
      seeds.push({x:x+random()*.39,y:.157,z:z+random()*.27,
        height:.43+random()*.48,spread:.69+random()*.31,
        tint:Math.floor(random()*colors.length),yaw:random()*Math.PI*2});
    }
  }
  return seeds;
}

function arterialSeeds(random) {
  const seeds=[];
  for(let z=arterialRange.start+23;z<arterialRange.end-16;z+=1.27){
    for(const strip of arterialPlanting(z)){
      if(!strip) continue;
      const {west,east,y}=strip;
      for(let x=west+.42;x<east-.42;x+=.57){
        if(random()<.24) continue;
        const height=.36+random()*.53;
        seeds.push({x:x+random()*.20,y:y+.14,z:z+random()*.83,height,
          spread:.64+random()*.22,tint:Math.floor(random()*colors.length),yaw:random()*Math.PI*2});
      }
    }
  }
  return seeds;
}

function novotelSeeds(random) {
  const seeds=[];
  const {center,islandRadius}=novotelRoundabout;
  for(let x=-islandRadius;x<islandRadius;x+=.66) for(let z=-islandRadius;z<islandRadius;z+=.66){
    const r=Math.hypot(x,z);
    if(r>islandRadius-.57 || r<7.3 || random()<.15) continue;
    const tier=novotelTerraces.findLast(terrace=>r<=terrace.radius);
    if(tier.radius-r<.85) continue;
    seeds.push({x:center.x+x+random()*.35,z:center.z+z+random()*.35,y:center.y+tier.height,
      height:.38+random()*.52,spread:.69+random()*.26,tint:Math.floor(random()*colors.length),
      yaw:random()*Math.PI*2});
  }
  return seeds;
}

export function plantVerges(group,random,wind,tunnelBank) {
  const close=grassGeometry(13,random,true);
  const far=grassGeometry(5,random,false);
  const material=grassMaterial(wind);
  const cells=new Map();
  for (const p of [...vergeSeeds(random,tunnelBank),...roundaboutSeeds(random),...boulevardSeeds(random),...arterialSeeds(random),...novotelSeeds(random)]) {
    const x=Math.floor(p.x/42),z=Math.floor(p.z/42);
    const key=`${x}:${z}`;
    if (!cells.has(key)) cells.set(key,{x:x*42+21,z:z*42+21,seeds:[]});
    cells.get(key).seeds.push(p);
  }
  const dummy=new T.Object3D();
  const plots=[];
  for (const {x,z,seeds} of cells.values()) {
    const models=[new T.InstancedMesh(close,material,seeds.length),
      new T.InstancedMesh(far,material,Math.ceil(seeds.length/2))];
    seeds.forEach((p,index)=>{
      dummy.position.set(p.x,p.y,p.z);
      dummy.scale.set(p.spread,p.height,p.spread);
      dummy.rotation.y=p.yaw;
      dummy.updateMatrix();
      models[0].setMatrixAt(index,dummy.matrix);
      models[0].setColorAt(index,colors[p.tint]);
      if (index%2===0) {
        models[1].setMatrixAt(index/2,dummy.matrix);
        models[1].setColorAt(index/2,colors[p.tint]);
      }
    });
    for (const mesh of models) {
      mesh.receiveShadow=true;
      mesh.visible=false;
      group.add(mesh);
    }
    plots.push({x,z,models,level:-1});
  }
  return camera=>{
    const maxDistance=camera.position.y>18?164:187;
    for (const plot of plots) {
      const distance=Math.hypot(plot.x-camera.position.x,plot.z-camera.position.z);
      const level=distance<68?0:distance<maxDistance?1:-1;
      if (level===plot.level) continue;
      plot.level=level;
      plot.models.forEach((mesh,i)=>{mesh.visible=i===level;});
    }
  };
}

export function plantRice(group,random,wind) {
  const geometry=grassGeometry(6,random,false);
  const material=grassMaterial(wind);
  const dummy=new T.Object3D();
  const colors=[0x778c36,0x6a8a39,0x809941,0x93a446,0x8f9a49].map(color=>new T.Color(color));
  for(const [i,{x,z,yaw,width,depth}] of perumnasNorth.paddies.entries()) {
    const cos=Math.cos(yaw),sin=Math.sin(yaw);
    const clumps=[];
    for(let a=-width/2+1.75;a<width/2-1.19;a+=1.53) {
      if(width>30 && Math.abs(a)<1.08) continue;
      for(let b=-depth/2+1.58;b<depth/2-1.2;b+=1.08) {
        const along=a+(random()-.5)*.11,across=b+(random()-.5)*.17;
        clumps.push([x+along*cos-across*sin,z+along*sin+across*cos]);
      }
    }
    const field=new T.InstancedMesh(geometry,material,clumps.length);
    for(const [index,[east,south]] of clumps.entries()) {
      const height=(i%3===1?.80:1.14)+random()*.32;
      dummy.position.set(east,-.069,south);
      dummy.scale.set(.68,height,.66);
      dummy.rotation.y=yaw+random()*Math.PI*2;
      dummy.updateMatrix();
      field.setMatrixAt(index,dummy.matrix);
      field.setColorAt(index,colors[(i+Math.floor(random()*3))%colors.length]);
    }
    field.receiveShadow=true;
    group.add(field);
  }
}
