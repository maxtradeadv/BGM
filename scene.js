import * as T from 'three';
import { heightAt, mission } from './mission.js';

const materials = new Map();
function material(color) {
  if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, roughness: .83 }));
  return materials.get(color);
}
const cube = new T.BoxGeometry(1, 1, 1);
function box(parent, color, x, y, z, w, h, d) {
  const mesh = new T.Mesh(cube, material(color));
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function road(parent, start, end, width, offset, color, lift = 0) {
  const positions = [];
  const indices = [];
  const count = Math.ceil(end - start);
  for (let i = 0; i <= count; i++) {
    const x = T.MathUtils.lerp(start, end, i / count);
    const z = offset(x);
    const y = heightAt(x) + lift;
    positions.push(x, y, z - width / 2, x, y, z + width / 2);
    if (i < count) indices.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new T.Mesh(geometry, material(color));
  parent.add(mesh);
  return mesh;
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
  const h = heightAt(x);
  panel.position.set(x, h + 4.2, z);
  scene.add(panel);
  if (!mounted) box(scene, 0x777d71, x, h + 1.7, z, .15, 3.4, .16);
  return panel;
}

export function createScene() {
  const scene = new T.Scene();
  scene.background = new T.Color(0xadc3ce);
  scene.fog = new T.Fog(0xadc3ce, 145, 460);
  scene.add(new T.HemisphereLight(0xfff6df, 0x71846a, 2.2));
  const sun = new T.DirectionalLight(0xffe0ad, 2.4);
  sun.position.set(-45, 65, -26);
  scene.add(sun);

  box(scene, 0x6a8450, 225, -.95, 0, 620, 1.7, 330);
  box(scene, 0x567d78, 152, -.07, 0, 16, .12, 240);
  box(scene, 0x807d69, 170, .85, 0, 55, 1.7, 11.7);
  road(scene, -12, 472, 10, () => 0, 0x363e3e);
  road(scene, 31, 106, 5, x => 30 - 32.2 * T.MathUtils.clamp((x - 72) / 30, 0, 1),
    0x454b48, -.016);
  for (const edge of [-4.8, 4.8]) road(scene, -12, 472, .11, () => edge, 0xd8dacd, .013);
  for (let x = -10; x < 470; x += 7) road(scene, x, x + 3.4, .13, () => 0, 0xf1db9b, .015);
  for (let x = 136; x <= 199; x += 1.8) {
    for (const z of [-5.16, 5.16]) box(scene, Math.round(x / 1.8) % 2 ? 0x272c2c : 0xe1ae52,
      x, heightAt(x) + .31, z, 1.77, .62, .38);
  }
  for (const z of [-32, -9, 9, 32]) box(scene, 0x787d75, 176, 3.8, z, 1.25, 7.6, 1.25);
  box(scene, 0x787d75, 176, 8.25, 0, 14, 1.2, 195);
  box(scene, 0x5a615c, 176, 9.03, 0, 13.8, .38, 195);
  for (const x of [169.2, 182.8]) box(scene, 0xa9aaa0, x, 9.45, 0, .27, .58, 195);

  let seed = 67;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const leaves = new T.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 190; i++) {
    const x = random() * 470;
    const z = (random() > .52 ? 1 : -1) * (9 + random() * 69);
    if (Math.abs(x - 152) < 10 || (x < 106 && z > 0 && z < 35)) continue;
    const h = 2.2 + random() * 5;
    box(scene, 0x605941, x, h / 2, z, .34, h, .34);
    for (let j = 0; j < 3; j++) {
      const canopy = new T.Mesh(leaves, material([0x456630, 0x527537, 0x385b38][j]));
      canopy.scale.set(h * .65, h * .31, h * .55);
      canopy.position.set(x + (j - 1) * h * .38, h + j * .26, z + (j % 2) * 1.1);
      scene.add(canopy);
    }
  }
  for (let i = 0; i < 42; i++) {
    const x = i < 20 ? i * 6.6 - 5 : 252 + (i - 20) * 8.9;
    const z = i % 2 ? -10 : 18;
    if (x < 106 && z > 0) continue;
    const h = 3 + random() * 4;
    box(scene, [0xc7b89b, 0xe0dac6, 0x988c77][i % 3], x, h / 2, z, 6.5, h, 7);
    box(scene, i % 2 ? 0xa24f37 : 0x6d766e, x, h + .14, z, 7, .36, 7.7);
    box(scene, 0x37494b, x, 1.6, z - Math.sign(z) * 3.52, 4.8, 2, .08);
    box(scene, 0xc88a50, x, 2.84, z - Math.sign(z) * 3.92, 5.6, .15, .8);
  }
  for (let x = 8; x < mission.length; x += 22) {
    box(scene, 0x828b85, x, heightAt(x) + 3.2, -6, .12, 6.4, .12);
    box(scene, 0xd4d2bd, x, heightAt(x) + 6.35, -5.58, .43, .16, .9);
  }

  sign(scene, 'BDAMI', 37, -9, 8);
  sign(scene, 'AKSES KIIC', 108, -10, 12);
  sign(scene, 'ARTERI KIIC', 233, -9, 12);
  return scene;
}

export function vehicle(type, color, work = false) {
  const group = new T.Group();
  const truck = type === 'truck', bike = type === 'bike';
  const length = truck ? 6.2 : bike ? 1.85 : 4.2;
  const width = truck ? 2.36 : bike ? .65 : 1.82;
  const deck = truck ? 1.0 : .61;
  const shadow = new T.Mesh(new T.CircleGeometry(1, 16),
    new T.MeshBasicMaterial({ color: 0x16211a, transparent: true, opacity: .24, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = .035;
  shadow.scale.set(length * .63, width * .69, 1);
  group.add(shadow);
  const tires = bike ? [-.58, .62] : [-length * .32, length * .32];
  for (const x of tires) {
    for (const z of bike ? [0] : [-width * .47, width * .47]) {
      const wheel = new T.Mesh(new T.CylinderGeometry(bike ? .29 : .37, bike ? .29 : .37,
        bike ? .15 : .3, 12), material(0x202524));
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(x, bike ? .30 : .37, z);
      group.add(wheel);
    }
  }
  box(group, color, 0, deck, 0, length, .42, width);
  if (bike) {
    box(group, 0x323b43, -.17, .99, 0, .49, .54, .4);
    box(group, 0xdfd8c8, -.08, 1.38, 0, .25, .25, .25);
    return group;
  }
  const cabX = work || truck ? length * .25 : .15;
  const cabLength = work || truck ? length * .38 : length * .49;
  const cabY = deck + (truck ? .72 : .52);
  box(group, 0x344f5c, cabX, cabY, 0, cabLength, truck ? .88 : .59, width * .92);
  box(group, color, cabX, cabY + (truck ? .48 : .33), 0, cabLength + .04, .13, width * .94);
  box(group, 0xf7edd0, length * .505, deck, 0, .055, .16, width * .81);
  box(group, 0xae302a, -length * .505, deck, 0, .055, .18, width * .86);
  if (truck && !work) box(group, color, -length * .19, deck + .89, 0, length * .57, 1.6, width);
  if (work) {
    const driverSide = -width * .465;
    box(group, 0x1e3437, cabX + .12, cabY, driverSide, cabLength * .76, .39, .035);
    box(group, 0xdad1ab, cabX + .16, cabY - .09, driverSide - .019, .24, .19, .027);
    box(group, 0xcd9b75, cabX + .2, cabY + .072, driverSide - .019, .135, .14, .027);
    box(group, 0xf1b338, cabX, cabY + (truck ? .62 : .47), 0, .28, .16, width * .74);
    box(group, 0x292e2d, -length * .26, deck + .35, 0, length * .4, .38, width * .93);
    for (const z of [-width * .43, width * .43]) {
      box(group, 0xd4d1ba, -length * .23, deck + .84, z, length * .43, .08, .08);
    }
    box(group, 0xd8a728, -length * .4, deck + .62, 0, .42, .56, .38);
    box(group, 0xe9bc8d, -length * .4, deck + 1.04, 0, .24, .24, .25);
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

const coneShape = new T.CylinderGeometry(.035, .24, .65, 12);
const collarShape = new T.CylinderGeometry(.118, .18, .12, 12);
export function coneMesh() {
  const group = new T.Group();
  box(group, 0x242624, 0, .045, 0, .57, .09, .57);
  const body = new T.Mesh(coneShape, material(0xf47c29));
  body.position.y = .4;
  group.add(body);
  const band = new T.Mesh(collarShape, material(0xffede0));
  band.position.y = .43;
  group.add(band);
  return group;
}
