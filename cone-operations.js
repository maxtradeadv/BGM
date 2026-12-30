import { barrier } from './mission.js';
import { drivableSurface } from './corridor.js';

export function localPoint(driver, forward, lateral) {
  const cos = Math.cos(driver.yaw);
  const sin = Math.sin(driver.yaw);
  return { x: driver.x + forward * cos - lateral * sin,
    z: driver.z + forward * sin + lateral * cos, y: driver.y };
}

export function freeRoad(point, cones, ignored) {
  const surface = drivableSurface(point, -.16);
  if (!surface) return null;
  const clear = cones.every(cone => cone === ignored || Math.abs((cone.y ?? 0)-surface.y)>1.3 ||
    Math.hypot(cone.x-point.x,cone.z-point.z) >= barrier.spacing-.035);
  return clear ? { ...point, y:surface.y } : null;
}

export function dropPath(driver, spec) {
  const end = localPoint(driver, -spec.halfLength - .92, spec.dropWidth);
  return { start: localPoint(driver, -spec.halfLength + .25, spec.channel),
    end: { ...end, yaw: driver.yaw } };
}

export function pushTarget(cone, driver, cones) {
  const end = localPoint({ ...cone, yaw: driver.yaw }, .26, barrier.laneShift);
  return freeRoad(end, cones, cone);
}

export function guideContact(driver, distance, spec, mode, cones) {
  const reverse = mode === 'take';
  if (distance * (reverse ? -1 : 1) <= 0) return null;
  const cos = Math.cos(driver.yaw), sin = Math.sin(driver.yaw);
  const tip = (reverse ? -1 : 1) * (spec.halfLength + .35);
  let match = null;
  for (const cone of cones) {
    if (Math.abs((cone.y ?? 0)-(driver.y ?? 0))>1.3) continue;
    const x = cone.x - driver.x, z = cone.z - driver.z;
    const advance = x * cos + z * sin - tip;
    const lateral = -x * sin + z * cos;
    const progress = advance * Math.sign(distance);
    if (Math.abs(lateral - spec.channel) > .67 || progress < -.35 ||
        progress > Math.abs(distance) + .35 || (match && match.progress <= progress)) continue;
    match = { cone, progress };
  }
  return match?.cone ?? null;
}
