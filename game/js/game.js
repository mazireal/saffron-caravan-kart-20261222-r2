// game.js — Saffron Caravan Kart: 4 tracks · 8 racers · 9 items · 3 cups.
// Top-down kart racing with 3-stage drift boost, comeback items, named
// shortcuts, readable rival AI states and cup points across four races.
import { TRACKS, CUPS, TRACK_W, buildTrack, distToShortcut, scenerySpots } from './tracks.js';
import { RACERS, POINTS, PLACE_WORD } from './racers.js';
import { drawItem } from './items.js';
import { aiThink } from './ai.js';
import { Particles, Callouts } from './particles.js';
import { GameAudio } from './audio.js';
import { drawTrack, drawKart, drawItemBox, drawHazard, drawHud, roundRect } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const audio = new GameAudio();
const particles = new Particles();
const callouts = new Callouts();

let seed = 1234567;
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }

const keys = {};
addEventListener('keydown', e => {
  keys[e.key.toLowerCase()] = true;
  audio.ensure();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase())) e.preventDefault();
  handleKey(e.key.toLowerCase());
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
canvas.addEventListener('pointerdown', e => { audio.ensure(); handleClick(e); });

let screen = 'menu'; // menu | countdown | race | results | cup
let menuSel = 0;     // chosen cup index
let race = null;
let cupState = null;
let shake = 0;
let melodyStep = 0, melodyTimer = 0;

function makeKart(def, i, track) {
  const row = Math.floor(i / 2), col = i % 2;
  const back = 70 + row * 78;
  const idx = ((track.n - Math.floor(back / (track.length / track.n))) % track.n + track.n) % track.n;
  const [cx, cy] = track.samples[idx], [tx, ty] = track.tangents[idx];
  const lane = col === 0 ? -42 : 42;
  return {
    def, isPlayer: i === 0, lane: (rnd() - 0.5) * 90, bold: rnd(),
    x: cx - ty * lane, y: cy + tx * lane,
    angle: Math.atan2(ty, tx), vx: 0, vy: 0, speedNow: 0,
    sampleIdx: idx, lap: 1, progress: -back, place: i + 1, finished: false, finishTime: 0,
    item: null, itemCharges: 0, roulette: 0, itemTimer: 0,
    boost: 0, spin: 0, spinAngle: 0, shield: 0, star: 0, glide: 0, stormSlow: 0,
    drifting: false, driftCharge: 0, driftStage: 0, driftDir: 0,
    offroad: 0, onShortcut: false, state: 'CRUISE', wrongWay: 0, points: 0,
  };
}

function startCup(cupIdx) {
  cupState = { cup: CUPS[cupIdx], raceNo: 0, points: RACERS.map(() => 0) };
  startRace();
}

function startRace() {
  const trackDef = TRACKS[cupState.cup.tracks[cupState.raceNo]];
  const track = buildTrack(trackDef);
  const itemBoxes = [];
  for (const rowIdx of track.itemRows) {
    for (const lane of [-52, 0, 52]) {
      const [cx, cy] = track.samples[rowIdx], [tx, ty] = track.tangents[rowIdx];
      itemBoxes.push({ x: cx - ty * lane, y: cy + tx * lane, sampleIdx: rowIdx, active: true, respawn: 0 });
    }
  }
  race = {
    track, scenery: scenerySpots(track, cupState.raceNo + 3),
    karts: RACERS.map((d, i) => makeKart(d, i, track)),
    itemBoxes, hazards: [], projectiles: [],
    time: 0, countdown: 3.6, cupName: cupState.cup.name,
    raceNo: cupState.raceNo + 1, beeped: 4, over: false,
  };
  race.karts.forEach((k, i) => { k.points = cupState.points[i]; });
  screen = 'countdown';
}

