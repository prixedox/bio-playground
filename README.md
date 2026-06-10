# Bio-Inspired Algorithms Playground

Watch nature-inspired algorithms search, **live in your browser**:
<https://prixedox.github.io/bio-playground/>

Four algorithms, all hand-written vanilla JavaScript — no libraries, no build
step, no dependencies.

| Tab | Algorithm | What you watch |
|-----|-----------|----------------|
| **Evolution** | Genetic algorithm on the Travelling Salesman Problem — tournament selection, ordered crossover (OX), inversion mutation, elitism | The best tour tightening generation by generation; faint grey lines are the current gene pool |
| **Ants** | Ant Colony Optimization (elitist Ant System) on **the same cities** as Evolution | Orange pheromone trails strengthening on good edges, ants walking their tours |
| **Swarm** | Particle Swarm Optimization on 2-D test functions (Rastrigin, Ackley, Himmelblau, Sphere) | Particles with velocity trails converging on the bright (low) basins; orange cross = swarm's best |
| **Flock** | Reynolds' boids — separation, alignment, cohesion | Flocking emerging from three local rules; optional predator scattering the flock |

Because Evolution and Ants share one city map, you can **race them**: run one,
note the best tour length, switch tabs and run the other.

## Controls

Every parameter is a live slider — population size, mutation rate, pheromone
evaporation, α/β weights, PSO inertia and cognitive/social pulls, boids rule
weights, vision radius... **Space** starts/pauses, **Step** runs a single
generation/iteration, **Speed** multiplies steps per frame.

## Files

| File | What's inside |
|------|---------------|
| `common.js` | shared helpers: RNG, tour length, canvas drawing, history chart |
| `ga.js` | `GeneticTSP` — selection, OX crossover, inversion mutation, elitism |
| `aco.js` | `AntColonyTSP` — probabilistic tour construction, evaporation, elitist deposit |
| `pso.js` | `ParticleSwarm` + test-function definitions and heatmap rendering |
| `boids.js` | `BoidsFlock` — the three rules on a wrap-around torus, predator, order metric |
| `app.js` | tabs, declarative parameter specs, shared run loop |
| `test.html` | self-tests (see below) |

## Tests

Open `test.html` — it verifies: OX crossover always produces valid
permutations; the GA shortens tours by >25%; ACO beats random tours; PSO
converges on Sphere (~1e-24) and finds low ground on Rastrigin; each boids
rule pushes in the correct direction on hand-built configurations; and a
flock with strong alignment becomes ordered (polarisation 0.1 → 0.9).

## Run locally

No server needed — open `index.html` in a browser.
