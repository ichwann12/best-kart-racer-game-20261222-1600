// main.js — race loop: input, physics, laps, checkpoints, items, collisions.
import { buildTrack, trackOutline, segmentAt, SEG_LEN, MAX_SPEED, PLAYER_Z } from './track.js';
import { plantPickups, useItem, ITEM_TYPES } from './items.js';
import { makeGrid, driveRival, raceStandings, playerPosition, ordinal } from './karts.js';
import { drawScene, formatTime } from './render.js';
import { unlockAudio, setEngine, playSound, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const TOTAL_LAPS = 3;

function newRace() {
  const segs = buildTrack();
  plantPickups(segs);
  const trackLen = segs.length * SEG_LEN;
  return {
    segs, outline: trackOutline(segs), trackLen,
    mode: 'menu', time: 0, raceTime: 0, countdown: 3.6,
    playerZ: 0, playerX: 0, speed: 0, speedRatio: 0, steerVisual: 0,
    lap: 1, totalLaps: TOTAL_LAPS, lapStart: 0, bestLap: Infinity, lastLap: 0,
    checkpointsHit: 0, position: 8, coins: 0,
    heldItem: null, boostTime: 0, shieldTime: 0, spinTime: 0, offroad: false,
    rivals: makeGrid(trackLen), peels: [], particles: [],
    bannerText: '', bannerUntil: 0, skyOffset: 0, finished: false, finishPos: 0,
    prevSegIndex: 0, bumpCooldown: 0,
  };
}
let state = newRace();
const keys = {};
let mouseSteer = 0;

function banner(text, secs = 2.2) {
  state.bannerText = text;
  state.bannerUntil = state.time + secs;
}
function burst(x, y, colors, n = 26, power = 260) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = power * (0.3 + Math.random());
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 140,
      life: 0.7 + Math.random() * 0.7, size: 3 + Math.random() * 5,
      color: colors[i % colors.length],
    });
  }
}

function startRace() {
  const keepMode = 'countdown';
  state = newRace();
  state.mode = keepMode;
  document.getElementById('menu').classList.add('hidden');
  document.getElementById('results').classList.add('hidden');
  unlockAudio();
  banner('🏮 PASAR MALAM GP', 2.6);
}

function finishRace() {
  state.finished = true;
  state.mode = 'finished';
  state.finishPos = playerPosition(state);
  playSound('finish');
  burst(W / 2, H * 0.35, ['#ef476f', '#ffd166', '#06d6a0', '#00bbf9', '#f15bb5'], 130, 420);
  const rows = raceStandings(state);
  document.getElementById('resultTitle').textContent =
    state.finishPos === 1 ? '🏆 1st — CHAMPION OF THE PASAR!' : `🏁 ${ordinal(state.finishPos)} place`;
  document.getElementById('resultList').innerHTML = rows.map(r =>
    `<li style="${r.isPlayer ? 'color:#ffd166;font-weight:900' : ''}">${r.isPlayer ? '⭐ ' : ''}${r.name}${r.isPlayer ? ` — ${formatTime(state.raceTime)} · best lap ${formatTime(state.bestLap)} · 🪙 ${state.coins}` : ''}</li>`).join('');
  setTimeout(() => document.getElementById('results').classList.remove('hidden'), 1400);
}

function spinOut(who) {
  if (who === 'player') {
    if (state.shieldTime > 0) { state.shieldTime = 0; banner('🍘 SHIELD SAVED YOU!'); playSound('shield'); return; }
    state.spinTime = 1.15; state.speed *= 0.25; banner('💫 SPUN OUT!'); playSound('spin');
    burst(W / 2, H - 150, ['#ffffff', '#ffd166'], 22, 200);
  }
}