// ---- per-kart physics: grip, drift, boost, off-road, spin ----
function stepKart(k, input, dt) {
  const def = k.def;
  const fwd = [Math.cos(k.angle), Math.sin(k.angle)];
  const right = [-fwd[1], fwd[0]];
  let vf = k.vx * fwd[0] + k.vy * fwd[1];
  let vr = k.vx * right[0] + k.vy * right[1];

  const maxSpeed = 335 * def.speed * (input.rubber || 1) *
    (k.boost > 0 ? 1.38 : 1) * (k.star > 0 ? 1.3 : 1) *
    (k.offroad > 0 && k.glide <= 0 ? 0.52 : 1) * (k.stormSlow > 0 ? 0.62 : 1);

  if (k.spin > 0) {
    k.spin -= dt; k.spinAngle += dt * 11;
    vf *= Math.pow(0.12, dt); vr *= Math.pow(0.12, dt);
    if (k.spin <= 0) k.spinAngle = 0;
  } else {
    if (input.throttle > 0) vf += 265 * def.accel * input.throttle * dt * (vf < maxSpeed ? 1 : 0.15);
    if (input.brake) vf -= (vf > 12 ? 340 : 150) * dt;
    vf -= vf * 0.55 * dt;                       // rolling drag
    if (vf > maxSpeed) vf -= (vf - maxSpeed) * 2.6 * dt;

    // steering + 3-stage drift boost
    const speedRatio = Math.min(1, Math.abs(vf) / 300);
    const wantDrift = input.drift && Math.abs(input.steer) > 0.25 && vf > 165;
    if (wantDrift && !k.drifting) { k.drifting = true; k.driftDir = Math.sign(input.steer); k.driftCharge = 0; }
    if (k.drifting) {
      if (!input.drift || vf < 120) {
        if (k.driftStage >= 1) {
          k.boost = Math.max(k.boost, [0, 0.55, 1.0, 1.7][k.driftStage]);
          if (k.isPlayer) audio.boost();
          callouts.say(k.x, k.y - 46, ['DRIFT BOOST!', 'DRIFT BOOST!', 'MAX DRIFT BOOST!'][k.driftStage - 1] || '', '#ffe066');
        }
        k.drifting = false; k.driftCharge = 0; k.driftStage = 0;
      } else {
        k.driftCharge += dt * (0.75 + Math.abs(input.steer) * 0.55);
        k.driftStage = Math.min(3, Math.floor(k.driftCharge / 0.7));
        particles.driftSparks(k, k.driftStage);
      }
    }
    const turnRate = (k.drifting ? 2.55 : 2.05) * def.grip * (0.35 + speedRatio * 0.75);
    k.angle += input.steer * turnRate * dt * (vf < -5 ? -1 : 1);
  }

  // lateral grip: drift keeps the slide, normal driving kills it
  const grip = k.drifting ? 2.1 : 9.5 * def.grip;
  vr *= Math.exp(-grip * dt);
  const nf = [Math.cos(k.angle), Math.sin(k.angle)], nr = [-nf[1], nf[0]];
  k.vx = nf[0] * vf + nr[0] * vr;
  k.vy = nf[1] * vf + nr[1] * vr;
  k.x += k.vx * dt; k.y += k.vy * dt;
  k.speedNow = Math.hypot(k.vx, k.vy);

  for (const t of ['boost', 'shield', 'star', 'glide', 'stormSlow', 'itemTimer']) {
    if (k[t] > 0) k[t] -= dt;
  }
  if (k.boost > 0 || k.star > 0) particles.boostFlame(k);
  if (k.offroad > 0 && k.speedNow > 90 && k.glide <= 0) particles.dust(k);
}

