"use strict";

/*
 * pso.js — Particle Swarm Optimization minimising 2-D test functions.
 * Standard PSO: inertia + cognitive (pbest) + social (gbest) terms.
 */

const PSO_FUNCTIONS = {
  rastrigin: {
    label: "Rastrigin",
    domain: 5.12,
    f: (x, y) =>
      20 + (x * x - 10 * Math.cos(2 * Math.PI * x)) +
           (y * y - 10 * Math.cos(2 * Math.PI * y)),
  },
  ackley: {
    label: "Ackley",
    domain: 5,
    f: (x, y) =>
      -20 * Math.exp(-0.2 * Math.sqrt(0.5 * (x * x + y * y))) -
      Math.exp(0.5 * (Math.cos(2 * Math.PI * x) + Math.cos(2 * Math.PI * y))) +
      Math.E + 20,
  },
  himmelblau: {
    label: "Himmelblau",
    domain: 5,
    f: (x, y) =>
      Math.pow(x * x + y - 11, 2) + Math.pow(x + y * y - 7, 2),
  },
  sphere: {
    label: "Sphere",
    domain: 5,
    f: (x, y) => x * x + y * y,
  },
};

class ParticleSwarm {
  /**
   * @param {string} fnKey  key into PSO_FUNCTIONS
   * @param {object} p  live params: particles, inertia, cognitive, social
   */
  constructor(fnKey, p) {
    this.p = p;
    this.setFunction(fnKey);
  }

  setFunction(fnKey) {
    this.fnKey = fnKey;
    this.fn = PSO_FUNCTIONS[fnKey];
    this.heatmap = null; // re-rendered lazily
    this.reset();
  }

  reset() {
    const D = this.fn.domain;
    this.iteration = 0;
    this.history = [];
    this.gbest = null;
    this.gbestVal = Infinity;
    this.particles = [];
    for (let i = 0; i < this.p.particles; i++) {
      const x = BIO.rand(-D, D);
      const y = BIO.rand(-D, D);
      const part = {
        x, y,
        vx: BIO.rand(-D, D) * 0.1,
        vy: BIO.rand(-D, D) * 0.1,
        bx: x, by: y,
        bval: this.fn.f(x, y),
        trail: [],
      };
      this.particles.push(part);
      if (part.bval < this.gbestVal) {
        this.gbestVal = part.bval;
        this.gbest = [x, y];
      }
    }
  }

  step() {
    const D = this.fn.domain;
    const vmax = D * 0.25;
    for (const q of this.particles) {
      const r1 = Math.random();
      const r2 = Math.random();
      q.vx = this.p.inertia * q.vx +
             this.p.cognitive * r1 * (q.bx - q.x) +
             this.p.social * r2 * (this.gbest[0] - q.x);
      q.vy = this.p.inertia * q.vy +
             this.p.cognitive * r1 * (q.by - q.y) +
             this.p.social * r2 * (this.gbest[1] - q.y);
      const sp = Math.hypot(q.vx, q.vy);
      if (sp > vmax) {
        q.vx = (q.vx / sp) * vmax;
        q.vy = (q.vy / sp) * vmax;
      }
      q.x = Math.max(-D, Math.min(D, q.x + q.vx));
      q.y = Math.max(-D, Math.min(D, q.y + q.vy));
      q.trail.push([q.x, q.y]);
      if (q.trail.length > 12) q.trail.shift();
      const v = this.fn.f(q.x, q.y);
      if (v < q.bval) {
        q.bval = v;
        q.bx = q.x;
        q.by = q.y;
        if (v < this.gbestVal) {
          this.gbestVal = v;
          this.gbest = [q.x, q.y];
        }
      }
    }
    this.iteration++;
    this.history.push(this.gbestVal);
    if (this.history.length > 3000) this.history.shift();
  }

  renderHeatmap(W, H) {
    const G = 140;
    const D = this.fn.domain;
    const cv = document.createElement("canvas");
    cv.width = G;
    cv.height = G;
    const cx = cv.getContext("2d");
    const img = cx.createImageData(G, G);
    // sample, then normalise with a sqrt curve so minima basins stay visible
    const vals = new Float64Array(G * G);
    let lo = Infinity;
    let hi = -Infinity;
    for (let gy = 0; gy < G; gy++) {
      for (let gx = 0; gx < G; gx++) {
        const x = -D + ((gx + 0.5) / G) * 2 * D;
        const y = D - ((gy + 0.5) / G) * 2 * D;
        const v = this.fn.f(x, y);
        vals[gy * G + gx] = v;
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    }
    const span = Math.max(hi - lo, 1e-12);
    for (let i = 0; i < vals.length; i++) {
      const t = Math.sqrt((vals[i] - lo) / span); // 0 at minima, 1 at maxima
      // minima glow blue, high ground fades to the page background
      const r = 110 + (15 - 110) * t;
      const g = 168 + (17 - 168) * t;
      const b = 254 + (21 - 254) * t;
      const o = i * 4;
      img.data[o] = r;
      img.data[o + 1] = g;
      img.data[o + 2] = b;
      img.data[o + 3] = 255;
    }
    cx.putImageData(img, 0, 0);
    this.heatmap = cv;
  }

  toPx(x, y, W, H) {
    const D = this.fn.domain;
    return [((x + D) / (2 * D)) * W, ((D - y) / (2 * D)) * H];
  }

  draw(ctx, W, H) {
    if (!this.heatmap) this.renderHeatmap(W, H);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.heatmap, 0, 0, W, H);
    // trails
    for (const q of this.particles) {
      if (q.trail.length < 2) continue;
      ctx.strokeStyle = "rgba(230,233,239,0.25)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      q.trail.forEach(([tx, ty], i) => {
        const [px, py] = this.toPx(tx, ty, W, H);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
    // particles
    for (const q of this.particles) {
      const [px, py] = this.toPx(q.x, q.y, W, H);
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, 2 * Math.PI);
      ctx.fillStyle = "#e6e9ef";
      ctx.fill();
    }
    // global best marker
    if (this.gbest) {
      const [px, py] = this.toPx(this.gbest[0], this.gbest[1], W, H);
      ctx.strokeStyle = BIO.ACCENT2;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px - 7, py);
      ctx.lineTo(px + 7, py);
      ctx.moveTo(px, py - 7);
      ctx.lineTo(px, py + 7);
      ctx.stroke();
    }
  }

  stats() {
    return {
      Iteration: this.iteration,
      "Best f(x,y)": this.gbestVal === Infinity ? "—" : this.gbestVal.toExponential(2),
    };
  }
}
