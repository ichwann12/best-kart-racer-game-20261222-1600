// render.js — pseudo-3D pasar malam: sky, bianglala, road, stalls, karts, HUD.
import { SEG_LEN, ROAD_W, DRAW_DIST, CAM_H, CAM_DEPTH, PLAYER_Z, segmentAt } from './track.js';
import { ITEM_TYPES } from './items.js';
import { ordinal } from './karts.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const overlap = (x1, w1, x2, w2, p = 1) => {
  const h1 = w1 * p / 2, h2 = w2 * p / 2;
  return !(x1 + h1 < x2 - h2 || x1 - h1 > x2 + h2);
};
export { overlap };

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function project(p, cameraX, cameraY, cameraZ, W, H) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(W / 2 + p.scale * p.camera.x * W / 2);
  p.screen.y = Math.round(H / 2 - p.scale * p.camera.y * H / 2);
  p.screen.w = Math.round(p.scale * ROAD_W * W / 2);
}

export function prepareSegments(state, W, H) {
  const segs = state.segs, trackLen = segs.length * SEG_LEN;
  const position = ((state.playerZ % trackLen) + trackLen) % trackLen;
  const base = segmentAt(segs, position);
  const basePct = (position % SEG_LEN) / SEG_LEN;
  const playerSeg = segmentAt(segs, position + PLAYER_Z);
  const playerPct = ((position + PLAYER_Z) % SEG_LEN) / SEG_LEN;
  const playerY = lerp(playerSeg.y1, playerSeg.y2, playerPct);
  let maxY = H, x = 0, dx = -(base.curve * basePct);
  state.view = { base, playerSeg, playerY, position };
  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = segs[(base.index + n) % segs.length];
    seg.looped = seg.index < base.index;
    seg.fog = Math.pow(n / DRAW_DIST, 2);
    seg.clip = maxY;
    const camZ = position - (seg.looped ? trackLen : 0);
    seg.p1 = seg.p1 || { world: {}, camera: {}, screen: {} };
    seg.p2 = seg.p2 || { world: {}, camera: {}, screen: {} };
    seg.p1.world = { x: 0, y: seg.y1, z: seg.index * SEG_LEN };
    seg.p2.world = { x: 0, y: seg.y2, z: (seg.index + 1) * SEG_LEN };
    project(seg.p1, state.playerX * ROAD_W - x, playerY + CAM_H, camZ, W, H);
    project(seg.p2, state.playerX * ROAD_W - x - dx, playerY + CAM_H, camZ, W, H);
    x += dx; dx += seg.curve;
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    seg.visible = true;
    maxY = seg.p1.screen.y;
  }
}

