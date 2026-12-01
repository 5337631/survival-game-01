// Crafting: turning gathered wood, stone, fibre and berries into the things
// that answer a danger — fire to hold the wolves back, a torch to carry the
// light, a shelter to rest under, a wall to hide behind, cooked berries to
// fill a hungry belly. Every recipe spends one resource to save another.

import { RECIPES, RECIPE_ORDER } from './config.js';
import { distance } from './world.js';

/** Can the forager afford this recipe right now? */
export function canCraft(state, recipeId) {
  const recipe = RECIPES[recipeId];
  if (!recipe) return false;
  if (recipeId === 'cooked') {
    return state.inv.berries >= recipe.berries && nearCampfire(state);
  }
  return state.inv.wood >= recipe.wood
    && state.inv.stone >= recipe.stone
    && state.inv.fiber >= recipe.fiber
    && state.inv.berries >= recipe.berries;
}

/** True when a lit campfire stands close enough to cook at. */
export function nearCampfire(state) {
  for (const structure of state.structures) {
    if (structure.kind === 'campfire' && structure.lit
      && distance(state.player.x, state.player.y, structure.x, structure.y) < 130) return true;
  }
  return false;
}

/** The recipe list with live affordability, for the crafting menu. */
export function recipeList(state) {
  return RECIPE_ORDER.map((id) => ({
    id,
    ...RECIPES[id],
    affordable: canCraft(state, id),
  }));
}

/** Spend the cost and build the thing. Returns a note for the HUD. */
export function craft(state, recipeId) {
  const recipe = RECIPES[recipeId];
  if (!recipe) return { ok: false, message: 'No such recipe.' };
  if (!canCraft(state, recipeId)) {
    if (recipeId === 'cooked' && !nearCampfire(state)) {
      return { ok: false, message: 'Cooked berries need a lit campfire nearby.' };
    }
    return { ok: false, message: `Not enough materials for ${recipe.name}.` };
  }
  state.inv.wood -= recipe.wood;
  state.inv.stone -= recipe.stone;
  state.inv.fiber -= recipe.fiber;
  state.inv.berries -= recipe.berries;
  const player = state.player;
  if (recipeId === 'campfire') {
    state.structures.push({ kind: 'campfire', x: player.x + player.facing * 52, y: player.y + 34, lit: true, fuel: 100 });
    state.built += 1;
    return { ok: true, message: 'Campfire built — its light holds the wolves back.', sound: 'craft' };
  }
  if (recipeId === 'torch') {
    player.torchLit = true;
    state.built += 1;
    return { ok: true, message: 'Torch lit. Carry the light with you.', sound: 'craft' };
  }
  if (recipeId === 'shelter') {
    state.structures.push({ kind: 'shelter', x: player.x + player.facing * 70, y: player.y + 20, lit: false, fuel: 0 });
    state.built += 1;
    return { ok: true, message: 'Lean-to raised. Rest here to mend.', sound: 'craft' };
  }
  if (recipeId === 'wall') {
    state.structures.push({ kind: 'wall', x: player.x + player.facing * 64, y: player.y, lit: false, fuel: 0 });
    state.built += 1;
    return { ok: true, message: 'Log wall set. Wolves must walk around it.', sound: 'craft' };
  }
  // Cooked berries.
  state.inv.cooked += 1;
  return { ok: true, message: 'Berries roasted — a warm, filling meal.', sound: 'craft' };
}

/** Eat one berry (raw or cooked): hunger back, a little health from a meal. */
export function eatBerry(state) {
  const player = state.player;
  if (state.inv.cooked > 0) {
    state.inv.cooked -= 1;
    player.hunger = Math.min(100, player.hunger + 30);
    player.hp = Math.min(100, player.hp + 5);
    return { ok: true, message: 'Ate cooked berries. Warm and full.', sound: 'eat' };
  }
  if (state.inv.berries > 0) {
    state.inv.berries -= 1;
    player.hunger = Math.min(100, player.hunger + 12);
    return { ok: true, message: 'Ate a handful of berries.', sound: 'eat' };
  }
  return { ok: false, message: 'No berries to eat.', sound: null };
}