function update(dt) {
  state.time += dt;
  state.particles = state.particles.filter(p => (p.life -= dt) > 0);
  for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt; }
  if (state.mode === 'menu' || state.mode === 'paused') return;

  if (state.mode === 'countdown') {
    const before = Math.ceil(state.countdown);
    state.countdown -= dt;
    if (Math.ceil(state.countdown) !== before && state.countdown > 0) playSound('count');
    if (state.countdown <= 0) { state.mode = 'race'; banner('🟢 GO! GO! GO!', 1.6); playSound('go'); }
    return;
  }
  state.raceTime += dt;
  const seg = segmentAt(state.segs, state.playerZ + PLAYER_Z);
  const speedPct = state.speed / MAX_SPEED;
  state.speedRatio = speedPct;
  const steerIn = ((keys.ArrowRight || keys.KeyD) ? 1 : 0) - ((keys.ArrowLeft || keys.KeyA) ? 1 : 0) + mouseSteer;
  const drifting = (keys.ShiftLeft || keys.ShiftRight) && steerIn !== 0 && speedPct > 0.35;
  const dx = dt * 2.1 * Math.min(1, speedPct * 1.6 + 0.12) * (drifting ? 1.55 : 1);
  state.playerX += steerIn * dx;
  state.steerVisual += (steerIn - state.steerVisual) * Math.min(1, dt * 9);
  state.playerX -= dx * speedPct * seg.curve * 0.31;      // centrifugal push
  state.skyOffset += seg.curve * speedPct * dt * 26;
  if (drifting && Math.random() < 0.75) {
    state.particles.push({ x: W / 2 - steerIn * 120, y: H - 42, vx: -steerIn * 90, vy: -40, life: 0.55, size: 7 + Math.random() * 7, color: '#ffffffaa' });
    if (!state.driftCharged) { state.driftTime = (state.driftTime || 0) + dt; if (state.driftTime > 0.9) { state.driftCharged = true; banner('💨 DRIFT BOOST READY — release Shift!'); } }
  } else {
    if (state.driftCharged) { state.boostTime = Math.max(state.boostTime, 1.1); playSound('boost'); }
    state.driftTime = 0; state.driftCharged = false;
  }

  const onAlley = seg.alley && state.playerX < -0.38 && state.playerX > -1.05;
  state.offroad = Math.abs(state.playerX) > 1 && !onAlley;
  if (onAlley && speedPct > 0.2 && Math.random() < 0.3) banner('🛺 JALAN TIKUS SHORTCUT!', 0.9);
  state.boostTime = Math.max(0, state.boostTime - dt);
  state.shieldTime = Math.max(0, state.shieldTime - dt);
  state.spinTime = Math.max(0, state.spinTime - dt);
  state.bumpCooldown = Math.max(0, state.bumpCooldown - dt);
  if (seg.boost && Math.abs(state.playerX) < 0.42 && speedPct > 0.15) {
    if (state.boostTime < 0.7) playSound('boost');
    state.boostTime = Math.max(state.boostTime, 0.85);
  }
  let top = MAX_SPEED * (state.boostTime > 0 ? 1.28 : 1) * (onAlley ? 1.06 : 1);
  if (state.offroad) top = MAX_SPEED * 0.34;
  const gas = keys.ArrowUp || keys.KeyW || state.autoGas;
  const brake = keys.ArrowDown || keys.KeyS;
  if (state.spinTime > 0) state.speed = Math.max(0, state.speed - MAX_SPEED * dt * 1.5);
  else if (gas) state.speed += MAX_SPEED * dt * (state.boostTime > 0 ? 0.62 : 0.42);
  else if (brake) state.speed -= MAX_SPEED * dt * 0.95;
  else state.speed -= MAX_SPEED * dt * 0.16;
  state.speed = Math.max(0, Math.min(state.speed, top + (state.speed > top ? MAX_SPEED * dt * 2 : 0)));
  if (state.speed > top) state.speed = Math.max(top, state.speed - MAX_SPEED * dt * 1.8);
  state.playerX = Math.max(-2.4, Math.min(2.4, state.playerX));
  state.playerZ += state.speed * dt;

  // rivals
  for (const r of state.rivals) {
    const ahead = segmentAt(state.segs, r.z + SEG_LEN * 6);
    driveRival(r, dt, ahead.curve, state.playerZ, state.raceTime);
    // rival vs peel
    for (const peel of state.peels) {
      if (Math.abs(r.z - peel.z) < 260 && Math.abs(r.off - peel.off) < 0.34 && r.spinTime <= 0) {
        r.spinTime = 1.4; banner(`🍌 ${r.name} slipped on your peel!`); playSound('spin');
      }
    }
    // player vs rival bump
    const dz = r.z - state.playerZ;
    if (Math.abs(dz) < 330 && Math.abs(r.off - state.playerX) < 0.42 && state.bumpCooldown <= 0) {
      state.bumpCooldown = 0.55;
      state.speed *= 0.78; r.speed *= 0.92;
      state.playerX += (state.playerX < r.off ? -0.16 : 0.16);
      banner(`💥 Bumped ${r.name}!`, 1.1); playSound('bump');
      burst(W / 2, H - 170, ['#ffd166', '#ffffff'], 14, 170);
    }
  }
  // player vs peel (rivals never drop, but your own old peel can bite next lap)
  for (const peel of state.peels) {
    if (peel.lap < state.lap && Math.abs(state.playerZ - peel.z - state.trackLen * (state.lap - peel.lap)) < 240
      && Math.abs(state.playerX - peel.off) < 0.3 && state.spinTime <= 0) spinOut('player');
  }
  state.peels = state.peels.filter(p => state.playerZ - p.z < state.trackLen * 1.2);

  // pickups
  for (const pk of seg.pickups) {
    if (pk.takenLap === state.lap) continue;
    if (Math.abs(state.playerX - pk.off) < 0.42) {
      pk.takenLap = state.lap;
      playSound('pickup');
      burst(W / 2, H - 210, [ITEM_TYPES[pk.type].color, '#ffffff'], 18, 190);
      if (pk.type === 'koin') {
        state.coins += 5; state.boostTime = Math.max(state.boostTime, 0.7);
        banner('🪙 +5 KOIN EMAS!');
      } else if (!state.heldItem) {
        state.heldItem = pk.type;
        banner(`${ITEM_TYPES[pk.type].icon} ${ITEM_TYPES[pk.type].name} — SPACE to use`);
      } else {
        state.coins += 2; banner('🪙 +2 (item slot full)');
      }
    }
  }
  // checkpoints + laps by segment crossing
  if (seg.index !== state.prevSegIndex) {
    if (seg.checkpoint && seg.checkpoint > state.checkpointsHit) {
      state.checkpointsHit = seg.checkpoint;
      banner(`◆ CHECKPOINT ${seg.checkpoint}/3`, 1.3); playSound('lap');
    }
    if (seg.finish && state.prevSegIndex > seg.index + 20 || (seg.finish && state.playerZ > state.trackLen * state.lap - SEG_LEN * 4 && state.raceTime > 5)) {
      // handled below by distance, kept simple and robust
    }
    state.prevSegIndex = seg.index;
  }
  const lapLine = state.trackLen * state.lap;
  if (state.playerZ >= lapLine && !state.finished) {
    const lapTime = state.raceTime - state.lapStart;
    state.lapStart = state.raceTime;
    if (state.lap >= 1 && lapTime > 8) { state.lastLap = lapTime; state.bestLap = Math.min(state.bestLap, lapTime); }
    if (state.lap >= TOTAL_LAPS) { finishRace(); }
    else {
      state.lap += 1; state.checkpointsHit = 0;
      banner(state.lap === TOTAL_LAPS ? '🏁 FINAL LAP!' : `🏁 LAP ${state.lap}/${TOTAL_LAPS} — ${formatTime(lapTime)}`, 2.4);
      playSound('lap');
      burst(W / 2, H * 0.3, ['#ffd166', '#06d6a0', '#ef476f'], 40, 300);
    }
  }
  state.position = playerPosition(state);
  setEngine(speedPct, state.boostTime > 0);
}

