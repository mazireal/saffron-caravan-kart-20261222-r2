// render.js — canvas drawing: caravan roads, karts with shapes, HUD, minimap.
import { TRACK_W } from './tracks.js';
import { PLACE_WORD } from './racers.js';

export function drawTrack(ctx, track, scenery, time) {
  const d = track.def;
  ctx.fillStyle = d.ground; ctx.fillRect(-4000, -4000, 8000, 8000);
  // woven ground stripes, like a kilim under the road
  ctx.fillStyle = d.groundAlt;
  for (let i = -8; i < 9; i++) if (i % 2 === 0) ctx.fillRect(-4000, i * 260, 8000, 130);

  drawScenery(ctx, track, scenery);

  // shortcut dirt path under the main road edges
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  strokePath(ctx, track.shortcut, TRACK_W * 0.62, '#caa06a');
  strokePath(ctx, track.shortcut, TRACK_W * 0.5, '#bd9257');
  ctx.setLineDash([16, 22]);
  strokePath(ctx, track.shortcut, 6, 'rgba(255,250,230,0.8)');
  ctx.setLineDash([]);

  // road body with alternating kerbs
  strokeLoop(ctx, track.samples, TRACK_W + 26, d.edgeB);
  for (let i = 0; i < track.n; i += 6) {
    const seg = [];
    for (let j = 0; j <= 6; j++) seg.push(track.samples[(i + j) % track.n]);
    strokePath(ctx, seg, TRACK_W + 26, (i / 6) % 2 ? d.edgeA : d.edgeB);
  }
  strokeLoop(ctx, track.samples, TRACK_W, d.road);
  strokeLoop(ctx, track.samples, TRACK_W - 34, shade(d.road, 14));
  ctx.setLineDash([26, 34]);
  strokeLoop(ctx, track.samples, 5, 'rgba(255,255,255,0.55)');
  ctx.setLineDash([]);

  drawStartLine(ctx, track);
  drawBoostPads(ctx, track, time);
  drawShortcutSign(ctx, track);
}

