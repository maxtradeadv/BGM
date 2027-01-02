import { annotatedLoop, markerId, photoPixel } from './annotated-loop.js';
import { vehicleBodies } from './vehicle-collision.js';

// The shared survey is drawn in the same north-up coordinate space as the
// supplied Novotel–Permata Raya map. Outer tie-ins are tagged as estimates.
const scale = 4.35;
const surveyZ=row=>(photoPixel([0,row])[1]-141)*scale;
const junctionZ=surveyZ(annotatedLoop[1].at[1]);
const boulevardLimit=surveyZ(157);
const oldNovotelZ=surveyZ(annotatedLoop[2].at[1]);
const bridgeZ=surveyZ(annotatedLoop[3].at[1]);
const bridgeLengthRatio=.65;
const correctedNovotelZ=bridgeZ-(bridgeZ-oldNovotelZ)*bridgeLengthRatio;
const correctedJunctionZ=correctedNovotelZ-(oldNovotelZ-junctionZ)*.635;
const junctionShift=correctedJunctionZ-junctionZ;
const arterialSlope=-.38;

function correctedStation(z) {
  if (z>=bridgeZ) return z;
  if (z>=oldNovotelZ) return bridgeZ+(z-bridgeZ)*bridgeLengthRatio;
  if (z>=boulevardLimit) {
    const t=(z-boulevardLimit)/(oldNovotelZ-boulevardLimit);
    return boulevardLimit+junctionShift+(correctedNovotelZ-boulevardLimit-junctionShift)*t;
  }
  return z+junctionShift;
}

const positions = (points, corrected=true) => points.map(([column, row, y = 0]) => {
  const oldZ=(row-141)*scale;
  const z=corrected?correctedStation(oldZ):oldZ;
  return {x:(column-256)*scale-(z-oldZ)*.34,z,y};
});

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
  const road = { id, from, to, points, length: measure(points), width: 10.2, ...options };
  roads.push(road);
  return road;
}

function measure(points) {
  let length=0;
  for(let i=0;i<points.length;i++){
    if(i) length+=Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z);
    points[i].s=length;
  }
  return length;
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
const originalLoop=annotatedLoop.map((mark,i)=>{
  const trace=[mark.at,...mark.via,annotatedLoop[nextNumber(i)].at];
  const points=smoothCorners(positions(trace.map(photoPixel),false));
  return {...loopRoads[i],points,length:measure(points)};
});
export const originalLoopById=Object.fromEntries(originalLoop.map(road=>[road.id,road]));

export const arterialWidth=10.8;
export const arterialMedianWidth=2.35;
export const arterialSpacing=arterialWidth+arterialMedianWidth;
const southbound=loopRoads.slice(1,7);
const northbound=loopRoads.slice(14,23);
const arterialStart=northbound.at(-1).points.at(-1).z;
const arterialEnd=southbound.at(-1).points.at(-1).z;
export const arterialRange={start:arterialStart,end:arterialEnd};
export const bdamiWorks={
  laneStart:-61,laneEnd:103,opening:-39,closing:60,
  deckStart:-33,deckEnd:48,width:9.4,outerGap:1.65,laneSpacing:3.26,
};
const traceOf=roads=>roads.flatMap(road=>road.points.slice(0,-1)).concat(roads.at(-1).points.at(-1));

function pointAtZ(points,z) {
  if(z<=points[0].z) return points[0];
  if(z>=points.at(-1).z) return points.at(-1);
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    if(a.z<=z && b.z>z) return mix(a,b,(z-a.z)/(b.z-a.z));
  }
}

const smoothstep=(value)=>{
  const t=Math.max(0,Math.min(1,value));
  return t*t*(3-2*t);
};
const smootherstep=(value)=>{
  const t=Math.max(0,Math.min(1,value));
  return t*t*t*(10+t*(-15+6*t));
};

export function bdamiLaneBlend(z) {
  const {laneStart,laneEnd,opening,closing}=bdamiWorks;
  return smoothstep((z-laneStart)/(opening-laneStart))*smoothstep((laneEnd-z)/(laneEnd-closing));
}

export function inBdamiWorks(p,margin=0) {
  if(p.z<bdamiWorks.deckStart-margin || p.z>bdamiWorks.deckEnd+margin) return false;
  const {west,xScale}=arterialSection(p.z);
  const near=west.x-(arterialWidth/2+bdamiWorks.outerGap)*xScale;
  return p.x<=near+margin && p.x>=near-bdamiWorks.width*xScale-margin;
}

const currentArterial=arterialProfile(southbound,northbound,true);
const {section:surveyedArterialSection}=currentArterial;
export const {roundabout:novotelRoundabout}=currentArterial;
const novotelZ=novotelRoundabout.center.z;
export const novotelHotel={
  x:novotelRoundabout.center.x-61,z:novotelZ-38,y:0,yaw:-1.06,
};
export const novotelTerraces=[
  {radius:novotelRoundabout.islandRadius,height:.19},
  {radius:23.8,height:.42},
  {radius:18.5,height:.72},
  {radius:13.55,height:1.02},
  {radius:8.7,height:1.38},
];

export function atNovotelRoundabout(p,margin=0) {
  const {center,radius,outerRadius=radius+arterialWidth/2}=novotelRoundabout;
  return Math.hypot(p.x-center.x,p.z-center.z)<outerRadius+margin;
}

function novotelApproachExtraWidth(z) {
  const {center,approachNorth,approachSouth,outerRadius,radius}=novotelRoundabout;
  const distance=Math.abs(z-center.z);
  const mouth=z<center.z?center.z-approachNorth:approachSouth-center.z;
  if(outerRadius===undefined) return 5.4*smoothstep((distance-28)/10)*smoothstep((mouth-distance)/13);
  const ringWidth=(outerRadius-radius)*2-arterialWidth;
  return (ringWidth+4.4*smoothstep((distance-19)/17))*smootherstep((mouth-distance)/31);
}

function interpolateEdge(a,b,aSlope,bSlope,t,length) {
  const t2=t*t,t3=t2*t;
  return (2*t3-3*t2+1)*a+(t3-2*t2+t)*length*aSlope+(-2*t3+3*t2)*b+(t3-t2)*length*bSlope;
}

function arterialProfile(south,north,corrected) {
  const rawSouth=traceOf(south),rawNorth=traceOf(north).reverse();
  const start=rawNorth[0].z,end=rawSouth.at(-1).z;
  const roundaboutZ=south[0].points.at(-1).z;
  const straightEnd=south[2].points.at(-1).z;
  const rawMedian=z=>mix(pointAtZ(rawSouth,z),pointAtZ(rawNorth,z),.5);
  const bridgeX=rawMedian(bridgeZ).x;

  function axis(z) {
    const median=mix(mix(rawMedian(z-18),rawMedian(z+18),.5),rawMedian(z),.55);
    const weight=corrected?1-smoothstep((z-straightEnd)/106):0;
    return {...median,x:median.x+(bridgeX+arterialSlope*(z-bridgeZ)-median.x)*weight,z};
  }

  function base(z) {
    const middle=axis(z);
    const xScale=Math.hypot(1,(axis(z+2).x-axis(z-2).x)/4);
    const distanceToEnd=smoothstep((end-z)/32);
    const halfSpacing=arterialSpacing*xScale*.5;
    const east=mix(pointAtZ(rawSouth,z),{...middle,x:middle.x+halfSpacing},
      smoothstep((z-(corrected?rawSouth[0].z:start))/(corrected?48:67))*distanceToEnd);
    const west=mix(pointAtZ(rawNorth,z),{...middle,x:middle.x-halfSpacing},
      smoothstep((z-start)/(corrected?48:67))*distanceToEnd);
    return {z,west,east,xScale};
  }

  const roundabout={center:{...axis(roundaboutZ),y:.045},radius:34.5,islandRadius:28.95,
    approachNorth:roundaboutZ-63,approachSouth:roundaboutZ+(corrected?54:65)};
  const {center,radius,approachNorth,approachSouth}=roundabout;

  function section(z) {
    const paved=base(z);
    if(z<=approachNorth || z>=approachSouth) return paved;
    const arcLimit=28;
    const relative=z-center.z;
    for(const [side,sign] of [['west',-1],['east',1]]){
      const offset=Math.sqrt(radius*radius-Math.min(Math.abs(relative),arcLimit)**2)*sign;
      const circleX=center.x+offset;
      if(Math.abs(relative)<=arcLimit) {
        Object.assign(paved[side],{x:circleX,y:center.y,z});
        continue;
      }
      const join=relative<0?approachNorth:approachSouth;
      const arc=center.z+Math.sign(relative)*arcLimit;
      const length=arc-join;
      const t=(z-join)/length;
      const before=base(join-1)[side];
      const after=base(join+1)[side];
      const entry=base(join)[side];
      Object.assign(paved[side],{
        x:interpolateEdge(entry.x,circleX,(after.x-before.x)/2,-(arc-center.z)/offset,t,length),
        y:entry.y+(center.y-entry.y)*smoothstep(t),z,
      });
    }
    return paved;
  }
  return {roundabout,section};
}

