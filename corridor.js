import { annotatedLoop, markerId, photoPixel } from './annotated-loop.js';

// The shared survey is drawn in the same north-up coordinate space as the
// supplied Novotel–Permata Raya map. Outer tie-ins are tagged as estimates.
const scale = 4.35;
const positions = (points) => points.map(([column, row, y = 0]) => ({
  x: (column - 256) * scale, z: (row - 141) * scale, y,
}));

export const perumnasRoundabout = {
  center: positions([photoPixel([818.2,136.3])])[0],
  rx: 12.6,
  rz: 11.8,
  apron: [[-74,-7],[-56,-10],[-39,-11],[-26,-16],[-16,-22],[-6,-25],[8,-25],
    [19,-20],[26,-12],[27,1],[23,15],[12,24],[-4,25],[-19,22],[-36,23],[-58,21],[-74,18]],
};

export function atPerumnasRoundabout(point, radius) {
  const { x, z } = perumnasRoundabout.center;
  return Math.hypot(point.x - x, point.z - z) < radius;
}

const roads = [];
const locations = new Map();
function location(id, label, pixel, approximate = false) {
  const point = positions([pixel])[0];
  locations.set(id, { id, label, point, pixel, approximate });
}
function segment(id, from, to, interior = [], options = {}) {
  const a = locations.get(from);
  const b = locations.get(to);
  const line = positions([a.pixel, ...interior, b.pixel]);
  const points = smoothCorners(line);
  let length = 0;
  points.forEach((point, i) => {
    if (i) length += Math.hypot(point.x - points[i-1].x, point.z - points[i-1].z);
    point.s = length;
  });
  const road = { id, from, to, points, length, width: 10.2, ...options };
  roads.push(road);
  return road;
}

function mix(a, b, t) {
  return { x: a.x + (b.x - a.x)*t, z: a.z + (b.z - a.z)*t, y: a.y + (b.y - a.y)*t };
}
function smoothCorners(line) {
  const smoothed = [line[0]];
  for (let i = 1; i < line.length - 1; i++) {
    const a = line[i-1], b = line[i], c = line[i+1];
    const start = mix(b, a, .22), end = mix(b, c, .22);
    smoothed.push(start);
    for (let step = 1; step <= 6; step++) {
      const t = step/6;
      smoothed.push(mix(mix(start, b, t), mix(b, end, t), t));
    }
  }
  smoothed.push(line.at(-1));
  return smoothed;
}

location('perumnas', 'Perumnas / Lebak Sari', [358,-116], true);
location('lebak', 'Jl. Raya Perumnas', [414,-103], true);
location('international-north', 'Jl. International Karawang Barat', [378,-162], true);
location('jalur-lambat-hotel', 'Jalur Lambat Novotel', [285,55]);
location('novotel-service-west', null, [265,68]);
location('novotel-n', 'Novotel Karawang', [280,78]);
location('novotel-s', null, [276,96]);
location('novotel-w', null, [267,86]);
location('novotel-e', null, [289,88]);
location('pasarjati', 'Jl. Pasarjati', [132,143]);
location('bdami', 'Jembatan BDAMI', [255,145,2.3]);
location('tol-n', 'Pertigaan Tol', [223,229,.2]);
location('sedana', 'KIIC / Sedana Golf', [215,264,1.1]);
location('sedana-west', 'Sedana Golf', [112,241]);
location('ramp-n', null, [225,296,2.4]);
location('underpass-west', 'Terowongan Arteri KIIC', [144,393,.35]);
location('underpass-south', null, [140,418,.65]);
location('beneath', null, [191,320,3]);
location('interchange-s', 'Keluaran Tol', [168,357,2.1]);
location('rolling', 'Rolling Hills', [129,485]);
location('sandiego', 'San Diego Hills', [82,520]);
location('split-s', 'Jl. Permata Raya', [178,539]);
location('rolling-east', null, [184,507]);
location('rolling-driveway', 'Rolling Hills Estates', [169,463]);
location('sandiego-gate', 'Gerbang San Diego Hills', [41,519]);
location('ponpes', 'Gg. Ponpes Al Muhajirin', [260,220]);
location('kiic-w', 'Bundaran KIIC', [311,562]);
location('kiic-s', null, [322,572]);
location('kiic-e', null, [333,562]);
location('kiic-n', null, [322,551]);
location('toyota', 'Toyota Engine P#3', [594,580], true);
location('toyota-north', 'Akses Toyota Engine', [585,537], true);
location('toyota-east', 'Jl. Permata Raya Timur', [650,588], true);
location('tol-west', null, [-42,317,1.5]);
location('tol-east', null, [547,337,1.5]);
location('mbz-west', null, [-42,312,10]);
location('mbz-east', null, [547,333,10]);

