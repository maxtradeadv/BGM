import { animateVehicle, disposeVehicle } from './road-vehicles.js';
import * as T from 'three';
import { clock, fleet, initialTraffic, mission, nearbyTrafficBodies, point, roadLayout, stepTraffic, trailerAngle, upgradeSession } from './mission.js';
import { barrierMesh, createBarrierLayer, createScene, vehicle } from './scene.js';
import { freeRoad, guideContact, localPoint, dropPath, pushTarget } from './cone-operations.js';
import { drivableSurface, nearbyDividerBodies, panoramaPoints, roadById, roadPose } from './corridor.js';
import { createMinimap } from './minimap.js';
import { createPost } from './atmosphere.js';
import { skyAt } from './weather.js';
import { mixVehicleAngle, mixVehiclePose, vehicleBodies, vehicleMotionFraction, vehiclesOverlap } from './vehicle-collision.js';
import './style.css';

const get = id => document.getElementById(id);
const world = get('world');
const corridor = createScene();
const { scene } = corridor;
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.35));
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
world.append(renderer.domElement);
const camera = new T.PerspectiveCamera(53, 1, .15, 750);
camera.layers.enable(1);
camera.layers.enable(2);
const render = createPost(renderer, scene, camera);
const target = new T.Vector3();
const cameraGoal = new T.Vector3();
const look = new T.Vector3();
const sunFocus = new T.Vector3();
let snapCamera=true;
let selectedPanorama=null;
let panoramaView=null;
let panoramaYaw=0;
let panoramaPitch=0;
function worldPosition(vector, p, lift = 0) {
  vector.set(p.x, (p.y ?? 0)+lift, p.z);
}
function resize() {
  renderer.setSize(world.clientWidth, world.clientHeight);
  camera.aspect = world.clientWidth / world.clientHeight;
  camera.updateProjectionMatrix();
  render.resize(world.clientWidth, world.clientHeight);
}
addEventListener('resize', resize);
resize();

const saveKey = 'bgm-kiic-v1';
function readSave() {
  try {
    const saved = JSON.parse(localStorage.getItem(saveKey));
    if ([1,2,3].includes(saved?.version) && saved.mission === mission.id &&
        Object.hasOwn(fleet, saved.model) && saved.live && saved.reference &&
        saved.driver && Array.isArray(saved.cones)) return upgradeSession(saved);
  } catch {
    return null;
  }
  return null;
}

function newSession(model) {
  return { version: 3, roadLayout, mission: mission.id, model, driver: { ...previewPose, speed: 0 },
    live: initialTraffic(true), reference: initialTraffic(true), cones: [], view: 'chase',
    weatherSeed: Math.floor(Math.random() * 0x100000000) };
}

const approach=roadById['loop-26'];
const previewPose=roadPose(approach,approach.length-148,1.6);
let session = newSession('truck');
let running = false;
let player;
let mode = 'drive';
let orbitYaw = 0;
let orbitPitch = 0;
let dragPosition = null;
let job = null;
let previewTime = 0;
let previewTraffic = initialTraffic();
let accumulator = 0;
const cars = new Map();
const previousTraffic = new Map();
let previousDriver = previewPose;
let blockedDirection = 0;
const coneLayer = createBarrierLayer(scene);
const keys = new Set();
const touchAxes = { accelerator: 0, steering: 0 };
let touchBrake = false;
const movingCone = barrierMesh();
const guideMarker = new T.Mesh(new T.RingGeometry(.32, .43, 24),
  new T.MeshBasicMaterial({ color: 0xf0c76a, side: T.DoubleSide, depthWrite: false }));
guideMarker.rotation.x = -Math.PI / 2;
scene.add(movingCone, guideMarker);
let messageUntil = 0;

function buildPlayer() {
  if(player) {
    scene.remove(player);
    disposeVehicle(player);
  }
  player = vehicle(session.model === 'truck' ? 'truck' : 'car', 0xd9ac39, true);
  setVehicleShadows(player);
  scene.add(player);
}
function renderCones() {
  coneLayer.update(session.cones, job?.cone);
}