function drawSky(ctx, W, H, state) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, '#160a38'); g.addColorStop(0.45, '#4a156b');
  g.addColorStop(0.78, '#c73e6d'); g.addColorStop(1, '#ff9e5e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // stars + moon
  ctx.fillStyle = '#ffffffcc';
  for (let i = 0; i < 90; i++) {
    const sx = ((i * 173.3) % W), sy = ((i * 97.7) % (H * 0.34));
    ctx.globalAlpha = 0.35 + ((i * 7) % 10) / 16;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(W * 0.86, H * 0.13, 34, 0, 7); ctx.fill();
  ctx.fillStyle = '#2a1052'; ctx.beginPath(); ctx.arc(W * 0.86 + 15, H * 0.13 - 8, 30, 0, 7); ctx.fill();
  drawFerrisWheel(ctx, W * 0.16 - (state.skyOffset % 60), H * 0.40, H * 0.30, state.time);
  drawFerrisWheel(ctx, W * 0.94 - (state.skyOffset % 40), H * 0.44, H * 0.17, -state.time * 0.7);
  // mountain + rooftops silhouette
  ctx.fillStyle = '#2d1454'; ctx.beginPath(); ctx.moveTo(0, H * 0.52);
  for (let i = 0; i <= 10; i++) ctx.lineTo(W * i / 10, H * (0.52 - 0.10 * Math.abs(Math.sin(i * 1.7 + 1))));
  ctx.lineTo(W, H * 0.58); ctx.lineTo(0, H * 0.58); ctx.fill();
  ctx.fillStyle = '#1d0b3d';
  for (let i = 0; i < 16; i++) {
    const bw = W / 15, bh = H * (0.05 + ((i * 37) % 10) / 130);
    ctx.fillRect(i * bw - (state.skyOffset * 0.4 % bw), H * 0.58 - bh, bw - 4, bh);
    ctx.fillStyle = '#ffd166';
    for (let wnd = 0; wnd < 3; wnd++) if ((i + wnd) % 2) ctx.fillRect(i * bw + 8 + wnd * 16, H * 0.58 - bh + 10 + wnd * 12, 5, 7);
    ctx.fillStyle = '#1d0b3d';
  }
  // festival ground
  const gg = ctx.createLinearGradient(0, H * 0.55, 0, H);
  gg.addColorStop(0, '#3b2158'); gg.addColorStop(1, '#170b33');
  ctx.fillStyle = gg; ctx.fillRect(0, H * 0.55, W, H * 0.45);
}

function drawFerrisWheel(ctx, cx, cy, r, t) {
  ctx.save(); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
  ctx.shadowColor = '#ffb703'; ctx.shadowBlur = 12;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.72, 0, 7); ctx.stroke();
  const cols = ['#ef476f', '#06d6a0', '#ffd166', '#00bbf9', '#f15bb5', '#fee440'];
  for (let i = 0; i < 12; i++) {
    const a = t * 0.12 + i * Math.PI / 6;
    const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
    ctx.strokeStyle = '#ffffff88'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(px, py); ctx.stroke();
    ctx.fillStyle = cols[i % cols.length];
    ctx.beginPath(); ctx.arc(px, py, Math.max(4, r * 0.055), 0, 7); ctx.fill();
    ctx.fillRect(px - r * 0.05, py + 2, r * 0.1, r * 0.07);
  }
  ctx.shadowBlur = 0; ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - r * 0.55, cy + r * 1.25);
  ctx.moveTo(cx, cy); ctx.lineTo(cx + r * 0.55, cy + r * 1.25); ctx.stroke();
  ctx.restore();
}

function drawRoad(ctx, W, H, state) {
  const segs = state.segs, base = state.view.base;
  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = segs[(base.index + n) % segs.length];
    if (!seg.visible) continue;
    seg.visible = false;
    const p1 = seg.p1.screen, p2 = seg.p2.screen, band = seg.colorBand;
    const grass = band ? '#2e1a52' : '#341f5e';
    const rumble = band ? '#e63946' : '#fff3d6';
    const road = seg.finish ? '#3a3a4a' : (band ? '#45455c' : '#4c4c64');
    ctx.fillStyle = grass; ctx.fillRect(0, p2.y, W, p1.y - p2.y);
    const r1 = p1.w / 7, r2 = p2.w / 7, l1 = p1.w / 42, l2 = p2.w / 42;
    poly(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, rumble);
    poly(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, rumble);
    poly(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, road);
    if (seg.alley) { // dirt shortcut strip inside the hairpin
      poly(ctx, p1.x - p1.w, p1.y, p1.x - p1.w * 0.38, p1.y, p2.x - p2.w * 0.38, p2.y, p2.x - p2.w, p2.y, band ? '#8a5a33' : '#9c6a3d');
    }
    if (seg.boost) {
      const bw1 = p1.w * 0.34, bw2 = p2.w * 0.34;
      poly(ctx, p1.x - bw1, p1.y, p1.x + bw1, p1.y, p2.x + bw2, p2.y, p2.x - bw2, p2.y, '#ffb703');
      poly(ctx, p1.x - bw1 * 0.55, p1.y, p1.x + bw1 * 0.55, p1.y, p2.x + bw2 * 0.55, p2.y, p2.x - bw2 * 0.55, p2.y, '#ffe29a');
    }
    if (seg.finish) {
      for (let i = 0; i < 10; i++) {
        const fx1 = p1.x - p1.w + (2 * p1.w * i / 10), fx2 = p1.x - p1.w + (2 * p1.w * (i + 1) / 10);
        const gx1 = p2.x - p2.w + (2 * p2.w * i / 10), gx2 = p2.x - p2.w + (2 * p2.w * (i + 1) / 10);
        poly(ctx, fx1, p1.y, fx2, p1.y, gx2, p2.y, gx1, p2.y, i % 2 ? '#111' : '#fff');
      }
    } else if (band) {
      poly(ctx, p1.x - l1, p1.y, p1.x + l1, p1.y, p2.x + l2, p2.y, p2.x - l2, p2.y, '#ffd166');
      poly(ctx, p1.x - p1.w * 0.52 - l1, p1.y, p1.x - p1.w * 0.52 + l1, p1.y, p2.x - p2.w * 0.52 + l2, p2.y, p2.x - p2.w * 0.52 - l2, p2.y, '#ffffff99');
      poly(ctx, p1.x + p1.w * 0.52 - l1, p1.y, p1.x + p1.w * 0.52 + l1, p1.y, p2.x + p2.w * 0.52 + l2, p2.y, p2.x + p2.w * 0.52 - l2, p2.y, '#ffffff99');
    }
    if (seg.fog > 0.02) {
      ctx.globalAlpha = seg.fog * 0.55; ctx.fillStyle = '#5b2a72';
      ctx.fillRect(0, p2.y, W, p1.y - p2.y); ctx.globalAlpha = 1;
    }
  }
}

