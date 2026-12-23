// track.js — the pasar malam circuit: segments, curves, hills, scenery plan.
export const SEG_LEN = 200;
export const ROAD_W = 2100;
export const RUMBLE = 3;
export const DRAW_DIST = 110;
export const CAM_H = 1150;
export const CAM_DEPTH = 0.84;
export const PLAYER_Z = CAM_H * CAM_DEPTH;
export const MAX_SPEED = SEG_LEN * 62;

const STALLS = [
  ['SATE', '#e63946'], ['BAKSO', '#f4a261'], ['ES TEH', '#2a9d8f'],
  ['MARTABAK', '#e9c46a'], ['KOPI', '#9b5de5'], ['SOTO', '#00bbf9'],
  ['NASI UDUK', '#f15bb5'], ['CILOK', '#fee440'], ['WARUNG', '#06d6a0'],
  ['GORENGAN', '#ef476f'], ['MIE AYAM', '#118ab2'], ['JAMU', '#8ac926'],
];

export function buildTrack() {
  const segs = [];
  const add = (curve, y) => {
    const n = segs.length;
    segs.push({
      index: n, curve, y1: n ? segs[n - 1].y2 : 0, y2: y,
      sprites: [], pickups: [], boost: false, checkpoint: 0, finish: false,
      alley: false, colorBand: Math.floor(n / RUMBLE) % 2,
    });
  };
  const road = (enter, hold, leave, curve, hill) => {
    const startY = segs.length ? segs[segs.length - 1].y2 : 0;
    const total = enter + hold + leave;
    for (let i = 0; i < enter; i++) add(curve * (i / enter), startY + hill * (i / total));
    for (let i = 0; i < hold; i++) add(curve, startY + hill * ((enter + i) / total));
    for (let i = 0; i < leave; i++) add(curve * (1 - i / leave), startY + hill * ((enter + hold + i) / total));
  };
  road(18, 18, 18, 0, 0);          // start straight past the gate
  road(16, 22, 16, 2.2, 500);      // lantern bend, climbing
  road(14, 18, 14, -3.4, -300);    // sate-stall esses
  road(20, 26, 20, 4.6, 900);      // bianglala sweeper
  road(12, 14, 12, -2.0, -700);    // downhill warung dip
  road(18, 24, 18, -5.2, 400);     // tight batik hairpin (alley inside)
  road(16, 20, 16, 3.0, -900);     // river-bridge descent
  road(22, 22, 22, 0, 0);          // home straight
  // close the loop back to height zero
  const lastY = segs[segs.length - 1].y2;
  for (let i = 0; i < segs.length; i++) segs[i].y2 -= lastY * (i / segs.length);
  for (let i = 1; i < segs.length; i++) segs[i].y1 = segs[i - 1].y2;
  segs[0].y1 = segs[segs.length - 1].y2;

  segs.forEach((s, i) => {
    if (i % 6 === 0) s.sprites.push({ kind: 'stall', side: -1, off: -2.5 - (i % 12) / 9, label: STALLS[(i / 6 | 0) % STALLS.length] });
    if (i % 6 === 3) s.sprites.push({ kind: 'stall', side: 1, off: 2.5 + (i % 12) / 10, label: STALLS[((i / 6 | 0) + 5) % STALLS.length] });
    if (i % 4 === 1) s.sprites.push({ kind: 'lantern', side: i % 8 < 4 ? -1 : 1, off: (i % 8 < 4 ? -1.35 : 1.35) });
    if (i % 17 === 8) s.sprites.push({ kind: 'palm', side: i % 34 < 17 ? 1 : -1, off: (i % 34 < 17 ? 3.4 : -3.4) });
    if (i % 29 === 12) s.sprites.push({ kind: 'tent', side: i % 58 < 29 ? -1 : 1, off: (i % 58 < 29 ? -4.2 : 4.2) });
  });
  // boost pads on corner exits and down the home straight
  [70, 71, 128, 129, 196, 197, 252, 253, 318, 319].forEach(i => { if (segs[i]) segs[i].boost = true; });
  // the dirt shortcut alley inside the hairpin: faster, bumpier, signed
  for (let i = 208; i < 238 && segs[i]; i++) segs[i].alley = true;
  if (segs[206]) segs[206].sprites.push({ kind: 'sign', side: -1, off: -1.7, label: ['JALAN TIKUS →', '#ffd166'] });
  // quarter checkpoints + finish line
  const q = Math.floor(segs.length / 4);
  [q, q * 2, q * 3].forEach((i, k) => { segs[i].checkpoint = k + 1; segs[i].sprites.push({ kind: 'arch', side: 0, off: 0, label: [`CHECKPOINT ${k + 1}`, '#7ef0c9'] }); });
  segs[4].finish = true;
  segs[3].sprites.push({ kind: 'arch', side: 0, off: 0, label: ['PASAR MALAM GP', '#ffd166'] });
  return segs;
}

export function segmentAt(segs, z) {
  const n = segs.length;
  const idx = Math.floor(z / SEG_LEN) % n;
  return segs[(idx + n) % n];
}

// Minimap outline: a schematic closed loop of the circuit (pseudo-3D curves
// are not real geometry, so the map is drawn as the loop it represents).
export function trackOutline(segs) {
  return segs.map((_, i) => {
    const a = (i / segs.length) * Math.PI * 2 - Math.PI / 2;
    const r = 1 + 0.16 * Math.sin(3 * a + 1.1) + 0.07 * Math.sin(5 * a);
    return [0.5 + 0.44 * r * Math.cos(a), 0.5 + 0.42 * r * Math.sin(a)];
  });
}
