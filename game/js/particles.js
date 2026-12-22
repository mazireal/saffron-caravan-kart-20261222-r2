// particles.js — drift sparks, boost flames, item bursts, spin stars.
// Everything is pooled plain objects; no images, so the game stays offline.
export class Particles {
  constructor() { this.list = []; }
  spawn(x, y, vx, vy, life, size, color, grav = 0) {
    if (this.list.length > 900) this.list.splice(0, 60);
    this.list.push({ x, y, vx, vy, life, max: life, size, color, grav });
  }
  driftSparks(kart, stage) {
    const colors = ['#bdc3c7', '#5dade2', '#f39c12', '#e84393'];
    const bx = kart.x - Math.cos(kart.angle) * 16, by = kart.y - Math.sin(kart.angle) * 16;
    for (let i = 0; i < 3; i++) {
      this.spawn(bx, by, -kart.vx * 0.25 + (Math.random() - 0.5) * 90,
        -kart.vy * 0.25 + (Math.random() - 0.5) * 90,
        0.32 + Math.random() * 0.2, 2.5 + stage, colors[stage]);
    }
  }
  boostFlame(kart) {
    const bx = kart.x - Math.cos(kart.angle) * 20, by = kart.y - Math.sin(kart.angle) * 20;
    this.spawn(bx, by, -Math.cos(kart.angle) * 160 + (Math.random() - 0.5) * 60,
      -Math.sin(kart.angle) * 160 + (Math.random() - 0.5) * 60,
      0.3, 6 + Math.random() * 5, Math.random() < 0.5 ? '#f39c12' : '#e74c3c');
  }
  burst(x, y, color, count = 22) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 240;
      this.spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.5 + Math.random() * 0.4, 3 + Math.random() * 4, color);
    }
  }
  dust(kart) {
    this.spawn(kart.x, kart.y, -kart.vx * 0.15 + (Math.random() - 0.5) * 40,
      -kart.vy * 0.15 + (Math.random() - 0.5) * 40, 0.55, 7, 'rgba(190,160,110,0.55)');
  }
  update(dt) {
    for (const p of this.list) {
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt;
      p.vx *= 0.94; p.vy *= 0.94;
    }
    this.list = this.list.filter(p => p.life > 0);
  }
  draw(ctx) {
    for (const p of this.list) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

// Floating callouts: "SHORTCUT!", "LAP 2", "SPUN OUT!" — juice with words.
export class Callouts {
  constructor() { this.list = []; }
  say(x, y, text, color = '#ffffff') { this.list.push({ x, y, text, color, life: 1.5 }); }
  update(dt) {
    for (const c of this.list) { c.life -= dt; c.y -= 42 * dt; }
    this.list = this.list.filter(c => c.life > 0);
  }
  draw(ctx) {
    ctx.textAlign = 'center';
    for (const c of this.list) {
      ctx.globalAlpha = Math.min(1, c.life);
      ctx.font = '900 25px system-ui, sans-serif';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(30,20,10,0.75)';
      ctx.strokeText(c.text, c.x, c.y);
      ctx.fillStyle = c.color; ctx.fillText(c.text, c.x, c.y);
    }
    ctx.globalAlpha = 1;
  }
}