// --- input ---
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  unlockAudio();
  if (e.code === 'Space') useItem(state, { banner, sound: playSound });
  if (e.code === 'KeyP') {
    if (state.mode === 'race') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'race';
  }
  if (e.code === 'KeyM') banner(toggleMute() ? '🔇 sound off' : '🔊 sound on', 1.2);
  if (e.code === 'KeyR' && state.mode === 'race') { state.playerX = 0; state.speed *= 0.4; banner('↩ back on track'); }
  if (e.code === 'Enter' && state.mode === 'menu') startRace();
});
addEventListener('keyup', e => { keys[e.code] = false; });
canvas.addEventListener('pointerdown', e => {
  unlockAudio();
  const r = canvas.getBoundingClientRect();
  mouseSteer = (e.clientX - r.left) / r.width < 0.5 ? -1 : 1;
  state.autoGas = true;
});
addEventListener('pointerup', () => { mouseSteer = 0; state.autoGas = false; });
document.getElementById('startBtn').addEventListener('click', startRace);
document.getElementById('againBtn').addEventListener('click', startRace);

// --- deterministic staging for screenshots: ?shot=grid|race|item|finish ---
function stageShot(kind) {
  document.getElementById('menu').classList.add('hidden');
  state.mode = 'race'; state.autoGas = true;
  if (kind === 'grid') {
    state.mode = 'countdown'; state.countdown = 2.4; state.raceTime = 0;
  } else if (kind === 'race') {
    state.playerZ = state.trackLen * 0.30; state.lap = 2; state.raceTime = 74.6;
    state.bestLap = 68.4; state.checkpointsHit = 1; state.speed = MAX_SPEED * 0.92;
    state.playerX = 0.42; state.heldItem = 'cabai'; state.coins = 15;
    state.rivals.forEach((r, i) => { r.z = state.playerZ + (i - 2) * 2700 + 1600; r.off = [-0.5, 0.35, -0.1, 0.55, -0.62, 0.1, 0.45][i]; r.speed = MAX_SPEED * 0.9; });
    banner('🌶 CABAI TURBO READY!', 99);
  } else if (kind === 'item') {
    state.playerZ = state.trackLen * 0.585; state.lap = 2; state.raceTime = 96.2;
    state.bestLap = 71.9; state.checkpointsHit = 2; state.speed = MAX_SPEED * 1.05;
    state.playerX = 0.18; state.heldItem = 'kerupuk'; state.shieldTime = 8; state.boostTime = 1.8; state.coins = 25;
    state.rivals.forEach((r, i) => { r.z = state.playerZ + (i - 3) * 3000 + 3200; r.off = [0.5, -0.45, 0.05, -0.6, 0.62, -0.15, 0.3][i]; r.speed = MAX_SPEED * 0.9; });
    state.peels.push({ z: state.playerZ + 2600, off: -0.3, lap: 2, born: 90 });
    banner('🍘 KERUPUK SHIELD!', 99);
  } else if (kind === 'finish') {
    state.playerZ = state.trackLen * 2.965; state.lap = 3; state.raceTime = 205.4;
    state.bestLap = 66.8; state.checkpointsHit = 3; state.speed = MAX_SPEED * 0.98;
    state.playerX = 0.05; state.heldItem = 'pisang'; state.coins = 40; state.boostTime = 1.2;
    state.rivals.forEach((r, i) => { r.z = state.playerZ + [5600, 3600, -2400, -4200, -6000, -7800, -9600][i]; r.off = [-0.5, 0.45, -0.15, 0.6, -0.62, 0.2, -0.35][i]; r.speed = MAX_SPEED * 0.9; });
    banner('🏁 FINAL LAP!', 99);
    burst(W / 2, H * 0.28, ['#ef476f', '#ffd166', '#06d6a0', '#00bbf9'], 70, 340);
  }
  state.position = playerPosition(state);
  state.speedRatio = state.speed / MAX_SPEED;
}
const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt); else { state.time += dt; state.particles = state.particles.filter(p => (p.life -= dt) > 0); for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt; } }
  drawScene(ctx, W, H, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
