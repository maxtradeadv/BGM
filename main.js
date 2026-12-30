import * as T from 'three';
import { clock, fleet, heightAt, initialTraffic, mission, point, stepTraffic } from './mission.js';
import { coneMesh, createScene, vehicle } from './scene.js';
import { freeRoad, guideContact, localPoint, onRoad, slidePath } from './cone-operations.js';
import './style.css';

const get = id => document.getElementById(id);
const world = get('world');
const scene = createScene();
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
world.append(renderer.domElement);
const camera = new T.PerspectiveCamera(53, 1, .15, 750);
const target = new T.Vector3();
function resize() {
  renderer.setSize(world.clientWidth, world.clientHeight);
  camera.aspect = world.clientWidth / world.clientHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const saveKey = 'bgm-kiic-v1';
function readSave() {
  try {
    const saved = JSON.parse(localStorage.getItem(saveKey));
    if (saved?.version === 1 && saved.mission === mission.id &&
        Object.hasOwn(fleet, saved.model) && saved.live && saved.reference &&
        saved.driver && Array.isArray(saved.cones)) return saved;
  } catch {
    return null;
  }
  return null;
}

function newSession(model) {
  return { version: 1, mission: mission.id, model, driver: { x: 87, z: -3.7, yaw: 0, speed: 0 },
    live: initialTraffic(), reference: initialTraffic(), cones: [], view: 'map' };
}

let session = newSession('truck');
let running = false;
let player;
let mode = 'place';
let side = 1;
let job = null;
let previewTime = 0;
let previewTraffic = initialTraffic();
let accumulator = 0;
const cars = new Map();
const coneLayer = new T.Group();
scene.add(coneLayer);
const keys = new Set();
const movingCone = coneMesh();
const guideMarker = new T.Mesh(new T.RingGeometry(.32, .43, 24),
  new T.MeshBasicMaterial({ color: 0xf0c76a, side: T.DoubleSide, depthWrite: false }));
guideMarker.rotation.x = -Math.PI / 2;
scene.add(movingCone, guideMarker);
let messageUntil = 0;

function buildPlayer() {
  if (player) scene.remove(player);
  player = vehicle(session.model === 'truck' ? 'truck' : 'car', 0xbdaa4e, true);
  scene.add(player);
}
function renderCones() {
  coneLayer.clear();
  for (const cone of session.cones) {
    const marker = coneMesh();
    marker.position.set(cone.x, heightAt(cone.x) + .025, cone.z);
    if (cone === job?.cone) marker.visible = false;
    coneLayer.add(marker);
  }
}

function status(text) {
  get('status').textContent = text;
  messageUntil = performance.now() + 4200;
}

const instructions = {
  place: 'Arahkan mobil dan tekan E untuk meluncurkan kun ke penanda.',
  move: 'Sejajarkan guide depan dengan kun, lalu maju pelan.',
  take: 'Sejajarkan penarik belakang dengan deretan kun, lalu mundur pelan.',
};

function setMode(value) {
  mode = value;
  document.querySelectorAll('[data-mode]').forEach(button => {
    button.setAttribute('aria-pressed', button.dataset.mode === mode);
  });
  get('launch').hidden = mode !== 'place';
  status(instructions[mode]);
}

function switchSide() {
  side *= -1;
  get('side').textContent = side > 0 ? 'R · Sisi kanan' : 'R · Sisi kiri';
}

function setCamera() {
  session.view = session.view === 'map' ? 'chase' : 'map';
  get('camera').textContent = session.view === 'map' ? 'V · Kamera sopir' : 'V · Kamera peta';
}

function start(saved) {
  session = saved;
  running = true;
  job = null;
  keys.clear();
  get('menu').hidden = true;
  get('hud').hidden = false;
  buildPlayer();
  setMode('place');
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
get('side').onclick = switchSide;
get('launch').onclick = launch;
get('save').onclick = () => {
  if (job) return status('Tunggu operator selesai sebelum menyimpan.');
  try {
    localStorage.setItem(saveKey, JSON.stringify(session));
    running = false;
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

const shortcuts = { '1': 'place', '2': 'move', '3': 'take' };
const driving = ['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright', ' '];
addEventListener('keydown', event => {
  if (!running) return;
  const key = event.key.toLowerCase();
  if (driving.includes(key) && !(key === ' ' && event.target instanceof HTMLButtonElement)) {
    event.preventDefault();
    keys.add(key);
    if (event.target instanceof HTMLButtonElement) event.target.blur();
  }
  if (!event.repeat && shortcuts[key]) setMode(shortcuts[key]);
  if (!event.repeat && key === 'v') setCamera();
  if (!event.repeat && key === 'r') switchSide();
  if (!event.repeat && key === 'e') launch();
});
addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
document.querySelectorAll('[data-key]').forEach(button => {
  button.onpointerdown = event => {
    button.setPointerCapture(event.pointerId);
    keys.add(button.dataset.key);
  };
  button.onlostpointercapture = () => keys.delete(button.dataset.key);
});

function beginJob(action, start, end, duration, cone = null) {
  job = { action, start, end, duration, remaining: duration, cone, side };
  renderCones();
}

function launch() {
  if (!running || job || mode !== 'place') return;
  const spec = fleet[session.model];
  if (Math.abs(session.driver.speed) > 3.2) return status('Pelankan kendaraan sebelum meluncurkan kun.');
  if (session.cones.length >= spec.capacity) return status('Rak kosong. Tarik kun yang sudah terpasang.');
  const { start, end } = slidePath(session.driver, spec, side);
  if (!freeRoad(end, session.cones)) return status('Arahkan penanda ke aspal yang kosong.');
  beginJob('place', { ...start, lift: .75 }, end, .28);
}

function operateGuide(before, distance, spec) {
  if (job || mode === 'place') return;
  const cone = guideContact(before, distance, spec, side, mode, session.cones);
  if (!cone) return;
  if (mode === 'take') {
    beginJob('take', { ...cone }, null, .32, cone);
    return;
  }
  const heading = { ...cone, yaw: before.yaw };
  const end = localPoint(heading, .85, side * 1.35);
  if (!freeRoad(end, session.cones, cone)) {
    status('Ruang di sisi guide penuh. Ubah posisi mobil.');
    return;
  }
  beginJob('move', { ...cone }, end, .23, cone);
}

function finishJob() {
  if (job.action === 'place') session.cones.push(job.end);
  if (job.action === 'move') Object.assign(job.cone, job.end);
  if (job.action === 'take') session.cones.splice(session.cones.indexOf(job.cone), 1);
  status({ place: 'Kun meluncur ke jalan.', move: 'Guide mendorong kun melebar.',
    take: 'Kun tertarik masuk ke rak.' }[job.action]);
  job = null;
  renderCones();
}

const pressed = (...list) => list.some(key => keys.has(key));
function drive(dt) {
  const p = session.driver;
  const spec = fleet[session.model];
  const accelerator = Number(pressed('w', 'arrowup')) - Number(pressed('s', 'arrowdown'));
  const steering = Number(pressed('d', 'arrowright')) - Number(pressed('a', 'arrowleft'));
  const workSpeed = mode === 'place' ? (accelerator < 0 ? 5 : spec.speed) : 2.6;
  const desired = keys.has(' ') ? 0 : accelerator * workSpeed;
  p.speed += T.MathUtils.clamp(desired - p.speed, -dt * (keys.has(' ') ? 14 : 7), dt * 6);
  p.yaw += steering * dt * (session.model === 'truck' ? .99 : 1.28) * T.MathUtils.clamp(p.speed / 3, -1, 1);
  const x = T.MathUtils.clamp(p.x + Math.cos(p.yaw) * p.speed * dt, 1, mission.length - 1);
  const z = p.z + Math.sin(p.yaw) * p.speed * dt;
  const side = 30 - 32.2 * T.MathUtils.clamp((x - 72) / 30, 0, 1);
  if (Math.abs(z) <= 5.65 || (x >= 31 && x <= 106 && Math.abs(z - side) < 2.8)) {
    const before = { ...p };
    p.x = x;
    p.z = z;
    operateGuide(before, Math.hypot(x - before.x, z - before.z) * Math.sign(p.speed), spec);
  } else {
    p.speed = 0;
  }
}

const palette = [0xf0eee2, 0x829d98, 0xa24f40, 0xe2af47, 0x647982, 0x4d5554];
function drawTraffic(traffic) {
  const active = new Set();
  for (const car of traffic.cars) {
    active.add(car.id);
    if (!cars.has(car.id)) {
      const mesh = vehicle(car.type, palette[Math.floor(car.shade * palette.length)]);
      scene.add(mesh);
      cars.set(car.id, mesh);
    }
    const mesh = cars.get(car.id);
    const { x, z, yaw } = point(car);
    mesh.position.set(x, heightAt(x) + .025, z);
    mesh.rotation.set(0, -yaw, 0);
  }
  for (const [id, mesh] of cars) {
    if (!active.has(id)) {
      scene.remove(mesh);
      cars.delete(id);
    }
  }
}

const map = get('map');
const pen = map.getContext('2d');
function updateHud() {
  const { driver, model, live, reference, cones } = session;
  const minute = clock(live);
  get('clock').textContent = [Math.floor(minute / 60), minute % 60].map(v => String(v).padStart(2, '0')).join(':');
  get('vehicleName').textContent = fleet[model].name;
  get('stock').textContent = `${fleet[model].capacity - cones.length} kun`;
  get('speed').textContent = `${Math.round(Math.abs(driver.speed) * 3.6)} km/j`;
  get('passed').textContent = live.passed;
  get('queue').textContent = live.cars.filter(car => car.speed < 2).length +
    live.wait.reduce((sum, lane) => sum + lane.length, 0);
  get('coins').textContent = Math.floor(Math.max(0, reference.delay - live.delay) / 15);
  pen.fillStyle = '#212b24';
  pen.fillRect(0, 0, map.width, map.height);
  const mx = x => 16 + x / mission.length * 224;
  pen.strokeStyle = '#8b9580';
  pen.lineWidth = 7;
  pen.beginPath();
  pen.moveTo(16, 65);
  pen.lineTo(240, 65);
  pen.moveTo(mx(32), 110);
  pen.lineTo(mx(72), 110);
  pen.lineTo(mx(102), 65);
  pen.stroke();
  for (const car of live.cars) {
    const p = point(car);
    pen.fillStyle = car.speed < 2 ? '#ffa15f' : '#b3bdab';
    pen.fillRect(mx(p.x), 65 + p.z * 1.5, 2, 2);
  }
  pen.fillStyle = '#eec65d';
  for (const cone of cones) pen.fillRect(mx(cone.x), 65 + cone.z * 1.5, 3, 3);
  pen.fillStyle = '#fff6de';
  pen.beginPath();
  pen.arc(mx(driver.x), 65 + driver.z * 1.5, 4, 0, Math.PI * 2);
  pen.fill();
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
    if (running) {
      drive(.05);
      stepTraffic(session.live, .05, session.cones);
      stepTraffic(session.reference, .05, []);
      if (job && (job.remaining -= .05) <= 0) finishJob();
    } else {
      previewTime += .05;
      stepTraffic(previewTraffic, .05, []);
      if (previewTime >= 75) {
        previewTraffic = initialTraffic();
        previewTime = 0;
      }
    }
  }

  const p = session.driver;
  player.position.set(p.x, heightAt(p.x), p.z);
  player.rotation.y = -p.yaw;
  const spec = fleet[session.model];
  const workSide = job?.side ?? side;
  player.userData.guide.rotation.x = workSide * .37;
  player.userData.guide.visible = mode === 'place' || job?.action === 'place';
  player.userData.front.visible = mode === 'move' || job?.action === 'move';
  player.userData.hook.visible = mode === 'take' || job?.action === 'take';
  player.userData.front.position.z = workSide * spec.channel;
  player.userData.front.rotation.y = workSide * .52;
  player.userData.hook.position.z = workSide * spec.channel;
  const marker = mode === 'place' ? slidePath(p, spec, side).end :
    localPoint(p, (mode === 'take' ? -1 : 1) * (spec.halfLength + .35), side * spec.channel);
  guideMarker.visible = running;
  guideMarker.material.color.setHex((mode === 'place' ? freeRoad(marker, session.cones) : onRoad(marker))
    ? 0xf0c76a : 0xe06749);
  guideMarker.position.set(marker.x, heightAt(marker.x) + .05, marker.z);
  movingCone.visible = Boolean(running && job);
  if (job) {
    const progress = 1 - job.remaining / job.duration;
    const end = job.end ?? { ...localPoint(p, -spec.halfLength + .25, job.side * spec.channel), lift: .75 };
    const x = T.MathUtils.lerp(job.start.x, end.x, progress);
    const z = T.MathUtils.lerp(job.start.z, end.z, progress);
    const lift = T.MathUtils.lerp(job.start.lift ?? 0, end.lift ?? 0, progress);
    movingCone.position.set(x, heightAt(x) + lift + .035, z);
    movingCone.rotation.x = job.action === 'move' ? 0 : .28 * Math.sin(Math.PI * progress);
  }
  drawTraffic(running ? session.live : previewTraffic);
  if (!running) {
    camera.position.set(69, 34, 39);
    target.set(121, 0, -3);
  } else if (session.view === 'map') {
    camera.position.set(p.x - 13, heightAt(p.x) + 26, p.z + 22);
    target.set(p.x + 7, heightAt(p.x), p.z);
  } else {
    camera.position.set(p.x - Math.cos(p.yaw) * 9, heightAt(p.x) + 5.5, p.z - Math.sin(p.yaw) * 9);
    target.set(p.x + Math.cos(p.yaw) * 13, heightAt(p.x) + .8, p.z + Math.sin(p.yaw) * 13);
  }
  camera.lookAt(target);
  if (running && now - hudTime > 160) {
    updateHud();
    hudTime = now;
    if (now > messageUntil) get('status').textContent = instructions[mode];
  }
  renderer.render(scene, camera);
});
