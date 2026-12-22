// tracks.js — the four caravan roads of the Saffron Caravan Kart cup circuit.
// Each track is a closed Catmull-Rom loop through control points, with its own
// palette, a named shortcut chord, item-box rows and boost pads.
export const TRACK_W = 168; // road width in world units

export const TRACKS = [
  {
    id: 'qanat', name: 'Qanat Oasis Run', cup: 'Saffron Cup', laps: 3,
    tagline: 'Palm shade, mud-brick walls and one very tempting water channel.',
    shortcut: 'Qanat Channel Cut',
    sky: '#f7d9a0', ground: '#e8c07a', groundAlt: '#deb26a', road: '#8a6a4a',
    edgeA: '#c0392b', edgeB: '#fdf6e3', accent: '#1e8a6e', decor: 'palm',
    pts: [[0,-520],[360,-470],[560,-240],[500,40],[640,300],[420,520],[60,560],[-320,470],[-560,220],[-470,-60],[-620,-330],[-330,-520]],
    cut: [2, 4], // shortcut chord from control point 2 to 4, skipping the hairpin
  },
  {
    id: 'bazaar', name: 'Bazaar Rooftop Dash', cup: 'Saffron Cup', laps: 3,
    tagline: 'Carpets, copper domes and laundry lines over the old bazaar.',
    shortcut: 'Carpet Weaver Alley',
    sky: '#f3c6d3', ground: '#c98d64', groundAlt: '#bd7f57', road: '#6e5546',
    edgeA: '#7d3c98', edgeB: '#f9e79f', accent: '#b03a2e', decor: 'dome',
    pts: [[0,-560],[420,-420],[380,-120],[620,60],[520,420],[140,540],[-220,420],[-300,120],[-620,40],[-520,-320],[-240,-480]],
    cut: [3, 5],
  },
  {
    id: 'salt', name: 'Salt Flat Mirage', cup: 'Tea Cup', laps: 3,
    tagline: 'White salt, pink lake light and a horizon that lies to you.',
    shortcut: 'Mirage Causeway',
    sky: '#fdebd0', ground: '#f4f1ea', groundAlt: '#e9e2d4', road: '#9b8b7a',
    edgeA: '#2874a6', edgeB: '#ffffff', accent: '#e67e22', decor: 'salt',
    pts: [[0,-600],[520,-380],[640,80],[360,300],[560,560],[0,640],[-520,520],[-380,180],[-660,-160],[-420,-520]],
    cut: [1, 3],
  },
  {
    id: 'alborz', name: 'Alborz Pass Climb', cup: 'Tea Cup', laps: 3,
    tagline: 'Pine switchbacks under snow peaks; drift or go home.',
    shortcut: 'Shepherd Switchback',
    sky: '#cfe8f7', ground: '#7fae7a', groundAlt: '#6f9e6a', road: '#5d5d66',
    edgeA: '#f39c12', edgeB: '#ecf0f1', accent: '#922b21', decor: 'pine',
    pts: [[0,-580],[300,-500],[180,-220],[520,-160],[620,180],[300,330],[420,580],[40,520],[-300,620],[-560,300],[-360,40],[-620,-260],[-340,-500]],
    cut: [4, 6],
  },
];

export const CUPS = [
  { id: 'saffron', name: 'Saffron Cup', tracks: [0, 1, 2, 3], blurb: 'All four roads, golden hour.' },
  { id: 'tea', name: 'Tea Cup', tracks: [3, 2, 1, 0], blurb: 'The same roads, brewed backwards.' },
  { id: 'caravan', name: 'Grand Caravan Cup', tracks: [1, 3, 0, 2], blurb: 'For drivers who never spill.' },
];

// Catmull-Rom sampling of a closed loop.
export function sampleLoop(pts, per = 60) {
  const out = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let j = 0; j < per; j++) {
      const t = j / per, t2 = t * t, t3 = t2 * t;
      out.push([
        0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  return out;
}

// Build the runtime track: samples, tangents, shortcut chord, item rows, pads.
export function buildTrack(def) {
  const samples = sampleLoop(def.pts, 60);
  const n = samples.length;
  const tangents = samples.map((p, i) => {
    const q = samples[(i + 1) % n];
    const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len];
  });
  let length = 0;
  for (let i = 0; i < n; i++) {
    const a = samples[i], b = samples[(i + 1) % n];
    length += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const cutA = def.cut[0] * 60, cutB = def.cut[1] * 60;
  const shortcut = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40, a = samples[cutA], b = samples[cutB];
    // bow the chord slightly so it reads as a dirt path, not a ruler line
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const bow = Math.sin(t * Math.PI) * 46;
    const dx = b[0] - a[0], dy = b[1] - a[1], dl = Math.hypot(dx, dy) || 1;
    shortcut.push([a[0] + dx * t + (-dy / dl) * bow, a[1] + dy * t + (dx / dl) * bow]);
    void mx; void my;
  }
  const itemRows = [0.14, 0.38, 0.62, 0.86].map(f => Math.floor(f * n));
  const pads = [0.24, 0.52, 0.78].map(f => Math.floor(f * n));
  return { def, samples, tangents, n, length, cutA, cutB, shortcut, itemRows, pads };
}

// Distance from a point to the shortcut chord polyline.
export function distToShortcut(track, x, y) {
  let best = 1e9;
  for (const [sx, sy] of track.shortcut) {
    const d = (sx - x) * (sx - x) + (sy - y) * (sy - y);
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

// Deterministic scenery spots (seeded) so screenshots are stable.
export function scenerySpots(track, seed = 7) {
  let s = seed * 2654435761 >>> 0;
  const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const spots = [];
  for (let i = 0; i < 90; i++) {
    const idx = Math.floor(rnd() * track.n);
    const side = rnd() < 0.5 ? -1 : 1;
    const off = TRACK_W / 2 + 60 + rnd() * 340;
    const [cx, cy] = track.samples[idx], [tx, ty] = track.tangents[idx];
    spots.push({ x: cx - ty * side * off, y: cy + tx * side * off, r: 16 + rnd() * 30, k: rnd() });
  }
  return spots;
}
