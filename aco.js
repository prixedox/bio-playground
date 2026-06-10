"use strict";

/*
 * aco.js — Ant Colony Optimization on the Travelling Salesman Problem.
 * Ant System with elitist reinforcement of the global best tour.
 */

class AntColonyTSP {
  /**
   * @param {Array<[number,number]>} cities
   * @param {object} p  live params: ants, evaporation, alpha, beta
   */
  constructor(cities, p) {
    this.cities = cities;
    this.p = p;
    this.reset();
  }

  reset() {
    const n = this.cities.length;
    this.iteration = 0;
    this.best = null;
    this.bestLen = Infinity;
    this.history = [];
    this.dist = [];
    this.eta = []; // heuristic desirability = 1/distance
    for (let i = 0; i < n; i++) {
      this.dist.push(new Array(n));
      this.eta.push(new Array(n));
      for (let j = 0; j < n; j++) {
        const d = Math.hypot(
          this.cities[i][0] - this.cities[j][0],
          this.cities[i][1] - this.cities[j][1]
        );
        this.dist[i][j] = d;
        this.eta[i][j] = i === j ? 0 : 1 / d;
      }
    }
    this.tau = Array.from({ length: n }, () => new Array(n).fill(1));
    this.walkers = []; // for the "ants walking" animation
  }

  buildTour() {
    const n = this.cities.length;
    const tour = [BIO.randInt(n)];
    const visited = new Array(n).fill(false);
    visited[tour[0]] = true;
    for (let s = 1; s < n; s++) {
      const cur = tour[s - 1];
      let sum = 0;
      const w = new Array(n).fill(0);
      for (let j = 0; j < n; j++) {
        if (visited[j]) continue;
        w[j] = Math.pow(this.tau[cur][j], this.p.alpha) *
               Math.pow(this.eta[cur][j], this.p.beta);
        sum += w[j];
      }
      let next = -1;
      if (sum <= 0) {
        // degenerate weights — pick any unvisited city
        for (let j = 0; j < n; j++) if (!visited[j]) { next = j; break; }
      } else {
        let r = Math.random() * sum;
        for (let j = 0; j < n; j++) {
          if (visited[j]) continue;
          r -= w[j];
          if (r <= 0) { next = j; break; }
        }
        if (next === -1) for (let j = n - 1; j >= 0; j--) if (!visited[j]) { next = j; break; }
      }
      tour.push(next);
      visited[next] = true;
    }
    return tour;
  }

  /** One iteration: every ant builds a tour, then pheromones update. */
  step() {
    const n = this.cities.length;
    const tours = [];
    for (let a = 0; a < this.p.ants; a++) {
      const t = this.buildTour();
      const L = BIO.tourLength(t, this.cities);
      tours.push({ t, L });
      if (L < this.bestLen) {
        this.bestLen = L;
        this.best = t.slice();
      }
    }
    // evaporation
    const keep = 1 - this.p.evaporation;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        this.tau[i][j] = Math.max(this.tau[i][j] * keep, 1e-4);
      }
    }
    // deposits (Q = 1), symmetric
    const deposit = (tour, amount) => {
      for (let i = 0; i < tour.length; i++) {
        const a = tour[i];
        const b = tour[(i + 1) % tour.length];
        this.tau[a][b] += amount;
        this.tau[b][a] += amount;
      }
    };
    for (const { t, L } of tours) deposit(t, 1 / L);
    deposit(this.best, 2 / this.bestLen); // elitist bonus

    this.iteration++;
    this.history.push(this.bestLen);
    if (this.history.length > 3000) this.history.shift();

    // refresh a handful of walking ants with the latest tours
    this.walkers = tours.slice(0, Math.min(12, tours.length)).map(({ t }) => ({
      t,
      progress: Math.random() * t.length,
    }));
  }

  /** Position along a walker's tour, for the animation only. */
  walkerPos(w) {
    const n = w.t.length;
    const i = Math.floor(w.progress) % n;
    const f = w.progress - Math.floor(w.progress);
    const a = this.cities[w.t[i]];
    const b = this.cities[w.t[(i + 1) % n]];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }

  draw(ctx, W, H) {
    ctx.clearRect(0, 0, W, H);
    const n = this.cities.length;
    // pheromone trails: opacity ∝ strength relative to the strongest edge
    let maxTau = 0;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) maxTau = Math.max(maxTau, this.tau[i][j]);
    }
    if (maxTau > 0) {
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const s = this.tau[i][j] / maxTau;
          if (s < 0.08) continue;
          const [x1, y1] = BIO.toPx(this.cities[i], W, H);
          const [x2, y2] = BIO.toPx(this.cities[j], W, H);
          ctx.strokeStyle = `rgba(255,158,87,${(s * 0.85).toFixed(3)})`;
          ctx.lineWidth = 0.5 + 2 * s;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }
    }
    BIO.drawTour(ctx, this.best, this.cities, W, H, BIO.ACCENT, 2);
    BIO.drawCities(ctx, this.cities, W, H);
    // walking ants
    for (const w of this.walkers) {
      w.progress = (w.progress + 0.12) % w.t.length;
      const [x, y] = BIO.toPx(this.walkerPos(w), W, H);
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, 2 * Math.PI);
      ctx.fillStyle = "#ffd9b3";
      ctx.fill();
    }
  }

  stats() {
    return {
      Iteration: this.iteration,
      "Best tour": this.bestLen === Infinity ? "—" : this.bestLen.toFixed(3),
    };
  }
}
