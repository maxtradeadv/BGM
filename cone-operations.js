import { mission } from './mission.js';

export function localPoint(driver, forward, lateral) {
  const cos = Math.cos(driver.yaw);
  const sin = Math.sin(driver.yaw);
  return { x: driver.x + forward * cos - lateral * sin,
    z: driver.z + forward * sin + lateral * cos };
}

export function onRoad({ x, z }) {
  const blend = Math.max(0, Math.min(1, (x - 72) / 30));
  return x >= 1 && x <= mission.length - 1 &&
    (Math.abs(z) <= 4.85 || (x >= 31 && x <= 106 && Math.abs(z - (30 - 32.2 * blend)) <= 2.35));
}

export function freeRoad(point, cones, ignored) {
  return onRoad(point) && cones.every(cone => cone === ignored ||
    Math.hypot(cone.x - point.x, cone.z - point.z) >= .65);
}

export function slidePath(driver, spec, side) {
  const end = localPoint(driver, -spec.halfLength - 1.5, side * spec.throwWidth);
  return { start: localPoint(driver, -spec.halfLength + .25, side * .45),
    end: { x: Math.round(end.x * 2) / 2, z: Math.round(end.z * 2) / 2 } };
}

export function guideContact(driver, distance, spec, side, mode, cones) {
  const reverse = mode === 'take';
  if (distance * (reverse ? -1 : 1) <= 0) return null;
  const cos = Math.cos(driver.yaw), sin = Math.sin(driver.yaw);
  const tip = (reverse ? -1 : 1) * (spec.halfLength + .35);
  let match = null;
  for (const cone of cones) {
    const x = cone.x - driver.x, z = cone.z - driver.z;
    const advance = x * cos + z * sin - tip;
    const lateral = -x * sin + z * cos;
    const progress = advance * Math.sign(distance);
    if (Math.abs(lateral - side * spec.channel) > .58 || progress < -.35 ||
        progress > Math.abs(distance) + .35 || (match && match.progress <= progress)) continue;
    match = { cone, progress };
  }
  return match?.cone ?? null;
}