const opts = { oneWay: true, width: 7.6 };
segment('north', 'perumnas', 'novotel-n', [[347,-91],[337,-63],[316,-11],[299,36],[284,66]], { district:'town', width:16, lanePaint:'arterial' });
segment('international-north','international-north','perumnas',[[370,-143],[362,-125]], { district:'town',width:16,lanePaint:'arterial',local:true });
segment('lebak','perumnas','lebak',[[364,-114],[377,-111],[399,-106]], {width:11.2,district:'town',apron:14});
segment('novotel-east','novotel-n','novotel-e',[[285,79],[289,84]], {...opts,deck:'concrete'});
segment('novotel-south','novotel-e','novotel-s',[[287,94],[281,97]], {...opts,deck:'concrete'});
segment('novotel-west','novotel-s','novotel-w',[[270,94]], {...opts,deck:'concrete'});
segment('novotel-north','novotel-w','novotel-n',[[270,80],[275,78]], {...opts,deck:'concrete'});
segment('novotel-slow','jalur-lambat-hotel','novotel-w',[[280,59],[275,62],[273,70],[269,76]],
  { ...opts, width:7.2,deck:'concrete',local:true });
segment('novotel-parking','jalur-lambat-hotel','novotel-service-west',[[277,52],[269,54],[266,61]],
  {width:6.4,deck:'concrete',local:true});
segment('novotel-driveway','novotel-service-west','novotel-w',[[265,77]],
  {width:6.4,deck:'concrete',local:true});
segment('pasarjati', 'pasarjati', 'novotel-w', [[194,141],[225,138],[244,137],[259,135],[265,114]], { width: 8, district: 'town' });
segment('bdami', 'novotel-s', 'bdami', [[270,108],[264,126,1.8]], { district: 'town' });
segment('approach','bdami','tol-n',[[246,166,1.8],[235,197,.45],[226,219,.25]], {district:'town',width:14.6,merge:true});
segment('ponpes','tol-n','ponpes',[[231,224],[248,222]], {width:7.4,local:true});
segment('kiic-entry', 'tol-n', 'sedana', [[215,245,.3]], { merge: true });
segment('sedana', 'sedana', 'sedana-west', [[209,257,.7],[187,252,.1],[154,249]], { width: 8 });
segment('arteri-north', 'sedana', 'beneath', [[210,288,2.5],[201,305,3]], { merge: true });
segment('arteri-crossing', 'beneath', 'interchange-s', [[184,337,2.9]], { merge: true });
segment('ramp-out', 'tol-n', 'ramp-n', [[231,247,1.6],[231,278,3.6]], { ...opts, width: 7 });
segment('ramp-loop', 'ramp-n', 'interchange-s', [[214,293,2.4],[207,304,2],[214,323,2],[208,337,2],[186,348,2.1]], opts);
segment('arteri-south','interchange-s','rolling',[[153,373,1.5],[148,391,1.2],[143,414,.85],[137,441,.2],[132,470]],{district:'artery'});
segment('tunnel-in','interchange-s','underpass-west',[[153,364,1.45],[145,372,.8],[141,382,.45]],
  {...opts,width:7.4,local:true});
segment('tunnel-out','underpass-west','underpass-south',[[141,397,.35],[141,401,.35],[144,406,.45],[143,413,.6]],
  {...opts,width:7.5,local:true,tunnel:true});
segment('tunnel-rolling','underpass-south','rolling',[[137,433,.45],[132,454,.2],[129,475]],
  {...opts,width:7.4,local:true});
segment('rolling-frontage','interchange-s','rolling-driveway',[[178,365,1.6],[164,385,1.2],[160,410,.7],[157,431,.2],[161,450]],
  {width:8.3,district:'artery',local:true});
