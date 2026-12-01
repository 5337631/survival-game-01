// The valley itself: terrain generation for Emberfall Vale. A seeded pass
// scatters pine and oak trees, grey boulders, berry bushes and fibre grass
// across the valley floor, carves a winding river down its west side and
// keeps a trampled clearing at the centre where the forager wakes.

import { WORLD_WIDTH, WORLD_HEIGHT } from './config.js';
import { createSeededRandom, randomInt, randomRange, randomPick } from './random.js';

const CLEARING = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2, radius: 190 };
const RIVER_X = 330; // the river's middle wanders around this x

/** Distance between two points. */
export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Clamp a value into [min, max]. */
export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/** The river's centre x at a given y (a slow sine wander). */
export function riverCentreAt(y) {
  return RIVER_X + Math.sin(y / 260) * 90 + Math.sin(y / 97) * 26;
}

/** True when the point stands in the river's water. */
export function isInRiver(x, y) {
  return Math.abs(x - riverCentreAt(y)) < 46;
}

/** True when the point is on the trampled home clearing. */
export function isOnClearing(x, y) {
  return distance(x, y, CLEARING.x, CLEARING.y) < CLEARING.radius;
}

/** Build a fresh valley from a seed. Every list is placed once, up front. */
export function generateValley(seed) {
  const rng = createSeededRandom(seed);
  const valley = {
    seed,
    clearing: CLEARING,
    trees: [],
    rocks: [],
    bushes: [],
    grass: [],
    stumps: [],
    embers: [], // drifting ember motes, seeded positions for a steady look
    stars: [], // fixed night stars, drawn over the world after dark
    leaves: [], // drifting leaves, seeded so screenshots never wobble
  };
  const taken = [];
  const freeSpot = (margin) => {
    for (let tries = 0; tries < 60; tries += 1) {
      const x = randomRange(rng, margin, WORLD_WIDTH - margin);
      const y = randomRange(rng, margin, WORLD_HEIGHT - margin);
      if (isInRiver(x, y) || isOnClearing(x, y)) continue;
      if (taken.some((spot) => distance(x, y, spot.x, spot.y) < 46)) continue;
      taken.push({ x, y });
      return { x, y };
    }
    return null;
  };

  for (let i = 0; i < 96; i += 1) {
    const spot = freeSpot(70);
    if (!spot) break;
    valley.trees.push({
      x: spot.x, y: spot.y,
      kind: randomPick(rng, ['pine', 'pine', 'pine', 'oak']),
      size: randomRange(rng, 0.85, 1.3),
      sway: randomRange(rng, 0, Math.PI * 2),
      hits: 0,
    });
  }
  for (let i = 0; i < 42; i += 1) {
    const spot = freeSpot(60);
    if (!spot) break;
    valley.rocks.push({ x: spot.x, y: spot.y, size: randomRange(rng, 0.8, 1.4), hits: 0, shade: randomInt(rng, 0, 2) });
  }
  for (let i = 0; i < 30; i += 1) {
    const spot = freeSpot(60);
    if (!spot) break;
    valley.bushes.push({ x: spot.x, y: spot.y, berries: randomInt(rng, 2, 3), size: randomRange(rng, 0.9, 1.2) });
  }
  for (let i = 0; i < 60; i += 1) {
    const spot = freeSpot(50);
    if (!spot) break;
    valley.grass.push({ x: spot.x, y: spot.y, amount: randomInt(rng, 1, 2), sway: randomRange(rng, 0, Math.PI * 2) });
  }
  for (let i = 0; i < 130; i += 1) {
    valley.embers.push({ x: rng() * WORLD_WIDTH, y: rng() * WORLD_HEIGHT, size: randomRange(rng, 1, 2.6), phase: rng() * Math.PI * 2 });
  }
  for (let i = 0; i < 170; i += 1) {
    valley.stars.push({ x: rng() * WORLD_WIDTH, y: rng() * WORLD_HEIGHT, size: randomRange(rng, 0.7, 2.1), phase: rng() * Math.PI * 2 });
  }
  for (let i = 0; i < 46; i += 1) {
    valley.leaves.push({ x: rng() * WORLD_WIDTH, y: rng() * WORLD_HEIGHT, drift: randomRange(rng, 6, 18), phase: rng() * Math.PI * 2 });
  }
  return valley;
}

/** The nearest tree/rock/bush/grass to a point, within a radius, or null. */
export function nearestGatherable(valley, x, y, radius) {
  let best = null;
  let bestDistance = radius;
  const consider = (list, kind) => {
    for (const item of list) {
      const d = distance(x, y, item.x, item.y);
      if (d < bestDistance) { bestDistance = d; best = { kind, item, distance: d }; }
    }
  };
  consider(valley.trees, 'tree');
  consider(valley.rocks, 'rock');
  consider(valley.bushes, 'bush');
  consider(valley.grass, 'grass');
  return best;
}

/** True when the point is blocked by a tree trunk, boulder or wall. */
export function isBlocked(valley, structures, x, y, radius) {
  for (const tree of valley.trees) {
    if (distance(x, y, tree.x, tree.y) < 16 * tree.size + radius) return true;
  }
  for (const rock of valley.rocks) {
    if (distance(x, y, rock.x, rock.y) < 20 * rock.size + radius) return true;
  }
  for (const structure of structures) {
    if (structure.kind === 'wall' && distance(x, y, structure.x, structure.y) < 30 + radius) return true;
    if (structure.kind === 'shelter' && distance(x, y, structure.x, structure.y) < 34 + radius) return true;
  }
  return isInRiver(x, y);
}