// Nearest centreline sample in a window around the last one; the shortcut
// chord widens the window so cutting the corner really gains progress.
function updateProgress(k, track) {
  let best = k.sampleIdx, bestD = 1e18;
  const span = k.onShortcut ? 300 : 70;
  for (let o = -50; o <= span; o++) {
    const idx = ((k.sampleIdx + o) % track.n + track.n) % track.n;
    const [sx, sy] = track.samples[idx];
    const d = (sx - k.x) ** 2 + (sy - k.y) ** 2;
    if (d < bestD) { bestD = d; best = idx; }
  }
  let delta = best - k.sampleIdx;
  if (delta > track.n / 2) delta -= track.n;
  if (delta < -track.n / 2) delta += track.n;
  const stepLen = track.length / track.n;
  const prevLap = k.lap;
  k.progress += delta * stepLen;
  k.sampleIdx = best;
  k.lap = Math.floor(k.progress / track.length) + 1;
  if (k.lap > prevLap && k.lap <= track.def.laps && !k.finished) {
    callouts.say(k.x, k.y - 52, k.lap === track.def.laps ? 'FINAL LAP!' : `LAP ${k.lap}`, '#ffffff');
    if (k.isPlayer) audio.tone(990, 0.22, 'triangle', 0.18);
  }
  const distRoad = Math.sqrt(bestD);
  const distCut = distToShortcut(track, k.x, k.y);
  const wasCut = k.onShortcut;
  k.onShortcut = distCut < TRACK_W * 0.34 && distRoad > TRACK_W * 0.4;
  if (k.onShortcut && !wasCut) {
    callouts.say(k.x, k.y - 52, 'SHORTCUT! ' + track.def.shortcut, '#ffe066');
    if (k.isPlayer) audio.pickup();
  }
  k.offroad = (distRoad > TRACK_W / 2 + 6 && distCut > TRACK_W * 0.34) ? k.offroad + 1 / 60 : 0;
  if (!k.finished && k.progress >= track.length * track.def.laps) {
    k.finished = true; k.finishTime = race.time;
    callouts.say(k.x, k.y - 56, 'FINISH ' + PLACE_WORD[k.place - 1] + '!', '#ffe066');
    if (k.isPlayer) { audio.fanfare(); shake = 6; }
  }
}

// ---- items: use, hazards, projectiles, hits (spin exactly once) ----
function useItem(k) {
  if (!k.item || k.spin > 0) return;
  const item = k.item;
  if (item.kind === 'boost') {
    k.boost = Math.max(k.boost, 1.15);
    k.itemCharges--;
    if (k.itemCharges <= 0) k.item = null;
    if (k.isPlayer) audio.boost();
  } else if (item.kind === 'drop') {
    race.hazards.push({ kind: 'peel', x: k.x - Math.cos(k.angle) * 34, y: k.y - Math.sin(k.angle) * 34, owner: k, arm: 0.8 });
    k.item = null;
  } else if (item.kind === 'throw') {
    race.projectiles.push({ x: k.x + Math.cos(k.angle) * 30, y: k.y + Math.sin(k.angle) * 30,
      vx: Math.cos(k.angle) * 560 + k.vx * 0.4, vy: Math.sin(k.angle) * 560 + k.vy * 0.4, owner: k, life: 2.4 });
    k.item = null;
  } else if (item.kind === 'shield') { k.shield = 9; k.item = null; }
  else if (item.kind === 'glide') { k.glide = 4.2; k.boost = Math.max(k.boost, 1.6); k.item = null; }
  else if (item.kind === 'star') { k.star = 6; k.item = null; if (k.isPlayer) audio.fanfare(); }
  else if (item.kind === 'storm') {
    for (const o of race.karts) if (o !== k && o.place < k.place) o.stormSlow = 3.2;
    callouts.say(k.x, k.y - 52, 'SANDSTORM!', '#f1c40f');
    particles.burst(k.x, k.y, '#d4ac0d', 30);
    k.item = null;
  } else if (item.kind === 'warp') {
    const idx = (k.sampleIdx + 55) % race.track.n;
    const [sx, sy] = race.track.samples[idx];
    particles.burst(k.x, k.y, '#5dade2', 26);
    k.x = sx; k.y = sy;
    particles.burst(k.x, k.y, '#5dade2', 26);
    callouts.say(k.x, k.y - 52, 'MIRAGE WARP!', '#aed6f1');
    k.item = null;
  }
  k.itemTimer = 0.35;
}

function hitKart(k, source) {
  if (k.star > 0 || k.glide > 0) return;
  if (k.shield > 0) {
    k.shield = 0;
    particles.burst(k.x, k.y, '#27ae60', 18);
    callouts.say(k.x, k.y - 48, 'SHIELD BLOCK!', '#82e0aa');
    return;
  }
  if (k.spin > 0) return; // one spin per hit, never a stun-lock
  k.spin = 1.25; k.spinAngle = 0; k.boost = 0;
  k.drifting = false; k.driftStage = 0; k.driftCharge = 0;
  particles.burst(k.x, k.y, '#f5b7b1', 20);
  callouts.say(k.x, k.y - 48, source === 'peel' ? 'DATE PEEL!' : 'SPUN OUT!', '#f1948a');
  if (k.isPlayer) { audio.spin(); shake = 7; }
}

