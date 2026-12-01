// Staged screenshots for Emberfall Vale. Each ?shot= scene sets the game to
// one fixed, hand-placed moment — the same seed, the same positions, the
// same light — so every load renders the same frame. The scenes are built
// from the game's own state and drawn by the game's own renderer; nothing
// here is a mock-up.
//
//   ?shot=title  — dawn title screen over the home clearing
//   ?shot=gather — midday, axe mid-swing at a pine, pickups floating
//   ?shot=build  — dusk, campfire lit, shelter raised, crafting menu open
//   ?shot=night  — night, wolves closing in on the firelight

import { SEED_DEFAULT } from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY } from './render.js';
import { createWolf } from './entities.js';
import { addFloater } from './gather.js';

const HOME = { x: 1300, y: 950 };

function baseScene(state, dayFraction, isNight) {
  state.reset(SEED_DEFAULT);
  state.dayFraction = dayFraction;
  state.isNight = isNight;
  state.screen = SCREEN_PLAY;
  state.player.x = HOME.x;
  state.player.y = HOME.y;
  state.player.hp = 100;
  state.player.hunger = 100;
}

/** Place a pine, a bush and a boulder close around the player for gathering. */
function gatherProps(state) {
  const tree = state.valley.trees.find((t) => t.kind === 'pine' && t.x > HOME.x && t.x < HOME.x + 260 && Math.abs(t.y - HOME.y) < 200);
  if (tree) {
    tree.x = HOME.x + 92;
    tree.y = HOME.y - 30;
    tree.hits = 2;
  }
  const bush = state.valley.bushes[0];
  if (bush) {
    bush.x = HOME.x + 150;
    bush.y = HOME.y + 96;
    bush.berries = 3;
  }
  const rock = state.valley.rocks[0];
  if (rock) {
    rock.x = HOME.x - 190;
    rock.y = HOME.y + 60;
  }
}

/**
 * Set the game to the named staged scene and return the screen to draw.
 * Unknown names fall back to the title scene.
 */
export function stageShot(name, state) {
  if (name === 'gather') {
    baseScene(state, 0.2, false);
    state.time = 30;
    gatherProps(state);
    state.player.swing = 0.55;
    state.player.swingKind = 'chop';
    state.player.facing = 1;
    state.inv = { wood: 6, stone: 4, berries: 5, fiber: 3, cooked: 1 };
    state.gathered = 14;
    state.message = 'Chop… the pine is almost down.';
    state.messageAlpha = 1;
    addFloater(state, HOME.x + 92, HOME.y - 76, '+1 Wood', '#ffd27a');
    addFloater(state, HOME.x + 150, HOME.y + 66, '+2 Berries', '#ff8fa3');
    return { screen: SCREEN_PLAY };
  }
  if (name === 'build') {
    baseScene(state, 0.5, false);
    state.time = 75;
    gatherProps(state);
    // The crafting menu is left-anchored, so the built things stand around
    // it: fire low, shelter and wall right, torch high, the forager centre.
    // (Positions are relative to the forager, who stands at HOME.y + 220.)
    state.structures.push(
      { kind: 'campfire', x: HOME.x - 260, y: HOME.y + 400, lit: true, fuel: 100 },
      { kind: 'shelter', x: HOME.x + 280, y: HOME.y + 380, lit: false, fuel: 0 },
      { kind: 'wall', x: HOME.x + 300, y: HOME.y + 100, lit: false, fuel: 0 },
      { kind: 'torch', x: HOME.x + 300, y: HOME.y + 30, lit: true, fuel: 100 },
    );
    state.player.x = HOME.x;
    state.player.y = HOME.y + 220;
    state.player.torchLit = true;
    state.inv = { wood: 4, stone: 2, berries: 6, fiber: 2, cooked: 2 };
    state.built = 4;
    state.gathered = 26;
    state.craftingOpen = true;
    state.message = 'Campfire built — its light holds the wolves back.';
    state.messageAlpha = 1;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'night') {
    baseScene(state, 0.75, true);
    state.time = 112;
    state.structures.push(
      { kind: 'campfire', x: HOME.x + 40, y: HOME.y + 40, lit: true, fuel: 100 },
      { kind: 'wall', x: HOME.x + 200, y: HOME.y - 60, lit: false, fuel: 0 },
    );
    state.player.x = HOME.x - 10;
    state.player.y = HOME.y - 10;
    state.player.hp = 78;
    state.player.hunger = 64;
    state.player.torchLit = true;
    state.player.swing = 0.4;
    state.player.swingKind = 'fight';
    state.player.facing = 1;
    state.inv = { wood: 9, stone: 6, berries: 4, fiber: 5, cooked: 1 };
    state.wolves = [
      createWolf(HOME.x + 260, HOME.y - 120, 0),
      createWolf(HOME.x + 320, HOME.y + 40, 1),
      createWolf(HOME.x + 180, HOME.y + 210, 2),
    ];
    state.wolves[0].hp = 2;
    state.message = 'Night — wolves hunt. Stay near the fire!';
    state.messageAlpha = 1;
    return { screen: SCREEN_PLAY };
  }
  // Title: dawn over the clearing, the valley waiting.
  state.reset(SEED_DEFAULT);
  state.dayFraction = 0.08;
  state.isNight = false;
  state.time = 12;
  state.screen = SCREEN_TITLE;
  state.player.x = HOME.x;
  state.player.y = HOME.y + 40;
  state.bestDays = 3;
  return { screen: SCREEN_TITLE };
}