function strokeLoop(ctx, pts, width, color) {
  ctx.strokeStyle = color; ctx.lineWidth = width;
  ctx.beginPath();
  pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath(); ctx.stroke();
}
function strokePath(ctx, pts, width, color) {
  ctx.strokeStyle = color; ctx.lineWidth = width;
  ctx.beginPath();
  pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.stroke();
}
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, (n >> 16) + amt));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 255) + amt));
  const b = Math.min(255, Math.max(0, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

function drawStartLine(ctx, track) {
  const [cx, cy] = track.samples[0], [tx, ty] = track.tangents[0];
  const nx = -ty, ny = tx, cell = TRACK_W / 8;
  for (let r = 0; r < 2; r++) for (let c = 0; c < 8; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#1c1c1c' : '#ffffff';
    const px = cx + nx * (c - 4) * cell + tx * r * cell;
    const py = cy + ny * (c - 4) * cell + ty * r * cell;
    ctx.save(); ctx.translate(px, py); ctx.rotate(Math.atan2(ty, tx));
    ctx.fillRect(0, 0, cell, cell); ctx.restore();
  }
  // start gantry banner
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(Math.atan2(ty, tx));
  ctx.fillStyle = track.def.accent;
  ctx.fillRect(-8, -TRACK_W / 2 - 34, 16, 14);
  ctx.fillRect(-8, TRACK_W / 2 + 20, 16, 14);
  ctx.fillStyle = 'rgba(20,16,8,0.85)';
  ctx.fillRect(-10, -TRACK_W / 2 - 6, 20, TRACK_W + 12);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '900 21px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.save(); ctx.rotate(Math.PI / 2);
  ctx.fillText('★ SAFFRON CARAVAN KART ★', 0, 7);
  ctx.restore(); ctx.restore();
}

function drawBoostPads(ctx, track, time) {
  for (const idx of track.pads) {
    const [cx, cy] = track.samples[idx], [tx, ty] = track.tangents[idx];
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.atan2(ty, tx));
    const pulse = 0.75 + Math.sin(time * 6 + idx) * 0.25;
    ctx.fillStyle = `rgba(243,156,18,${pulse})`;
    for (const off of [-34, 0, 34]) {
      ctx.beginPath();
      ctx.moveTo(-16, off - 20); ctx.lineTo(20, off); ctx.lineTo(-16, off + 20);
      ctx.lineTo(-4, off); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

function drawShortcutSign(ctx, track) {
  const [x, y] = track.samples[track.cutA];
  ctx.save(); ctx.translate(x, y - TRACK_W / 2 - 26);
  ctx.fillStyle = '#5d4037'; ctx.fillRect(-3, 0, 6, 30);
  ctx.fillStyle = '#fdf6e3'; roundRect(ctx, -104, -34, 208, 36, 8); ctx.fill();
  ctx.strokeStyle = '#b03a2e'; ctx.lineWidth = 3; roundRect(ctx, -104, -34, 208, 36, 8); ctx.stroke();
  ctx.fillStyle = '#7b241c'; ctx.font = '800 16px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('➜ ' + track.def.shortcut, 0, -11);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawScenery(ctx, track, scenery) {
  const kind = track.def.decor;
  for (const s of scenery) {
    ctx.save(); ctx.translate(s.x, s.y);
    if (kind === 'palm') {
      ctx.strokeStyle = '#7a5a36'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(8, -s.r, 16, -s.r * 1.7); ctx.stroke();
      ctx.strokeStyle = '#1e8a6e'; ctx.lineWidth = 6;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + s.k * 3;
        ctx.beginPath(); ctx.moveTo(16, -s.r * 1.7);
        ctx.quadraticCurveTo(16 + Math.cos(a) * s.r, -s.r * 1.7 + Math.sin(a) * s.r * 0.5 - 8,
          16 + Math.cos(a) * s.r * 1.5, -s.r * 1.7 + Math.sin(a) * s.r * 0.8 + 12);
        ctx.stroke();
      }
    } else if (kind === 'dome') {
      ctx.fillStyle = '#e8d5b5'; ctx.fillRect(-s.r, -s.r * 0.4, s.r * 2, s.r * 1.1);
      ctx.fillStyle = s.k < 0.5 ? '#2e86ab' : '#b03a2e';
      ctx.beginPath(); ctx.arc(0, -s.r * 0.4, s.r * 0.85, Math.PI, 0); ctx.fill();
      ctx.fillRect(-2, -s.r * 1.55, 4, s.r * 0.4);
    } else if (kind === 'salt') {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.moveTo(0, -s.r); ctx.lineTo(s.r * 0.8, s.r * 0.6); ctx.lineTo(-s.r * 0.8, s.r * 0.6);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#d5c9ae'; ctx.lineWidth = 2; ctx.stroke();
    } else {
      ctx.fillStyle = '#5d4037'; ctx.fillRect(-3, 0, 6, s.r * 0.7);
      ctx.fillStyle = s.k < 0.4 ? '#1e6e4e' : '#27875f';
      for (let i = 0; i < 3; i++) {
        const w = s.r * (1.1 - i * 0.28), y = -i * s.r * 0.55;
        ctx.beginPath(); ctx.moveTo(0, y - s.r * 0.9); ctx.lineTo(w, y); ctx.lineTo(-w, y);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  }
}

// One kart: body in racer colour, shape emblem, driver helmet, name + AI state.
export function drawKart(ctx, kart, time, isPlayer) {
  ctx.save(); ctx.translate(kart.x, kart.y);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(3, 6, 24, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(kart.angle + (kart.spin > 0 ? kart.spinAngle : 0));
  if (kart.glide > 0) { // flying carpet under the kart
    ctx.fillStyle = '#8e44ad'; roundRect(ctx, -30, -20, 60, 40, 6); ctx.fill();
    ctx.strokeStyle = '#f1c40f'; ctx.lineWidth = 3; roundRect(ctx, -26, -16, 52, 32, 5); ctx.stroke();
  }
  // wheels
  ctx.fillStyle = '#1c1c1c';
  for (const [wx, wy] of [[14, -17], [14, 17], [-15, -17], [-15, 17]]) {
    roundRect(ctx, wx - 8, wy - 5, 16, 10, 4); ctx.fill();
  }
  // body
  ctx.fillStyle = kart.def.color;
  roundRect(ctx, -22, -15, 46, 30, 10); ctx.fill();
  ctx.fillStyle = kart.def.dark;
  roundRect(ctx, 8, -15, 16, 30, 8); ctx.fill();
  ctx.fillStyle = '#fdf6e3';
  roundRect(ctx, -20, -6, 30, 12, 5); ctx.fill();
  drawEmblem(ctx, kart.def.shape, kart.def.dark);
  // driver
  ctx.fillStyle = kart.def.dark;
  ctx.beginPath(); ctx.arc(-4, 0, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f7dcb9';
  ctx.beginPath(); ctx.arc(-2, 0, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.def.color;
  ctx.beginPath(); ctx.arc(-4, 0, 7.5, Math.PI * 0.6, Math.PI * 1.7); ctx.fill();
  if (kart.shield > 0) {
    ctx.strokeStyle = 'rgba(39,174,96,0.9)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 34 + Math.sin(time * 8) * 2, 0, Math.PI * 2); ctx.stroke();
  }
  if (kart.star > 0) {
    ctx.strokeStyle = '#f1c40f'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, 36, time * 4, time * 4 + Math.PI * 1.5); ctx.stroke();
  }
  ctx.restore();

  // name plate + live AI state (player shows place instead)
  ctx.textAlign = 'center';
  ctx.font = '800 15px system-ui, sans-serif';
  const label = isPlayer ? `YOU · ${PLACE_WORD[kart.place - 1]}` : kart.def.name;
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(25,18,8,0.8)';
  ctx.strokeText(label, kart.x, kart.y - 34);
  ctx.fillStyle = isPlayer ? '#ffe066' : '#ffffff';
  ctx.fillText(label, kart.x, kart.y - 34);
  if (!isPlayer && kart.state) {
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.strokeText(kart.state, kart.x, kart.y - 20);
    ctx.fillStyle = '#ffd9a0'; ctx.fillText(kart.state, kart.x, kart.y - 20);
  }
  if (kart.item) {
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText(kart.item.icon, kart.x + 26, kart.y - 26);
  }
}

function drawEmblem(ctx, shape, color) {
  ctx.save(); ctx.translate(-6, 0); ctx.fillStyle = color; ctx.strokeStyle = color;
  if (shape === 'flower' || shape === 'lotus') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath(); ctx.ellipse(Math.cos(a) * 5, Math.sin(a) * 5, 4.5, 3, a, 0, Math.PI * 2); ctx.fill();
    }
  } else if (shape === 'diamond' || shape === 'crystal') {
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(7, 0); ctx.lineTo(0, 8); ctx.lineTo(-7, 0);
    ctx.closePath(); ctx.fill();
  } else if (shape === 'wave') {
    ctx.lineWidth = 3; ctx.beginPath();
    ctx.moveTo(-9, 3); ctx.quadraticCurveTo(-4, -6, 0, 3); ctx.quadraticCurveTo(4, 10, 9, 1); ctx.stroke();
  } else if (shape === 'shield') {
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(7, -4); ctx.lineTo(6, 5); ctx.lineTo(0, 9);
    ctx.lineTo(-6, 5); ctx.lineTo(-7, -4); ctx.closePath(); ctx.fill();
  } else if (shape === 'hammer') {
    ctx.fillRect(-2, -3, 4, 11); ctx.fillRect(-8, -8, 16, 6);
  } else { // teapot
    ctx.beginPath(); ctx.arc(0, 1, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-3, -9, 6, 4);
  }
  ctx.restore();
}

export function drawItemBox(ctx, box, time) {
  if (!box.active) return;
  const bob = Math.sin(time * 4 + box.sampleIdx) * 4;
  ctx.save(); ctx.translate(box.x, box.y + bob); ctx.rotate(time * 1.6 + box.sampleIdx);
  const grad = ctx.createLinearGradient(-16, -16, 16, 16);
  grad.addColorStop(0, '#ffe066'); grad.addColorStop(0.5, '#f39c12'); grad.addColorStop(1, '#e84393');
  ctx.fillStyle = grad; roundRect(ctx, -17, -17, 34, 34, 7); ctx.fill();
  ctx.strokeStyle = '#fff8e1'; ctx.lineWidth = 3; roundRect(ctx, -17, -17, 34, 34, 7); ctx.stroke();
  ctx.rotate(-(time * 1.6 + box.sampleIdx));
  ctx.fillStyle = '#ffffff'; ctx.font = '900 24px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('?', 0, 9);
  ctx.restore();
}

export function drawHazard(ctx, hz) {
  ctx.save(); ctx.translate(hz.x, hz.y);
  if (hz.kind === 'peel') {
    ctx.font = '26px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('🌴', 0, 9);
  } else {
    ctx.fillStyle = '#c0392b';
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5b7b1';
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 7, Math.sin(a) * 7, 3.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

// ---- HUD: lap, position tower, item slot, speed, minimap, drift meter ----
export function drawHud(ctx, W, H, race) {
  const p = race.karts[0];
  ctx.textAlign = 'left';
  panel(ctx, 18, 16, 252, 96);
  ctx.fillStyle = '#ffe9a8'; ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(p.lap, race.track.def.laps)}/${race.track.def.laps}`, 36, 58);
  ctx.fillStyle = '#ffffff'; ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(race.track.def.name, 36, 88);
  ctx.font = '700 16px system-ui, sans-serif'; ctx.fillStyle = '#ffd9a0';
  ctx.fillText(`${race.cupName} · Race ${race.raceNo}/4`, 36, 108 - 2);

  // position tower, right side
  panel(ctx, W - 218, 16, 200, 8 * 27 + 44);
  ctx.fillStyle = '#ffe9a8'; ctx.font = '900 19px system-ui, sans-serif';
  ctx.fillText('POSITIONS', W - 198, 44);
  const order = [...race.karts].sort((a, b) => a.place - b.place);
  order.forEach((k, i) => {
    const y = 72 + i * 27;
    if (k.isPlayer) { ctx.fillStyle = 'rgba(255,224,102,0.25)'; roundRect(ctx, W - 206, y - 18, 176, 24, 6); ctx.fill(); }
    ctx.fillStyle = k.def.color;
    ctx.beginPath(); ctx.arc(W - 188, y - 6, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(`${k.place}. ${k.isPlayer ? 'YOU' : k.def.name}`, W - 172, y);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffd9a0'; ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText(k.finished ? 'FIN' : ({ 'ITEM-HUNT': 'HUNT', 'SHORTCUT': 'CUT', 'RECOVER': 'REC' }[k.state] || k.state || ''), W - 36, y);
    ctx.textAlign = 'left';
  });

  // item slot, bottom-left
  panel(ctx, 18, H - 132, 150, 114);
  ctx.fillStyle = '#ffe9a8'; ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillText('ITEM  [E]', 36, H - 102);
  if (p.item) {
    ctx.font = '44px system-ui, sans-serif'; ctx.fillText(p.item.icon, 40, H - 52);
    ctx.fillStyle = '#ffffff'; ctx.font = '800 16px system-ui, sans-serif';
    wrapText(ctx, p.item.name, 92, H - 66, 68, 19);
  } else if (p.roulette > 0) {
    ctx.font = '40px system-ui, sans-serif';
    ctx.fillText(['⚡', '🍵', '💣', '✨'][Math.floor(race.time * 12) % 4], 44, H - 52);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText('drive through', 36, H - 66);
    ctx.fillText('a ? box', 36, H - 44);
  }

  // speed + drift meter, bottom-right
  panel(ctx, W - 218, H - 132, 200, 114);
  const kmh = Math.round(p.speedNow * 0.42);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 46px system-ui, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(String(kmh), W - 84, H - 62);
  ctx.font = '800 18px system-ui, sans-serif'; ctx.fillStyle = '#ffd9a0';
  ctx.fillText('km/h', W - 36, H - 62);
  ctx.textAlign = 'left';
  ctx.font = '900 15px system-ui, sans-serif'; ctx.fillStyle = '#ffe9a8';
  ctx.fillText(p.boost > 0 ? 'BOOST!' : 'DRIFT BOOST', W - 198, H - 96);
  const stageColors = ['#5dade2', '#f39c12', '#e84393'];
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = p.driftStage > i ? stageColors[i] : 'rgba(255,255,255,0.18)';
    roundRect(ctx, W - 198 + i * 58, H - 46, 50, 14, 6); ctx.fill();
  }
  if (p.driftCharge > 0 && p.driftStage < 3) {
    ctx.fillStyle = stageColors[p.driftStage];
    const frac = (p.driftCharge % 0.7) / 0.7;
    roundRect(ctx, W - 198 + p.driftStage * 58, H - 46, 50 * frac, 14, 6); ctx.fill();
  }

  drawMinimap(ctx, W, H, race);

  // big centre place flash
  ctx.textAlign = 'center';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(25,18,8,0.8)';
  const placeText = PLACE_WORD[p.place - 1];
  ctx.strokeText(placeText, W / 2, 76);
  ctx.fillStyle = p.place === 1 ? '#ffe066' : '#ffffff';
  ctx.fillText(placeText, W / 2, 76);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(24,18,10,0.72)';
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,233,168,0.5)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke();
}

function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) { ctx.fillText(line, x, yy); yy += lh; line = ''; }
    line += w + ' ';
  }
  ctx.fillText(line.trim(), x, yy);
}

function drawMinimap(ctx, W, H, race) {
  const mw = 190, mh = 190, x0 = W / 2 - mw / 2, y0 = H - mh - 16;
  panel(ctx, x0 - 8, y0 - 8, mw + 16, mh + 16);
  const pts = race.track.samples;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const [x, y] of pts) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  const sc = Math.min(mw / (maxX - minX), mh / (maxY - minY));
  const ox = x0 + (mw - (maxX - minX) * sc) / 2, oy = y0 + (mh - (maxY - minY) * sc) / 2;
  const map = ([x, y]) => [ox + (x - minX) * sc, oy + (y - minY) * sc];
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => { const [x, y] = map(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#f39c12'; ctx.lineWidth = 3; ctx.setLineDash([4, 4]);
  ctx.beginPath();
  race.track.shortcut.forEach((p, i) => { const [x, y] = map(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
  ctx.stroke(); ctx.setLineDash([]);
  for (const k of race.karts) {
    const [x, y] = map([k.x, k.y]);
    ctx.fillStyle = k.def.color;
    ctx.beginPath(); ctx.arc(x, y, k.isPlayer ? 7 : 5, 0, Math.PI * 2); ctx.fill();
    if (k.isPlayer) { ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 3; ctx.stroke(); }
  }
  ctx.fillStyle = '#ffe9a8'; ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('MAP · - - shortcut', W / 2, y0 + mh + 2);
}
