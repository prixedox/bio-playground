"use strict";

/*
 * boids.js — Reynolds' boids: emergent flocking from three local rules
 * (separation, alignment, cohesion), with an optional predator.
 * World is the unit square with wrap-around edges.
 */

class BoidsFlock {
  /**
   * @param {object} p  live params: count, separation, alignment, cohesion,
   *                    vision, speed, predator (bool)
   */
  constructor(p) {
    this.p = p;
    this.reset();
  }

  reset() {
    this.tick = 0;
    this.boids = [];
    for (let i = 0; i < this.p.count; i++) {
      const a = Math.random() * 2 * Math.PI;
      this.boids.push({
        x: Math.random(),
        y: Math.random(),
        vx: Math.cos(a),
        vy: Math.sin(a),
      });
    }
    this.predator = { x: 0.5, y: 0.5, vx: 1, vy: 0 };
  }

  /** Shortest displacement from a to b on the wrapped torus. */
  static wrapDelta(a, b) {
    let d = b - a;
    if (d > 0.5) d -= 1;
    if (d < -0.5) d += 1;
    return d;
  }

  /**
   * Compute the three rule vectors for boid i (unit-ish, unweighted).
   * Exposed separately so tests can check each rule's direction.
   */
  rules(i) {
    const me = this.boids[i];
    const R = this.p.vision;
    let sx = 0, sy = 0;          // separation
    let ax = 0, ay = 0;          // alignment (avg velocity)
    let cx = 0, cy = 0;          // cohesion (avg position offset)
    let n = 0;
    for (let j = 0; j < this.boids.length; j++) {
      if (j === i) continue;
      const o = this.boids[j];
      const dx = BoidsFlock.wrapDelta(me.x, o.x);
      const dy = BoidsFlock.wrapDelta(me.y, o.y);
      const d = Math.hypot(dx, dy);
      if (d > R || d === 0) continue;
      n++;
      // push away harder the closer the neighbour is
      sx -= (dx / d) * (1 - d / R);
      sy -= (dy / d) * (1 - d / R);
      ax += o.vx;
      ay += o.vy;
      cx += dx;
      cy += dy;
    }
    if (n > 0) {
      const norm = (vx, vy) => {
        const m = Math.hypot(vx, vy);
        return m > 1e-9 ? [vx / m, vy / m] : [0, 0];
      };
      [ax, ay] = norm(ax / n, ay / n);
      [cx, cy] = norm(cx / n, cy / n);
      [sx, sy] = norm(sx, sy);
    }
    return { sep: [sx, sy], ali: [ax, ay], coh: [cx, cy], neighbours: n };
  }

  step() {
    const accel = [];
    for (let i = 0; i < this.boids.length; i++) {
      const { sep, ali, coh } = this.rules(i);
      let fx = this.p.separation * sep[0] + this.p.alignment * ali[0] + this.p.cohesion * coh[0];
      let fy = this.p.separation * sep[1] + this.p.alignment * ali[1] + this.p.cohesion * coh[1];
      if (this.p.predator) {
        const me = this.boids[i];
        const dx = BoidsFlock.wrapDelta(me.x, this.predator.x);
        const dy = BoidsFlock.wrapDelta(me.y, this.predator.y);
        const d = Math.hypot(dx, dy);
        if (d < 0.18 && d > 1e-9) {
          const flee = 3 * (1 - d / 0.18);
          fx -= (dx / d) * flee;
          fy -= (dy / d) * flee;
        }
      }
      accel.push([fx, fy]);
    }

    const dt = 0.016;
    const speed = this.p.speed;
    for (let i = 0; i < this.boids.length; i++) {
      const b = this.boids[i];
      b.vx += accel[i][0] * speed * dt * 6;
      b.vy += accel[i][1] * speed * dt * 6;
      // clamp speed into a band so boids neither stall nor teleport
      const m = Math.hypot(b.vx, b.vy);
      const max = speed;
      const min = speed * 0.4;
      if (m > max) { b.vx = (b.vx / m) * max; b.vy = (b.vy / m) * max; }
      else if (m < min && m > 1e-9) { b.vx = (b.vx / m) * min; b.vy = (b.vy / m) * min; }
      b.x = (b.x + b.vx * dt + 1) % 1;
      b.y = (b.y + b.vy * dt + 1) % 1;
    }

    if (this.p.predator) {
      // predator steers toward the local centre of the nearest few boids
      const pr = this.predator;
      let tx = 0, ty = 0, n = 0;
      let bestD = Infinity;
      for (const b of this.boids) {
        const dx = BoidsFlock.wrapDelta(pr.x, b.x);
        const dy = BoidsFlock.wrapDelta(pr.y, b.y);
        const d = Math.hypot(dx, dy);
        if (d < bestD) bestD = d;
        if (d < 0.3) { tx += dx; ty += dy; n++; }
      }
      if (n > 0) {
        const m = Math.hypot(tx, ty) || 1;
        pr.vx += (tx / m) * this.p.speed * 0.12;
        pr.vy += (ty / m) * this.p.speed * 0.12;
      }
      const pm = Math.hypot(pr.vx, pr.vy);
      const pmax = this.p.speed * 0.85; // slightly slower than the flock
      if (pm > pmax) { pr.vx = (pr.vx / pm) * pmax; pr.vy = (pr.vy / pm) * pmax; }
      pr.x = (pr.x + pr.vx * dt + 1) % 1;
      pr.y = (pr.y + pr.vy * dt + 1) % 1;
    }
    this.tick++;
  }

  /** Polarisation of the flock: 1 = everyone flying the same way. */
  order() {
    let x = 0, y = 0;
    for (const b of this.boids) {
      const m = Math.hypot(b.vx, b.vy) || 1;
      x += b.vx / m;
      y += b.vy / m;
    }
    return Math.hypot(x, y) / this.boids.length;
  }

  drawTriangle(ctx, x, y, vx, vy, size, color) {
    const a = Math.atan2(vy, vx);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(size * 1.6, 0);
    ctx.lineTo(-size, size * 0.8);
    ctx.lineTo(-size, -size * 0.8);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  draw(ctx, W, H) {
    ctx.clearRect(0, 0, W, H);
    for (const b of this.boids) {
      this.drawTriangle(ctx, b.x * W, b.y * H, b.vx, b.vy, 4, BIO.ACCENT);
    }
    if (this.p.predator) {
      const pr = this.predator;
      this.drawTriangle(ctx, pr.x * W, pr.y * H, pr.vx, pr.vy, 7, "#ff6e6e");
    }
  }

  stats() {
    return {
      Boids: this.boids.length,
      "Flock order": this.order().toFixed(2),
    };
  }
}