function segPoint(seg, pct) {
  return {
    x: lerp(seg.p1.screen.x, seg.p2.screen.x, pct),
    y: lerp(seg.p1.screen.y, seg.p2.screen.y, pct),
    w: lerp(seg.p1.screen.w, seg.p2.screen.w, pct),
    scale: lerp(seg.p1.scale, seg.p2.scale, pct),
  };
}

function drawStall(ctx, x, y, w, label) {
  const h = w * 0.78, [text, color] = label;
  ctx.fillStyle = '#00000055'; ctx.beginPath(); ctx.ellipse(x, y, w * 0.55, w * 0.07, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#5b3a29'; ctx.fillRect(x - w / 2, y - h * 0.62, w, h * 0.62);
  ctx.fillStyle = '#ffe8c2'; ctx.fillRect(x - w * 0.44, y - h * 0.56, w * 0.88, h * 0.34);
  // goods on the counter
  const goods = ['#ef476f', '#ffd166', '#06d6a0', '#f15bb5', '#00bbf9'];
  for (let i = 0; i < 5; i++) { ctx.fillStyle = goods[i]; ctx.beginPath(); ctx.arc(x - w * 0.32 + i * w * 0.16, y - h * 0.40, w * 0.055, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#7c4a21'; ctx.fillRect(x - w / 2, y - h * 0.30, w, h * 0.08);
  // striped awning
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#fff3d6' : color;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.58 + i * w * 0.193, y - h * 0.62);
    ctx.lineTo(x - w * 0.50 + i * w * 0.193, y - h);
    ctx.lineTo(x - w * 0.50 + (i + 1) * w * 0.193, y - h);
    ctx.lineTo(x - w * 0.58 + (i + 1) * w * 0.193, y - h * 0.62);
    ctx.fill();
  }
  if (w > 46) {
    ctx.fillStyle = color; ctx.fillRect(x - w * 0.42, y - h * 1.22, w * 0.84, h * 0.24);
    ctx.fillStyle = '#fff'; ctx.font = `900 ${Math.max(9, w * 0.13)}px Trebuchet MS, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y - h * 1.09);
  }
  // string lights
  ctx.fillStyle = '#ffe29a'; ctx.shadowColor = '#ffb703'; ctx.shadowBlur = w > 60 ? 10 : 0;
  for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(x - w * 0.44 + i * w * 0.22, y - h * 0.60 + Math.sin(i * 1.4) * w * 0.02, Math.max(1.6, w * 0.022), 0, 7); ctx.fill(); }
  ctx.shadowBlur = 0;
}

function drawLantern(ctx, x, y, w) {
  const h = w * 2.6;
  ctx.strokeStyle = '#2b1a12'; ctx.lineWidth = Math.max(1.5, w * 0.07);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke();
  const cols = ['#ef476f', '#ffd166', '#06d6a0'];
  for (let i = 0; i < 3; i++) {
    const ly = y - h + i * w * 0.62, c = cols[i];
    ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = w > 24 ? 16 : 0;
    ctx.beginPath(); ctx.ellipse(x, ly, w * 0.30, w * 0.40, 0, 0, 7); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = '#00000044'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(x, ly, w * 0.16, w * 0.40, 0, 0, 7); ctx.stroke();
  }
}

function drawArch(ctx, seg, label) {
  const p = segPoint(seg, 0), w = p.w, h = w * 1.05;
  if (w < 24) return;
  ctx.fillStyle = '#7c1d5e';
  ctx.fillRect(p.x - w * 1.18, p.y - h, w * 0.09, h);
  ctx.fillRect(p.x + w * 1.09, p.y - h, w * 0.09, h);
  ctx.fillStyle = '#2a1052'; ctx.fillRect(p.x - w * 1.22, p.y - h - w * 0.30, w * 2.44, w * 0.32);
  ctx.strokeStyle = label[1]; ctx.lineWidth = Math.max(2, w * 0.03);
  ctx.strokeRect(p.x - w * 1.22, p.y - h - w * 0.30, w * 2.44, w * 0.32);
  const cols = ['#ef476f', '#ffd166', '#06d6a0', '#00bbf9', '#f15bb5'];
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = cols[i % 5];
    const fx = p.x - w * 1.15 + i * w * 0.177;
    ctx.beginPath(); ctx.moveTo(fx, p.y - h + 2); ctx.lineTo(fx + w * 0.15, p.y - h + 2); ctx.lineTo(fx + w * 0.075, p.y - h + w * 0.16); ctx.fill();
  }
  if (w > 55) {
    ctx.fillStyle = label[1]; ctx.font = `900 ${w * 0.20}px Trebuchet MS, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label[0], p.x, p.y - h - w * 0.13);
  }
}

function drawSprite(ctx, seg, sprite) {
  const p = segPoint(seg, 0);
  const x = p.x + sprite.off * p.w, y = p.y;
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, ctx.canvas.width, seg.clip); ctx.clip();
  if (sprite.kind === 'stall') drawStall(ctx, x, y, p.w * 0.95, sprite.label);
  else if (sprite.kind === 'lantern') drawLantern(ctx, x, y, p.w * 0.20);
  else if (sprite.kind === 'arch') drawArch(ctx, seg, sprite.label);
  else if (sprite.kind === 'sign') {
    const w = p.w * 0.85, h = w * 0.34;
    ctx.fillStyle = '#5b3a29'; ctx.fillRect(x - 3, y - h * 2.1, 6, h * 2.1);
    ctx.fillStyle = '#7c4a21'; ctx.fillRect(x - w / 2, y - h * 2.5, w, h);
    if (w > 50) { ctx.fillStyle = '#ffd166'; ctx.font = `900 ${w * 0.16}px Trebuchet MS, sans-serif`; ctx.textAlign = 'center'; ctx.fillText(sprite.label[0], x, y - h * 2.5 + h * 0.68); }
  } else if (sprite.kind === 'palm') {
    const h = p.w * 1.5;
    ctx.strokeStyle = '#4a2f1d'; ctx.lineWidth = Math.max(2, p.w * 0.05);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + p.w * 0.2, y - h * 0.6, x + p.w * 0.34, y - h); ctx.stroke();
    ctx.strokeStyle = '#1f9d63'; ctx.lineWidth = Math.max(2, p.w * 0.045);
    for (let i = 0; i < 6; i++) {
      const a = -0.3 - i * 0.45;
      ctx.beginPath(); ctx.moveTo(x + p.w * 0.34, y - h);
      ctx.quadraticCurveTo(x + p.w * 0.34 + Math.cos(a) * p.w * 0.5, y - h + Math.sin(a) * p.w * 0.4 - p.w * 0.18,
        x + p.w * 0.34 + Math.cos(a) * p.w * 0.85, y - h + Math.sin(a) * p.w * 0.55 + p.w * 0.22);
      ctx.stroke();
    }
  } else if (sprite.kind === 'tent') {
    const w = p.w * 1.7, h = w * 0.72;
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#fff3d6' : '#c73e6d';
      ctx.beginPath(); ctx.moveTo(x, y - h);
      ctx.lineTo(x - w / 2 + i * w / 6, y - h * 0.34); ctx.lineTo(x - w / 2 + (i + 1) * w / 6, y - h * 0.34); ctx.fill();
    }
    ctx.fillStyle = '#3b2158'; ctx.fillRect(x - w * 0.42, y - h * 0.34, w * 0.84, h * 0.34);
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(x, y - h - w * 0.03, Math.max(2, w * 0.03), 0, 7); ctx.fill();
  }
  ctx.restore();
}