function stepRace(dt) {
  race.time += dt;
  const world = { track: race.track, karts: race.karts, itemBoxes: race.itemBoxes };

  for (const k of race.karts) {
    let input;
    if (k.isPlayer && !k.finished) {
      input = {
        steer: (keys['a'] || keys['arrowleft'] ? -1 : 0) + (keys['d'] || keys['arrowright'] ? 1 : 0),
        throttle: (keys['w'] || keys['arrowup']) ? 1 : 0,
        brake: !!(keys['s'] || keys['arrowdown']),
        drift: !!(keys['shift'] || keys[' ']),
        rubber: 1,
      };
      k.state = k.drifting ? 'DRIFT' : k.boost > 0 ? 'BOOST' : 'CRUISE';
      if ((keys['e'] || keys['enter']) && k.item) useItem(k);
    } else {
      input = aiThink(k, world);
      k.state = k.finished ? 'FINISHED' : input.state;
      if (input.useItem) useItem(k);
      input.brake = false;
    }
    stepKart(k, input, dt);
    updateProgress(k, race.track);

    // item boxes + roulette
    if (k.roulette > 0) {
      k.roulette -= dt;
      if (k.roulette <= 0) {
        k.item = drawItem(k.place, rnd);
        k.itemCharges = k.item.power;
        if (k.isPlayer) audio.pickup();
      }
    }
    if (!k.item && k.roulette <= 0) {
      for (const b of race.itemBoxes) {
        if (b.active && Math.hypot(b.x - k.x, b.y - k.y) < 34) {
          b.active = false; b.respawn = 6; k.roulette = 0.85;
          particles.burst(b.x, b.y, '#f39c12', 14);
          break;
        }
      }
    }
    // boost pads
    for (const idx of race.track.pads) {
      const [px, py] = race.track.samples[idx];
      if (Math.hypot(px - k.x, py - k.y) < 52 && k.boost < 0.4) {
        k.boost = 0.85;
        if (k.isPlayer) audio.boost();
      }
    }
  }

  for (const b of race.itemBoxes) {
    if (!b.active) { b.respawn -= dt; if (b.respawn <= 0) b.active = true; }
  }
  // hazards + projectiles
  for (const hz of race.hazards) {
    hz.arm -= dt;
    for (const k of race.karts) {
      if (hz.arm <= 0 && k !== hz.owner && Math.hypot(hz.x - k.x, hz.y - k.y) < 30) {
        hitKart(k, 'peel'); hz.dead = true;
      }
    }
  }
  race.hazards = race.hazards.filter(h => !h.dead);
  for (const pr of race.projectiles) {
    pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt;
    particles.spawn(pr.x, pr.y, 0, 0, 0.3, 5, '#e74c3c');
    for (const k of race.karts) {
      if (k !== pr.owner && Math.hypot(pr.x - k.x, pr.y - k.y) < 32) {
        hitKart(k, 'bomb'); pr.life = 0;
        particles.burst(pr.x, pr.y, '#c0392b', 30);
      }
    }
  }
  race.projectiles = race.projectiles.filter(p => p.life > 0);

  // kart-kart bumps: weight shoves, star spins
  for (let i = 0; i < race.karts.length; i++) for (let j = i + 1; j < race.karts.length; j++) {
    const a = race.karts[i], b = race.karts[j];
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d > 0 && d < 40) {
      const push = (40 - d) / 2, nx = dx / d, ny = dy / d;
      const wa = b.def.weight / (a.def.weight + b.def.weight);
      a.x -= nx * push * wa * 2; a.y -= ny * push * wa * 2;
      b.x += nx * push * (1 - wa) * 2; b.y += ny * push * (1 - wa) * 2;
      if (a.star > 0 && b.star <= 0) hitKart(b, 'star');
      if (b.star > 0 && a.star <= 0) hitKart(a, 'star');
      if ((a.isPlayer || b.isPlayer) && Math.abs(a.speedNow - b.speedNow) > 90) audio.thud();
    }
  }

  // places by progress (finished first, by finish time)
  const order = [...race.karts].sort((a, b) =>
    (b.finished - a.finished) || (a.finished ? a.finishTime - b.finishTime : b.progress - a.progress));
  order.forEach((k, i) => { k.place = i + 1; });

  const player = race.karts[0];
  audio.engine(Math.min(1, player.speedNow / 420), player.drifting);
  melodyTimer -= dt;
  if (melodyTimer <= 0) { melodyTimer = 0.42; audio.pluck(melodyStep++); }

  if (player.finished && !race.over) {
    race.over = true;
    setTimeout(() => { if (screen === 'race') showResults(); }, 1600);
  }
}