function rebuildCarriageways(carriageway,side,section,sampleStep=5) {
  for(const road of carriageway){
    road.width=arterialWidth;
    road.arterial=true;
    road.deck='asphalt';
    const from=road.points[0],to=road.points.at(-1);
    const count=Math.ceil(Math.abs(to.z-from.z)/sampleStep);
    road.points=Array.from({length:count+1},(_,i)=>{
      const z=from.z+(to.z-from.z)*i/count;
      return {...section(z)[side],z};
    });
    road.length=measure(road.points);
  }
}
const previousLoop=originalLoop.map(road=>({...road}));
const previousArterial=arterialProfile(previousLoop.slice(1,7),previousLoop.slice(14,23),false);
rebuildCarriageways(previousLoop.slice(1,7),'east',previousArterial.section);
rebuildCarriageways(previousLoop.slice(14,23),'west',previousArterial.section);
export const previousLoopById=Object.fromEntries(previousLoop.map(road=>[road.id,road]));

rebuildCarriageways(southbound,'east',surveyedArterialSection);
rebuildCarriageways(northbound,'west',surveyedArterialSection);
for (const road of [...southbound,...northbound]) {
  locations.get(road.from).point=road.points[0];
  locations.get(road.to).point=road.points.at(-1);
}

export const beforePerumnasTurnById=Object.fromEntries(loopRoads.map(road=>[road.id,{...road}]));

function roundPerumnasJoin(before,after,reach) {
  const tail=before.length-reach;
  const a=roadPose(before,tail), corner=before.points.at(-1), b=roadPose(after,reach);
  const curve=Array.from({length:17},(_,i)=>{
    const t=i/16;
    return mix(mix(a,corner,t),mix(corner,b,t),t);
  });
  before.points=[...before.points.filter(p=>p.s<tail),...curve.slice(0,9)].map(p=>({...p}));
  after.points=[...curve.slice(8),...after.points.filter(p=>p.s>reach)].map(p=>({...p}));
  before.length=measure(before.points);
  after.length=measure(after.points);
  locations.get(before.to).point=after.points[0];
}

roundPerumnasJoin(loopRoads[23],loopRoads[24],16);
roundPerumnasJoin(loopRoads[24],loopRoads[25],15);
loopRoads[24].width=9.1;

const perumnasOut=loopRoads[23],perumnasBack=loopRoads[24];
const northSurvey={...perumnasOut},southSurvey={...perumnasBack};
const surveyWest=northSurvey.points.slice().reverse();
const surveyEast=southSurvey.points.slice(southSurvey.points.reduce((low,p,i,line)=>p.z<line[low].z?i:low,0));
const dividedNorth=-466,dividedSouth=-360;
const transitionNorth=-483,transitionSouth=-342;
export const perumnasMedianWidth=.50;
const surveyCenter=z=>(pointAtZ(surveyWest,z).x+pointAtZ(surveyEast,z).x)/2;
const perumnasSlope=(surveyCenter(dividedSouth)-surveyCenter(dividedNorth))/(dividedSouth-dividedNorth);
const medianStartX=surveyCenter(dividedNorth);
const northAxis=z=>({x:medianStartX+(z-dividedNorth)*perumnasSlope,y:0,z});

function tightenPerumnasRoad(road,survey,sign) {
  const count=Math.ceil((transitionSouth-transitionNorth)/2);
  const adjusted=Array.from({length:count+1},(_,i)=>{
    const z=transitionNorth+(transitionSouth-transitionNorth)*i/count;
    const center=northAxis(z);
    const distance=(road.width+perumnasMedianWidth)/2*Math.hypot(1,perumnasSlope);
    const weight=smoothstep((z-transitionNorth)/(dividedNorth-transitionNorth))*
      smoothstep((transitionSouth-z)/(transitionSouth-dividedSouth));
    return mix(pointAtZ(survey,z),{...center,x:center.x+sign*distance},weight);
  });
  const lead=road.points.filter(p=>sign<0?p.z>transitionSouth:p.z<transitionNorth);
  const tail=road.points.filter(p=>sign<0?p.z<transitionNorth:p.z>transitionSouth);
  road.points=[...lead,...(sign<0?adjusted.reverse():adjusted),...tail].map(p=>({...p}));
  road.length=measure(road.points);
}

tightenPerumnasRoad(perumnasOut,surveyWest,-1);
tightenPerumnasRoad(perumnasBack,surveyEast,1);

const medianNorth=-474,medianSouth=-310;
const medianPoints=[northAxis(medianNorth),northAxis(medianSouth)];
export const perumnasMedian={points:medianPoints,length:measure(medianPoints),width:perumnasMedianWidth};

function slowLane(id,main,northbound,northEnd,southEnd,gap=-.22,rounded=false) {
  const stationAt=z=>{
    for(let i=1;i<main.points.length;i++) {
      const a=main.points[i-1],b=main.points[i];
      if(northbound?(a.z>=z && z>b.z):(a.z<=z && z<b.z)) return a.s+(b.s-a.s)*(z-a.z)/(b.z-a.z);
    }
  };
  const start=stationAt(northbound?southEnd:northEnd);
  const end=stationAt(northbound?northEnd:southEnd);
  const width=6.4,count=Math.ceil((end-start)/1.8);
  const mergeLength=rounded?30:gap>0?20:15;
  const blend=rounded?smootherstep:smoothstep;
  const points=Array.from({length:count+1},(_,i)=>{
    const s=start+(end-start)*i/count;
    const offset=(main.width+width)/2+gap;
    const taper=blend((s-start)/mergeLength)*blend((end-s)/mergeLength);
    return roadPose(main,s,-offset*taper);
  });
  return {id,points,length:measure(points),width,oneWay:true,frontage:true,slowLane:true,
    smoothHeading:rounded,worldPaving:true,deck:'asphalt',district:'town'};
}

const formerRoselaSlow=slowLane('rosela-slow',perumnasOut,true,transitionNorth,-330);
const formerShellSlow=slowLane('shell-slow',perumnasBack,false,transitionNorth,-343);

const frontageStart=arterialStart+52;
const frontageEnd=novotelZ-64;
const frontageWidth=5.7;
const frontageSeparation=arterialWidth/2+frontageWidth/2+2.55;

function frontageBlend(z) {
  return smoothstep((z-frontageStart)/34)*smoothstep((frontageEnd-z)/19);
}

function frontageOffset(z) {
  return 2.25+(frontageSeparation-2.25)*frontageBlend(z);
}

export function arterialFrontageClearance(z) {
  if(z<frontageStart || z>frontageEnd) return 0;
  return Math.max(0,frontageOffset(z)+frontageWidth/2-arterialWidth/2);
}

