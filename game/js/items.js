
// items.js — nine comeback items. The further back you are, the stronger
// the draw: leaders get peels and shields, last place gets the samovar.
export const ITEMS = [
  { id: 'boost', name: 'Saffron Boost', icon: '⚡', color: '#f39c12', kind: 'boost', power: 1 },
  { id: 'triple', name: 'Tea Turbo ×3', icon: '🍵', color: '#e67e22', kind: 'boost', power: 3 },
  { id: 'peel', name: 'Date Peel', icon: '🌴', color: '#935116', kind: 'drop', power: 1 },
  { id: 'bomb', name: 'Pomegranate Bomb', icon: '💣', color: '#c0392b', kind: 'throw', power: 1 },
  { id: 'shield', name: 'Cardamom Shield', icon: '🛡', color: '#27ae60', kind: 'shield', power: 1 },
  { id: 'carpet', name: 'Carpet Glide', icon: '🧶', color: '#8e44ad', kind: 'glide', power: 1 },
  { id: 'storm', name: 'Sandstorm Jar', icon: '🏺', color: '#d4ac0d', kind: 'storm', power: 1 },
  { id: 'mirage', name: 'Mirage Mirror', icon: '🪞', color: '#5dade2', kind: 'warp', power: 1 },
  { id: 'samovar', name: 'Golden Samovar', icon: '✨', color: '#f1c40f', kind: 'star', power: 1 },
];

// Weights by race position (1st..8th): comeback-weighted on purpose.
const WEIGHTS = [
  [3, 0, 6, 1, 6, 0, 0, 0, 0],
  [6, 1, 4, 3, 4, 1, 0, 0, 0],
  [7, 3, 3, 4, 3, 2, 1, 0, 0],
  [6, 5, 2, 4, 2, 4, 2, 1, 0],
  [5, 6, 1, 4, 1, 5, 3, 2, 1],
  [4, 6, 0, 3, 0, 6, 4, 3, 2],
  [3, 5, 0, 3, 0, 6, 5, 4, 4],
  [2, 4, 0, 2, 0, 5, 6, 5, 7],
];

export function drawItem(place, rnd) {
  const row = WEIGHTS[Math.max(0, Math.min(7, place - 1))];
  let total = 0;
  for (const w of row) total += w;
  let r = rnd() * total;
  for (let i = 0; i < row.length; i++) {
    r -= row[i];
    if (r <= 0) return ITEMS[i];
  }
  return ITEMS[0];
}

export const ITEM_COUNT = ITEMS.length; // nine, as the title promises