function showResults() {
  const order = [...race.karts].sort((a, b) => a.place - b.place);
  order.forEach((k, i) => { cupState.points[RACERS.indexOf(k.def)] += POINTS[i]; });
  screen = 'results';
}

// ---- screens: menu, countdown, race view, results, cup podium ----
function drawMenu() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#f7d9a0'); g.addColorStop(0.55, '#e89b5a'); g.addColorStop(1, '#b3543f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // sun + dunes + caravan silhouettes
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(W - 210, 150, 74, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(160,90,50,0.55)';
  ctx.beginPath(); ctx.moveTo(0, 560);
  ctx.quadraticCurveTo(320, 470, 640, 545); ctx.quadraticCurveTo(960, 620, 1280, 530);
  ctx.lineTo(1280, 800); ctx.lineTo(0, 800); ctx.fill();
  ctx.fillStyle = '#7a4632';
  ctx.beginPath(); ctx.moveTo(0, 640);
  ctx.quadraticCurveTo(400, 560, 800, 635); ctx.quadraticCurveTo(1080, 685, 1280, 625);
  ctx.lineTo(1280, 800); ctx.lineTo(0, 800); ctx.fill();

  ctx.textAlign = 'center';
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(90,40,20,0.85)';
  ctx.strokeText('SAFFRON CARAVAN KART', W / 2, 128);
  ctx.fillStyle = '#fff8e1'; ctx.fillText('SAFFRON CARAVAN KART', W / 2, 128);
  ctx.font = '900 30px system-ui, sans-serif'; ctx.fillStyle = '#7b241c';
  ctx.fillText('4 tracks · 8 racers · 9 items · 3 cups', W / 2, 176);
  ctx.font = '700 21px system-ui, sans-serif'; ctx.fillStyle = '#5d2c1a';
  ctx.fillText('Drift for boost · hunt the named shortcuts · last place gets the Golden Samovar', W / 2, 210);

  CUPS.forEach((cup, i) => {
    const x = 190 + i * 310, y = 258, sel = i === menuSel;
    ctx.fillStyle = sel ? 'rgba(255,248,225,0.97)' : 'rgba(255,248,225,0.78)';
    roundRect(ctx, x, y, 280, 196, 18); ctx.fill();
    ctx.strokeStyle = sel ? '#c0392b' : 'rgba(123,36,28,0.5)';
    ctx.lineWidth = sel ? 5 : 2; roundRect(ctx, x, y, 280, 196, 18); ctx.stroke();
    ctx.font = '46px system-ui, sans-serif';
    ctx.fillText(['🌸', '🍵', '🐪'][i], x + 140, y + 62);
    ctx.fillStyle = '#7b241c'; ctx.font = '900 27px system-ui, sans-serif';
    ctx.fillText(cup.name, x + 140, y + 106);
    ctx.fillStyle = '#5d4037'; ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText(cup.blurb, x + 140, y + 134);
    ctx.font = '700 15px system-ui, sans-serif'; ctx.fillStyle = '#8a6a4a';
    ctx.fillText(cup.tracks.map(t => TRACKS[t].name.split(' ')[0]).join(' → '), x + 140, y + 164);
    if (sel) { ctx.fillStyle = '#c0392b'; ctx.font = '900 18px system-ui, sans-serif'; ctx.fillText('▼ ENTER TO RACE ▼', x + 140, y + 188); }
  });

  // the eight racers on parade
  RACERS.forEach((r, i) => {
    const x = 150 + i * 140, y = 545;
    ctx.fillStyle = r.color;
    ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff8e1'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#fff8e1'; ctx.font = '900 20px system-ui, sans-serif';
    ctx.fillText(r.name[0], x, y + 7);
    ctx.fillStyle = '#fff8e1'; ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(r.name, x, y + 60);
    ctx.font = '600 13px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,248,225,0.85)';
    ctx.fillText(r.title, x, y + 80);
  });

  ctx.fillStyle = 'rgba(40,22,12,0.82)';
  roundRect(ctx, 240, 668, 800, 104, 16); ctx.fill();
  ctx.fillStyle = '#ffe9a8'; ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText('W/↑ drive · A D steer · S brake · SHIFT drift (3 stages!) · E use item', W / 2, 706);
  ctx.fillStyle = '#ffffff'; ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText('← → choose cup · ENTER start · M mute · click a cup card to race', W / 2, 740);
}

