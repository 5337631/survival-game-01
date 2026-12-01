// Gathering: chopping, mining, picking and the floating "+1 Wood" text that
// makes every hit read instantly. A click swings the axe at whatever the
// forager faces; E gathers the soft things (berries, fibre) by hand.

import {
  REACH, GATHER_RADIUS, TREE_HITS, ROCK_HITS, WOLF_HITS,
  WOOD_PER_TREE, STONE_PER_ROCK, BERRIES_PER_BUSH, FIBER_PER_TUFT,
} from './config.js';
import { distance } from './world.js';

/** Add a floating pickup label above the world at a spot. */
export function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color: color || '#ffe9a8', life: 1.4, maxLife: 1.4 });
}

/** Age floating labels and drop the spent ones. */
export function updateFloaters(state, dt) {
  for (const floater of state.floaters) floater.life -= dt;
  state.floaters = state.floaters.filter((floater) => floater.life > 0);
}

/** The nearest axe target (tree, rock or wolf) in the clicked direction. */
export function findAxeTarget(state, worldX, worldY) {
  const player = state.player;
  const dx = worldX - player.x;
  const dy = worldY - player.y;
  const clickDistance = Math.hypot(dx, dy);
  if (clickDistance < 4) return null;
  const nx = dx / clickDistance;
  const ny = dy / clickDistance;
  let best = null;
  let bestScore = Infinity;
  const consider = (x, y, kind, item, radius) => {
    const d = distance(player.x, player.y, x, y);
    if (d > REACH + radius) return;
    const along = (x - player.x) * nx + (y - player.y) * ny;
    if (along < -10) return; // behind the forager: not what the click meant
    const score = d + Math.abs((x - player.x) * ny - (y - player.y) * nx) * 2;
    if (score < bestScore) { bestScore = score; best = { kind, item, distance: d }; }
  };
  for (const tree of state.valley.trees) consider(tree.x, tree.y, 'tree', tree, 26);
  for (const rock of state.valley.rocks) consider(rock.x, rock.y, 'rock', rock, 26);
  for (const wolf of state.wolves) consider(wolf.x, wolf.y, 'wolf', wolf, 24);
  return best;
}

/** Swing the axe at a target. Returns a sound cue for audio.js. */
export function swingAxe(state, worldX, worldY) {
  const player = state.player;
  player.swing = 1;
  const target = findAxeTarget(state, worldX, worldY);
  if (target === null) {
    player.swingKind = 'chop';
    return { sound: 'swish' };
  }
  const { kind, item } = target;
  if (kind === 'tree') {
    player.swingKind = 'chop';
    item.hits += 1;
    state.particles.push({ x: item.x, y: item.y - 20, kind: 'chip', life: 0.5, maxLife: 0.5, vx: ((item.x * 7) % 60) - 30, vy: -40 });
    if (item.hits >= TREE_HITS) {
      state.valley.trees = state.valley.trees.filter((tree) => tree !== item);
      state.valley.stumps.push({ x: item.x, y: item.y });
      state.inv.wood += WOOD_PER_TREE;
      state.gathered += WOOD_PER_TREE;
      addFloater(state, item.x, item.y - 46, `+${WOOD_PER_TREE} Wood`, '#ffd27a');
      return { sound: 'fell' };
    }
    addFloater(state, item.x, item.y - 46, 'Chop…', '#e8dcc0');
    return { sound: 'chop' };
  }
  if (kind === 'rock') {
    player.swingKind = 'mine';
    item.hits += 1;
    if (item.hits >= ROCK_HITS) {
      state.valley.rocks = state.valley.rocks.filter((rock) => rock !== item);
      state.inv.stone += STONE_PER_ROCK;
      state.gathered += STONE_PER_ROCK;
      addFloater(state, item.x, item.y - 40, `+${STONE_PER_ROCK} Stone`, '#cfd6dd');
      return { sound: 'crack' };
    }
    addFloater(state, item.x, item.y - 40, 'Chip…', '#e8dcc0');
    return { sound: 'chop' };
  }
  // Wolf: three axe hits drive it off for good.
  player.swingKind = 'fight';
  item.hp -= 1;
  item.x += (item.x - player.x) * 0.08;
  item.y += (item.y - player.y) * 0.08;
  addFloater(state, item.x, item.y - 30, 'Hit!', '#ff9a7a');
  if (item.hp <= 0) {
    state.wolves = state.wolves.filter((wolf) => wolf !== item);
    state.kills += 1;
    state.inv.fiber += 1;
    addFloater(state, item.x, item.y - 52, 'Wolf driven off! +1 Fibre', '#ffd27a');
    return { sound: 'howl' };
  }
  return { sound: 'thud' };
}

/** Gather by hand (E): berries from a bush, fibre from a grass tuft. */
export function gatherByHand(state) {
  const player = state.player;
  let best = null;
  let bestDistance = GATHER_RADIUS;
  for (const bush of state.valley.bushes) {
    if (bush.berries <= 0) continue;
    const d = distance(player.x, player.y, bush.x, bush.y);
    if (d < bestDistance) { bestDistance = d; best = { kind: 'bush', item: bush }; }
  }
  for (const tuft of state.valley.grass) {
    if (tuft.amount <= 0) continue;
    const d = distance(player.x, player.y, tuft.x, tuft.y);
    if (d < bestDistance) { bestDistance = d; best = { kind: 'grass', item: tuft }; }
  }
  if (best === null) return { sound: null, message: 'Nothing to gather here.' };
  if (best.kind === 'bush') {
    const taken = best.item.berries;
    best.item.berries = 0;
    state.inv.berries += taken;
    state.gathered += taken;
    addFloater(state, best.item.x, best.item.y - 30, `+${taken} Berries`, '#ff8fa3');
    return { sound: 'pickup', message: `Picked ${taken} berries.` };
  }
  const taken = best.item.amount;
  best.item.amount = 0;
  state.inv.fiber += taken;
  state.gathered += taken;
  addFloater(state, best.item.x, best.item.y - 26, `+${taken} Fibre`, '#cfe8a8');
  return { sound: 'pickup', message: `Gathered ${taken} fibre.` };
}

/** Regrow a few berries and fibre tufts at dawn, so the valley keeps giving. */
export function regrowAtDawn(state) {
  for (const bush of state.valley.bushes) {
    if (bush.berries === 0) bush.berries = 2;
  }
  for (const tuft of state.valley.grass) {
    if (tuft.amount === 0) tuft.amount = 1;
  }
}