function status(text) {
  get('status').textContent = text;
  messageUntil = performance.now() + 4200;
}

const instructions = {
  drive: 'Nyetir bebas.',
  place: 'Maju pelan. Pembatas turun otomatis.',
  move: 'Sentuh pembatas dengan guide depan kanan.',
  take: 'Mundur sejajar deretan pembatas.',
};

function setMode(value) {
  mode = value;
  document.querySelectorAll('[data-mode]').forEach(button => {
    button.setAttribute('aria-pressed', button.dataset.mode === mode);
  });
  const tools = get('tools');
  const active = document.querySelector(`[data-mode="${mode}"]`);
  tools.replaceChildren(active.querySelector('svg').cloneNode(true));
  tools.dataset.activeMode = mode;
  tools.title = `${active.title} · Klik untuk kontrol`;
  status(instructions[mode]);
}

function openTools(open) {
  get('toolbox').hidden = !open;
  get('tools').setAttribute('aria-expanded', open);
}

function setCamera() {
  if (selectedPanorama) selectPanorama(null);
  session.view = session.view === 'map' ? 'chase' : 'map';
  if (session.view === 'map' && document.pointerLockElement) document.exitPointerLock();
  snapCamera = true;
  updateCameraButton();
}

function updateCameraButton() {
  const label = session.view === 'map' ? 'V · Kamera sopir' : 'V · Kamera peta';
  get('camera').title = label;
  get('camera').setAttribute('aria-label', label);
}

function start(saved) {
  session = saved;
  previousDriver = {...session.driver};
  running = true;
  job = null;
  clearDriveInput();
  get('menu').hidden = true;
  get('hud').hidden = false;
  buildPlayer();
  session.weatherSeed ??= 42891;
  snapCamera = true;
  updateCameraButton();
  clearTraffic();
  renderCones();
  orbitYaw = orbitPitch = 0;
  openTools(false);
  setMode('drive');
  selectPanorama(null);
  openMap(false);
  updateHud();
}

get('resume').hidden = !readSave();
get('start').onclick = () => {
  get('entry').hidden = true;
  get('garage').hidden = false;
  get('garage').querySelector('button').focus();
};
get('resume').onclick = () => {
  const saved = readSave();
  if (saved) start(saved);
};
document.querySelectorAll('[data-vehicle]').forEach(button => {
  button.onclick = () => start(newSession(button.dataset.vehicle));
});
document.querySelectorAll('[data-mode]').forEach(button => {
  button.onclick = () => setMode(button.dataset.mode);
});
get('camera').onclick = setCamera;
get('tools').onclick = () => openTools(get('toolbox').hidden);
renderer.domElement.addEventListener('pointerdown', event => {
  if (!running || dragPosition || event.button!==0) return;
  if (selectedPanorama) {
    renderer.domElement.setPointerCapture(event.pointerId);
    dragPosition = {id:event.pointerId,x:event.clientX,y:event.clientY};
    world.classList.add('is-dragging');
    return;
  }
  if (session.view!=='chase') return;
  openTools(false);
  if (event.pointerType === 'mouse' && renderer.domElement.requestPointerLock) {
    try {
      renderer.domElement.requestPointerLock()?.catch(() => {});
    } catch {
      // Drag still works when pointer lock is unavailable.
    }
  } else renderer.domElement.setPointerCapture(event.pointerId);
  dragPosition = {id:event.pointerId,x:event.clientX,y:event.clientY};
});
function clearLookDrag(event) {
  if(event && event.pointerId!==dragPosition?.id) return;
  const id=dragPosition?.id;
  dragPosition=null;
  world.classList.remove('is-dragging');
  if(id!=null && renderer.domElement.hasPointerCapture(id)) renderer.domElement.releasePointerCapture(id);
}
addEventListener('pointerup',clearLookDrag);
addEventListener('pointercancel',clearLookDrag);
renderer.domElement.addEventListener('lostpointercapture',clearLookDrag);
function turnPanorama(yaw,pitch) {
  panoramaYaw += yaw;
  panoramaPitch = T.MathUtils.clamp(panoramaPitch+pitch,-1.45,1.45);
  snapCamera=true;
}
addEventListener('pointermove', event => {
  if (!running) return;
  const dragging=event.pointerId===dragPosition?.id;
  if (selectedPanorama) {
    if (!dragging) return;
    turnPanorama((dragPosition.x-event.clientX)*.006,(event.clientY-dragPosition.y)*.005);
    dragPosition={id:event.pointerId,x:event.clientX,y:event.clientY};
    return;
  }
  const locked = document.pointerLockElement === renderer.domElement;
  if (session.view!=='chase' || (!locked && !dragging)) return;
  const dx = locked ? event.movementX : event.clientX - dragPosition.x;
  const dy = locked ? event.movementY : event.clientY - dragPosition.y;
  dragPosition = {id:event.pointerId,x:event.clientX,y:event.clientY};
  orbitYaw += dx * .003;
  orbitPitch = T.MathUtils.clamp(orbitPitch + dy * .0025, -.27, .75);
});
get('save').onclick = () => {
  if (job) finishJob();
  try {
    localStorage.setItem(saveKey, JSON.stringify(session));
    running = false;
    selectPanorama(null);
    if (document.pointerLockElement) document.exitPointerLock();
    snapCamera = true;
    clearTraffic();
    job = null;
    get('hud').hidden = true;
    get('menu').hidden = false;
    get('entry').hidden = false;
    get('garage').hidden = true;
    get('resume').hidden = false;
    get('resume').focus();
  } catch {
    status('Sesi gagal disimpan. Periksa penyimpanan browser.');
  }
};