segment('rolling-driveway','rolling-driveway','rolling-east',[[179,479],[183,495]],
  {width:8.4,district:'artery',deck:'concrete',local:true});
segment('sandiego-north','rolling','sandiego',[[126,489],[118,492],[106,492],[97,497],[88,506]],{district:'artery'});
segment('memorial-driveway','sandiego','sandiego-gate',[[66,523],[57,521],[48,519]],
  {width:7.8,deck:'concrete',local:true});
segment('sandiego-south','sandiego','split-s',[[85,529],[98,539],[112,542],[134,542],[157,539]],{district:'artery',deck:'concrete'});
segment('rolling-east','rolling','rolling-east',[[132,488],[141,493],[161,493],[177,498]],{district:'artery',deck:'concrete'});
segment('rolling-south','rolling-east','split-s',[[184,515],[185,527],[182,535]],{district:'artery',deck:'concrete'});
segment('permata', 'split-s', 'kiic-w', [[209,546],[249,552],[283,560]], { district: 'industrial' });
segment('round-kiic-north', 'kiic-w', 'kiic-n', [[314,554],[318,552]], opts);
segment('round-kiic-east', 'kiic-n', 'kiic-e', [[329,553],[333,557]], opts);
segment('round-kiic-south', 'kiic-e', 'kiic-s', [[330,568],[326,571]], opts);
segment('round-kiic-west', 'kiic-s', 'kiic-w', [[316,569],[312,565]], opts);
segment('permata-toyota', 'kiic-e', 'toyota', [[374,553],[400,549],[427,551],[453,555],[487,559],[518,571],[550,575]], { district: 'industrial' });
segment('toyota-entry', 'toyota', 'toyota-north', [[587,565]], { width: 8.8, district: 'industrial' });
segment('toyota-east', 'toyota', 'toyota-east', [[622,585]], { district: 'industrial' });
segment('national-toll', 'tol-west', 'tol-east', [[113,315,1.5],[234,322,1.5],[369,329,1.5]], { closed: true, width: 21 });
segment('mbz', 'mbz-west', 'mbz-east', [[118,310,10],[233,317,10],[388,323,10]], { closed: true, width: 18 });

const legacyRoads = roads.slice();
const nextNumber = index => (index+1)%annotatedLoop.length;
for (const mark of annotatedLoop) location(markerId(mark.no),mark.area,photoPixel(mark.at));
for (const [index,mark] of annotatedLoop.entries()) {
  const from=markerId(mark.no);
  const to=markerId(annotatedLoop[nextNumber(index)].no);
  const town=mark.no<=5 || mark.no>=21;
  const industrial=mark.no>=9 && mark.no<=12;
  const dayDeck=mark.no>=8 && mark.no<=16;
  segment(`loop-${mark.no}`,from,to,mark.via.map(photoPixel),{
    width:[1,26].includes(mark.no)?11.2:[10,11,25].includes(mark.no)?7.1:town?8.8:8.6,
    oneWay:true,district:town?'town':industrial?'industrial':'artery',
    deck:dayDeck?'concrete':'asphalt',merge:[5,8,15,20].includes(mark.no),
    bend:[1,2,3,5,8,9,10,11,12,13,14,15,16,17,20,23,24,25,26].includes(mark.no),
    annotated:true,
  });
}
const loopRoads=roads.filter(road=>road.annotated);

// Trace the gray interchange ramps separately from the player's dark loop.
const rampSurfaces = [
  ['toll-ramp-loop', [[326,731,1.5],[350,753,1.65],[372,779,1.9],[409,790,2.3],
    [441,781,2.55],[466,762,2.7],[474,741,2.8],[488,714,2.9],[501,684,2.7],[518,653,2.25]]],
  ['toll-ramp-return', [[415,798,2.25],[425,817,2.2],[424,843,2.05],[408,877,1.55],[393,916,.85]]],
  ['toll-ramp-spur', [[474,702,2.05],[499,677,2.6],[519,665,2.5],[536,681,2.6],[539,708,2.85]]],
];
for (const [id, trace] of rampSurfaces) {
  const from=`${id}-start`, to=`${id}-end`;
  location(from,null,photoPixel(trace[0]));
  location(to,null,photoPixel(trace.at(-1)));
  segment(id,from,to,trace.slice(1,-1).map(photoPixel),{width:7.6,closed:true,visualRamp:true});
}
export const network=[...loopRoads,...roads.filter(road=>road.closed)];
export const roadById=Object.fromEntries(roads.map(road=>[road.id,road]));
export const junctionById=Object.fromEntries(locations);
export const fieldRoute=loopRoads.map(road=>({road:road.id,dir:1}));

