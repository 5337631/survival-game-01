// The living things of the valley: the forager and the wolves. The player
// walks, swings an axe and eats; wolves hunt only after dark, circle the
// campfire's glow instead of entering it, and break for the treeline at dawn.

import {
  PLAYER_SPEED, PLAYER_RADIUS, WOLF_SPEED, WOLF_FLEE_SPEED, WOLF_BITE_DAMAGE,
  WOLF_BITE_COOLDOWN, FIRE_SCARE_RADIUS, TORCH_SCARE_RADIUS, CAMPFIRE_LIGHT_RADIUS,
  WORLD_WIDTH, WORLD_HEIGHT,
} from './config.js';
import { clamp, distance, isBlocked } from './world.js';
import { createSeededRandom, randomRange } from './random.js';

/** A fresh forager standing in the middle of the home clearing. */
export function createPlayer(x, y) {
  return {
    x, y,
    hp: 100, hunger: 100,
    facing: 1, // 1 faces right, -1 faces left
    moving: false,
    swing: 0, // axe swing animation, 1 -> 0
    swingKind: 'chop',
    hurtFlash: 0,
    torchLit: false,
    steps: 0,
  };
}

/** A fresh wolf at the given spot, hungry and hunting. */
export function createWolf(x, y, id) {
  return {
    id, x, y,
    hp: 3,
    state: 'hunt', // hunt | circle | flee
    biteCooldown: 0,
    growlCooldown: 2 + (id % 3),
    phase: id * 1.7,
    speedJitter: 0.92 + (id % 5) * 0.04,
  };
}

/** How many wolves tonight holds: the dark gets bolder each day. */
export function wolvesForNight(day) {
  return Math.min(2 + day, 7);
}

/** Spawn tonight's pack just outside the camera's edge, downwind of the player. */
export function spawnNightWolves(state, count) {
  const rng = createSeededRandom(state.seed + state.day * 7919);
  for (let i = 0; i < count; i += 1) {
    const angle = randomRange(rng, 0, Math.PI * 2);
    const radius = randomRange(rng, 620, 780);
    const x = clamp(state.player.x + Math.cos(angle) * radius, 60, WORLD_WIDTH - 60);
    const y = clamp(state.player.y + Math.sin(angle) * radius, 60, WORLD_HEIGHT - 60);
    state.wolves.push(createWolf(x, y, state.wolves.length + i));
  }
}

/** The closest lit fire to a point, or null when no campfire burns nearby. */
export function nearestLitFire(state, x, y) {
  let best = null;
  let bestDistance = Infinity;
  for (const structure of state.structures) {
    if (structure.kind !== 'campfire' || !structure.lit) continue;
    const d = distance(x, y, structure.x, structure.y);
    if (d < bestDistance) { bestDistance = d; best = structure; }
  }
  return best === null ? null : { structure: best, distance: bestDistance };
}

/** Move the forager from held keys, blocked by trunks, boulders and water. */
export function movePlayer(state, dt, moveX, moveY) {
  const player = state.player;
  const length = Math.hypot(moveX, moveY);
  player.moving = length > 0;
  if (length === 0) return;
  const nx = moveX / length;
  const ny = moveY / length;
  if (nx !== 0) player.facing = nx > 0 ? 1 : -1;
  const step = PLAYER_SPEED * dt;
  const tryX = clamp(player.x + nx * step, PLAYER_RADIUS, WORLD_WIDTH - PLAYER_RADIUS);
  if (!isBlocked(state.valley, state.structures, tryX, player.y, PLAYER_RADIUS - 4)) player.x = tryX;
  const tryY = clamp(player.y + ny * step, PLAYER_RADIUS, WORLD_HEIGHT - PLAYER_RADIUS);
  if (!isBlocked(state.valley, state.structures, player.x, tryY, PLAYER_RADIUS - 4)) player.y = tryY;
  player.steps += step;
}