function frontagePoints(side,sectionAt) {
  const east=side==='east';
  const count=Math.ceil((frontageEnd-frontageStart)/4);
  return Array.from({length:count+1},(_,i)=>{
    const fraction=east?i/count:1-i/count;
    const z=frontageStart+(frontageEnd-frontageStart)*fraction;
    const section=sectionAt(z);
    const p=section[side];
    return {...p,z,x:p.x+(east?1:-1)*frontageOffset(z)*section.xScale};
  });
}
const frontageRoads=['east','west'].map(side=>{
  const points=frontagePoints(side,surveyedArterialSection);
  const road={
    id:'frontage-'+side,points,length:measure(points),width:frontageWidth,
    oneWay:true,frontage:true,district:'town',deck:'concrete',
  };
  roads.push(road);
  return road;
});
export const perumnasNorth={
  forecourt:{x:241,z:-446,width:46,depth:31,yaw:-.17},
  station:{x:244,z:-446,width:34,depth:24,yaw:-.17},
  towers:[
    {x:278,z:-412,width:20,depth:15,floors:22,yaw:-.19,color:0xc7afa0},
    {x:306,z:-419,width:25,depth:17,floors:19,yaw:.10,color:0xb3b6a5},
  ],
  construction:{x:226,z:-394,width:34,depth:19,floors:11,yaw:-.22},
  hospital:{...roadPose(northSurvey,58,-21),width:42,depth:24},
  paddies:[
    {x:175,z:-531,width:68,depth:40,yaw:.08},
    {x:240,z:-512,width:38,depth:28,yaw:.03},
    {x:103,z:-507,width:61,depth:31,yaw:-.13},
    {x:99,z:-468,width:52,depth:35,yaw:-.13},
    {x:77,z:-427,width:55,depth:39,yaw:-.18},
    {x:57,z:-380,width:57,depth:40,yaw:-.18},
    {x:53,z:-341,width:43,depth:29,yaw:-.18},
    {x:258,z:-369,width:63,depth:27,yaw:.13},
    {x:321,z:-364,width:50,depth:29,yaw:.13},
  ],
};

function bezierRoad(start,a,b,end,count) {
  return Array.from({length:count+1},(_,i)=>{
    const t=i/count;
    const first=mix(start,a,t),middle=mix(a,b,t),last=mix(b,end,t);
    return mix(mix(first,middle,t),mix(middle,last,t),t);
  });
}

const along=(p,distance)=>({...p,x:p.x+Math.cos(p.yaw)*distance,z:p.z+Math.sin(p.yaw)*distance});

function forecourtAccess(id,road,target,lead,width) {
  const merge=projectOnRoad(road,target);
  const start=roadPose(road,Math.max(0,merge.s-lead),-road.width/2+1.35);
  const distance=Math.hypot(start.x-target.x,start.z-target.z);
  const a=along(start,Math.min(lead*.7,distance*.37));
  const b=along(target,-Math.min(lead*.64,distance*.34));
  const points=bezierRoad(start,a,b,target,24);
  return {id,points,length:measure(points),width,deck:'concrete',access:true,district:'town'};
}

const shellEntrance=roadPose(southSurvey,58,-18.35);
const hospital=perumnasNorth.hospital;
const hospitalEntrance={x:hospital.x-12*Math.cos(hospital.yaw)-9*Math.sin(hospital.yaw),
  z:hospital.z-12*Math.sin(hospital.yaw)+9*Math.cos(hospital.yaw),y:hospital.y,yaw:hospital.yaw-Math.PI/2};
const shellTarget={...shellEntrance,yaw:shellEntrance.yaw-Math.PI/2};
const formerAccess=[forecourtAccess('shell-access',formerShellSlow,shellTarget,10,6.7),
  forecourtAccess('rosela-access',formerRoselaSlow,hospitalEntrance,5.5,5.45)];
export const beforePerumnasFrontageById=Object.fromEntries([
  ...loopRoads.map(road=>road===perumnasOut?northSurvey:road===perumnasBack?southSurvey:{...road}),
  ...formerAccess.map((road,i)=>{
    const [main,station,radius]=i===0?[southSurvey,48,10]:[northSurvey,40,8.5];
    const lateral=-main.width/2+1.9;
    const points=Array.from({length:17},(_,j)=>{
      const angle=Math.PI/2*j/16;
      return roadPose(main,station+radius*Math.sin(angle),lateral-radius*(1-Math.cos(angle)));
    });
    points.push(roadPose(main,station+radius,lateral-radius-(i===0?5.7:3.3)));
    return {...road,points,length:measure(points),width:6.7};
  }),
].map(road=>[road.id,road]));
export const beforeLebakRealignmentById=Object.fromEntries(
  [...loopRoads,formerRoselaSlow,formerShellSlow,...formerAccess].map(road=>[road.id,{...road}]),
);

function straightPerumnasPoint(z,road,side) {
  const center=northAxis(z);
  return {...center,x:center.x+side*(road.width+perumnasMedianWidth)*Math.hypot(1,perumnasSlope)/2};
}

function rebuildLebakLane(road,survey,northbound,endZ,alignment=straightPerumnasPoint) {
  const turnStart=-487;
  const count=Math.ceil((endZ-turnStart)/2);
  const stem=Array.from({length:count+1},(_,i)=>{
    const z=turnStart+(endZ-turnStart)*i/count;
    const weight=smoothstep((z-turnStart)/(medianNorth-turnStart));
    return mix(pointAtZ(survey,z),alignment(z,road,northbound?-1:1),weight);
  });
  const cap=road.points.filter(p=>p.z<turnStart);
  road.points=(northbound?[...stem.reverse(),...cap]:[...cap,...stem]).map(p=>({...p}));
  road.length=measure(road.points);
}

const lebakNorthbound=loopRoads[22];
const lebakJoinZ=lebakNorthbound.points.at(-1).z;
rebuildLebakLane(perumnasOut,surveyWest,true,lebakJoinZ);
rebuildLebakLane(perumnasBack,surveyEast,false,-329);

const oldNorth=lebakNorthbound.points.slice().reverse();
const blendEnd=-274;
const northConnector=Array.from({length:24},(_,i)=>{
  const z=blendEnd+(lebakJoinZ-blendEnd)*i/23;
  const weight=smoothstep((blendEnd-z)/(blendEnd-lebakJoinZ));
  return mix(pointAtZ(oldNorth,z),straightPerumnasPoint(z,perumnasOut,-1),weight);
});
lebakNorthbound.points=[...lebakNorthbound.points.filter(p=>p.z>blendEnd),...northConnector].map(p=>({...p}));
lebakNorthbound.length=measure(lebakNorthbound.points);
locations.get(perumnasOut.from).point=perumnasOut.points[0];

const perumnasBoulevardEntry=loopRoads[25];
const originalBoulevardStart=perumnasBoulevardEntry.points[0].x;
const branchFrom=roadPose(perumnasBack,perumnasBack.length);
const branchTo=roadPose(perumnasBoulevardEntry,23);
const branch=bezierRoad(branchFrom,along(branchFrom,19),along(branchTo,-17),branchTo,30);
perumnasBoulevardEntry.points=[...branch,...perumnasBoulevardEntry.points.filter(p=>p.s>23)].map(p=>({...p}));
perumnasBoulevardEntry.length=measure(perumnasBoulevardEntry.points);
locations.get(perumnasBoulevardEntry.from).point=perumnasBoulevardEntry.points[0];

const throughPoints=[straightPerumnasPoint(-338,perumnasBack,1),straightPerumnasPoint(medianSouth,perumnasBack,1)];
const lebakThrough={id:'lebak-through',points:throughPoints,length:measure(throughPoints),width:perumnasBack.width,
  access:true,district:'town'};

