export const mission = {
  id: 'kiic-karawang',
  title: 'Akses KIIC, Karawang',
  startMinute: 390,
  clockRate: 100,
  length: 460,
  merge: 102,
  taper: 165,
  profiles: [
    { until: 420, rates: [19, 12, 10], bikes: .48 },
    { until: 480, rates: [32, 17, 24], bikes: .58 },
    { until: 540, rates: [25, 16, 15], bikes: .50 },
    { until: 960, rates: [14, 12, 9], bikes: .38 },
    { until: 1140, rates: [18, 32, 16], bikes: .58 },
    { until: 1440, rates: [9, 10, 5], bikes: .34 },
  ],
};

export const fleet = {
  pickup: { name: 'Pickup Kun', capacity: 16, speed: 17, halfLength: 2.1, channel: 1.05, throwWidth: 3.7 },
  truck: { name: 'Truk Kun', capacity: 36, speed: 13, halfLength: 3.1, channel: 1.35, throwWidth: 4.1 },
};

export const heightAt = x => x < 45 ? 0 : x < 132 ? (x - 45) / 87 * 2.2 :
  x < 196 ? 2.2 : Math.max(0, 2.2 - (x - 196) / 42);

export function point(car) {
  if (car.turn !== null) {
    const angle = car.turn * Math.PI;
    return { x: car.x - 3.6 * Math.sin(angle), z: 2.2 * Math.cos(angle), yaw: Math.PI + angle };
  }
  if (car.lane === 2) {
    const blend = Math.max(0, Math.min(1, (car.x - 72) / 30));
    return { x: car.x, z: -2.2 * blend + (1 - blend) * 30, yaw: blend > 0 ? Math.PI / 4 : 0 };
  }
  return { x: car.x, z: car.lane === 1 ? 2.2 : -2.2 + car.offset, yaw: car.lane === 1 ? Math.PI : 0 };
}

export function initialTraffic() {
  return { time: 0, delay: 0, passed: 0, id: 0, cars: [], wait: [[], [], []], credit: [0, 0, 0], seed: 42891 };
}

function random(state) {
  state.seed = (Math.imul(state.seed, 1664525) + 1013904223) >>> 0;
  return state.seed / 4294967296;
}

export function clock(state) {
  return (mission.startMinute + Math.floor(state.time * mission.clockRate / 60)) % 1440;
}

export function stepTraffic(state, dt, cones) {
  state.time += dt;
  const profile = mission.profiles.find(({ until }) => clock(state) < until);
  profile.rates.forEach((rate, lane) => {
    state.credit[lane] += dt * rate / 60;
    if (state.credit[lane] < 1) return;
    state.credit[lane] -= 1;
    const sample = random(state);
    const type = sample < profile.bikes ? 'bike' : sample < profile.bikes + .16 ? 'truck' : 'car';
    state.wait[lane].push({ id: ++state.id, type, lane, x: [0, mission.length, 38][lane],
      speed: 0, offset: 0, bold: random(state), turn: null, shade: random(state) });
  });

  const gap = car => car.type === 'truck' ? 7 : car.type === 'bike' ? 2.4 : 4.1;
  const lanes = [[], [], []];
  for (const car of state.cars) lanes[car.lane].push(car);
  const blockedShortcut = cones.some(cone => cone.x >= 83 && cone.x <= 105 && Math.abs(cone.z) < 1.4);
  const channelled = cones.filter(cone => cone.x >= 84 && cone.x <= 154 && Math.abs(cone.z) < 1.4).length >= 3;
  for (const [lane, cars] of lanes.entries()) {
    const direction = lane === 1 ? -1 : 1;
    cars.sort((a, b) => direction * (b.x - a.x));
    cars.forEach((car, index) => {
      const ahead = cars[index - 1];
      const max = car.type === 'truck' ? 9 : car.type === 'bike' ? 13 : 11;
      let limit = ahead ? (ahead.x - car.x) * direction - gap(ahead) : Infinity;
      const position = point(car);
      for (const cone of cones) {
        const distance = (cone.x - position.x) * direction;
        if (distance >= 0 && Math.abs(cone.z - position.z) < (car.type === 'bike' ? .55 : 1.1)) {
          limit = Math.min(limit, distance - 1.4);
        }
      }
      if (car.turn !== null) {
        car.turn += dt / 2.7;
        state.delay += dt;
        if (car.turn >= 1) {
          car.turn = null;
          car.lane = 0;
        }
        return;
      }
      if (lane === 1 && car.x > 86 && car.x < 97 && car.bold > .86 && !blockedShortcut &&
          !lanes[0].some(other => Math.abs(other.x - car.x) < 12)) {
        car.turn = 0;
        return;
      }
      if (lane === 0 && car.x >= 87 && car.x <= 122 && !channelled &&
          lanes[2].some(other => other.x > 88 && other.x < 103)) {
        limit = Math.min(limit, .9 + car.bold * 1.9);
      }
      if (lane === 0 && channelled && car.x < 94 &&
          lanes[2].some(other => other.x > 98) && Math.floor(state.time / 6) % 2 === 0) {
        limit = Math.min(limit, 93 - car.x);
      }
      if (lane === 2) {
        const conflict = lanes[0].some(other => other.x > 94 && other.x < 105 + gap(other));
        if (conflict && (channelled || car.bold < .73)) limit = Math.min(limit, mission.merge - car.x - .8);
        if (car.x >= mission.merge && !conflict) car.lane = 0;
        if (car.lane === 2) limit = Math.min(limit, mission.merge + .15 - car.x);
      }
      const target = Math.min(max, Math.max(0, limit * .85));
      car.speed = target < car.speed ? target : Math.min(target, car.speed + dt * 3);
      car.x += direction * car.speed * dt;
      const shoulderOpen = !cones.some(cone => cone.x > car.x && cone.x < car.x + 12 && cone.z < -3.2);
      const desiredOffset = lane === 0 && car.type === 'bike' && car.bold > .60 &&
        car.speed < 6 && car.x < 150 && shoulderOpen ? -1.3 : 0;
      car.offset += (desiredOffset - car.offset) * Math.min(1, dt * 2);
      state.delay += dt * (1 - car.speed / max);
    });
    const waiting = state.wait[lane];
    state.delay += waiting.length * dt;
    const next = waiting[0];
    const last = cars.at(-1);
    if (next && (!last || (last.x - next.x) * direction > gap(last) + 2)) state.cars.push(waiting.shift());
  }

  state.cars = state.cars.filter(car => {
    if (car.x >= -1 && car.x <= mission.length + 1) return true;
    state.passed++;
    return false;
  });
}
