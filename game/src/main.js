// Emberfall Vale — the game loop. Owns the master state, steps the valley
// forward (day into night, hunger down, wolves in at dark), routes input to
// gathering, crafting and the hotbar, and hands each frame to render.js.
// A ?shot= query stages a fixed screenshot scene instead of playing.

import {
  VIEW_WIDTH, VIEW_HEIGHT, DAY_LENGTH, DAY_END, DUSK_END, NIGHT_END,
  HUNGER_DRAIN_PER_SECOND, HUNGER_STARVE_DAMAGE, FIRE_HEAL_PER_SECOND,
  SHELTER_HEAL_PER_SECOND, SEED_DEFAULT, RECIPE_ORDER,
} from './config.js';
import { generateValley } from './world.js';
import { createPlayer, movePlayer, updateWolf, spawnNightWolves, wolvesForNight, pruneWolves, nearestLitFire } from './entities.js';
import { swingAxe, gatherByHand, updateFloaters, addFloater, regrowAtDawn } from './gather.js';
import { craft, eatBerry } from './craft.js';
import { createInput, keyHeld, keyPressed, takeClick } from './input.js';
import { renderGame, isNightTime, cameraFor, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSE, SCREEN_OVER } from './render.js';
import { stageShot } from './shots.js';
import { ensureAudio, playSound, toggleMute, startFireCrackle, setFireCrackle, playBirdsong } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;

/** The master state: everything the valley needs to run or be drawn. */
function createState(seed) {
  const valley = generateValley(seed);
  const state = {
    seed,
    valley,
    player: createPlayer(valley.clearing.x, valley.clearing.y),
    inv: { wood: 0, stone: 0, berries: 0, fiber: 0, cooked: 0 },
    structures: [],
    wolves: [],
    floaters: [],
    particles: [],
    time: 0, // seconds since this run began (drives sway, twinkle, blinks)
    dayTime: 0, // seconds into the current day
    day: 1,
    dayFraction: 0.08,
    isNight: false,
    screen: SCREEN_TITLE,
    craftingOpen: false,
    craftingAffordable: {},
    selectedHotbar: 0,
    message: '',
    messageAlpha: 0,
    messageTimer: 0,
    score: 0,
    gathered: 0,
    built: 0,
    kills: 0,
    bestDays: 0,
    nightSpawned: false,
    dawnAnnounced: false,
    birdTimer: 8,
    gameOverAt: 0,
    shotMode: false,
    rng: Math.random,
  };
  state.reset = (nextSeed) => {
    const fresh = createState(nextSeed);
    for (const key of Object.keys(fresh)) {
      if (key === 'reset') continue;
      state[key] = fresh[key];
    }
  };
  return state;
}

const state = createState(SEED_DEFAULT);
const input = createInput(canvas);
const statusLine = document.getElementById('status');

/** Show a one-line note above the world for a few seconds. */
function say(message) {
  state.message = message;
  state.messageAlpha = 1;
  state.messageTimer = 3.2;
}

/** The forager's score: days lived, work done, wolves faced. */
function computeScore() {
  return (state.day - 1) * 100 + state.gathered * 2 + state.built * 15 + state.kills * 25;
}

function startGame() {
  state.reset(SEED_DEFAULT);
  state.screen = SCREEN_PLAY;
  state.bestDays = Number(window.localStorage ? window.localStorage.getItem('emberfall-best') || 0 : 0) || 0;
  ensureAudio();
  say('Day 1 — gather wood, stone and berries before dark.');
}

function endGame(reason) {
  state.screen = SCREEN_OVER;
  state.score = computeScore();
  state.gameOverAt = state.time;
  if (state.day > state.bestDays) {
    state.bestDays = state.day;
    try { window.localStorage.setItem('emberfall-best', String(state.bestDays)); } catch { /* storage may be off */ }
  }
  playSound('gameover');
  say(reason);
}