function interval(points, s) {
  let lo = 1, hi = points.length-1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid].s < s) lo = mid+1;
    else hi = mid;
  }
  return [points[lo-1], points[lo]];
}

export function roadPose(road, s, lateral = 0) {
  const station = Math.max(0, Math.min(road.length, s));
  const [a,b] = interval(road.points, station);
  const p = mix(a,b,(station-a.s)/(b.s-a.s));
  const [prev] = interval(road.points, Math.max(0, station-2));
  const [,next] = interval(road.points, Math.min(road.length, station+2));
  const yaw = Math.atan2(next.z-prev.z,next.x-prev.x);
  const extension = s - station;
  return { x: p.x - Math.sin(yaw)*lateral + Math.cos(yaw)*extension,
    z: p.z + Math.cos(yaw)*lateral + Math.sin(yaw)*extension, y: p.y, yaw };
}

export function projectOnRoad(road, point) {
  let best = null;
  for (let i=1; i<road.points.length; i++) {
    const a = road.points[i-1], b = road.points[i];
    const dx = b.x-a.x, dz = b.z-a.z, length = b.s-a.s;
    const t = Math.max(0, Math.min(1, ((point.x-a.x)*dx+(point.z-a.z)*dz)/(length*length)));
    const p = mix(a,b,t);
    const distance = Math.hypot(point.x-p.x,point.z-p.z);
    if (!best || distance < best.distance) {
      best = { road, s: a.s+t*length, lateral: (dx*(point.z-p.z)-dz*(point.x-p.x))/length,
        distance, y: p.y };
    }
  }
  return best;
}

export function roadWidth(road,station) {
  const blend=road.apron?Math.max(0,1-station/30):0;
  return road.width+((road.apron??road.width)-road.width)*blend;
}

function onPerumnasApron(point, margin) {
  if (!atPerumnasRoundabout(point,80) || Math.abs(point.y??0)>3.1) return false;
  const {center,rx,rz,apron}=perumnasRoundabout;
  const x=point.x-center.x, z=point.z-center.z;
  if (Math.hypot(x/(rx+Math.max(0,-margin)),z/(rz+Math.max(0,-margin)))<1) return false;
  let inside=false, edgeDistance=Infinity;
  for (let i=0,j=apron.length-1;i<apron.length;j=i++) {
    const [a,b]=apron[j], [c,d]=apron[i];
    if ((b>z)!==(d>z) && x < a+(c-a)*(z-b)/(d-b)) inside=!inside;
    const dx=c-a,dz=d-b;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
    edgeDistance=Math.min(edgeDistance,Math.hypot(x-a-t*dx,z-b-t*dz));
  }
  return (inside?edgeDistance:-edgeDistance)+margin>=0;
}

export function drivableSurface(point, extra = 0) {
  let best = null;
  for (const road of loopRoads) {
    const nearest = projectOnRoad(road, point);
    if (nearest.distance > roadWidth(road,nearest.s)/2 + extra) continue;
    const dy = Number.isFinite(point.y) ? Math.abs(point.y-nearest.y) : 0;
    if (dy > 3.1) continue;
    const score = nearest.distance + dy*2.4;
    if (!best || score < best.score) best = { ...nearest, score };
  }
  if (best || !onPerumnasApron(point,extra)) return best;
  const outbound=projectOnRoad(roadById['loop-1'],point);
  const inbound=projectOnRoad(roadById['loop-26'],point);
  const nearest=outbound.distance<inbound.distance?outbound:inbound;
  return {...nearest,y:0,score:nearest.distance};
}

