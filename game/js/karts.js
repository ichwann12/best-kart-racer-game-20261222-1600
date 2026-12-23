// karts.js — the eight racers: you plus seven AI rivals with names and colours.
import { MAX_SPEED } from './track.js';

export const RIVALS = [
  { name: 'Sinta',  color: '#ef476f', skill: 0.965 },
  { name: 'Bimo',   color: '#06d6a0', skill: 0.945 },
  { name: 'Rara',   color: '#ffd166', skill: 0.930 },
  { name: 'Dimas',  color: '#118ab2', skill: 0.915 },
  { name: 'Ayu',    color: '#9b5de5', skill: 0.900 },
  { name: 'Fajar',  color: '#f15bb5', skill: 0.885 },
  { name: 'Laras',  color: '#00bbf9', skill: 0.870 },
];
export const PLAYER = { name: 'YOU', color: '#ffb703' };

// Grid: rivals staggered ahead of the player, who starts 8th and must fight up.
export function makeGrid(trackLength) {
  return RIVALS.map((r, i) => ({
    ...r, isPlayer: false, number: [3, 5, 1, 8, 2, 6, 4][i],
    z: (7 - i) * 1450 + 900,           // absolute progress along the race
    off: (i % 2 ? 0.45 : -0.45),
    lane: (i % 2 ? 0.45 : -0.45),
    speed: 0, spinTime: 0, wobble: i * 1.7, finishedAt: 0,
    trackLength,
  }));
}

// One AI step: chase a racing line, ease for curves, mild rubber-banding.
export function driveRival(r, dt, curveAhead, playerZ, raceTime) {
  if (r.spinTime > 0) {
    r.spinTime -= dt;
    r.speed = Math.max(0, r.speed - MAX_SPEED * dt * 1.4);
    r.z += r.speed * dt;
    return;
  }
  const gap = r.z - playerZ;                       // + ahead of player
  const band = gap > 9000 ? 0.94 : gap < -9000 ? 1.05 : 1;
  const curveBrake = 1 - Math.min(0.34, Math.abs(curveAhead) * 0.055);
  const target = MAX_SPEED * r.skill * band * curveBrake;
  const accel = r.speed < target ? MAX_SPEED * 0.32 : MAX_SPEED * 0.9;
  r.speed += Math.sign(target - r.speed) * Math.min(Math.abs(target - r.speed), accel * dt);
  r.lane += Math.sin(raceTime * 0.35 + r.wobble) * dt * 0.12;
  r.lane = Math.max(-0.72, Math.min(0.72, r.lane));
  r.off += (r.lane - r.off) * Math.min(1, dt * 1.6);
  r.z += r.speed * dt;
}

export function raceStandings(state) {
  const rows = [
    { name: PLAYER.name, color: PLAYER.color, z: state.playerZ, isPlayer: true },
    ...state.rivals.map(r => ({ name: r.name, color: r.color, z: r.z, isPlayer: false })),
  ];
  return rows.sort((a, b) => b.z - a.z);
}
export function playerPosition(state) {
  return raceStandings(state).findIndex(r => r.isPlayer) + 1;
}
export function ordinal(n) { return n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th'); }