const shortcuts = { '0': 'drive', '1': 'place', '2': 'move', '3': 'take' };
const driving = ['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright', ' '];
const lookKeys={arrowleft:[-.12,0],arrowright:[.12,0],arrowup:[0,.11],arrowdown:[0,-.11]};
addEventListener('keydown', event => {
  if (!running) return;
  const key = event.key.toLowerCase();
  if (selectedPanorama && Object.hasOwn(lookKeys,key)) {
    event.preventDefault();
    turnPanorama(...lookKeys[key]);
  }
  if (!selectedPanorama && driving.includes(key) && !(key === ' ' && event.target instanceof HTMLButtonElement)) {
    event.preventDefault();
    keys.add(key);
    if (event.target instanceof HTMLButtonElement) event.target.blur();
  }
  if (!selectedPanorama && !event.repeat && shortcuts[key]) setMode(shortcuts[key]);
  if (!event.repeat && key === 'v') setCamera();
  if (!event.repeat && key === 'm') openMap(get('map-legend').hidden);
  if (!event.repeat && key === 'escape') {
    if(selectedPanorama) exitPanorama();
    openTools(false);
    openMap(false);
  }
});
addEventListener('keyup',event=>{
  keys.delete(event.key.toLowerCase());
  releaseImpactBrake();
});
function captureControl(control, change) {
  let pointer = null;
  function release() {
    if (pointer === null) return;
    const id = pointer;
    pointer = null;
    control.classList.remove('is-held');
    if (control.hasPointerCapture(id)) control.releasePointerCapture(id);
    change(null);
  }
  control.addEventListener('pointerdown', event => {
    if (!running || selectedPanorama || pointer !== null || event.button !== 0) return;
    event.preventDefault();
    pointer = event.pointerId;
    control.setPointerCapture(pointer);
    control.classList.add('is-held');
    change(event);
  });
  control.addEventListener('pointermove', event => {
    if (event.pointerId === pointer) change(event);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    control.addEventListener(type, event => {
      if (event.pointerId === pointer) release();
    });
  }
  return release;
}

const stick = get('drive-stick');
const stickKnob = stick.querySelector('.stick-knob');
function stickAxis(value) {
  const deadZone = .12;
  const travel = Math.max(0, (Math.abs(value) - deadZone) / (1 - deadZone));
  return Math.sign(value) * travel * (.72 + .28 * travel);
}
const resetStick = captureControl(stick, event => {
  let x = 0, y = 0, radius = 0;
  if (event) {
    const bounds = stick.getBoundingClientRect();
    radius = (bounds.width - stickKnob.offsetWidth) / 2 - 3;
    const dx = event.clientX - bounds.left - bounds.width / 2;
    const dy = event.clientY - bounds.top - bounds.height / 2;
    const range = Math.max(radius, Math.hypot(dx, dy));
    x = dx / range;
    y = dy / range;
  }
  stick.style.setProperty('--stick-x', `${x * radius}px`);
  stick.style.setProperty('--stick-y', `${y * radius}px`);
  touchAxes.steering = stickAxis(x);
  touchAxes.accelerator = stickAxis(-y);
  releaseImpactBrake();
});
const resetTouchBrake = captureControl(get('drive-brake'), event => { touchBrake = Boolean(event); });

function clearDriveInput() {
  blockedDirection = 0;
  keys.clear();
  resetStick();
  resetTouchBrake();
}

addEventListener('blur',()=>{clearDriveInput();clearLookDrag();});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) {clearDriveInput();clearLookDrag();}
});