/** One wolf's brain: hunt the forager, circle firelight, flee at dawn. */
export function updateWolf(state, wolf, dt) {
  const player = state.player;
  const fire = nearestLitFire(state, wolf.x, wolf.y);
  const dPlayer = distance(wolf.x, wolf.y, player.x, player.y);
  const torchScare = player.torchLit && dPlayer < TORCH_SCARE_RADIUS + 60;

  if (state.isNight === false && state.dayFraction > 0.95) {
    wolf.state = 'flee';
  } else if (fire && fire.distance < FIRE_SCARE_RADIUS) {
    wolf.state = 'circle';
  } else if (torchScare) {
    wolf.state = 'circle';
  } else {
    wolf.state = 'hunt';
  }

  let speed = WOLF_SPEED * wolf.speedJitter;
  let tx = player.x;
  let ty = player.y;
  if (wolf.state === 'flee') {
    speed = WOLF_FLEE_SPEED;
    tx = wolf.x + (wolf.x - player.x);
    ty = wolf.y + (wolf.y - player.y);
  } else if (wolf.state === 'circle') {
    // Pace around the fire's edge, looking for a gap in the light.
    const fx = fire ? fire.structure.x : player.x;
    const fy = fire ? fire.structure.y : player.y;
    const angle = Math.atan2(wolf.y - fy, wolf.x - fx) + dt * 0.55;
    const radius = (fire ? FIRE_SCARE_RADIUS : TORCH_SCARE_RADIUS) + 26;
    tx = fx + Math.cos(angle) * radius;
    ty = fy + Math.sin(angle) * radius;
    speed *= 0.7;
  }
  const dx = tx - wolf.x;
  const dy = ty - wolf.y;
  const length = Math.hypot(dx, dy);
  if (length > 1) {
    wolf.x += (dx / length) * speed * dt;
    wolf.y += (dy / length) * speed * dt;
  }
  wolf.x = clamp(wolf.x, 30, WORLD_WIDTH - 30);
  wolf.y = clamp(wolf.y, 30, WORLD_HEIGHT - 30);

  if (wolf.biteCooldown > 0) wolf.biteCooldown -= dt;
  if (wolf.growlCooldown > 0) wolf.growlCooldown -= dt;
  if (wolf.state === 'hunt' && dPlayer < PLAYER_RADIUS + 22 && wolf.biteCooldown <= 0) {
    wolf.biteCooldown = WOLF_BITE_COOLDOWN;
    return { bite: true, damage: WOLF_BITE_DAMAGE };
  }
  if (wolf.growlCooldown <= 0 && dPlayer < 420) {
    wolf.growlCooldown = 5 + (wolf.id % 3);
    return { growl: true };
  }
  return null;
}

/** Remove wolves that fled far off, and count the pack still hunting. */
export function pruneWolves(state) {
  state.wolves = state.wolves.filter((wolf) => {
    if (wolf.state === 'flee' && distance(wolf.x, wolf.y, state.player.x, state.player.y) > 900) return false;
    return wolf.hp > 0;
  });
}

/** The forager's light radius right now: torch in hand, or none. */
export function playerLightRadius(state) {
  return state.player.torchLit ? 150 : 0;
}

/** The valley's lit radius at a point: the strongest nearby firelight. */
export function lightAt(state, x, y) {
  let radius = playerLightRadius(state) > 0 && distance(x, y, state.player.x, state.player.y) < 150 ? 150 : 0;
  for (const structure of state.structures) {
    if (structure.kind === 'campfire' && structure.lit) {
      const d = distance(x, y, structure.x, structure.y);
      if (d < CAMPFIRE_LIGHT_RADIUS) radius = Math.max(radius, CAMPFIRE_LIGHT_RADIUS - d);
    }
    if (structure.kind === 'torch' && structure.lit) {
      const d = distance(x, y, structure.x, structure.y);
      if (d < 150) radius = Math.max(radius, 150 - d);
    }
  }
  return radius;
}
