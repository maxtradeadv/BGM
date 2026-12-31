// Jam lokal Indonesia. Gunakan jadwal ini sebagai profil lalu lintas permainan jalan raya.
const periods = {
  'sepi': { rates: [1.15, .95, 1], bikes: .36, population: 18 },
  'sedang': { rates: [2, 1.5, 1.8], bikes: .45, population: 30 },
  'padat': { rates: [2.8, 2.1, 2.5], bikes: .52, population: 46 },
  'super padat': { rates: [3.8, 3, 3.4], bikes: .58, population: 64 },
};

export const indonesianTrafficHours = [
  { start: 6 * 60 + 30, end: 7 * 60 + 30, period: 'super padat' },
  { start: 8 * 60, end: 9 * 60, period: 'sedang' },
  { start: 9 * 60, end: 10 * 60, period: 'padat' },
  { start: 11 * 60 + 30, end: 12 * 60 + 30, period: 'padat' },
  { start: 15 * 60, end: 15 * 60 + 30, period: 'sedang' },
  { start: 16 * 60, end: 18 * 60, period: 'super padat' },
];

export function trafficProfile(minute) {
  const dayMinute = ((minute % 1440) + 1440) % 1440;
  const period = indonesianTrafficHours.find(({start,end})=>dayMinute>=start && dayMinute<end)?.period ?? 'sepi';
  return {period,...periods[period]};
}
