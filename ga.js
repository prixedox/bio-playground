"use strict";

/*
 * ga.js — Genetic Algorithm solving the Travelling Salesman Problem.
 * Tournament selection, ordered crossover (OX), inversion mutation, elitism.
 */

class GeneticTSP {
  /**
   * @param {Array<[number,number]>} cities  positions in the unit square
   * @param {object} p  live params: population, crossover, mutation, elitism
   */
  constructor(cities, p) {
    this.cities = cities;
    this.p = p;
    this.reset();
  }

  reset() {
    this.generation = 0;
    this.best = null;
    this.bestLen = Infinity;
    this.history = [];
    const base = [...Array(this.cities.length).keys()];
    this.pop = [];
    for (let i = 0; i < this.p.population; i++) this.pop.push(BIO.shuffle(base.slice()));
    this.evaluate();
  }

  evaluate() {
    this.lens = this.pop.map((t) => BIO.tourLength(t, this.cities));
    let bi = 0;
    for (let i = 1; i < this.lens.length; i++) if (this.lens[i] < this.lens[bi]) bi = i;
    if (this.lens[bi] < this.bestLen) {
      this.bestLen = this.lens[bi];
      this.best = this.pop[bi].slice();
    }
  }

  tournament() {
    let best = BIO.randInt(this.pop.length);
    for (let k = 1; k < 3; k++) {
      const c = BIO.randInt(this.pop.length);
      if (this.lens[c] < this.lens[best]) best = c;
    }
    return this.pop[best];
  }

  /** Ordered crossover: keep a slice of parent a, fill the rest in b's order. */
  static ox(a, b) {
    const n = a.length;
    let i = BIO.randInt(n);
    let j = BIO.randInt(n);
    if (i > j) [i, j] = [j, i];
    const child = new Array(n).fill(-1);
    const used = new Set();
    for (let k = i; k <= j; k++) {
      child[k] = a[k];
      used.add(a[k]);
    }
    let idx = (j + 1) % n;
    for (let k = 0; k < n; k++) {
      const g = b[(j + 1 + k) % n];
      if (!used.has(g)) {
        child[idx] = g;
        idx = (idx + 1) % n;
      }
    }
    return child;
  }

  /** Inversion mutation: reverse a random segment (a 2-opt style move). */
  mutate(t) {
    if (Math.random() >= this.p.mutation) return;
    let i = BIO.randInt(t.length);
    let j = BIO.randInt(t.length);
    if (i > j) [i, j] = [j, i];
    while (i < j) {
      [t[i], t[j]] = [t[j], t[i]];
      i++;
      j--;
    }
  }

  /** One generation. */
  step() {
    const next = [];
    const order = [...this.pop.keys()].sort((x, y) => this.lens[x] - this.lens[y]);
    for (let e = 0; e < Math.min(this.p.elitism, this.pop.length); e++) {
      next.push(this.pop[order[e]].slice());
    }
    while (next.length < this.p.population) {
      const a = this.tournament();
      const child = Math.random() < this.p.crossover
        ? GeneticTSP.ox(a, this.tournament())
        : a.slice();
      this.mutate(child);
      next.push(child);
    }
    this.pop = next;
    this.evaluate();
    this.generation++;
    this.history.push(this.bestLen);
    if (this.history.length > 3000) this.history.shift();
  }

  draw(ctx, W, H) {
    ctx.clearRect(0, 0, W, H);
    // a few of the current population's tours, very faint — the "gene pool"
    for (let k = 0; k < Math.min(6, this.pop.length); k++) {
      BIO.drawTour(ctx, this.pop[BIO.randInt(this.pop.length)], this.cities, W, H,
        "rgba(154,163,178,0.07)", 1);
    }
    BIO.drawTour(ctx, this.best, this.cities, W, H, BIO.ACCENT, 2);
    BIO.drawCities(ctx, this.cities, W, H);
  }

  stats() {
    return {
      Generation: this.generation,
      "Best tour": this.bestLen === Infinity ? "—" : this.bestLen.toFixed(3),
    };
  }
}