function drawRaceView() {
  const p = race.karts[0];
  ctx.save();
  const zoom = 0.92;
  const camX = p.x + p.vx * 0.32, camY = p.y + p.vy * 0.32;
  ctx.translate(W / 2, H / 2);
  if (shake > 0) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake *= 0.86; if (shake < 0.2) shake = 0; }
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);
  drawTrack(ctx, race.track, race.scenery, race.time);
  for (const b of race.itemBoxes) drawItemBox(ctx, b, race.time);
  for (const hz of race.hazards) drawHazard(ctx, hz);
  for (const pr of race.projectiles) {
    ctx.fillStyle = '#c0392b';
    ctx.beginPath(); ctx.arc(pr.x, pr.y, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5b7b1';
    ctx.beginPath(); ctx.arc(pr.x - 4, pr.y - 4, 5, 0, Math.PI * 2); ctx.fill();
  }
  const sorted = [...race.karts].sort((a, b) => a.y - b.y);
  for (const k of sorted) drawKart(ctx, k, race.time, k.isPlayer);
  particles.draw(ctx);
  callouts.draw(ctx);
  ctx.restore();

  // speed lines at boost
  if (p.boost > 0 || p.star > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + race.time * 2;
      const r1 = 330, r2 = 400 + Math.sin(race.time * 20 + i) * 30;
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1);
      ctx.lineTo(W / 2 + Math.cos(a) * r2, H / 2 + Math.sin(a) * r2);
      ctx.stroke();
    }
  }
  drawHud(ctx, W, H, race);

  if (screen === 'countdown') {
    const n = Math.ceil(race.countdown - 0.6);
    ctx.textAlign = 'center';
    ctx.font = '900 150px system-ui, sans-serif';
    ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(25,18,8,0.85)';
    const label = race.countdown <= 0.6 ? 'GO!' : String(Math.max(1, n));
    ctx.strokeText(label, W / 2, H / 2 - 40);
    ctx.fillStyle = label === 'GO!' ? '#2ecc71' : '#ffe066';
    ctx.fillText(label, W / 2, H / 2 - 40);
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.strokeText(`${race.track.def.name} — ${race.track.def.laps} laps`, W / 2, 150);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${race.track.def.name} — ${race.track.def.laps} laps`, W / 2, 150);
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.strokeText(`Shortcut: ${race.track.def.shortcut} · ${race.track.def.tagline}`, W / 2, 186);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(`Shortcut: ${race.track.def.shortcut} · ${race.track.def.tagline}`, W / 2, 186);
  }
  if (p.wrongWay > 1.2) {
    ctx.textAlign = 'center'; ctx.font = '900 44px system-ui, sans-serif';
    ctx.fillStyle = '#e74c3c'; ctx.fillText('⚠ WRONG WAY!', W / 2, 240);
  }
}

function drawResults(final) {
  drawRaceView();
  ctx.fillStyle = 'rgba(24,16,8,0.78)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = '900 56px system-ui, sans-serif'; ctx.fillStyle = '#ffe066';
  ctx.fillText(final ? `🏆 ${cupState.cup.name} — FINAL STANDINGS` : `${race.track.def.name} — RESULTS`, W / 2, 104);
  const rows = final
    ? RACERS.map((d, i) => ({ def: d, pts: cupState.points[i], isPlayer: i === 0 })).sort((a, b) => b.pts - a.pts)
    : [...race.karts].sort((a, b) => a.place - b.place)
        .map(k => ({ def: k.def, pts: cupState.points[RACERS.indexOf(k.def)], isPlayer: k.isPlayer, gain: POINTS[k.place - 1] }));
  rows.forEach((r, i) => {
    const y = 168 + i * 62;
    ctx.fillStyle = r.isPlayer ? 'rgba(255,224,102,0.3)' : 'rgba(255,248,225,0.12)';
    roundRect(ctx, 340, y - 40, 600, 54, 12); ctx.fill();
    ctx.fillStyle = r.def.color;
    ctx.beginPath(); ctx.arc(392, y - 13, 17, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff'; ctx.font = '900 28px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${r.isPlayer ? 'YOU (' + r.def.name + ')' : r.def.name}`, 428, y - 3);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffe9a8'; ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText(final ? `${r.pts} pts` : `+${r.gain} → ${r.pts} pts`, 912, y - 3);
    ctx.textAlign = 'center';
  });
  ctx.fillStyle = '#ffffff'; ctx.font = '800 25px system-ui, sans-serif';
  ctx.fillText(final ? 'ENTER — back to menu' : `ENTER — race ${cupState.raceNo + 2} of 4`, W / 2, 716);
}