export function drawKart(ctx, x, y, w, color, name, opts = {}) {
  const h = w * 0.86, steer = opts.steer || 0, spin = opts.spin || 0;
  ctx.save(); ctx.translate(x, y);
  if (spin > 0) ctx.rotate(Math.sin(spin * 14) * 0.5);
  ctx.rotate(steer * 0.05);
  ctx.fillStyle = '#00000066'; ctx.beginPath(); ctx.ellipse(0, -h * 0.01, w * 0.50, h * 0.09, 0, 0, 7); ctx.fill();
  // canopy hood behind the driver (becak signature), drawn first
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(5, w * 0.11); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, -h * 0.46, w * 0.32, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke();
  ctx.fillStyle = '#ffffff33';
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-w * 0.24 + i * w * 0.16, -h * 0.66 + Math.abs(i - 1.5) * h * 0.05, w * 0.028, 0, 7); ctx.fill(); }
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Math.max(2, w * 0.022);
  ctx.beginPath(); ctx.arc(0, -h * 0.46, w * 0.34, Math.PI, 0); ctx.stroke();
  // rear wheels + mudguards
  [-0.40, 0.40].forEach(wx => {
    ctx.fillStyle = '#15151f'; ctx.beginPath(); ctx.ellipse(wx * w, -h * 0.13, w * 0.105, h * 0.17, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8eef2'; ctx.beginPath(); ctx.arc(wx * w, -h * 0.13, w * 0.042, 0, 7); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(3, w * 0.035);
    ctx.beginPath(); ctx.arc(wx * w, -h * 0.16, w * 0.13, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  });
  // kart body: seat tub with rear panel
  const body = ctx.createLinearGradient(0, -h * 0.5, 0, 0);
  body.addColorStop(0, color); body.addColorStop(1, '#2a0f3d');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-w * 0.38, -h * 0.05); ctx.lineTo(-w * 0.34, -h * 0.40);
  ctx.quadraticCurveTo(0, -h * 0.50, w * 0.34, -h * 0.40);
  ctx.lineTo(w * 0.38, -h * 0.05); ctx.quadraticCurveTo(0, h * 0.03, -w * 0.38, -h * 0.05); ctx.fill();
  // batik dots + number plate
  ctx.fillStyle = '#ffffff66';
  [-0.26, -0.17, 0.17, 0.26].forEach(dx => { ctx.beginPath(); ctx.arc(dx * w, -h * 0.17, w * 0.026, 0, 7); ctx.fill(); });
  ctx.fillStyle = '#fff7e6'; ctx.beginPath(); ctx.roundRect(-w * 0.11, -h * 0.30, w * 0.22, h * 0.20, w * 0.03); ctx.fill();
  ctx.fillStyle = '#33103f'; ctx.font = `900 ${w * 0.15}px Trebuchet MS, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(opts.number || '7', 0, -h * 0.195);
  // driver: torso, arms to wheel, helmet
  ctx.fillStyle = '#147d74'; ctx.beginPath(); ctx.ellipse(0, -h * 0.50, w * 0.145, h * 0.17, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#147d74'; ctx.lineWidth = Math.max(3, w * 0.05); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-w * 0.12, -h * 0.52); ctx.lineTo(-w * 0.20, -h * 0.40); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w * 0.12, -h * 0.52); ctx.lineTo(w * 0.20, -h * 0.40); ctx.stroke();
  ctx.strokeStyle = '#22222e'; ctx.lineWidth = Math.max(2.5, w * 0.028);
  ctx.beginPath(); ctx.ellipse(0, -h * 0.40, w * 0.13, h * 0.055, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = '#f2c29b'; ctx.beginPath(); ctx.arc(0, -h * 0.71, w * 0.105, 0, 7); ctx.fill();
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, -h * 0.735, w * 0.12, Math.PI, 0); ctx.fill();
  ctx.fillRect(-w * 0.12, -h * 0.745, w * 0.24, h * 0.035);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-w * 0.028, -h * 0.855, w * 0.056, h * 0.10);
  // kart lanterns
  [-0.35, 0.35].forEach(lx => {
    ctx.fillStyle = '#ffd166'; ctx.shadowColor = '#ffb703'; ctx.shadowBlur = w > 70 ? 14 : 0;
    ctx.beginPath(); ctx.ellipse(lx * w, -h * 0.36, w * 0.038, h * 0.062, 0, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  });
  if (opts.boost) {
    [-0.16, 0.16].forEach(fx => {
      const fl = h * (0.30 + Math.random() * 0.20);
      const fg = ctx.createLinearGradient(0, 0, 0, fl);
      fg.addColorStop(0, '#fff3c4'); fg.addColorStop(0.4, '#ffb703'); fg.addColorStop(1, '#ef233c00');
      ctx.fillStyle = fg; ctx.beginPath();
      ctx.moveTo(fx * w - w * 0.06, 0); ctx.lineTo(fx * w, fl); ctx.lineTo(fx * w + w * 0.06, 0); ctx.fill();
    });
  }
  if (opts.shield) {
    ctx.strokeStyle = '#f4a261'; ctx.lineWidth = Math.max(2, w * 0.026);
    ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.ellipse(0, -h * 0.44, w * 0.54, h * 0.56, 0, 0, 7); ctx.stroke();
    ctx.globalAlpha = 0.18; ctx.fillStyle = '#f4a261'; ctx.fill(); ctx.globalAlpha = 1;
  }
  ctx.restore();
  if (name && w > 42) {
    ctx.font = `900 ${clamp(w * 0.15, 11, 21)}px Trebuchet MS, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const tw = ctx.measureText(name).width + 16;
    ctx.fillStyle = '#120826c9'; ctx.beginPath(); ctx.roundRect(x - tw / 2, y - h - 32, tw, 23, 11); ctx.fill();
    ctx.fillStyle = '#fff7e6'; ctx.fillText(name, x, y - h - 15);
  }
}

