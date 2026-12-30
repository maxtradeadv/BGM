const transition = (value, start, end) => {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
};

function forecast(seed, block) {
  let value = (seed ^ Math.imul(block, 0x45d9f3b)) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  const roll = ((value ^ (value >>> 16)) >>> 0) / 4294967296;
  if (roll < .31) return { cloud: 1, rain: 1 };
  if (roll < .68) return { cloud: .72, rain: 0 };
  return { cloud: .08, rain: 0 };
}

export function skyAt(cityMinutes, seed) {
  const minute = ((cityMinutes % 1440) + 1440) % 1440;
  const daylight = transition(minute, 325, 435) * (1 - transition(minute, 1030, 1145));
  const warm = transition(minute, 325, 375) * (1 - transition(minute, 392, 450)) +
    transition(minute, 1010, 1065) * (1 - transition(minute, 1080, 1145));
  const block = Math.floor(cityMinutes / 70);
  const progress = cityMinutes - block * 70;
  const previous = forecast(seed, block - 1);
  const current = forecast(seed, block);
  const mix = transition(progress, 0, 12);
  const cloud = previous.cloud + (current.cloud - previous.cloud) * mix;
  const rain = previous.rain + (current.rain - previous.rain) * mix;
  const wet = Math.max(rain, previous.rain * (1 - transition(progress, 5, 32)));
  return { daylight, warm, cloud, rain, wet, minute,
    label: rain > .22 ? 'Hujan' : cloud > .4 ? 'Mendung' : 'Cerah' };
}
