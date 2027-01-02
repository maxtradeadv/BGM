import * as T from 'three';
import { arterialSection, atPerumnasBoulevard, atPerumnasRoundabout, boulevardSection, drivableSurface, inArterialReserve, inBdamiWorks, network, novotelRoundabout, novotelTerraces, perumnasBoulevard, perumnasNorth, perumnasRoundabout, plantedDividers, roadPose, roadWidth, rollingFootways } from './corridor.js';

const colors = [0x567636, 0x628841, 0x738e40, 0x829d4b, 0x93a656, 0xa4aa59]
  .map(color=>new T.Color(color));

function grassGeometry(blades, random, folds, rice=false) {
  const vertices=[], indices=[], tints=[], tips=[];
  const rows=folds?[0,.24,.52,.79]:[0,.48];
  const stride=folds?3:2;
  for (let blade=0;blade<blades;blade++) {
    const angle=blade*2.40+random()*.90;
    const distance=Math.sqrt(random())*(rice?.30:.34);
    const rootX=Math.cos(angle)*distance, rootZ=Math.sin(angle)*distance;
    const plume=folds && blade===0;
    const h=rice?.18+random()*.31:plume?.70:.20+random()*.39;
    const width=rice?.012+random()*.016:plume?.019:.025+random()*.029;
    const bend=(rice?.06:.09)+random()*(rice?.13:.21);
    const dx=Math.cos(angle), dz=Math.sin(angle);
    const light=.70+random()*.29;
    const first=vertices.length/3;
    for (const t of rows) {
      const arch=bend*t*t;
      const centerX=rootX+dx*arch, centerZ=rootZ+dz*arch;
      const w=width*(plume?(t>.5?1.13:.35):(1-.76*t)*(.84+.35*Math.sin(t*Math.PI)));
      const lift=h*(t-.12*t*t*t);
      for (let ridge=0;ridge<stride;ridge++) {
        const edge=folds?ridge-1:ridge*2-1;
        const fold=edge===0?w*.46:0;
        const twist=t*t*edge*w*.36;
        vertices.push(centerX-dz*w*edge+dx*(fold+twist),lift,centerZ+dx*w*edge+dz*(fold+twist));
        const tone=light*(.47+t*.67+(edge===0?.13:0));
        const gold=plume?t*t:0;
        tints.push(tone*(.79+t*.38+gold*.46),tone*(.96+t*.21+gold*.14),tone*(.76+gold*.79));
        tips.push(t);
      }
    }
    const last=vertices.length/3;
    vertices.push(rootX+dx*bend,h*.88,rootZ+dz*bend);
    tints.push((plume?1.68:1.20)*light,(plume?1.27:1.16)*light,(plume?1.40:.79)*light);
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
      float front=sin(travel*.25 - breezeTime*1.85 + sin(dot(root,side)*.15)*1.15);
      float gust=smoothstep(-.72,.91,front);
      float flutter=sin(travel*.78 - breezeTime*3.6 + dot(position.xz,vec2(8.,5.)));
      vec2 push=breeze*(.05 + .36*gust + .07*flutter) + side*(.10*front + .035*flutter);
      vec2 local=vec2(dot(push,normalize(instanceMatrix[0].xz)),dot(push,normalize(instanceMatrix[2].xz)));
      float flex=bladeTip*bladeTip*breezeStrength;
      transformed.xz+=local*flex;
      transformed.y-=length(push)*flex*bladeTip*.22;
    `);
    shader.fragmentShader=`uniform float breezeLight; varying float leafTip;\n`+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float edge=pow(1.-abs(normal.z),2.);
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.12,1.,.69)*
        breezeLight*smoothstep(.17,1.,leafTip)*(.10+.26*edge);
    `);
  };
  return material;
}

