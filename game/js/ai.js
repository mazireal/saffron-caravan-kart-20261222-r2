// ai.js — rival brains with readable states, shown over each kart in-race:
// CRUISE (racing line), CHASE (hunting the kart ahead), ITEM-HUNT (detouring
// to an item row), DEFEND (holding a shield/peel behind), SHORTCUT (taking
// the named cut), RECOVER (spun or off-road, getting back to the line).
export const AI_STATES = ['CRUISE', 'CHASE', 'ITEM-HUNT', 'DEFEND', 'SHORTCUT', 'RECOVER'];
// The state word is drawn over each rival so the pack's intent is readable.

export function aiThink(kart, world) {
  const { track, karts, itemBoxes } = world;
  const ahead = karts.filter(k => k !== kart && k.progress > kart.progress)
    .sort((a, b) => a.progress - b.progress)[0];
  const gap = ahead ? ahead.progress - kart.progress : 9999;

  let state = 'CRUISE';
  if (kart.spin > 0 || kart.offroad > 0.6) state = 'RECOVER';
  else if (kart.onShortcut) state = 'SHORTCUT';
  else if (!kart.item && kart.place >= 5 && nearestBoxAhead(kart, itemBoxes, track)) state = 'ITEM-HUNT';
  else if (kart.item && (kart.item.kind === 'shield' || kart.item.kind === 'drop') && kart.place <= 2) state = 'DEFEND';
  else if (gap < 260) state = 'CHASE';

  // Steering target: a point ahead on the racing line, offset by personality.
  const look = 26 + Math.floor(kart.speedNow * 0.16);
  let ti = (kart.sampleIdx + look) % track.n;
  let [tx, ty] = track.samples[ti];
  const [gx, gy] = track.tangents[ti];
  const lane = kart.lane * (state === 'CHASE' && ahead ? 0.3 : 1);
  tx += -gy * lane; ty += gx * lane;

  if (state === 'ITEM-HUNT') {
    const box = nearestBoxAhead(kart, itemBoxes, track);
    if (box) { tx = box.x; ty = box.y; }
  }
  if (state === 'SHORTCUT' || wantsShortcut(kart, track)) {
    const pts = track.shortcut;
    const near = nearestOnChord(kart, pts);
    const p = pts[Math.min(pts.length - 1, near + 6)];
    tx = p[0]; ty = p[1];
    if (state !== 'RECOVER') state = 'SHORTCUT';
  }

  const want = Math.atan2(ty - kart.y, tx - kart.x);
  let diff = want - kart.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;

  const rubber = kart.place >= 6 ? 1.045 : kart.place === 1 ? 0.985 : 1.0; // gentle catch-up
  return {
    state,
    steer: Math.max(-1, Math.min(1, diff * 2.4)),
    throttle: Math.abs(diff) > 1.9 ? 0.25 : 1,
    drift: Math.abs(diff) > 0.55 && kart.speedNow > 190,
    rubber,
    useItem: shouldUseItem(kart, gap, world),
  };
}

function nearestBoxAhead(kart, boxes, track) {
  let best = null, bestD = 1e9;
  for (const b of boxes) {
    if (!b.active) continue;
    let d = b.sampleIdx - kart.sampleIdx;
    if (d < 0) d += track.n;
    if (d > 4 && d < 90 && d < bestD) { bestD = d; best = b; }
  }
  return best;
}

function wantsShortcut(kart, track) {
  // Bold rivals (lane near 0, place 3+) dive for the cut when it approaches.
  let d = track.cutA - kart.sampleIdx;
  if (d < 0) d += track.n;
  return d < 46 && kart.bold > 0.45 && kart.place >= 3;
}

function nearestOnChord(kart, pts) {
  let best = 0, bestD = 1e18;
  pts.forEach(([x, y], i) => {
    const d = (x - kart.x) ** 2 + (y - kart.y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

function shouldUseItem(kart, gap, world) {
  if (!kart.item || kart.itemTimer > 0) return false;
  const k = kart.item.kind;
  if (k === 'boost' || k === 'glide' || k === 'star' || k === 'warp') return kart.speedNow > 120;
  if (k === 'throw') return gap < 330;
  if (k === 'storm') return kart.place >= 4;
  if (k === 'shield') return kart.place <= 3;
  if (k === 'drop') return world.karts.some(o => o !== kart && kart.progress - o.progress > 0 && kart.progress - o.progress < 240);
  return false;
}
