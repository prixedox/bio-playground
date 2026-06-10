"use strict";

/* app.js — tabs, controls and the shared run loop. */

(function () {
  const $ = (id) => document.getElementById(id);

  // ---------- shared TSP cities (Evolution and Ants race on the same map) ----------

  const app = {
    cityCount: 40,
    cities: null,
    instances: {},
    activeKey: "ga",
    running: false,
    stepsPerFrame: 1,
  };
  app.cities = BIO.randomCities(app.cityCount);

  // ---------- tab definitions ----------

  const TABS = [
    {
      key: "ga",
      label: "Evolution",
      blurb: "A genetic algorithm evolves Travelling-Salesman tours: tournament selection, ordered crossover, inversion mutation, elitism. Faint grey lines are random tours from the current gene pool; blue is the best ever found.",
      usesCities: true,
      chart: true,
      params: [
        { key: "population", label: "Population", min: 20, max: 300, step: 10, value: 120, structural: true },
        { key: "crossover", label: "Crossover rate", min: 0, max: 1, step: 0.05, value: 0.9 },
        { key: "mutation", label: "Mutation rate", min: 0, max: 1, step: 0.05, value: 0.3 },
        { key: "elitism", label: "Elitism", min: 0, max: 10, step: 1, value: 2 },
      ],
      make: (p) => new GeneticTSP(app.cities, p),
    },
    {
      key: "aco",
      label: "Ants",
      blurb: "Ant Colony Optimization on the same cities as Evolution — compare best tour lengths! Orange edges are pheromone trails (opacity = strength); each iteration every ant builds a tour biased by pheromone^α · closeness^β, then trails evaporate and good tours get reinforced.",
      usesCities: true,
      chart: true,
      params: [
        { key: "ants", label: "Ants", min: 5, max: 100, step: 5, value: 30 },
        { key: "evaporation", label: "Evaporation ρ", min: 0.01, max: 0.9, step: 0.01, value: 0.3 },
        { key: "alpha", label: "Pheromone weight α", min: 0, max: 4, step: 0.1, value: 1 },
        { key: "beta", label: "Heuristic weight β", min: 0, max: 6, step: 0.1, value: 3 },
      ],
      make: (p) => new AntColonyTSP(app.cities, p),
    },
    {
      key: "pso",
      label: "Swarm",
      blurb: "Particle Swarm Optimization minimises a 2-D test function (bright blue = low ground = good). Each particle blends momentum, the pull of its own best find, and the pull of the swarm's best find (orange cross).",
      chart: true,
      selects: [
        {
          key: "fn", label: "Function", value: "rastrigin",
          options: Object.entries(PSO_FUNCTIONS).map(([k, v]) => [k, v.label]),
        },
      ],
      params: [
        { key: "particles", label: "Particles", min: 5, max: 150, step: 5, value: 40, structural: true },
        { key: "inertia", label: "Inertia w", min: 0, max: 1.2, step: 0.05, value: 0.72 },
        { key: "cognitive", label: "Cognitive c₁", min: 0, max: 4, step: 0.1, value: 1.5 },
        { key: "social", label: "Social c₂", min: 0, max: 4, step: 0.1, value: 1.5 },
      ],
      make: (p, sel) => new ParticleSwarm(sel.fn, p),
    },
    {
      key: "boids",
      label: "Flock",
      blurb: "Boids: three local rules — keep apart, align headings, stay together — and a flock emerges with no leader. “Flock order” is 1.0 when everyone flies the same way. Release the predator and watch the flock split and reform.",
      params: [
        { key: "count", label: "Boids", min: 20, max: 400, step: 10, value: 150, structural: true },
        { key: "separation", label: "Separation", min: 0, max: 3, step: 0.1, value: 1.4 },
        { key: "alignment", label: "Alignment", min: 0, max: 3, step: 0.1, value: 1.0 },
        { key: "cohesion", label: "Cohesion", min: 0, max: 3, step: 0.1, value: 0.8 },
        { key: "vision", label: "Vision radius", min: 0.02, max: 0.25, step: 0.01, value: 0.09 },
        { key: "speed", label: "Speed", min: 0.05, max: 0.6, step: 0.05, value: 0.25 },
        { key: "predator", label: "Predator", type: "checkbox", value: false },
      ],
      make: (p) => new BoidsFlock(p),
    },
  ];

  // ---------- per-tab state ----------

  for (const tab of TABS) {
    tab.paramValues = {};
    for (const prm of tab.params) tab.paramValues[prm.key] = prm.value;
    tab.selectValues = {};
    for (const sel of tab.selects || []) tab.selectValues[sel.key] = sel.value;
  }

  function tabByKey(key) {
    return TABS.find((t) => t.key === key);
  }

  function instance(key) {
    if (!app.instances[key]) {
      const tab = tabByKey(key);
      app.instances[key] = tab.make(tab.paramValues, tab.selectValues);
    }
    return app.instances[key];
  }

  function resetActive() {
    const tab = tabByKey(app.activeKey);
    app.instances[tab.key] = tab.make(tab.paramValues, tab.selectValues);
    drawFrame();
  }

  function regenerateCities() {
    app.cities = BIO.randomCities(app.cityCount);
    for (const key of ["ga", "aco"]) {
      const tab = tabByKey(key);
      app.instances[key] = tab.make(tab.paramValues, tab.selectValues);
    }
    drawFrame();
  }

  // ---------- DOM wiring ----------

  const canvas = $("cv-main");
  const ctx = canvas.getContext("2d");
  const chart = $("cv-chart");
  const chartCtx = chart.getContext("2d");

  function setRunning(on) {
    app.running = on;
    $("btn-play").textContent = on ? "⏸ Pause" : "▶ Run";
  }

  function buildTabs() {
    const bar = $("tabs");
    for (const tab of TABS) {
      const b = document.createElement("button");
      b.textContent = tab.label;
      b.className = "tab" + (tab.key === app.activeKey ? " active" : "");
      b.addEventListener("click", () => {
        app.activeKey = tab.key;
        setRunning(false);
        for (const el of bar.children) el.classList.remove("active");
        b.classList.add("active");
        buildControls();
        drawFrame();
      });
      bar.appendChild(b);
    }
  }

  function buildControls() {
    const tab = tabByKey(app.activeKey);
    $("blurb").textContent = tab.blurb;
    const box = $("params");
    box.innerHTML = "";

    if (tab.usesCities) {
      const field = document.createElement("label");
      field.className = "field";
      field.innerHTML = `<span>Cities <em>${app.cityCount}</em></span>`;
      const input = document.createElement("input");
      input.type = "range";
      input.min = 10;
      input.max = 80;
      input.step = 5;
      input.value = app.cityCount;
      input.addEventListener("input", () => {
        app.cityCount = parseInt(input.value, 10);
        field.querySelector("em").textContent = app.cityCount;
        regenerateCities();
      });
      field.appendChild(input);
      box.appendChild(field);

      const btn = document.createElement("button");
      btn.textContent = "New cities (resets Evolution + Ants)";
      btn.className = "wide";
      btn.addEventListener("click", regenerateCities);
      box.appendChild(btn);
    }

    for (const sel of tab.selects || []) {
      const field = document.createElement("label");
      field.className = "field";
      field.innerHTML = `<span>${sel.label}</span>`;
      const s = document.createElement("select");
      for (const [val, label] of sel.options) {
        const o = document.createElement("option");
        o.value = val;
        o.textContent = label;
        if (val === tab.selectValues[sel.key]) o.selected = true;
        s.appendChild(o);
      }
      s.addEventListener("change", () => {
        tab.selectValues[sel.key] = s.value;
        resetActive();
      });
      field.appendChild(s);
      box.appendChild(field);
    }

    for (const prm of tab.params) {
      if (prm.type === "checkbox") {
        const field = document.createElement("label");
        field.className = "field check";
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = tab.paramValues[prm.key];
        cb.addEventListener("change", () => {
          tab.paramValues[prm.key] = cb.checked;
        });
        field.append(cb, document.createTextNode(" " + prm.label));
        box.appendChild(field);
        continue;
      }
      const field = document.createElement("label");
      field.className = "field";
      field.innerHTML = `<span>${prm.label} <em>${tab.paramValues[prm.key]}</em></span>`;
      const input = document.createElement("input");
      input.type = "range";
      input.min = prm.min;
      input.max = prm.max;
      input.step = prm.step;
      input.value = tab.paramValues[prm.key];
      input.addEventListener("input", () => {
        tab.paramValues[prm.key] = parseFloat(input.value);
        field.querySelector("em").textContent = input.value;
        if (prm.structural) resetActive();
      });
      field.appendChild(input);
      box.appendChild(field);
    }

    $("chart-wrap").style.display = tab.chart ? "" : "none";
  }

  // ---------- run loop ----------

  function updateStats() {
    const inst = instance(app.activeKey);
    const stats = inst.stats();
    const box = $("stats");
    box.innerHTML = "";
    for (const [k, v] of Object.entries(stats)) {
      const span = document.createElement("span");
      span.innerHTML = `${k} <strong>${v}</strong>`;
      box.appendChild(span);
    }
  }

  function drawFrame() {
    const inst = instance(app.activeKey);
    inst.draw(ctx, canvas.width, canvas.height);
    const tab = tabByKey(app.activeKey);
    if (tab.chart) {
      BIO.drawHistory(chartCtx, inst.history || [], BIO.ACCENT, "best so far");
    }
    updateStats();
  }

  function tick() {
    if (app.running) {
      const inst = instance(app.activeKey);
      const steps = app.activeKey === "boids" ? 1 : app.stepsPerFrame;
      for (let s = 0; s < steps; s++) inst.step();
      drawFrame();
    }
    requestAnimationFrame(tick);
  }

  // ---------- toolbar ----------

  $("btn-play").addEventListener("click", () => setRunning(!app.running));
  $("btn-step").addEventListener("click", () => {
    setRunning(false);
    instance(app.activeKey).step();
    drawFrame();
  });
  $("btn-reset").addEventListener("click", () => {
    setRunning(false);
    resetActive();
  });
  $("rng-speed").addEventListener("input", () => {
    app.stepsPerFrame = parseInt($("rng-speed").value, 10);
    $("lbl-speed").textContent = $("rng-speed").value + "×";
  });
  document.addEventListener("keydown", (e) => {
    if (e.code === "Space" && e.target === document.body) {
      e.preventDefault();
      setRunning(!app.running);
    }
  });

  buildTabs();
  buildControls();
  drawFrame();
  requestAnimationFrame(tick);

  // exposed for tests
  window.__bio = { app, TABS, instance, regenerateCities };
})();