const lebakSouthbound=loopRoads[1],boulevardExit=loopRoads[0];
const beforeStraightLebak=[lebakSouthbound,boulevardExit].map(road=>[road.id,{...road}]);
const southJoinZ=lebakSouthbound.points[0].z;
const southStraightEnd=-301,southBlendEnd=-268;
const southSurveyAtLebak=lebakSouthbound.points;
const southConnector=Array.from({length:25},(_,i)=>{
  const z=southJoinZ+(southBlendEnd-southJoinZ)*i/24;
  const weight=smoothstep((z-southStraightEnd)/(southBlendEnd-southStraightEnd));
  return mix(straightPerumnasPoint(z,perumnasBack,1),pointAtZ(southSurveyAtLebak,z),weight);
});
lebakSouthbound.points=[...southConnector,...southSurveyAtLebak.filter(p=>p.z>southBlendEnd)].map(p=>({...p}));
lebakSouthbound.length=measure(lebakSouthbound.points);
boulevardExit.points=[...boulevardExit.points.slice(0,-1),{...lebakSouthbound.points[0]}];
boulevardExit.length=measure(boulevardExit.points);
locations.get(lebakSouthbound.from).point=lebakSouthbound.points[0];
for(const road of [lebakThrough,perumnasOut,perumnasBack,lebakSouthbound,lebakNorthbound,boulevardExit,perumnasBoulevardEntry]) {
  road.worldPaving=true;
}

const roselaSlow=slowLane('rosela-slow',perumnasOut,true,-483,-312);
const shellSlow=slowLane('shell-slow',perumnasBack,false,-483,-330);
const northAccess=[forecourtAccess('shell-access',shellSlow,shellTarget,10,6.7),
  forecourtAccess('rosela-access',roselaSlow,hospitalEntrance,8,5.45),lebakThrough];
roads.push(roselaSlow,shellSlow,...northAccess);
const drivingRoads=[...loopRoads,...frontageRoads,roselaSlow,shellSlow,...northAccess];
export const beforeStraightLebakById=Object.fromEntries([...drivingRoads.map(road=>[road.id,{...road}]),...beforeStraightLebak]);
export const beforeNovotelMedianById=Object.fromEntries(drivingRoads.map(road=>[road.id,{...road}]));

const medianArrival=novotelRoundabout.approachNorth;
const arrivalSurvey=surveyedArterialSection(medianArrival);
const arrivalX=(arrivalSurvey.east.x+arrivalSurvey.west.x)/2;
const medianOrigin=northAxis(medianNorth);
const medianSlope=(arrivalX-medianOrigin.x)/(medianArrival-medianNorth);
const medianScale=Math.hypot(1,medianSlope);
const medianAxis=z=>({...medianOrigin,x:medianOrigin.x+(z-medianNorth)*medianSlope,z});
const medianTransition=z=>smoothstep((z-medianSouth)/34);
const medianWidthAt=z=>perumnasMedianWidth+(arterialMedianWidth-perumnasMedianWidth)*medianTransition(z);
const approachWidth=(z,base)=>base+(arterialWidth-base)*medianTransition(z);

function approachPoint(z,width,side) {
  const p=medianAxis(z);
  return {...p,x:p.x+side*(width+medianWidthAt(z))*medianScale/2};
}

function formerArterialSection(z) {
  if(z<=medianArrival) return {z,xScale:medianScale,
    west:approachPoint(z,approachWidth(z,perumnasOut.width),-1),
    east:approachPoint(z,approachWidth(z,perumnasBack.width),1)};
  const section=surveyedArterialSection(z);
  const arcStart=novotelZ-28;
  if(z<arcStart) {
    // Match the straight approach tangent and fade to the existing circular entry.
    const t=(z-medianArrival)/(arcStart-medianArrival);
    const shift=(medianSlope-arterialSlope)*(z-medianArrival)*(1-t)**2;
    section.west.x+=shift;
    section.east.x+=shift;
  }
  return section;
}

let widenedNovotel=false;
export function arterialSection(z) {
  if(!widenedNovotel) return formerArterialSection(z);
  const {center,radius,approachNorth,approachSouth}=novotelRoundabout;
  if(z<=approachNorth || z>=approachSouth) return formerArterialSection(z);
  const section=formerArterialSection(z);
  const relative=z-center.z;
  const attach=19;
  const arcZ=center.z+Math.sign(relative)*attach;
  const join=relative<0?approachNorth:approachSouth;
  for(const [side,sign] of [['west',-1],['east',1]]) {
    const offset=sign*Math.sqrt(radius**2-Math.min(Math.abs(relative),attach)**2);
    const x=center.x+offset;
    if(Math.abs(relative)<=attach) {
      section[side]={x,y:center.y,z};
      continue;
    }
    const start=formerArterialSection(join)[side];
    const slope=(formerArterialSection(join+1)[side].x-formerArterialSection(join-1)[side].x)/2;
    const t=(z-join)/(arcZ-join);
    section[side]={x:interpolateEdge(start.x,x,slope,-(arcZ-center.z)/offset,t,arcZ-join),
      y:start.y+(center.y-start.y)*smoothstep(t),z};
  }
  return section;
}

perumnasMedian.points=[medianAxis(medianNorth),medianAxis(medianSouth)];
perumnasMedian.length=measure(perumnasMedian.points);
rebuildLebakLane(perumnasOut,surveyWest,true,lebakJoinZ,(z,road,side)=>approachPoint(z,approachWidth(z,road.width),side));
rebuildLebakLane(perumnasBack,surveyEast,false,-329,(z,road,side)=>approachPoint(z,road.width,side));
rebuildCarriageways([lebakSouthbound],'east',arterialSection);
rebuildCarriageways([lebakNorthbound],'west',arterialSection);
boulevardExit.points=[...boulevardExit.points.slice(0,-1),{...lebakSouthbound.points[0]}];
boulevardExit.length=measure(boulevardExit.points);
const straightBranchFrom=roadPose(perumnasBack,perumnasBack.length);
const straightBranch=bezierRoad(straightBranchFrom,along(straightBranchFrom,19),along(branchTo,-17),branchTo,30);
perumnasBoulevardEntry.points=[...straightBranch,...perumnasBoulevardEntry.points.slice(branch.length)].map(p=>({...p}));
perumnasBoulevardEntry.length=measure(perumnasBoulevardEntry.points);
for(const road of [lebakSouthbound,perumnasOut,perumnasBoulevardEntry]) locations.get(road.from).point=road.points[0];
lebakThrough.points=[approachPoint(-338,perumnasBack.width,1),approachPoint(medianSouth,perumnasBack.width,1)];
lebakThrough.length=measure(lebakThrough.points);
for(const road of frontageRoads) {
  road.points=frontagePoints(road.id.slice('frontage-'.length),arterialSection);
  road.length=measure(road.points);
}
Object.assign(roselaSlow,slowLane('rosela-slow',perumnasOut,true,-483,-312,1.25));
Object.assign(shellSlow,slowLane('shell-slow',perumnasBack,false,-483,-330,1.25));
Object.assign(northAccess[0],forecourtAccess('shell-access',shellSlow,shellTarget,10,6.7));
Object.assign(northAccess[1],forecourtAccess('rosela-access',roselaSlow,hospitalEntrance,8,5.45));
export const beforeShellExitById=Object.fromEntries(drivingRoads.map(road=>[road.id,{...road}]));

function replaceRoadPoints(road,points) {
  road.points=points.map(p=>({...p}));
  road.length=measure(road.points);
  road.smoothHeading=true;
}

const axisYaw=Math.atan2(1,medianSlope);
const westSide=-(perumnasOut.width+perumnasMedianWidth)/2;
const eastSide=(perumnasBack.width+perumnasMedianWidth)/2;
const turnPoint=(across,south)=>({
  x:medianOrigin.x+across/medianScale+south*Math.cos(axisYaw),
  z:medianOrigin.z-medianSlope*across/medianScale+south*Math.sin(axisYaw),y:0,
});
const turnRun=16;
const turnRadius=10.7;
const turnMiddle=(westSide+eastSide)/2;
const flare=(side,edge)=>Array.from({length:25},(_,i)=>{
  const t=i/24,ease=t**3*(10+t*(-15+6*t));
  return turnPoint(side+(edge-side)*ease,-turnRun*t);
});
const westFlare=flare(westSide,turnMiddle-turnRadius);
const eastFlare=flare(eastSide,turnMiddle+turnRadius);
const turnSemicircle=(radius,run)=>Array.from({length:49},(_,i)=>{
  const angle=Math.PI*(1-i/48);
  return turnPoint(turnMiddle+radius*Math.cos(angle),-run-radius*Math.sin(angle));
});
const turnArc=turnSemicircle(turnRadius,turnRun);
const markingRadius=8.3;
const markingPoints=[
  turnPoint(turnMiddle-markingRadius,-4.5),
  ...turnSemicircle(markingRadius,turnRun+turnRadius-markingRadius),
  turnPoint(turnMiddle+markingRadius,-4.5),
];
export const perumnasTurnMarking={points:markingPoints,length:measure(markingPoints),smoothHeading:true};
replaceRoadPoints(perumnasOut,[...perumnasOut.points.filter(p=>p.z>-470),
  ...westFlare,...turnArc.slice(1,25)]);
