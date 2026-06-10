"use strict";

/* common.js — shared helpers for the bio-inspired algorithm modules. */

const BIO = {
  rand(a, b) {
    return a + Math.random() * (b - a);
  },

  randInt(n) {
    return Math.floor(Math.random() * n);
  },

  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = BIO.randInt(i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  },

  /** n random city positions in the unit square (with a margin). */
  randomCities(n) {
    const cities = [];
    for (let i = 0; i < n; i++) cities.push([BIO.rand(0.06, 0.94), BIO.rand(0.06, 0.94)]);
    return cities;
  },

  /** Total length of a closed tour (array of city indices). */
  tourLength(tour, cities) {
    let s = 0;
    for (let i = 0; i < tour.length; i++) {
      const a = cities[tour[i]];
      const b = cities[tour[(i + 1) % tour.length]];
      s += Math.hypot(a[0] - b[0], a[1] - b[1]);
    }
    return s;
  },

  /* ---- shared drawing bits (all canvases use unit-square coordinates) ---- */

  // theme colours
  ACCENT: "#6ea8fe",
  ACCENT2: "#ff9e57",
  MUTED: "#9aa3b2",
  NODE: "#e6e9ef",

  toPx(p, W, H) {
    return [p[0] * W, p[1] * H];
  },

  drawCities(ctx, cities, W, H) {
    for (const c of cities) {
      const [x, y] = BIO.toPx(c, W, H);
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, 2 * Math.PI);
      ctx.fillStyle = BIO.NODE;
      ctx.fill();
    }
  },

  drawTour(ctx, tour, cities, W, H, color, width) {
    if (!tour) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = 0; i <= tour.length; i++) {
      const [x, y] = BIO.toPx(cities[tour[i % tour.length]], W, H);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  },

  /** Simple line chart of a history array onto a small canvas. */
  drawHistory(ctx, history, color, label) {
    const W = ctx.canvas.width;
    const H = ctx.canvas.height;
    ctx.clearRect(0, 0, W, H);
    if (history.length < 2) return;
    const view = history.slice(-500);
    let min = Infinity;
    let max = -Infinity;
    for (const v of view) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
    if (max - min < 1e-12) max = min + 1e-12;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    view.forEach((v, i) => {
      const x = (i / (view.length - 1)) * (W - 8) + 4;
      // min value sits near the bottom, max near the top
      const y = H - 8 - ((v - min) / (max - min)) * (H - 16);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    if (label) {
      ctx.fillStyle = BIO.MUTED;
      ctx.font = "10px sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(label, 6, 4);
    }
  },
};