function beginJob(action, start, end, duration, cone = null) {
  job = { action, start, end, duration, remaining: duration, cone };
  if (cone) renderCones();
}

function operateGuide(before, distance, spec) {
  if (job || mode === 'drive') return;
  if (mode === 'place') {
    if (distance <= 0) return;
    const { start, end } = dropPath(session.driver, spec);
    const target = freeRoad(end,session.cones);
    if (target) beginJob('place',{ ...start,lift:.75 },target,.18);
    return;
  }
  const cone = guideContact(before, distance, spec, mode, session.cones);
  if (!cone) return;
  if (mode === 'take') {
    beginJob('take', { ...cone }, null, .27, cone);
    return;
  }
  const end = pushTarget(cone, before, session.cones);
  if (end) beginJob('move', { ...cone }, end, .26, cone);
}

function finishJob() {
  if (job.action === 'place') session.cones.push(job.end);
  if (job.action === 'move') Object.assign(job.cone, job.end);
  if (job.action === 'take') session.cones.splice(session.cones.indexOf(job.cone), 1);
  status({ place: 'Memasang pembatas.', move: 'Pembatas bergeser satu lajur.',
    take: 'Pembatas kembali ke rak.' }[job.action]);
  job = null;
  renderCones();
}

const pressed = (...list) => list.some(key => keys.has(key));
const throttleInput = () => Number(pressed('w','arrowup')) - Number(pressed('s','arrowdown')) || touchAxes.accelerator;
const steeringInput = () => Number(pressed('d','arrowright')) - Number(pressed('a','arrowleft')) || touchAxes.steering;
const brakeInput = () => keys.has(' ') || touchBrake;

function releaseImpactBrake() {
  if (blockedDirection && Math.sign(throttleInput()) !== blockedDirection) blockedDirection = 0;
}