replaceRoadPoints(perumnasBack,[...turnArc.slice(24),...eastFlare.slice().reverse().slice(1),
  ...perumnasBack.points.filter(p=>p.z>-469)]);
locations.get(perumnasBack.from).point=perumnasBack.points[0];

const turnApproaches=[
  [perumnasOut,projectOnRoad(perumnasOut,westFlare[0]).s,perumnasOut.length],
  [perumnasBack,0,projectOnRoad(perumnasBack,eastFlare[0]).s],
];
export const perumnasTurnPaving=turnApproaches.flatMap(([road,start,end])=>{
  const count=Math.ceil((end-start)/1.3);
  return Array.from({length:count+1},(_,i)=>{
    const p=roadPose(road,start+(end-start)*i/count,-road.width/2-.12);
    return [p.x,p.z];
  });
});

Object.assign(roselaSlow,slowLane('rosela-slow',perumnasOut,true,-473,-312,1.25));
Object.assign(shellSlow,slowLane('shell-slow',perumnasBack,false,-471,-330,1.25));
Object.assign(northAccess[0],forecourtAccess('shell-access',shellSlow,shellTarget,10,6.7));
Object.assign(northAccess[1],forecourtAccess('rosela-access',roselaSlow,hospitalEntrance,8,5.45));

function shellYardPoint(x,z,yaw=0) {
  const yard=perumnasNorth.forecourt;
  return {x:yard.x+x*Math.cos(yard.yaw)-z*Math.sin(yard.yaw),
    z:yard.z+x*Math.sin(yard.yaw)+z*Math.cos(yard.yaw),y:0,yaw:yard.yaw+yaw};
}

const shellApron=[[-23,-15.5],[-10.2,-15.5],[-13.7,-9.5],[-14.55,-7],[-14.55,13.6],[-23,13.6]]
  .map(([x,z])=>{const p=shellYardPoint(x,z);return [p.x,p.z];});
const shellExitStart=shellYardPoint(-20,10,Math.PI);
const shellExitJoin=projectOnRoad(shellSlow,shellExitStart).s+19;
const shellExitEnd=roadPose(shellSlow,shellExitJoin,-1.1);
const shellExitPoints=bezierRoad(shellExitStart,along(shellExitStart,12),along(shellExitEnd,-13),shellExitEnd,36);
const shellExit={id:'shell-exit',width:6.4,points:shellExitPoints,length:measure(shellExitPoints),
  oneWay:true,access:true,smoothHeading:true,deck:'concrete',district:'town'};
roads.push(shellExit);
drivingRoads.push(shellExit);

export const beforeRoundedJunctionsById=Object.fromEntries(drivingRoads.map(road=>[road.id,{...road}]));
Object.assign(roselaSlow,slowLane('rosela-slow',perumnasOut,true,-473,-312,1.25,true));
Object.assign(shellSlow,slowLane('shell-slow',perumnasBack,false,-471,-330,1.25,true));
Object.assign(northAccess[0],forecourtAccess('shell-access',shellSlow,shellTarget,13,6.7),{smoothHeading:true});
Object.assign(northAccess[1],forecourtAccess('rosela-access',roselaSlow,hospitalEntrance,11,5.45),{smoothHeading:true});
const newExitJoin=projectOnRoad(shellSlow,shellExitStart).s+19;
const newExitEnd=roadPose(shellSlow,newExitJoin,-1.1);
replaceRoadPoints(shellExit,bezierRoad(shellExitStart,along(shellExitStart,12),along(newExitEnd,-13),newExitEnd,36));

function roundDrivingJoin(before,after,inset,outset) {
  const s=before.length-inset,a=roadPose(before,s),b=roadPose(after,outset);
  const curve=bezierRoad(a,along(a,inset*.62),along(b,-Math.max(inset*.36,outset*.62)),b,32);
  const join=outset>0?16:32;
  replaceRoadPoints(before,[...before.points.filter(p=>p.s<s),...curve.slice(0,join+1)]);
  if(outset>0) replaceRoadPoints(after,[...curve.slice(join),...after.points.filter(p=>p.s>outset)]);
  locations.get(before.to).point=after.points[0];
}

for(const [index,inset,outset] of [[0,25,0],[6,16,16],[7,23,23],[9,17,17],[11,16,16],
  [12,15,15],[13,23,21],[14,14,14],[25,8,8]]) {
  roundDrivingJoin(loopRoads[index],loopRoads[(index+1)%loopRoads.length],inset,outset);
}

export const beforeWiderTurnsById=Object.fromEntries(drivingRoads.map(road=>[road.id,{...road}]));
Object.assign(novotelRoundabout,{radius:38.5,outerRadius:45.8,
  approachNorth:novotelZ-80,approachSouth:novotelZ+59});
widenedNovotel=true;
for(const [road,side] of [[lebakSouthbound,'east'],[loopRoads[2],'east'],[loopRoads[21],'west'],[lebakNorthbound,'west']]) {
  rebuildCarriageways([road],side,arterialSection,1.45);
  road.smoothHeading=true;
}
for(const road of frontageRoads) {
  replaceRoadPoints(road,frontagePoints(road.id.slice('frontage-'.length),arterialSection));
}

const wideBranchZ=-367;
const wideBranch=approachPoint(wideBranchZ,perumnasBack.width,1);
const out=roadPose(perumnasBoulevardEntry,62);
const wideBranchStart={...wideBranch,yaw:axisYaw};
replaceRoadPoints(perumnasBack,[...perumnasBack.points.filter(p=>p.z<wideBranchZ),wideBranchStart]);
replaceRoadPoints(perumnasBoulevardEntry,[
  ...bezierRoad(wideBranchStart,along(wideBranchStart,29),along(out,-16),out,40),
  ...perumnasBoulevardEntry.points.filter(p=>p.s>62),
]);
const wideReturnZ=-305;
const returnLineAt=z=>approachPoint(z,approachWidth(z,perumnasBack.width),1);
const wideReturnEnd=returnLineAt(wideReturnZ);
const returnBefore=returnLineAt(wideReturnZ-.5),returnAfter=returnLineAt(wideReturnZ+.5);
const returnYaw=Math.atan2(returnAfter.z-returnBefore.z,returnAfter.x-returnBefore.x);
const wideReturnStart=roadPose(boulevardExit,boulevardExit.length-52);
replaceRoadPoints(boulevardExit,[
  ...boulevardExit.points.filter(p=>p.s<boulevardExit.length-52),
  ...bezierRoad(wideReturnStart,along(wideReturnStart,16),along({...wideReturnEnd,yaw:returnYaw},-22),wideReturnEnd,36),
]);
replaceRoadPoints(lebakSouthbound,[wideReturnEnd,...lebakSouthbound.points.filter(p=>p.z>wideReturnEnd.z)]);
replaceRoadPoints(lebakThrough,[
  approachPoint(wideBranchZ-7,perumnasBack.width,1),
  ...Array.from({length:9},(_,i)=>returnLineAt(medianSouth+i)),
]);
for(const road of [lebakSouthbound,perumnasBoulevardEntry]) locations.get(road.from).point=road.points[0];
for(const road of [loopRoads[2],loopRoads[22]]) locations.get(road.from).point=road.points[0];

