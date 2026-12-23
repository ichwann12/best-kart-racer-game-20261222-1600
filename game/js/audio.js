// audio.js — tiny WebAudio synth: engine hum, pickups, countdown, finish fanfare.
let ctx = null, engineOsc = null, engineGain = null, muted = false;

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 900;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
  } catch { ctx = null; }
}
export function setEngine(speedRatio, boosting) {
  if (!ctx || muted) { if (engineGain) engineGain.gain.value = 0; return; }
  engineOsc.frequency.value = 55 + speedRatio * 165 + (boosting ? 40 : 0);
  engineGain.gain.value = 0.015 + speedRatio * 0.035;
}
export function toggleMute() { muted = !muted; if (muted && engineGain) engineGain.gain.value = 0; return muted; }

function tone(freq, at, dur, type = 'sine', vol = 0.12) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
}
export function playSound(kind) {
  if (!ctx || muted) return;
  if (kind === 'pickup') { tone(880, 0, .12, 'triangle'); tone(1318, .08, .16, 'triangle'); }
  else if (kind === 'boost') { tone(220, 0, .4, 'sawtooth', .08); tone(660, .12, .35, 'sawtooth', .06); }
  else if (kind === 'shield') { tone(523, 0, .2, 'sine'); tone(784, .1, .25, 'sine'); }
  else if (kind === 'drop') tone(392, 0, .15, 'square', .06);
  else if (kind === 'spin') { tone(700, 0, .45, 'square', .07); tone(300, .18, .4, 'square', .07); }
  else if (kind === 'bump') tone(110, 0, .18, 'square', .12);
  else if (kind === 'count') tone(440, 0, .18, 'square', .1);
  else if (kind === 'go') { tone(880, 0, .4, 'square', .12); tone(1320, .05, .4, 'triangle', .1); }
  else if (kind === 'lap') { tone(659, 0, .15, 'triangle'); tone(988, .12, .25, 'triangle'); }
  else if (kind === 'finish') [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * .14, .35, 'triangle', .13));
}