function drive(dt) {
  const p = session.driver;
  const before = { ...p };
  const spec = fleet[session.model];
  const accelerator = throttleInput();
  const direction = Math.sign(accelerator);
  const steering = steeringInput();
  const braking = brakeInput();
  releaseImpactBrake();
  const workSpeed = mode === 'drive' ? (accelerator < 0 ? 5 : spec.speed) : 2.65;
  const desired = braking || direction===blockedDirection ? 0 : accelerator * workSpeed;
  const deceleration = braking ? 14 : 7;
  p.speed += T.MathUtils.clamp(desired - p.speed, -dt * (p.speed >= 0 ? deceleration : 6),
    dt * (p.speed < 0 ? deceleration : 6));
  const yaw=p.yaw+steering*dt*(session.model==='truck'?.99:1.28)*T.MathUtils.clamp(p.speed/3,-1,1);
  const next=localPoint({...p,yaw},p.speed*dt,0);
  const surface=drivableSurface(next,.45);
  const proposed=surface?{...next,y:surface.y,yaw}:{...p,yaw};
  const blockers=[...nearbyTrafficBodies(session.live.cars,p),...nearbyDividerBodies(p)];
  const fraction=vehicleMotionFraction(before,proposed,spec.body,blockers);
  Object.assign(p,mixVehiclePose(before,proposed,fraction));
  const advance=Math.hypot(p.x-before.x,p.z-before.z);
  if(advance>0) operateGuide(before,advance*Math.sign(p.speed),spec);
  if(fraction<1 && direction*p.speed>0) blockedDirection=direction;
  if(!surface || fraction<1) p.speed=0;
}

const palette = [0xe3e0d6,0x264a78,0x9a4940,0x333840,0x868f93,0x4b6966,0xcd9a42,0x76615e];
function setVehicleShadows(model) {
  model.traverse(object => {
    if (!object.isMesh || !object.material.isMeshStandardMaterial) return;
    object.castShadow = true;
    object.receiveShadow = true;
  });
}
function clearTraffic() {
  for(const mesh of cars.values()) {
    scene.remove(mesh);
    disposeVehicle(mesh);
  }
  cars.clear();
  previousTraffic.clear();
}
function snapshotTraffic(traffic) {
  previousTraffic.clear();
  for(const car of traffic.cars) {
    const pose=point(car);
    previousTraffic.set(car.id,{pose,speed:car.speed,angle:car.type==='container'?trailerAngle(car,pose):0});
  }
}
function drawTraffic(traffic,lamp,alpha,dt) {
  const active = new Set();
  for (const car of traffic.cars) {
    const pose = point(car);
    if (Math.hypot(pose.x-camera.position.x,pose.z-camera.position.z) > 210) continue;
    active.add(car.id);
    if (!cars.has(car.id)) {
      const mesh = vehicle(car.type, palette[car.id % palette.length],false,car.id);
      setVehicleShadows(mesh);
      scene.add(mesh);
      cars.set(car.id, mesh);
    }
    const mesh = cars.get(car.id);
    const previous=previousTraffic.get(car.id);
    const display=previous?mixVehiclePose(previous.pose,pose,alpha):pose;
    worldPosition(mesh.position,display,.025);
    mesh.rotation.set(0,-display.yaw,0);
    const braking=car.speed<.65 || car.speed<(previous?.speed??car.speed)-.5;
    animateVehicle(mesh,car.speed*dt,-(car.steer??0),lamp>.15,braking);
    if(mesh.userData.trailer){
      const angle=trailerAngle(car,pose);
      mesh.userData.trailer.rotation.y=previous?mixVehicleAngle(previous.angle,angle,alpha):angle;
    }
  }
  for (const [id, mesh] of cars) {
    if (!active.has(id)) {
      scene.remove(mesh);
      disposeVehicle(mesh);
      cars.delete(id);
    }
  }
}

const mapCanvas=get('map');
const minimap=createMinimap(mapCanvas);
const mapLegend=get('map-legend');
const zoomIn=get('map-zoom-in');
const zoomOut=get('map-zoom-out');
let mapDrag=null;
let suppressMapClick=false;

function redrawMap() {
  const {driver,live,cones}=session;
  minimap.draw(driver,live.cars,cones,!mapLegend.hidden,selectedPanorama);
}

function openMap(open) {
  mapLegend.hidden=!open;
  get('map-toggle').setAttribute('aria-expanded',open);
  if(open && document.pointerLockElement) document.exitPointerLock();
  if(running) redrawMap();
}

function zoomMap(factor,event) {
  minimap.zoomAt(factor,event);
  zoomIn.disabled=!minimap.canZoomIn();
  zoomOut.disabled=!minimap.canZoomOut();
  redrawMap();
}