const slowTurnStart=roadPose(shellSlow,projectOnRoad(shellSlow,approachPoint(-377,perumnasBack.width,1)).s,-.45);
const slowTurnEnd=roadPose(perumnasBoulevardEntry,51,-1.55);
const slowTurnPoints=bezierRoad(slowTurnStart,along(slowTurnStart,19),along(slowTurnEnd,-17),slowTurnEnd,36);
const slowTurn={id:'lebak-slow-turn',points:slowTurnPoints,length:measure(slowTurnPoints),
  width:7.6,access:true,oneWay:true,smoothHeading:true,worldPaving:true,district:'town'};
roads.push(slowTurn);
drivingRoads.push(slowTurn);

const drivingBounds=drivingRoads.map(road=>({
  road,halfWidth:(road.arterial?road.width+8.2:Math.max(road.apron??0,road.width+junctionTurnExtra(road,road.id==='loop-1'?road.length:0)))/2,
  minX:Math.min(...road.points.map(p=>p.x)),maxX:Math.max(...road.points.map(p=>p.x)),
  minZ:Math.min(...road.points.map(p=>p.z)),maxZ:Math.max(...road.points.map(p=>p.z)),
}));

export const sundaneseGate={z:novotelZ-87};

export function arterialPlanting(z) {
  const {west,east,xScale}=arterialSection(z);
  const y=(west.y+east.y)*.5;
  const x=(west.x+east.x)*.5;
  const half=arterialMedianWidth*xScale*.5;
  const workDivider=z>=bdamiWorks.opening-2 && z<=bdamiWorks.closing+2;
  const center=medianAxis(z);
  const northHalf=medianWidthAt(z)*medianScale/2;
  const strips=[z>=medianNorth && z<=novotelRoundabout.approachNorth?{west:center.x-northHalf,east:center.x+northHalf,y:0}:
    z>novotelRoundabout.approachSouth && !workDivider?{west:x-half,east:x+half,y}:null];
  const gap=frontageOffset(z)-frontageWidth/2-arterialWidth/2;
  if(z>=frontageStart && z<=frontageEnd && gap>.40){
    const left=west.x-arterialWidth/2*xScale;
    const right=east.x+arterialWidth/2*xScale;
    strips.push({west:left-gap*xScale,east:left,y:west.y},{west:right,east:right+gap*xScale,y:east.y});
  }
  return strips;
}

function serviceStrip(main,slow,side) {
  const east=side>0;
  const mainLine=east?main.points:main.points.slice().reverse();
  const slowLine=east?slow.points:slow.points.slice().reverse();
  const edgeAt=(line,z,offset)=>{
    const p=pointAtZ(line,z);
    const slope=(pointAtZ(line,z+1).x-pointAtZ(line,z-1).x)/2;
    return p.x+offset*Math.hypot(1,slope);
  };
  return z=>{
    if(z<=slowLine[0].z || z>=slowLine.at(-1).z) return null;
    const inside=edgeAt(mainLine,z,side*main.width/2);
    const outside=edgeAt(slowLine,z,-side*slow.width/2);
    if(side*(outside-inside)<.33) return null;
    return {west:east?inside:outside,east:east?outside:inside,y:0};
  };
}

function dividerRuns(start,end,sectionAt,service=false) {
  const count=Math.ceil((end-start)/2);
  const runs=[];
  let sections=[];
  for(let i=0;i<=count;i++) {
    const z=start+(end-start)*i/count;
    const section=sectionAt(z);
    if(section) sections.push({...section,z});
    if(!section || i===count) {
      if(sections.length>1) runs.push({sections,service});
      sections=[];
    }
  }
  return runs;
}

function roundDividerEnds({sections,service}) {
  const start=sections[0].z,end=sections.at(-1).z;
  const extent=Math.min((end-start)*.24,service?1.25:1.55);
  const samples=new Set(sections.map(p=>p.z));
  for(let i=1;i<7;i++) {
    const inset=extent*i/7;
    samples.add(start+inset);
    samples.add(end-inset);
  }
  const rounded=[...samples].sort((a,b)=>a-b).map(z=>{
    const segment=Math.max(1,sections.findIndex(p=>p.z>=z));
    const a=sections[segment-1],b=sections[segment],t=(z-a.z)/(b.z-a.z);
    const west=a.west+(b.west-a.west)*t,east=a.east+(b.east-a.east)*t;
    const nose=Math.max(0,1-Math.min(z-start,end-z)/extent);
    const half=(east-west)/2*Math.sqrt(1-nose*nose);
    const x=(west+east)/2;
    return {west:x-half,east:x+half,y:a.y+(b.y-a.y)*t,z};
  });
  return {sections:rounded,service};
}

export const plantedDividers=[
  ...dividerRuns(medianNorth,novotelRoundabout.approachNorth,z=>arterialPlanting(z)[0]),
  ...dividerRuns(novotelRoundabout.approachSouth,arterialRange.end-11,z=>arterialPlanting(z)[0]),
  ...[1,2].flatMap(index=>dividerRuns(frontageStart,frontageEnd,z=>arterialPlanting(z)[index],true)),
  ...dividerRuns(-478,-312,serviceStrip(perumnasOut,roselaSlow,-1),true),
  ...dividerRuns(-478,slowTurnStart.z-3,serviceStrip(perumnasBack,shellSlow,1),true),
].map(roundDividerEnds);

const middleX=section=>(section.west+section.east)/2;
const dividerSegments=plantedDividers.flatMap(({sections})=>sections.slice(1).map((b,i)=>{
  const a=sections[i],dx=middleX(b)-middleX(a),dz=b.z-a.z;
  const length=Math.hypot(dx,dz);
  const width=(b.east-b.west+a.east-a.west)*dz/length/2;
  const [body]=vehicleBodies({x:(middleX(a)+middleX(b))/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2,
    yaw:Math.atan2(dz,dx)},{front:length/2,rear:length/2,width});
  return {a,b,body};
}));

const dividerGrid=new Map();
for(const {body} of dividerSegments) {
  const key=Math.floor(body.z/16);
  if(!dividerGrid.has(key)) dividerGrid.set(key,[]);
  dividerGrid.get(key).push(body);
}
export function nearbyDividerBodies(point) {
  const bodies=[];
  for(let key=Math.floor((point.z-10)/16);key<=Math.floor((point.z+10)/16);key++) {
    for(const body of dividerGrid.get(key)??[]) {
      if(Math.abs(body.z-point.z)<10 && Math.abs(body.x-point.x)<10) bodies.push(body);
    }
  }
  return bodies;
}

function onPlantedDivider(point) {
  for(const {sections} of plantedDividers) {
    if(point.z<sections[0].z || point.z>sections.at(-1).z) continue;
    let lo=0,hi=sections.length-1;
    while(hi-lo>1) {
      const mid=(lo+hi)>>1;
      if(sections[mid].z<point.z) lo=mid;
      else hi=mid;
    }
    const a=sections[lo],b=sections[hi];
    if(Number.isFinite(point.y) && Math.abs(point.y-(a.y+b.y)/2)>1.2) continue;
    const t=(point.z-a.z)/(b.z-a.z);
    if(point.x>=a.west+(b.west-a.west)*t && point.x<=a.east+(b.east-a.east)*t) return true;
  }
  return false;
}

export function inArterialReserve(p,margin=0) {
  if(atNovotelRoundabout(p,margin)) return true;
  if(p.z<arterialStart-margin || p.z>arterialEnd+margin) return false;
  const {west,east,xScale}=arterialSection(Math.max(arterialStart,Math.min(arterialEnd,p.z)));
  const pad=((arterialWidth+novotelApproachExtraWidth(p.z))/2+arterialFrontageClearance(p.z)+margin)*xScale;
  return p.x>=west.x-pad && p.x<=east.x+pad;
}

