// racers.js — eight caravan drivers, told apart by colour, shape and name.
export const RACERS = [
  { name: 'Yasaman', title: 'Saffron Picker', color: '#e84393', dark: '#a81c5e', shape: 'flower', speed: 0.98, accel: 1.05, grip: 1.08, weight: 0.9 },
  { name: 'Babak', title: 'Tea Master', color: '#2874a6', dark: '#154360', shape: 'teapot', speed: 1.0, accel: 1.0, grip: 1.0, weight: 1.0 },
  { name: 'Rostam', title: 'Caravan Guard', color: '#c0392b', dark: '#7b241c', shape: 'shield', speed: 1.03, accel: 0.92, grip: 0.94, weight: 1.25 },
  { name: 'Niloufar', title: 'Lotus Courier', color: '#16a085', dark: '#0e6655', shape: 'lotus', speed: 0.99, accel: 1.08, grip: 1.04, weight: 0.88 },
  { name: 'Kaveh', title: 'Coppersmith', color: '#e67e22', dark: '#a3540e', shape: 'hammer', speed: 1.02, accel: 0.97, grip: 0.97, weight: 1.12 },
  { name: 'Anahita', title: 'River Guide', color: '#5dade2', dark: '#2e6da4', shape: 'wave', speed: 1.0, accel: 1.03, grip: 1.1, weight: 0.92 },
  { name: 'Dariush', title: 'Salt Merchant', color: '#f4f6f7', dark: '#808b96', shape: 'crystal', speed: 1.04, accel: 0.9, grip: 0.92, weight: 1.18 },
  { name: 'Shirin', title: 'Carpet Weaver', color: '#8e44ad', dark: '#5b2c6f', shape: 'diamond', speed: 0.97, accel: 1.1, grip: 1.06, weight: 0.86 },
];

export const POINTS = [15, 12, 10, 8, 6, 4, 2, 1]; // cup points by finishing place
export const PLACE_WORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
// Player is always Yasaman (index 0); rivals fill the rest of the grid.