// ---- input, main loop, deterministic screenshot staging ----
function handleKey(key) {
  if (key === 'm') { audio.muted = !audio.muted; return; }
  if (screen === 'menu') {
    if (key === 'arrowleft' || key === 'a') menuSel = (menuSel + 2) % 3;
    if (key === 'arrowright' || key === 'd') menuSel = (menuSel + 1) % 3;
    if (key === 'enter' || key === ' ') startCup(menuSel);
  } else if (screen === 'results' && (key === 'enter' || key === ' ')) {
    cupState.raceNo++;
    if (cupState.raceNo >= 4) screen = 'cup';
    else startRace();
  } else if (screen === 'cup' && (key === 'enter' || key === ' ')) {
    screen = 'menu';
  } else if (screen === 'race' && key === 'escape') {
    screen = 'menu';
  }
}

function handleClick(e) {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (W / rect.width);
  const y = (e.clientY - rect.top) * (H / rect.height);
  if (screen === 'menu') {
    for (let i = 0; i < 3; i++) {
      const cx = 190 + i * 310;
      if (x >= cx && x <= cx + 280 && y >= 258 && y <= 454) { menuSel = i; startCup(i); return; }
    }
  } else if (screen === 'results' || screen === 'cup') handleKey('enter');
  else if (screen === 'race' && race.karts[0].item) useItem(race.karts[0]);
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  particles.update(dt);
  callouts.update(dt);
  if (screen === 'countdown') {
    race.countdown -= dt;
    const n = Math.ceil(race.countdown - 0.6);
    if (n !== race.beeped && n >= 0) { race.beeped = n; audio.beep(n === 0); }
    if (race.countdown <= 0) screen = 'race';
    drawRaceView();
  } else if (screen === 'race') {
    // fixed substeps keep kart-kart bumps stable at any refresh rate
    const steps = 2;
    for (let i = 0; i < steps; i++) stepRace(dt / steps);
    const p = race.karts[0];
    const [tx, ty] = race.track.tangents[p.sampleIdx];
    const dot = (p.vx * tx + p.vy * ty);
    p.wrongWay = (dot < -60 && p.speedNow > 80) ? p.wrongWay + dt : 0;
    drawRaceView();
  } else if (screen === 'menu') drawMenu();
  else if (screen === 'results') drawResults(false);
  else if (screen === 'cup') drawResults(true);
}