export function outsideArterial(p,clearance) {
  if(!inArterialReserve(p,clearance)) return p;
  if(atNovotelRoundabout(p,clearance)){
    const {center,radius}=novotelRoundabout;
    const dx=p.x-center.x,dz=p.z-center.z;
    const facing=Math.atan2(dz,dx);
    const distance=radius+arterialWidth/2+clearance+.3;
    return {...p,x:center.x+Math.cos(facing)*distance,z:center.z+Math.sin(facing)*distance};
  }
  const {west,east,xScale}=arterialSection(p.z);
  const pad=((arterialWidth+novotelApproachExtraWidth(p.z))/2+arterialFrontageClearance(p.z)+clearance+.3)*xScale;
  return {...p,x:p.x<(west.x+east.x)/2?west.x-pad:east.x+pad};
}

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
export const network=[...drivingRoads,...roads.filter(road=>road.closed)];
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
  const pointAt=distance=>{
    const [a,b]=interval(road.points,distance);
    return mix(a,b,(distance-a.s)/(b.s-a.s));
  };
  const p=pointAt(station);
  const back=Math.max(0,station-2),ahead=Math.min(road.length,station+2);
  const prev=road.smoothHeading?pointAt(back):interval(road.points,back)[0];
  const next=road.smoothHeading?pointAt(ahead):interval(road.points,ahead)[1];
  const yaw = Math.atan2(next.z-prev.z,next.x-prev.x);
  const extension = s - station;
  return { x: p.x - Math.sin(yaw)*lateral + Math.cos(yaw)*extension,
    z: p.z + Math.cos(yaw)*lateral + Math.sin(yaw)*extension, y: p.y, yaw };
}

export function bdamiApproach(z,southbound=true) {
  const section=arterialSection(z);
  const northRoad=southbound?roadById['loop-3']:roadById['loop-22'];
  const southRoad=southbound?roadById['loop-4']:roadById['loop-21'];
  const marker=southbound?northRoad.points.at(-1):northRoad.points[0];
  const road=z<marker.z?northRoad:southRoad;
  return projectOnRoad(road,southbound?section.east:section.west);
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
  if(road.id==='loop-2' || road.id==='loop-23' || road.id==='loop-24') {
    const z=roadPose(road,station).z;
    const extra=novotelApproachExtraWidth(z);
    const base=road.id==='loop-2'?perumnasBack.width:perumnasOut.width;
    return approachWidth(z,base)+extra;
  }
  if (road.arterial) return road.width+novotelApproachExtraWidth(roadPose(road,station).z);
  const blend=road.apron?Math.max(0,1-station/30):0;
  return road.width+((road.apron??road.width)-road.width)*blend+junctionTurnExtra(road,station);
}

function junctionTurnExtra(road,station) {
  if(road.id==='loop-26') return 4.6*smootherstep(1-station/48);
  if(road.id==='loop-1') return 3.8*smootherstep(1-(road.length-station)/45);
  return 0;
}

const [surveyBoulevardWest,boulevardEast]=positions([[719,0],[782,0]].map(photoPixel)).map(p=>p.x);
const formerBoulevardWest=Math.max(surveyBoulevardWest,originalBoulevardStart+.1);
const junctionFront=positions([photoPixel([705,127])])[0];
const boulevardWest=formerBoulevardWest+(junctionFront.x-formerBoulevardWest)*.30;
export const perumnasBoulevard={ west:boulevardWest,east:boulevardEast,landscapeWest:formerBoulevardWest };

function roadAtEast(road,x) {
  const i=road.points.findIndex((p,index)=>index>0 &&
    x>=Math.min(p.x,road.points[index-1].x) && x<=Math.max(p.x,road.points[index-1].x));
  const a=road.points[i-1], b=road.points[i];
  const amount=(x-a.x)/(b.x-a.x);
  return roadPose(road,a.s+(b.s-a.s)*amount);
}

export function boulevardSection(x) {
  const north=roadAtEast(roadById['loop-26'],x);
  const south=roadAtEast(roadById['loop-1'],x);
  const edge=(road,p)=>(road.width/2+.21)/Math.abs(Math.cos(p.yaw));
  const parkNorth=north.z+edge(roadById['loop-26'],north);
  const parkSouth=south.z-edge(roadById['loop-1'],south);
  const endDistance=Math.min((x-boulevardWest)/4.2,(boulevardEast-x)/5.3);
  const t=Math.max(0,Math.min(1,endDistance));
  const taper=Math.sqrt(t*(2-t));
  const middle=(parkNorth+parkSouth)/2;
  return { x,north:north.z,south:south.z,parkNorth:middle+(parkNorth-middle)*taper,
    parkSouth:middle+(parkSouth-middle)*taper };
}

export function atPerumnasBoulevard(p,padding=0) {
  if (p.x<boulevardWest-padding || p.x>boulevardEast+padding) return false;
  const section=boulevardSection(Math.min(boulevardEast,Math.max(boulevardWest,p.x)));
  return p.z>=section.north-22-padding && p.z<=section.south+22+padding;
}

export function boulevardStations(road) {
  return [boulevardWest,boulevardEast].map(x=>projectOnRoad(road,roadAtEast(road,x)).s).sort((a,b)=>a-b);
}

const towerSection=boulevardSection(formerBoulevardWest+11);
export const perumnasTower={x:towerSection.x,y:.16,z:towerSection.parkSouth-2.7,yaw:-1.09};

const lebakJunctionCenter=junctionFront;
const lebakPavilion={x:lebakJunctionCenter.x-54,z:lebakJunctionCenter.z+1,yaw:-1.37};
function lebakGatePoint(along,across) {
  const {x,z,yaw}=lebakPavilion;
  return [x+along*Math.cos(yaw)-across*Math.sin(yaw),z+along*Math.sin(yaw)+across*Math.cos(yaw)];
}
export const perumnasJunction = {
  center:lebakJunctionCenter,
  outline:roundedCorners([[144,-336],[162,-341],[172.36,-341],[172.36,-303],[143,-309],[136,-313]],4),
  slowLaneApron:roundedCorners([[146,-342],[156,-342],[155,-337],[146,-335],[143.5,-336.5]],1.6),
  crossing:roundedCorners([lebakGatePoint(-18.1,10),lebakGatePoint(-9.15,10),lebakGatePoint(-9.15,26),
    [124,-314],[146,-326],[156,-324],[156,-311],[135,-307],[120,-303],lebakGatePoint(-18.1,26)],2.6),
  pavilion:lebakPavilion,
  kiosk:{x:lebakJunctionCenter.x+13,z:lebakJunctionCenter.z+35,yaw:-1.13},
};

function roundedCorners(outline,maxInset) {
  const count=outline.length;
  return outline.flatMap(([x,z],i)=>{
    const toward=([tx,tz])=>{
      const ratio=Math.min(.25,maxInset/Math.hypot(tx-x,tz-z));
      return [x+(tx-x)*ratio,z+(tz-z)*ratio];
    };
    const [ax,az]=toward(outline[(i+count-1)%count]),[bx,bz]=toward(outline[(i+1)%count]);
    return Array.from({length:7},(_,j)=>{
      const t=j/6,u=1-t;
      return [u*u*ax+2*u*t*x+t*t*bx,u*u*az+2*u*t*z+t*t*bz];
    });
  });
}

export function atPerumnasJunction(point,radius) {
  const {center}=perumnasJunction;
  return Math.hypot(point.x-center.x,point.z-center.z)<radius;
}

function inPaving(x,z,outline,margin) {
  let inside=false, edgeDistance=Infinity;
  for (let i=0,j=outline.length-1;i<outline.length;j=i++) {
    const [a,b]=outline[j], [c,d]=outline[i];
    if ((b>z)!==(d>z) && x < a+(c-a)*(z-b)/(d-b)) inside=!inside;
    const dx=c-a,dz=d-b;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
    edgeDistance=Math.min(edgeDistance,Math.hypot(x-a-t*dx,z-b-t*dz));
  }
  return (inside?edgeDistance:-edgeDistance)+margin>=0;
}