function drawPickup(ctx, x, y, w, type, bob, time) {
  const item = ITEM_TYPES[type], yy = y - w * 0.55 + Math.sin(time * 3 + bob) * w * 0.08;
  ctx.save();
  ctx.fillStyle = '#00000055'; ctx.beginPath(); ctx.ellipse(x, y, w * 0.34, w * 0.07, 0, 0, 7); ctx.fill();
  ctx.shadowColor = item.color; ctx.shadowBlur = w > 30 ? 18 : 0;
  ctx.fillStyle = '#fff7e6'; ctx.strokeStyle = item.color; ctx.lineWidth = Math.max(2, w * 0.07);
  ctx.beginPath(); ctx.roundRect(x - w / 2, yy - w / 2, w, w, w * 0.22); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.font = `${w * 0.62}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(item.icon, x, yy + w * 0.04);
  ctx.restore();
}

function drawEntities(ctx, W, H, state) {
  const segs = state.segs, base = state.view.base, trackLen = segs.length * SEG_LEN;
  const bySeg = new Map();
  const push = (z, fn) => {
    const rel = ((z - state.playerZ) % trackLen + trackLen) % trackLen;
    if (rel > DRAW_DIST * SEG_LEN) return;
    const seg = segmentAt(segs, z);
    if (!bySeg.has(seg.index)) bySeg.set(seg.index, []);
    bySeg.get(seg.index).push(fn);
  };
  for (const r of state.rivals) push(r.z, seg => {
    const pct = ((r.z % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN;
    const p = segPoint(seg, pct);
    const w = clamp(p.w * 0.37, 4, 300);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, seg.clip + 4); ctx.clip();
    drawKart(ctx, p.x + r.off * p.w, p.y, w, r.color, r.name, { spin: r.spinTime, number: r.number });
    ctx.restore();
  });
  for (const peel of state.peels) push(peel.z, seg => {
    const p = segPoint(seg, 0.5), w = clamp(p.w * 0.22, 3, 90);
    ctx.font = `${w}px serif`; ctx.textAlign = 'center';
    ctx.fillText('🍌', p.x + peel.off * p.w, p.y);
  });
  for (let n = DRAW_DIST - 1; n >= 0; n--) {
    const seg = segs[(base.index + n) % segs.length];
    for (const sprite of seg.sprites) drawSprite(ctx, seg, sprite);
    for (const pk of (n < 3 ? [] : seg.pickups)) {
      if (pk.takenLap === state.lap) continue;
      const p = segPoint(seg, 0.5), w = clamp(p.w * 0.26, 3, 92);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, seg.clip + 4); ctx.clip();
      drawPickup(ctx, p.x + pk.off * p.w, p.y, w, pk.type, pk.bob, state.time);
      ctx.restore();
    }
    const fns = bySeg.get(seg.index);
    if (fns) fns.forEach(fn => fn(seg));
  }
}

function pill(ctx, x, y, w, h, r = 16) {
  ctx.fillStyle = '#120826c9'; ctx.strokeStyle = '#ffd16688'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}
export function formatTime(t) {
  if (!isFinite(t) || t <= 0) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function drawMinimap(ctx, W, H, state) {
  const mw = 168, mh = 128, mx = W - mw - 18, my = 92;
  pill(ctx, mx, my, mw, mh);
  ctx.fillStyle = '#ffd166'; ctx.font = '900 12px Trebuchet MS, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('TRACK MAP', mx + 12, my + 18);
  const pts = state.outline, trackLen = state.segs.length * SEG_LEN;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.beginPath();
  pts.forEach(([px, py], i) => {
    const X = mx + 14 + px * (mw - 28), Y = my + 26 + py * (mh - 40);
    i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
  });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#45455c'; ctx.lineWidth = 2.5; ctx.stroke();
  const dot = (z, color, r) => {
    const idx = Math.floor((((z % trackLen) + trackLen) % trackLen) / SEG_LEN) % pts.length;
    const [px, py] = pts[idx];
    ctx.fillStyle = color; ctx.beginPath();
    ctx.arc(mx + 14 + px * (mw - 28), my + 26 + py * (mh - 40), r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#120826'; ctx.lineWidth = 1.5; ctx.stroke();
  };
  state.rivals.forEach(r => dot(r.z, r.color, 4));
  dot(state.playerZ, '#ffb703', 6);
}

function drawHud(ctx, W, H, state) {
  ctx.textBaseline = 'alphabetic';
  // position + lap, top left
  pill(ctx, 18, 16, 268, 96);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffd166';
  ctx.font = '900 15px Trebuchet MS, sans-serif'; ctx.fillText('POSITION', 36, 42);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 52px Trebuchet MS, sans-serif';
  ctx.fillText(`${ordinal(state.position)}`, 34, 96);
  ctx.font = '900 24px Trebuchet MS, sans-serif'; ctx.fillStyle = '#7ef0c9';
  ctx.fillText(`/ 8`, 124, 96);
  ctx.fillStyle = '#ffd166'; ctx.font = '900 15px Trebuchet MS, sans-serif'; ctx.fillText('LAP', 204, 42);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 40px Trebuchet MS, sans-serif';
  ctx.fillText(`${Math.min(state.lap, state.totalLaps)}/${state.totalLaps}`, 198, 92);
  // race clock, top right
  pill(ctx, W - 252, 16, 234, 64);
  ctx.textAlign = 'right'; ctx.fillStyle = '#ffffff'; ctx.font = '900 30px Trebuchet MS, sans-serif';
  ctx.fillText(formatTime(state.raceTime), W - 36, 52);
  ctx.fillStyle = '#ffd166'; ctx.font = '700 14px Trebuchet MS, sans-serif';
  ctx.fillText(`BEST LAP ${formatTime(state.bestLap)}`, W - 36, 72);
  drawMinimap(ctx, W, H, state);
  // item slot, bottom left
  pill(ctx, 18, H - 118, 236, 100);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffd166'; ctx.font = '900 13px Trebuchet MS, sans-serif';
  ctx.fillText('ITEM  [SPACE]', 34, H - 92);
  if (state.heldItem) {
    const item = ITEM_TYPES[state.heldItem];
    ctx.font = '44px serif'; ctx.fillText(item.icon, 34, H - 40);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 19px Trebuchet MS, sans-serif';
    ctx.fillText(item.name, 92, H - 58);
    ctx.fillStyle = '#7ef0c9'; ctx.font = '700 13px Trebuchet MS, sans-serif';
    ctx.fillText(item.blurb, 92, H - 38);
  } else {
    ctx.fillStyle = '#ffffffaa'; ctx.font = '700 17px Trebuchet MS, sans-serif';
    ctx.fillText('drive through a crate…', 34, H - 52);
  }
  ctx.fillStyle = '#ffd166'; ctx.font = '900 17px Trebuchet MS, sans-serif';
  ctx.fillText(`🪙 ${state.coins}`, 196, H - 92);
  if (state.shieldTime > 0) { ctx.fillStyle = '#f4a261'; ctx.fillText('🍘 SHIELD', 168, H - 92); }
  // speedometer, bottom right
  const sx = W - 118, sy = H - 104, sr = 76;
  pill(ctx, sx - sr - 8, sy - sr - 4, (sr + 8) * 2, sr + 74, 24);
  ctx.strokeStyle = '#ffffff33'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.arc(sx, sy, sr - 12, Math.PI * 0.85, Math.PI * 2.15); ctx.stroke();
  ctx.strokeStyle = state.boostTime > 0 ? '#ef233c' : '#06d6a0';
  ctx.beginPath(); ctx.arc(sx, sy, sr - 12, Math.PI * 0.85, Math.PI * (0.85 + 1.3 * clamp(state.speedRatio, 0, 1.15) / 1.15)); ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = '900 42px Trebuchet MS, sans-serif';
  ctx.fillText(`${Math.round(state.speedRatio * 148)}`, sx, sy + 12);
  ctx.fillStyle = '#ffd166'; ctx.font = '900 14px Trebuchet MS, sans-serif';
  ctx.fillText(state.boostTime > 0 ? '🔥 TURBO km/h' : 'km/h', sx, sy + 36);
  // checkpoint progress ticks
  ctx.textAlign = 'center'; ctx.font = '900 15px Trebuchet MS, sans-serif';
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i < state.checkpointsHit ? '#06d6a0' : '#ffffff55';
    ctx.fillText(i === 3 ? '🏁' : '◆', W / 2 - 54 + i * 36, 34);
  }
  // banner / countdown
  if (state.bannerText && state.time < state.bannerUntil) {
    let bfs = 54; ctx.font = `900 ${bfs}px Trebuchet MS, sans-serif`;
    while (ctx.measureText(state.bannerText).width > 820 && bfs > 26) { bfs -= 4; ctx.font = `900 ${bfs}px Trebuchet MS, sans-serif`; }
    const tw = ctx.measureText(state.bannerText).width + 64;
    pill(ctx, W / 2 - tw / 2, 116, tw, 72, 24);
    ctx.fillStyle = '#ffd166'; ctx.fillText(state.bannerText, W / 2, 164);
  }
  if (state.mode === 'countdown') {
    const n = Math.ceil(state.countdown);
    ctx.font = '900 150px Trebuchet MS, sans-serif';
    ctx.fillStyle = '#00000088'; ctx.fillText(n > 0 ? n : 'GO!', W / 2 + 5, H * 0.46 + 5);
    ctx.fillStyle = n > 0 ? '#ffd166' : '#06d6a0';
    ctx.fillText(n > 0 ? n : 'GO!', W / 2, H * 0.46);
    ctx.font = '900 26px Trebuchet MS, sans-serif'; ctx.fillStyle = '#ffffff';
    ctx.fillText('8 karts on the grid — finish 3 laps first!', W / 2, H * 0.46 + 48);
  }
  if (state.mode === 'paused') {
    ctx.fillStyle = '#120826aa'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffd166'; ctx.font = '900 64px Trebuchet MS, sans-serif';
    ctx.fillText('⏸ PAUSED', W / 2, H / 2);
    ctx.fillStyle = '#fff'; ctx.font = '700 22px Trebuchet MS, sans-serif';
    ctx.fillText('Press P to resume', W / 2, H / 2 + 44);
  }
  if (state.offroad && state.mode === 'race') {
    ctx.fillStyle = '#ffd166'; ctx.font = '900 20px Trebuchet MS, sans-serif';
    ctx.fillText('⚠ OFF TRACK — festival grass slows you!', W / 2, H - 26);
  }
}

export function drawScene(ctx, W, H, state) {
  prepareSegments(state, W, H);
  drawSky(ctx, W, H, state);
  drawRoad(ctx, W, H, state);
  drawEntities(ctx, W, H, state);
  // particles (drift smoke, confetti, sparks)
  for (const p of state.particles) {
    ctx.globalAlpha = clamp(p.life, 0, 1); ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // player becak-kart, big at the bottom
  const bounce = Math.sin(state.time * 22) * state.speedRatio * 3;
  const px = W / 2 + state.steerVisual * 26;
  const py = H - 26 + bounce;
  drawKart(ctx, px, py, 302, '#ffb703', null, {
    steer: state.steerVisual, spin: state.spinTime,
    boost: state.boostTime > 0, shield: state.shieldTime > 0,
  });
  if (state.mode !== 'menu') drawHud(ctx, W, H, state);
}