/** Step the day-night clock; spawn wolves at dusk, regrow at dawn. */
function stepClock(dt) {
  state.dayTime += dt;
  if (state.dayTime >= DAY_LENGTH) {
    state.dayTime -= DAY_LENGTH;
    state.day += 1;
    state.nightSpawned = false;
    state.dawnAnnounced = false;
    state.score = computeScore();
  }
  state.dayFraction = state.dayTime / DAY_LENGTH;
  const wasNight = state.isNight;
  state.isNight = isNightTime(state.dayFraction);
  if (state.isNight && !wasNight) {
    playSound('night');
    say('Night falls — wolves hunt. Stay near the fire!');
    if (!state.nightSpawned) {
      state.nightSpawned = true;
      spawnNightWolves(state, wolvesForNight(state.day));
    }
  }
  if (!state.isNight && wasNight) {
    playSound('dawn');
    say(`Dawn of day ${state.day} — the wolves are gone. The valley gives again.`);
    regrowAtDawn(state);
  }
}

/** Hunger, healing by fire and shelter, and starving when the belly is empty. */
function stepBody(dt) {
  const player = state.player;
  player.hunger = Math.max(0, player.hunger - HUNGER_DRAIN_PER_SECOND * dt);
  if (player.hunger <= 0) {
    player.hp -= HUNGER_STARVE_DAMAGE * dt;
    if (Math.floor(state.time * 2) !== Math.floor((state.time - dt) * 2)) say('Starving! Eat berries — press 3.');
  }
  const fire = nearestLitFire(state, player.x, player.y);
  if (fire && fire.distance < 150) player.hp = Math.min(100, player.hp + FIRE_HEAL_PER_SECOND * dt);
  let nearShelter = false;
  for (const structure of state.structures) {
    if (structure.kind === 'shelter'
      && Math.hypot(player.x - structure.x, player.y - structure.y) < 90) nearShelter = true;
  }
  if (nearShelter) player.hp = Math.min(100, player.hp + SHELTER_HEAL_PER_SECOND * dt);
  if (player.hp <= 0) {
    player.hp = 0;
    endGame(player.hunger <= 0 ? 'Hunger took the forager.' : 'The wolves took the forager.');
  }
}

/** Wolves move, bite and growl; the dead and the fled are pruned. */
function stepWolves(dt) {
  for (const wolf of [...state.wolves]) {
    const event = updateWolf(state, wolf, dt);
    if (event && event.bite) {
      state.player.hp -= event.damage;
      state.player.hurtFlash = 0.5;
      playSound('hurt');
      addFloater(state, state.player.x, state.player.y - 34, `-${event.damage}`, '#ff6a4d');
      say('A wolf bites! Fight back or run to the fire!');
    }
    if (event && event.growl) playSound('growl');
  }
  pruneWolves(state);
}

/** Campfires burn down slowly; a spent fire goes dark. */
function stepStructures(dt) {
  for (const structure of state.structures) {
    if (structure.kind === 'campfire' && structure.lit) {
      structure.fuel -= dt * 0.55;
      if (structure.fuel <= 0) {
        structure.lit = false;
        say('The campfire has burned out — rebuild it before dark.');
      }
    }
  }
}

/** Ambient life: birdsong by day, fire crackle near a flame. */
function stepAmbience(dt) {
  state.birdTimer -= dt;
  if (state.birdTimer <= 0) {
    state.birdTimer = 7 + Math.random() * 9;
    if (!state.isNight) playBirdsong();
  }
  const fire = nearestLitFire(state, state.player.x, state.player.y);
  if (fire) {
    startFireCrackle();
    setFireCrackle(Math.max(0, 1 - fire.distance / 320));
  } else {
    setFireCrackle(0);
  }
}

/** One simulation step while the game is being played. */
function stepPlay(dt) {
  state.time += dt;
  stepClock(dt);
  stepBody(dt);
  if (state.screen !== SCREEN_PLAY) return; // death ends the step here
  stepWolves(dt);
  stepStructures(dt);
  stepAmbience(dt);
  updateFloaters(state, dt);
  for (const particle of state.particles) {
    particle.life -= dt;
    particle.x += (particle.vx || 0) * dt;
    particle.y += (particle.vy || 0) * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.player.swing > 0) state.player.swing = Math.max(0, state.player.swing - dt * 3.2);
  if (state.player.hurtFlash > 0) state.player.hurtFlash -= dt;
  if (state.messageTimer > 0) {
    state.messageTimer -= dt;
    if (state.messageTimer <= 0) state.messageAlpha = 0;
  }
  // Movement from held keys.
  let moveX = 0;
  let moveY = 0;
  if (keyHeld(input, 'w', 'ArrowUp')) moveY -= 1;
  if (keyHeld(input, 's', 'ArrowDown')) moveY += 1;
  if (keyHeld(input, 'a', 'ArrowLeft')) moveX -= 1;
  if (keyHeld(input, 'd', 'ArrowRight')) moveX += 1;
  movePlayer(state, dt, moveX, moveY);
}