// ?shot=cover|grid|menu|finish — deterministic staged frames for screenshots.
function stageShot(kind) {
  seed = 424242;
  if (kind === 'menu') { screen = 'menu'; menuSel = 0; drawMenu(); return; }
  cupState = { cup: CUPS[0], raceNo: 0, points: [24, 21, 18, 15, 12, 9, 6, 3] };
  startRace();
  if (kind === 'grid') {
    race.countdown = 2.6; screen = 'countdown';
    drawRaceView(); return;
  }
  screen = 'race';
  // drive everyone with AI (player included) to a dense mid-race moment
  const player = race.karts[0];
  const simSeconds = kind === 'finish' ? 150 : 34;
  for (let t = 0; t < simSeconds * 60; t++) {
    const world = { track: race.track, karts: race.karts, itemBoxes: race.itemBoxes };
    for (const k of race.karts) {
      const input = aiThink(k, world);
      if (input.useItem && t % 37 === 0) useItem(k);
      stepKart(k, input, 1 / 60);
      updateProgress(k, race.track);
      if (!k.item && k.roulette <= 0) {
        for (const b of race.itemBoxes) {
          if (b.active && Math.hypot(b.x - k.x, b.y - k.y) < 34) { b.active = false; b.respawn = 6; k.roulette = 0.4; break; }
        }
      }
      if (k.roulette > 0) { k.roulette -= 1 / 60; if (k.roulette <= 0) { k.item = drawItem(k.place, rnd); k.itemCharges = k.item.power; } }
    }
    for (const b of race.itemBoxes) if (!b.active) { b.respawn -= 1 / 60; if (b.respawn <= 0) b.active = true; }
    const order = [...race.karts].sort((a, b) => b.progress - a.progress);
    order.forEach((k, i) => { k.place = i + 1; });
    race.time += 1 / 60;
    if (kind === 'finish' && player.finished) break;
  }
  if (kind === 'cover') {
    callouts.list = []; particles.list = [];
    // Stage the densest readable frame: pack spread around the player on
    // lap 2, item row ahead, shortcut sign in view, states varied.
    const base = Math.floor(race.track.n * 0.30);
    const states = ['CRUISE', 'CHASE', 'SHORTCUT', 'ITEM-HUNT', 'DEFEND', 'CHASE', 'RECOVER', 'CRUISE'];
    race.karts.forEach((k, i) => {
      const off = [0, 34, -30, 62, -58, 92, -88, 122][i];
      const idx = ((base + off) % race.track.n + race.track.n) % race.track.n;
      const [cx, cy] = race.track.samples[idx], [tx, ty] = race.track.tangents[idx];
      const lane = [-38, 30, 44, -20, 52, -48, 18, -30][i];
      k.x = cx - ty * lane; k.y = cy + tx * lane;
      k.angle = Math.atan2(ty, tx) + (i === 0 ? 0.28 : 0);
      k.sampleIdx = idx;
      k.progress = race.track.length + (off / race.track.n) * race.track.length;
      k.lap = 2; k.finished = false; k.spin = 0;
      k.vx = tx * 300; k.vy = ty * 300; k.speedNow = 300;
      k.state = states[i];
    });
    const order = [...race.karts].sort((a, b) => b.progress - a.progress);
    order.forEach((k, i) => { k.place = i + 1; });
    player.item = drawItem(4, () => 0.3); player.itemCharges = player.item.power;
    player.boost = 0.9; player.drifting = true; player.state = 'DRIFT';
    player.driftStage = 2; player.driftCharge = 1.55;
    race.karts[2].item = drawItem(2, () => 0.1);
    race.hazards.push({ kind: 'peel', x: player.x + 150, y: player.y - 60, owner: race.karts[1], arm: 0 });
    callouts.say(player.x, player.y - 70, 'DRIFT BOOST!', '#ffe066');
    for (let i = 0; i < 26; i++) particles.driftSparks(player, 2);
    for (let i = 0; i < 10; i++) particles.boostFlame(player);
  }
  particles.update(0.016);
  if (kind === 'finish') {
    callouts.list = [];
    if (!player.finished) { player.finished = true; player.place = 1; }
    showResults();
    drawResults(false);
  } else {
    drawRaceView();
  }
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  document.getElementById('hint').style.display = 'none';
  document.getElementById('wrap').style.padding = '0';
  canvas.style.width = '1280px'; canvas.style.border = 'none'; canvas.style.borderRadius = '0';
  stageShot(shot);
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