export function legacyRoute(from, to, via = []) {
  const route = [];
  for (const target of [...via,to]) {
    const pending = [{ node: from, distance: 0, hops: [] }];
    const seen = new Set();
    let found = null;
    while (pending.length) {
      pending.sort((a,b) => a.distance-b.distance);
      const current = pending.shift();
      if (current.node === target) { found = current.hops; break; }
      if (seen.has(current.node)) continue;
      seen.add(current.node);
      for (const road of legacyRoads) {
        if (road.closed) continue;
        const dir = road.from === current.node ? 1 : !road.oneWay && road.to === current.node ? -1 : 0;
        if (!dir) continue;
        pending.push({ node: dir > 0 ? road.to : road.from, distance: current.distance+road.length*(road.local?1.55:1),
          hops: [...current.hops,{ road: road.id, dir }] });
      }
    }
    if (!found) throw new Error(`Rute tidak tersambung: ${from} → ${target}`);
    route.push(...found);
    from = target;
  }
  return route;
}



// The forward-facing rows reproduce the legible destinations and arrows in
// the supplied Street View frames. Stations are measured along the play map.
export const roadsideDirections = [
  { id:'permata-split', road:'rolling-south', station:'end', inset:18, boards:[
    [['←','SELAMAT DATANG DI KIIC'],['→','Artha Industrial Hill','Techno Park','Toyota Plant #3']],
    [['','SELAMAT DATANG DI KJIE'],['→','San Diego Hills','Stasiun Kereta Cepat','Jl. Trans Heksa']],
  ], splitter:true },
  { id:'sandiego-split', road:'sandiego-south', station:'start', inset:12, reverse:true, boards:[
    [['↑','SAN DIEGO HILLS'],['→','Artha Industrial Hill','Techno Park','Toyota Plant #3']],
    [['→','STASIUN KERETA CEPAT'],['→','Rolling Hills Estates','Jl. Trans Heksa','JAKARTA–CIKAMPEK']],
  ], splitter:true },
  { id:'toll-split', road:'arteri-south', station:'start', inset:23, reverse:true, boards:[
    [['↖','Cikampek','Lewat Jalan Tol','Karawang Barat']],
    [['↑','Jakarta','Bogor','Lewat Jalan Tol']],
  ], splitter:true, chevron:true },
];

export function directionPose(sign) {
  const road=roadById[sign.road];
  const s=sign.station==='start'?sign.inset:road.length-sign.inset;
  const p=roadPose(road,s);
  if (sign.reverse) p.yaw+=Math.PI;
  return p;
}

// Facing out of Rolling Hills, the footway runs on the left beside the shop
// frontage. It starts beyond the junction noses and ends before the merges.
export const rollingFootways = [
  { road:'loop-7', start:18, end:roadById['loop-7'].length-13, side:-1 },
  { road:'loop-8', start:13, end:roadById['loop-8'].length-12, side:-1 },
  { road:'loop-9', start:13, end:Math.min(64,roadById['loop-9'].length-20), side:-1 },
];

function wrapAngle(yaw) {
  return Math.atan2(Math.sin(yaw),Math.cos(yaw));
}

export const panoramaPoints=annotatedLoop.map((mark,index)=>{
  const road=loopRoads[index];
  const before=loopRoads[(index+loopRoads.length-1)%loopRoads.length];
  const point=road.points[0];
  const rawLabel=positions([photoPixel(mark.label)])[0];
  const edge=roadPose(road,0);
  const approach=roadPose(before,before.length);
  const heading=edge.yaw+wrapAngle(approach.yaw-edge.yaw)*.5;
  const side=(rawLabel.z-point.z)*Math.cos(heading)-(rawLabel.x-point.x)*Math.sin(heading)<0?-1:1;
  const offset=side*(road.width*.5+.85);
  const camera = mark.no===1 ? {
    ...positions([photoPixel([800,137.5,1.72])])[0], yaw: -.20, lift: 2.8,
  } : {
    x:point.x-Math.sin(heading)*offset,y:point.y+1.72,z:point.z+Math.cos(heading)*offset,
    yaw:heading-side*.29,
  };
  return {no:mark.no,area:mark.area,road:road.id,side,point,label:rawLabel,camera};
});

export function closestLoop(point) {
  return loopRoads.map(road=>projectOnRoad(road,point)).reduce((a,b)=>a.distance<=b.distance?a:b);
}