function vergeSeeds(random, tunnelBank) {
  const result=[];
  for (const road of network) {
    const builtUp=road.district==='town' || road.district==='industrial';
    if (road.closed || road.access || road.frontage || builtUp && !road.annotated) continue;
    for (let s=7;s<road.length-7;s+=builtUp?.84:.56) {
      const heightFactor=.79+.21*Math.sin(s*.11);
      for (const side of [-1,1]) {
        if (road.arterial && side>0) continue;
        if (road.oneWay && !road.annotated && Math.floor(s)%2) continue;
        for (let band=0;band<(builtUp?2:4);band++) {
          if (band>0 && random()<(band===1?.21:band===2?.39:.66)) continue;
          const nearEdge=roadWidth(road,s)/2;
          const distance=nearEdge+(builtUp?2.30:.78)+band*1.48+random()*1.57;
          const along=s+random()*.58;
          const p=roadPose(road,along,side*distance);
          const onFootway=rollingFootways.some(walk=>walk.road===road.id && walk.side===side &&
            along>=walk.start-.55 && along<=walk.end+.55 && distance<nearEdge+4.35);
          if (onFootway || atPerumnasBoulevard(p,.76) || atPerumnasRoundabout(p,39) ||
              inArterialReserve(p,.15) || inBdamiWorks(p,.32) || drivableSurface({...p,y:undefined},.59)) continue;
          const bank=tunnelBank(road,along,distance);
          result.push({...p,y:bank??-.155,
            height:(.57+random()*.65)*heightFactor*(builtUp?.69:1),
            spread:.85+random()*.43,tint:Math.floor(random()*colors.length),yaw:random()*Math.PI*2});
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
      if (random()<.32) continue;
      if (x<west+18 && z>p.parkSouth-4.4 && x>west+7) continue;
      seeds.push({x:x+random()*.39,y:.17,z:T.MathUtils.clamp(z+random()*.27,p.parkNorth+margin,p.parkSouth-margin),
        height:.41+random()*.47,spread:.69+random()*.31,
        tint:Math.floor(random()*colors.length),yaw:random()*Math.PI*2});
    }
  }
  return seeds;
}

function dividerSeeds(random) {
  const seeds=[];
  for(const {sections} of plantedDividers){
    for(let i=1;i<sections.length;i++){
      const a=sections[i-1],b=sections[i];
      for(let z=a.z+.34;z<b.z;z+=.68){
        const t=(z-a.z)/(b.z-a.z);
        const west=T.MathUtils.lerp(a.west,b.west,t),east=T.MathUtils.lerp(a.east,b.east,t);
        const width=east-west;
        if(width<.36) continue;
        for(let x=west+Math.min(.36,width*.50);x<=east-Math.min(.32,width*.48);x+=.59){
          const height=width<.75?.22+random()*.21:.40+random()*.37;
          seeds.push({x,y:T.MathUtils.lerp(a.y,b.y,t)+.101,z,height,
            spread:Math.min(width*.53,.72),tint:Math.floor(random()*colors.length),yaw:random()*Math.PI*2});
        }
      }
    }
  }
  return seeds;
}

function novotelSeeds(random) {
  const seeds=[];
  const {center,islandRadius,outerRadius,approachNorth,approachSouth}=novotelRoundabout;
  for(let x=-islandRadius;x<islandRadius;x+=.66) for(let z=-islandRadius;z<islandRadius;z+=.66){
    const r=Math.hypot(x,z);
    if(r>islandRadius-.57 || r<7.3 || random()<.15) continue;
    const tier=novotelTerraces.findLast(terrace=>r<=terrace.radius);
    if(tier.radius-r<.85) continue;
    seeds.push({x:center.x+x+random()*.35,z:center.z+z+random()*.35,y:center.y+tier.height,
      height:.38+random()*.52,spread:.69+random()*.26,tint:Math.floor(random()*colors.length),
      yaw:random()*Math.PI*2});
  }
  for(let z=approachNorth+.45;z<approachSouth;z+=.65){
    const {west,east}=arterialSection(z);
    for(let x=west.x+.5;x<east.x-.5;x+=.65){
      const p={x:x+random()*.29,z:z+random()*.30,y:-.155};
      if(Math.hypot(p.x-center.x,p.z-center.z)<outerRadius+.55 || drivableSurface(p,.65)) continue;
      seeds.push({...p,height:.30+random()*.42,spread:.62+random()*.23,
        tint:Math.floor(random()*colors.length),yaw:random()*Math.PI*2});
    }
  }
  return seeds;
}

export function plantVerges(group,random,wind,tunnelBank) {
  const close=grassGeometry(14,random,true);
  const far=grassGeometry(5,random,false);
  const material=grassMaterial(wind);
  const cells=new Map();
  for (const p of [...vergeSeeds(random,tunnelBank),...roundaboutSeeds(random),...boulevardSeeds(random),...dividerSeeds(random),...novotelSeeds(random)]) {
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
    const maxDistance=camera.position.y>18?150:177;
    for (const plot of plots) {
      const distance=Math.hypot(plot.x-camera.position.x,plot.z-camera.position.z);
      const level=distance<(plot.level===0?66:57)?0:distance<maxDistance?1:-1;
      if (level===plot.level) continue;
      plot.level=level;
      plot.models.forEach((mesh,i)=>{mesh.visible=i===level;});
    }
  };
}

export function plantRice(group,random,wind) {
  const geometry=grassGeometry(6,random,false,true);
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