get('map-toggle').onclick=()=>openMap(mapLegend.hidden);
zoomIn.onclick=()=>zoomMap(1.28);
zoomOut.onclick=()=>zoomMap(1/1.28);
zoomOut.disabled=true;
mapCanvas.addEventListener('wheel',event=>{
  if(!running || event.deltaY===0) return;
  event.preventDefault();
  zoomMap(event.deltaY<0?1.22:1/1.22,event);
},{passive:false});
mapCanvas.addEventListener('pointerdown',event=>{
  if(!running || !event.isPrimary || event.button!==0) return;
  suppressMapClick=false;
  mapDrag={id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
  mapCanvas.setPointerCapture(event.pointerId);
});
mapCanvas.addEventListener('pointermove',event=>{
  if(event.pointerId!==mapDrag?.id) return;
  const dx=event.clientX-mapDrag.x,dy=event.clientY-mapDrag.y;
  if(!mapDrag.moved && Math.hypot(dx,dy)<5) return;
  mapDrag={id:event.pointerId,x:event.clientX,y:event.clientY,moved:true};
  suppressMapClick=true;
  if(!minimap.canZoomOut()) return;
  mapCanvas.classList.add('is-dragging');
  minimap.pan(dx,dy);
  redrawMap();
});
mapCanvas.addEventListener('lostpointercapture',event=>{
  if(event.pointerId!==mapDrag?.id) return;
  mapDrag=null;
  mapCanvas.classList.remove('is-dragging');
});
mapCanvas.onclick=event=>{
  if(!running || suppressMapClick) return;
  const hit=minimap.pick(event,!mapLegend.hidden);
  if(!hit) return;
  if(hit.mark) {
    openPanorama(hit.mark);
    return;
  }
  const point=roadPose(hit.road,hit.s);
  openPanorama({area:nearestPanorama(point).area,point,camera:{...point,y:point.y+1.72}});
};

function nearestPanorama(p) {
  return panoramaPoints.reduce((a,b)=>
    Math.hypot(a.point.x-p.x,a.point.z-p.z)<=Math.hypot(b.point.x-p.x,b.point.z-p.z)?a:b);
}

function panoramaLabel(mark,view) {
  return `${mark.no==null?'':`#${mark.no} · `}${view?.name??mark.area}`;
}

function setPanoramaLook(view) {
  panoramaView=view;
  const anchor=view?.camera??selectedPanorama.camera;
  panoramaYaw=0;
  panoramaPitch=Math.atan2(anchor.lift??-.33,30);
  get('panorama-name').textContent=panoramaLabel(selectedPanorama,view);
  clearLookDrag();
  snapCamera=true;
}

function selectPanorama(mark) {
  selectedPanorama=mark;
  const views=get('map-views');
  views.replaceChildren();
  const choices=mark?.views??[];
  views.hidden=choices.length<2;
  get('panorama-controls').hidden=!mark;
  get('hud').classList.toggle('is-panoramic',Boolean(mark));
  world.classList.toggle('panorama-active',Boolean(mark));
  for(const [index,view] of choices.entries()) {
    const button=document.createElement('button');
    button.type='button';
    button.textContent=view.name;
    button.setAttribute('aria-pressed',index===0);
    button.onclick=()=>{
      setPanoramaLook(view);
      for(const item of views.children) item.setAttribute('aria-pressed',item===button);
    };
    views.append(button);
  }
  if(mark) {
    if(document.pointerLockElement) document.exitPointerLock();
    setPanoramaLook(choices[0]??null);
  } else {
    panoramaView=null;
    clearLookDrag();
    snapCamera=true;
  }
  clearDriveInput();
  for(const button of get('map-stops').children) {
    button.setAttribute('aria-pressed',Number(button.dataset.panorama)===mark?.no);
  }
  if(running) redrawMap();
}

function openPanorama(mark) {
  openTools(false);
  openMap(false);
  selectPanorama(mark);
  get('panorama-exit').focus({preventScroll:true});
}

function exitPanorama() {
  selectPanorama(null);
  get('map-toggle').focus({preventScroll:true});
}
get('panorama-exit').onclick=exitPanorama;

for (const mark of panoramaPoints) {
  const button=document.createElement('button');
  button.type='button';
  button.dataset.panorama=mark.no;
  button.textContent=mark.no;
  button.title=mark.area;
  button.setAttribute('aria-label',`Panorama ${mark.no} · ${mark.area}`);
  button.setAttribute('aria-pressed','false');
  button.onclick=()=>openPanorama(mark);
  get('map-stops').append(button);
}

function updateHud() {
  const { driver, model, live, reference } = session;
  const minute = clock(live);
  get('clock').textContent = [Math.floor(minute / 60), minute % 60].map(v => String(v).padStart(2, '0')).join(':');
  get('vehicleName').textContent = fleet[model].name;
  get('speed').textContent = `${Math.round(Math.abs(driver.speed) * 3.6)} km/j`;
  get('passed').textContent = live.passed;
  get('queue').textContent = live.cars.filter(car => car.speed < 2).length +
    live.wait.reduce((sum, lane) => sum + lane.length, 0);
  get('coins').textContent = Math.floor(Math.max(0, reference.delay - live.delay) / 15);
  redrawMap();
  const nearest=selectedPanorama??nearestPanorama(driver);
  get('location-name').textContent=panoramaLabel(nearest,panoramaView);
}

buildPlayer();
for (let i = 0; i < 500; i++) stepTraffic(previewTraffic, .05, []);
let last = performance.now();
let hudTime = 0;
renderer.setAnimationLoop(now => {
  const dt = Math.min(.08, (now - last) / 1000);
  last = now;
  accumulator += dt;
  while (accumulator >= .05) {
    accumulator -= .05;
    snapshotTraffic(running?session.live:previewTraffic);
    if (running) {
      previousDriver={...session.driver};
      if (!selectedPanorama) drive(.05);
      stepTraffic(session.live,.05,session.cones,vehicleBodies(session.driver,fleet[session.model].body));
      stepTraffic(session.reference, .05, []);
      if (job && (job.remaining -= .05) <= 0) finishJob();
    } else {
      previewTime += .05;
      stepTraffic(previewTraffic, .05, []);
      if (previewTime >= 75) {
        previewTraffic = initialTraffic();
        previousTraffic.clear();
        previewTime = 0;
      }
    }
  }

  const p = session.driver;
  const alpha=accumulator/.05;
  let trafficAlpha=alpha;
  let display=running?mixVehiclePose(previousDriver,p,alpha):previewPose;
  const spec = fleet[session.model];
  if(running && !selectedPanorama) {
    const overlaps=(pose,t)=>vehiclesOverlap(vehicleBodies(pose,spec.body),
      nearbyTrafficBodies(session.live.cars,pose,previousTraffic,t));
    if(overlaps(display,alpha)) {
      // Use the physics step order when simultaneous interpolation crosses another body.
      display=mixVehiclePose(previousDriver,p,Math.min(1,2*alpha));
      trafficAlpha=Math.max(0,2*alpha-1);
      if(overlaps(display,trafficAlpha)) {
        display=p;
        trafficAlpha=1;
      }
    }
  }
  worldPosition(player.position,display);
  player.rotation.y = -display.yaw;
  player.userData.guide.rotation.x = .31;
  player.userData.guide.visible = !running || mode === 'place' || job?.action === 'place';
  player.userData.front.visible = mode === 'move' || job?.action === 'move';
  player.userData.hook.visible = mode === 'take' || job?.action === 'take';
  player.userData.front.position.z = spec.channel;
  player.userData.front.rotation.y = .52;
  player.userData.hook.position.z = spec.channel;
  const marker = mode === 'place' ? dropPath(p, spec).end :
    localPoint(p, (mode === 'take' ? -1 : 1) * (spec.halfLength + .35), spec.channel);
  guideMarker.visible = running && mode !== 'drive';
  const guideSurface = guideMarker.visible ? drivableSurface(marker,-.16) : null;
  guideMarker.material.color.setHex(guideSurface ? 0xf0c76a : 0xe06749);
  worldPosition(guideMarker.position,{ ...marker,y:guideSurface?.y ?? p.y },.05);
  movingCone.visible = Boolean(running && job);
  if (job) {
    const progress = 1 - job.remaining / job.duration;
    const end = job.end ?? { ...localPoint(p, -spec.halfLength + .25, spec.channel), lift: .75 };
    const x = T.MathUtils.lerp(job.start.x, end.x, progress);
    const z = T.MathUtils.lerp(job.start.z, end.z, progress);
    const lift = T.MathUtils.lerp(job.start.lift ?? 0, end.lift ?? 0, progress);
    worldPosition(movingCone.position,{x,z,y:T.MathUtils.lerp(job.start.y ?? p.y,end.y ?? p.y,progress)},lift+.035);
    movingCone.rotation.set(0, -(job.end?.yaw ?? job.start.yaw ?? p.yaw),
      job.action === 'move' ? 0 : .19 * Math.sin(Math.PI * progress));
  }
  const panoramaCamera=panoramaView?.camera??selectedPanorama?.camera;
  if (!running) {
    worldPosition(cameraGoal,localPoint(display,-13,-3.1),4.0);
    worldPosition(target,localPoint(display,24,-1.8),1.7);
  } else if (panoramaCamera) {
    worldPosition(cameraGoal,panoramaCamera);
    const yaw=panoramaCamera.yaw+panoramaYaw;
    const distance=30*Math.cos(panoramaPitch);
    target.set(panoramaCamera.x+Math.cos(yaw)*distance,panoramaCamera.y+30*Math.sin(panoramaPitch),
      panoramaCamera.z+Math.sin(yaw)*distance);
  } else if (session.view === 'map') {
    worldPosition(cameraGoal,localPoint(p,-13,19),23);
    worldPosition(target,localPoint(p,7,0));
  } else {
    const viewpoint = { ...display, yaw:display.yaw+orbitYaw };
    const back = localPoint(viewpoint,-7.7*Math.cos(orbitPitch),-.85);
    const ahead = localPoint(viewpoint,13,-.25);
    worldPosition(cameraGoal,back,2.85+Math.sin(orbitPitch)*6.5);
    worldPosition(target,ahead,.42-Math.sin(orbitPitch)*9);
  }
  const glide = snapCamera ? 1 : 1 - Math.exp(-dt * 7.5);
  snapCamera = false;
  camera.position.lerp(cameraGoal, glide);
  look.lerp(target, glide);
  camera.lookAt(look);
  const cityMinutes = mission.startMinute + session.live.time * mission.clockRate / 60;
  const weather = running ? skyAt(cityMinutes, session.weatherSeed) :
    { daylight: .18, warm: .10, cloud: .9, rain: .82, wet: 1, minute: 1110 };
  const focus=panoramaCamera?localPoint({...panoramaCamera,yaw:panoramaCamera.yaw+panoramaYaw},19,0):localPoint(display,8,0);
  worldPosition(sunFocus,focus);
  const lamp = corridor.update(dt, camera, weather, sunFocus);
  const braking=running && (brakeInput() || blockedDirection!==0 || Math.abs(p.speed)<Math.abs(previousDriver.speed)-.25);
  const steering=running && !selectedPanorama && Math.abs(p.speed)>.08?
    -.34*steeringInput():0;
  animateVehicle(player,running && !selectedPanorama?p.speed*dt:0,steering,lamp>.15,braking);
  drawTraffic(running?session.live:previewTraffic,lamp,trafficAlpha,dt);
  if (running && now - hudTime > 160) {
    updateHud();
    get('weather').textContent = weather.label;
    hudTime = now;
    if (now > messageUntil) get('status').textContent = instructions[mode];
  }
  render.render(lamp, weather);
});