/** Route a click on the world: hotbar action, then the axe. */
function handleWorldClick(click) {
  const camera = cameraFor(state);
  const worldX = click.x + camera.x;
  const worldY = click.y + camera.y;
  const hotbar = state.selectedHotbar;
  if (hotbar === 2) {
    const result = eatBerry(state);
    if (result.ok) playSound('eat');
    say(result.message);
    return;
  }
  if (hotbar === 3) {
    const result = craft(state, 'campfire');
    if (result.ok) playSound('craft');
    say(result.message);
    return;
  }
  if (hotbar === 1) {
    if (!state.player.torchLit) {
      const result = craft(state, 'torch');
      if (result.ok) playSound('craft');
      say(result.message);
      return;
    }
  }
  const result = swingAxe(state, worldX, worldY);
  playSound(result.sound);
  state.score = computeScore();
}

/** Route keys: menus first, then the forager's hands. */
function handleKeys() {
  if (keyPressed(input, 'm')) {
    const muted = toggleMute();
    say(muted ? 'Sound off.' : 'Sound on.');
  }
  if (state.screen === SCREEN_TITLE) {
    if (keyPressed(input, 'Enter') || keyPressed(input, ' ')) startGame();
    return;
  }
  if (state.screen === SCREEN_OVER) {
    if (keyPressed(input, 'r') || keyPressed(input, 'Enter')) startGame();
    return;
  }
  if (keyPressed(input, 'p') || keyPressed(input, 'Escape')) {
    if (state.craftingOpen) {
      state.craftingOpen = false;
    } else {
      state.screen = state.screen === SCREEN_PAUSE ? SCREEN_PLAY : SCREEN_PAUSE;
    }
    return;
  }
  if (state.screen === SCREEN_PAUSE) return;
  if (keyPressed(input, 'c')) {
    state.craftingOpen = !state.craftingOpen;
    return;
  }
  if (state.craftingOpen) {
    for (let index = 0; index < RECIPE_ORDER.length; index += 1) {
      if (keyPressed(input, String(index + 1))) {
        const result = craft(state, RECIPE_ORDER[index]);
        if (result.ok) playSound('craft');
        say(result.message);
        return;
      }
    }
    return;
  }
  if (keyPressed(input, 'e')) {
    const result = gatherByHand(state);
    if (result.sound) playSound(result.sound);
    say(result.message);
    state.score = computeScore();
  }
  for (let index = 0; index < 4; index += 1) {
    if (keyPressed(input, String(index + 1))) state.selectedHotbar = index;
  }
  const click = takeClick(input);
  if (click) handleWorldClick(click);
}

/** The frame loop: fixed small steps, then one draw. */
let lastNow = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000 || 0.016);
  lastNow = now;
  if (state.screen === SCREEN_PLAY) stepPlay(dt);
  else state.time += dt;
  handleKeys();
  if (state.screen === SCREEN_TITLE) {
    const click = takeClick(input);
    if (click) startGame();
  }
  renderGame(ctx, state);
  if (statusLine) {
    statusLine.textContent = state.screen === SCREEN_PLAY
      ? `Day ${state.day}, ${state.isNight ? 'night' : 'day'}. Health ${Math.ceil(state.player.hp)}, hunger ${Math.ceil(state.player.hunger)}.`
      : 'Emberfall Vale — a survival game.';
  }
  requestAnimationFrame(frame);
}

// A staged screenshot scene (?shot=title|gather|build|night) renders one
// fixed moment and never runs the loop's simulation past it.
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
if (shotName) {
  state.shotMode = true;
  const staged = stageShot(shotName, state);
  state.screen = staged.screen;
  renderGame(ctx, state);
  window.Emberfall = { state, stageShot };
} else {
  try {
    state.bestDays = Number(window.localStorage.getItem('emberfall-best') || 0) || 0;
  } catch { /* storage may be off */ }
  window.Emberfall = { state, startGame };
  requestAnimationFrame(frame);
}