function onPerumnasApron(point, margin) {
  if (!atPerumnasRoundabout(point,80)) return false;
  const {center,rx,rz,apron}=perumnasRoundabout;
  const x=point.x-center.x, z=point.z-center.z;
  if (Math.hypot(x/(rx+Math.max(0,-margin)),z/(rz+Math.max(0,-margin)))<1) return false;
  return inPaving(x,z,apron,margin);
}

export function drivableSurface(point, extra = 0) {
  if(onPlantedDivider(point)) return null;
  const {center,islandRadius}=novotelRoundabout;
  const ringDistance=Math.hypot(point.x-center.x,point.z-center.z);
  if(ringDistance<islandRadius+Math.max(0,-extra) && Math.abs(point.y??0)<3.1) return null;
  if(point.x>=boulevardWest && point.x<=boulevardEast && point.z>-363 && point.z<-242 &&
    Math.abs(point.y??0)<1.2) {
    const {parkNorth,parkSouth}=boulevardSection(point.x);
    if(point.z>=parkNorth && point.z<=parkSouth) return null;
  }
  let best = null;
  for(const {road,halfWidth,minX,maxX,minZ,maxZ} of drivingBounds) {
    const pad=halfWidth+extra;
    if(point.x<minX-pad || point.x>maxX+pad || point.z<minZ-pad || point.z>maxZ+pad) continue;
    if(road.frontage && best?.road.arterial && frontageOffset(point.z)<=arterialWidth/2) continue;
    const nearest = projectOnRoad(road, point);
    if (nearest.distance > roadWidth(road,nearest.s)/2 + extra) continue;
    const dy = Number.isFinite(point.y) ? Math.abs(point.y-nearest.y) : 0;
    if (dy > 3.1) continue;
    const score = nearest.distance + dy*2.4;
    if (!best || score < best.score) best = { ...nearest, score };
  }
  if (best || Math.abs(point.y??0)>3.1) return best;
  const junction=atPerumnasJunction(point,76) &&
    (inPaving(point.x,point.z,perumnasJunction.outline,extra) ||
      inPaving(point.x,point.z,perumnasJunction.slowLaneApron,extra) ||
      inPaving(point.x,point.z,perumnasJunction.crossing,extra));
  const ring=ringDistance<novotelRoundabout.outerRadius+extra;
  const nearShell=point.z>-511 && point.z<-422 && point.x>157 && point.x<245;
  const forecourt=nearShell && (inPaving(point.x,point.z,perumnasTurnPaving,extra) ||
    inPaving(point.x,point.z,shellApron,extra));
  if (!junction && !ring && !forecourt && !onPerumnasApron(point,extra)) return null;
  const nearest=closestLoop(point);
  return {...nearest,y:ring?center.y:0,score:nearest.distance};
}

export function roadsideFootprintClear({x,z,yaw=0,width,depth},margin=.5) {
  const cos=Math.cos(yaw),sin=Math.sin(yaw);
  const columns=Math.ceil(width/2),rows=Math.ceil(depth/2);
  for(let i=0;i<=columns;i++) for(let j=0;j<=rows;j++) {
    const a=width*(i/columns-.5),b=depth*(j/rows-.5);
    if(drivableSurface({x:x+a*cos-b*sin,z:z+a*sin+b*cos},margin)) return false;
  }
  return true;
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

const shellApproach=roadPose(shellSlow,projectOnRoad(shellSlow,roadPose(southSurvey,42)).s,-.6);
const shellCamera={...shellApproach,y:shellApproach.y+2.08,yaw:1.05,lift:.92};
const shellExitView=roadPose(shellExit,4);
const shellExitCamera={...shellExitView,y:shellExitView.y+2.1,lift:.2};
const lebakSariCamera={x:lebakJunctionCenter.x-12,z:lebakJunctionCenter.z+20,y:1.72,yaw:-2.68,lift:2.45};
const roselaApproach=roadPose(perumnasOut,26,-.62);
const roselaCamera={...roselaApproach,y:roselaApproach.y+1.78,yaw:-1.61,lift:1.45};

export const panoramaPoints=annotatedLoop.map((mark,index)=>{
  const road=loopRoads[index];
  const before=loopRoads[(index+loopRoads.length-1)%loopRoads.length];
  const point=road.points[0];
  const rawLabel=positions([photoPixel(mark.label)])[0];
  const edge=roadPose(road,0);
  const approach=roadPose(before,before.length);
  const heading=edge.yaw+wrapAngle(approach.yaw-edge.yaw)*.5;
  const side=(rawLabel.z-point.z)*Math.cos(heading)-(rawLabel.x-point.x)*Math.sin(heading)<0?-1:1;
  const offset=side*(road.arterial?1.9:road.width*.5+.85);
  const camera = {
    x:point.x-Math.sin(heading)*offset,y:point.y+1.72,z:point.z+Math.cos(heading)*offset,
    yaw:heading-side*(road.arterial?.045:.29),
  };
  if (mark.no===1) Object.assign(camera,positions([photoPixel([800,137.5,1.72])])[0],{yaw:-.20,lift:2.8});
  if (mark.no===2) Object.assign(camera,positions([photoPixel([766,143.4,1.72])])[0],{yaw:-2.965,lift:-.72});
  const result={no:mark.no,area:mark.area,road:road.id,side,point,label:rawLabel,camera};
  if (mark.no===2) {
    const approach=boulevardSection(perumnasTower.x+10.7);
    const gateStation=projectOnRoad(road,arterialSection(sundaneseGate.z).east).s;
    result.views = [
      {name:'Taman',camera},
      {name:'Menara',camera:{x:approach.x,y:1.72,z:approach.south-1.8,yaw:-2.83,lift:3.6}},
      {name:'Pertigaan',camera:{...positions([photoPixel([722,133.1,1.72])])[0],yaw:3.073,lift:5.2}},
      {name:'Lebak Sari',camera:lebakSariCamera},
      {name:'Arteri',camera:{...roadPose(road,91,-2.05),y:1.82,lift:2.7}},
      {name:'Gapura',camera:{...roadPose(road,gateStation-24,-1.9),y:1.82,lift:2.6}},
      {name:'SPBU Shell',camera:shellCamera},
    ];
  }
  if (mark.no===3) {
    const approach=roadById['loop-2'];
    const near=arterialSection(novotelRoundabout.center.z-52).east;
    const overview=roadPose(approach,projectOnRoad(approach,near).s,-1.9);
    const close=roadPose(road,12,-4.4);
    Object.assign(camera,{...overview,y:point.y+1.72,yaw:2.51,lift:6.3});
    result.views=[
      {name:'Novotel',camera},
      {name:'Monumen',camera:{...close,y:close.y+1.92,
        yaw:Math.atan2(novotelRoundabout.center.z-close.z,novotelRoundabout.center.x-close.x)-.08,lift:8.6}},
    ];
  }
  if (mark.no===4) {
    const south=bdamiApproach(-44),north=bdamiApproach(34,false);
    const out=roadPose(south.road,south.s,2.77);
    const back=roadPose(north.road,north.s,-2.64);
    result.views=[
      {name:'Ke KIIC',camera:{...out,y:out.y+1.64,lift:.12}},
      {name:'Ke Novotel',camera:{...back,y:back.y+1.60,yaw:back.yaw+.12,lift:.88}},
    ];
  }
  if (mark.no===24) result.views=[{name:'RS Rosela',camera:roselaCamera}];
  if (mark.no===25) {
    const entry=roadPose(before,before.length-37,-1.4);
    result.views=[{name:'Putar balik',camera:{...entry,y:entry.y+3.65,yaw:entry.yaw-.21,lift:-2.7}},
      {name:'SPBU Shell',camera:shellCamera},{name:'Keluar Shell',camera:shellExitCamera}];
  }
  if (mark.no===26) {
    const exit=roadPose(road,12,1.9);
    result.views=[{name:'SPBU Shell',camera:shellCamera},
      {name:'Ke Perumnas',camera:{...exit,y:exit.y+1.74,lift:.16}}];
  }
  return result;
});

export function closestLoop(point) {
  return loopRoads.map(road=>projectOnRoad(road,point)).reduce((a,b)=>a.distance<=b.distance?a:b);
}
