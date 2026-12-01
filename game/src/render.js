// Rendering for Emberfall Vale: the valley painted on canvas — grass and
// river, pines and oaks, boulders and berry bushes, the forager and the
// wolves, campfire light cutting through the night — plus the title, pause
// and game-over screens. All art is procedural: no images, no fonts fetched.

import {
  VIEW_WIDTH, VIEW_HEIGHT, WORLD_WIDTH, WORLD_HEIGHT,
  DAY_END, DUSK_END, NIGHT_END, CAMPFIRE_LIGHT_RADIUS,
} from './config.js';
import { riverCentreAt, isOnClearing, clamp } from './world.js';
import {
  drawWoodPanel, drawStatusBar, drawDayDial, drawInventoryBar,
  drawHotbar, drawCraftingMenu, drawMessage, scoreLine,
} from './hud.js';
import { recipeList } from './craft.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';

/** Sky tint for a day fraction: warm noon, amber dusk, deep blue night. */
export function skyTint(dayFraction) {
  if (dayFraction < DAY_END) {
    const t = dayFraction / DAY_END;
    return { r: 255, g: 244 - t * 8, b: 214 - t * 10, alpha: 0.05 + t * 0.03 };
  }
  if (dayFraction < DUSK_END) {
    const t = (dayFraction - DAY_END) / (DUSK_END - DAY_END);
    return { r: 255, g: 196 - t * 60, b: 130 - t * 40, alpha: 0.16 + t * 0.14 };
  }
  if (dayFraction < NIGHT_END) {
    return { r: 16, g: 26, b: 62, alpha: 0.55 };
  }
  const t = (dayFraction - NIGHT_END) / (1 - NIGHT_END);
  return { r: 16 + t * 200, g: 26 + t * 160, b: 62 + t * 120, alpha: 0.55 - t * 0.47 };
}

/** True when the valley is dark enough for wolves to hunt. */
export function isNightTime(dayFraction) {
  return dayFraction >= DUSK_END && dayFraction < NIGHT_END;
}

/** The camera follows the forager, clamped so it never leaves the valley. */
export function cameraFor(state) {
  const x = clamp(state.player.x - VIEW_WIDTH / 2, 0, WORLD_WIDTH - VIEW_WIDTH);
  const y = clamp(state.player.y - VIEW_HEIGHT / 2, 0, WORLD_HEIGHT - VIEW_HEIGHT);
  return { x, y };
}

function drawGround(ctx, state, camera) {
  const { valley } = state;
  ctx.fillStyle = '#4d7a3a';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  // Mown grass variation: darker patches seeded across the valley floor.
  ctx.save();
  for (let i = 0; i < 240; i += 1) {
    const patch = valley.embers[i % valley.embers.length];
    const sx = patch.x - camera.x;
    const sy = patch.y - camera.y;
    if (sx < -30 || sx > VIEW_WIDTH + 30 || sy < -30 || sy > VIEW_HEIGHT + 30) continue;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(30, 80, 30, 0.16)' : 'rgba(140, 180, 80, 0.10)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 26 + (i % 5) * 6, 14 + (i % 3) * 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // The home clearing: trampled earth where the forager wakes.
  const clear = valley.clearing;
  ctx.fillStyle = '#8a6b45';
  ctx.beginPath();
  ctx.ellipse(clear.x - camera.x, clear.y - camera.y, clear.radius, clear.radius * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9a7a4e';
  ctx.beginPath();
  ctx.ellipse(clear.x - camera.x, clear.y - camera.y, clear.radius * 0.7, clear.radius * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  // The river: a winding band of water down the valley's west side.
  ctx.fillStyle = '#3f7fa8';
  ctx.beginPath();
  const top = Math.max(0, camera.y - 20);
  const bottom = Math.min(WORLD_HEIGHT, camera.y + VIEW_HEIGHT + 20);
  ctx.moveTo(riverCentreAt(top) - 46 - camera.x, top - camera.y);
  for (let y = top; y <= bottom; y += 24) ctx.lineTo(riverCentreAt(y) - 46 - camera.x, y - camera.y);
  for (let y = bottom; y >= top; y -= 24) ctx.lineTo(riverCentreAt(y) + 46 - camera.x, y - camera.y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(220, 240, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let y = top; y <= bottom; y += 24) {
    const x = riverCentreAt(y) - camera.x;
    if (y === top) ctx.moveTo(x, y - camera.y);
    else ctx.lineTo(x, y - camera.y);
  }
  ctx.stroke();
}

function drawTree(ctx, tree, camera, time) {
  const x = tree.x - camera.x;
  const y = tree.y - camera.y;
  const sway = Math.sin(time * 0.7 + tree.sway) * 2 * tree.size;
  const size = tree.size;
  ctx.fillStyle = '#4a2f1c';
  ctx.fillRect(x - 5 * size, y - 6 * size, 10 * size, 22 * size);
  if (tree.kind === 'pine') {
    const greens = ['#1e4d26', '#276b31', '#2f7d3a'];
    for (let tier = 0; tier < 3; tier += 1) {
      ctx.fillStyle = greens[tier];
      const tierWidth = (52 - tier * 13) * size;
      const tierTop = y - (58 - tier * 20) * size;
      ctx.beginPath();
      ctx.moveTo(x + sway * (tier + 1) * 0.3 - tierWidth / 2, tierTop + 34 * size);
      ctx.lineTo(x + sway * (tier + 1) * 0.3, tierTop);
      ctx.lineTo(x + sway * (tier + 1) * 0.3 + tierWidth / 2, tierTop + 34 * size);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#2f6b2f';
    ctx.beginPath();
    ctx.arc(x + sway, y - 44 * size, 30 * size, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3d7d38';
    ctx.beginPath();
    ctx.arc(x - 16 * size + sway, y - 30 * size, 20 * size, 0, Math.PI * 2);
    ctx.arc(x + 16 * size + sway, y - 30 * size, 20 * size, 0, Math.PI * 2);
    ctx.fill();
  }
  // Chop marks show how close the tree is to falling.
  if (tree.hits > 0) {
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 2;
    for (let i = 0; i < tree.hits; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x - 8 + i * 5, y - 4);
      ctx.lineTo(x - 2 + i * 5, y + 4);
      ctx.stroke();
    }
  }
}

function drawRock(ctx, rock, camera) {
  const x = rock.x - camera.x;
  const y = rock.y - camera.y;
  const shades = ['#8d939b', '#7d838b', '#9aa1a9'];
  ctx.fillStyle = shades[rock.shade];
  ctx.beginPath();
  ctx.moveTo(x - 22 * rock.size, y + 8);
  ctx.lineTo(x - 14 * rock.size, y - 14 * rock.size);
  ctx.lineTo(x + 8 * rock.size, y - 18 * rock.size);
  ctx.lineTo(x + 22 * rock.size, y + 2);
  ctx.lineTo(x + 12 * rock.size, y + 12);
  ctx.lineTo(x - 12 * rock.size, y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.beginPath();
  ctx.moveTo(x - 14 * rock.size, y - 14 * rock.size);
  ctx.lineTo(x + 8 * rock.size, y - 18 * rock.size);
  ctx.lineTo(x + 2 * rock.size, y - 4);
  ctx.closePath();
  ctx.fill();
  if (rock.hits > 0) {
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 10);
    ctx.lineTo(x + 6, y + 2);
    ctx.stroke();
  }
}

function drawBush(ctx, bush, camera) {
  const x = bush.x - camera.x;
  const y = bush.y - camera.y;
  ctx.fillStyle = '#2c5e2a';
  ctx.beginPath();
  ctx.arc(x, y, 20 * bush.size, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3d7d38';
  ctx.beginPath();
  ctx.arc(x - 10, y - 6, 12 * bush.size, 0, Math.PI * 2);
  ctx.arc(x + 11, y - 4, 11 * bush.size, 0, Math.PI * 2);
  ctx.fill();
  if (bush.berries > 0) {
    ctx.fillStyle = '#e83a5c';
    for (let i = 0; i < bush.berries; i += 1) {
      const angle = (i / 3) * Math.PI * 2 + 0.6;
      ctx.beginPath();
      ctx.arc(x + Math.cos(angle) * 11, y + Math.sin(angle) * 8 - 4, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawGrassTuft(ctx, tuft, camera, time) {
  if (tuft.amount <= 0) return;
  const x = tuft.x - camera.x;
  const y = tuft.y - camera.y;
  const sway = Math.sin(time * 1.4 + tuft.sway) * 3;
  ctx.strokeStyle = '#a8d97a';
  ctx.lineWidth = 2;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + i * 5, y);
    ctx.quadraticCurveTo(x + i * 5 + sway, y - 10, x + i * 7 + sway * 1.6, y - 18);
    ctx.stroke();
  }
}

function drawStump(ctx, stump, camera) {
  const x = stump.x - camera.x;
  const y = stump.y - camera.y;
  ctx.fillStyle = '#6b4a2a';
  ctx.beginPath();
  ctx.ellipse(x, y, 14, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9a06a';
  ctx.beginPath();
  ctx.ellipse(x, y - 2, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawCampfire(ctx, structure, camera, time, flicker) {
  const x = structure.x - camera.x;
  const y = structure.y - camera.y;
  ctx.fillStyle = '#5a5a5a';
  ctx.beginPath();
  ctx.ellipse(x, y + 8, 30, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a2f1c';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 18, y + 2);
  ctx.lineTo(x + 18, y + 12);
  ctx.moveTo(x + 18, y + 2);
  ctx.lineTo(x - 18, y + 12);
  ctx.stroke();
  if (!structure.lit) return;
  const flame = 1 + Math.sin(time * 9 + flicker) * 0.12;
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath();
  ctx.moveTo(x - 12 * flame, y + 6);
  ctx.quadraticCurveTo(x - 8, y - 26 * flame, x, y - 34 * flame);
  ctx.quadraticCurveTo(x + 8, y - 26 * flame, x + 12 * flame, y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.moveTo(x - 7 * flame, y + 6);
  ctx.quadraticCurveTo(x - 4, y - 14 * flame, x, y - 20 * flame);
  ctx.quadraticCurveTo(x + 4, y - 14 * flame, x + 7 * flame, y + 6);
  ctx.closePath();
  ctx.fill();
}

function drawShelter(ctx, structure, camera) {
  const x = structure.x - camera.x;
  const y = structure.y - camera.y;
  ctx.fillStyle = '#7a5228';
  ctx.beginPath();
  ctx.moveTo(x - 42, y + 18);
  ctx.lineTo(x, y - 40);
  ctx.lineTo(x + 42, y + 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5a3d24';
  ctx.beginPath();
  ctx.moveTo(x - 30, y + 18);
  ctx.lineTo(x, y - 24);
  ctx.lineTo(x + 30, y + 18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#c98f4e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 42, y + 18);
  ctx.lineTo(x, y - 40);
  ctx.lineTo(x + 42, y + 18);
  ctx.stroke();
}

function drawWall(ctx, structure, camera) {
  const x = structure.x - camera.x;
  const y = structure.y - camera.y;
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(x - 34, y - 16, 68, 30);
  ctx.fillStyle = '#8a6b45';
  ctx.fillRect(x - 34, y - 16, 68, 8);
  ctx.strokeStyle = '#2e1d0e';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 34, y - 16, 68, 30);
  ctx.beginPath();
  ctx.moveTo(x - 12, y - 16);
  ctx.lineTo(x - 12, y + 14);
  ctx.moveTo(x + 12, y - 16);
  ctx.lineTo(x + 12, y + 14);
  ctx.stroke();
}

function drawTorchPost(ctx, structure, camera, time) {
  const x = structure.x - camera.x;
  const y = structure.y - camera.y;
  ctx.fillStyle = '#4a2f1c';
  ctx.fillRect(x - 3, y - 8, 6, 22);
  if (!structure.lit) return;
  ctx.fillStyle = '#ff9d2e';
  ctx.beginPath();
  ctx.arc(x, y - 12 + Math.sin(time * 8) * 1.5, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(x, y - 12, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, state, camera) {
  const player = state.player;
  const x = player.x - camera.x;
  const y = player.y - camera.y;
  const bob = player.moving ? Math.sin(player.steps * 0.06) * 2 : 0;
  const flash = player.hurtFlash > 0;
  ctx.save();
  // Soft shadow.
  ctx.fillStyle = 'rgba(20, 12, 4, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 14, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak and hood.
  ctx.fillStyle = flash ? '#c94f38' : '#3a5e8c';
  ctx.beginPath();
  ctx.moveTo(x - 13, y + 14);
  ctx.quadraticCurveTo(x - 15, y - 8, x, y - 12 + bob);
  ctx.quadraticCurveTo(x + 15, y - 8, x + 13, y + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = flash ? '#e06a4d' : '#2e4a70';
  ctx.beginPath();
  ctx.arc(x, y - 14 + bob, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c98f';
  ctx.beginPath();
  ctx.arc(x + player.facing * 3, y - 13 + bob, 6, 0, Math.PI * 2);
  ctx.fill();
  // The axe, swung when the player works or fights.
  const swing = player.swing > 0 ? Math.sin((1 - player.swing) * Math.PI) : 0;
  const armAngle = -0.6 - swing * 1.6 * player.facing;
  const handX = x + Math.cos(armAngle) * 16 * player.facing;
  const handY = y - 2 + bob + Math.sin(armAngle) * 10;
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.lineTo(handX + player.facing * 14, handY - 12 - swing * 10);
  ctx.stroke();
  ctx.fillStyle = '#b9c0c7';
  ctx.beginPath();
  ctx.moveTo(handX + player.facing * 14, handY - 12 - swing * 10);
  ctx.lineTo(handX + player.facing * 24, handY - 6 - swing * 10);
  ctx.lineTo(handX + player.facing * 14, handY - 2 - swing * 10);
  ctx.closePath();
  ctx.fill();
  // Torch flame in the other hand.
  if (player.torchLit) {
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.arc(x - player.facing * 14, y - 4 + bob, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(x - player.facing * 14, y - 4 + bob, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWolf(ctx, wolf, camera, time) {
  const x = wolf.x - camera.x;
  const y = wolf.y - camera.y;
  const run = Math.sin(time * 10 + wolf.phase) * 3;
  ctx.save();
  ctx.fillStyle = 'rgba(20, 12, 4, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 10, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6e6e78';
  ctx.beginPath();
  ctx.ellipse(x, y, 22, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head, ears and tail.
  ctx.beginPath();
  ctx.arc(x + 20, y - 4, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 14, y - 12);
  ctx.lineTo(x + 17, y - 20);
  ctx.lineTo(x + 20, y - 11);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 22, y - 11);
  ctx.lineTo(x + 26, y - 19);
  ctx.lineTo(x + 28, y - 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6e6e78';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 20, y - 2);
  ctx.quadraticCurveTo(x - 30, y - 8 + run, x - 28, y - 14 + run);
  ctx.stroke();
  // Legs.
  ctx.strokeStyle = '#5a5a64';
  ctx.lineWidth = 4;
  for (const leg of [-12, -4, 6, 14]) {
    ctx.beginPath();
    ctx.moveTo(x + leg, y + 6);
    ctx.lineTo(x + leg + (leg % 2 === 0 ? run : -run) * 0.5, y + 14);
    ctx.stroke();
  }
  // Eyes: pale and hungry.
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(x + 22, y - 6, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // Wound marks from axe hits.
  if (wolf.hp < 3) {
    ctx.strokeStyle = '#c94f38';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 8);
    ctx.lineTo(x - 2, y - 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawNightOverlay(ctx, state, camera) {
  const tint = skyTint(state.dayFraction);
  ctx.save();
  ctx.fillStyle = `rgba(${tint.r}, ${tint.g}, ${tint.b}, ${tint.alpha})`;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  if (state.isNight) {
    // Stars prick through the dark.
    for (const star of state.valley.stars) {
      const sx = star.x - camera.x;
      const sy = star.y - camera.y;
      if (sx < 0 || sx > VIEW_WIDTH || sy < 0 || sy > VIEW_HEIGHT) continue;
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(state.time * 0.8 + star.phase));
      ctx.fillStyle = `rgba(255, 255, 230, ${0.75 * twinkle})`;
      ctx.beginPath();
      ctx.arc(sx, sy, star.size, 0, Math.PI * 2);
      ctx.fill();
    }
    // The moon hangs over the valley.
    const moonX = VIEW_WIDTH - 130;
    const moonY = 84;
    ctx.fillStyle = '#f4ead0';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(180, 170, 140, 0.6)';
    ctx.beginPath();
    ctx.arc(moonX - 8, moonY - 4, 6, 0, Math.PI * 2);
    ctx.arc(moonX + 9, moonY + 8, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawLightGlows(ctx, state, camera) {
  if (!state.isNight && state.dayFraction < DAY_END) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = (x, y, radius, color) => {
    const gradient = ctx.createRadialGradient(x, y, 6, x, y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, 'rgba(255, 150, 40, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const structure of state.structures) {
    if (structure.kind === 'campfire' && structure.lit) {
      glow(structure.x - camera.x, structure.y - camera.y, CAMPFIRE_LIGHT_RADIUS, 'rgba(255, 160, 50, 0.20)');
    }
    if (structure.kind === 'torch' && structure.lit) {
      glow(structure.x - camera.x, structure.y - camera.y, 150, 'rgba(255, 170, 60, 0.16)');
    }
  }
  if (state.player.torchLit) {
    glow(state.player.x - camera.x, state.player.y - camera.y, 150, 'rgba(255, 170, 60, 0.16)');
  }
  ctx.restore();
}

function drawFloaters(ctx, state, camera) {
  ctx.save();
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  for (const floater of state.floaters) {
    const alpha = Math.min(1, floater.life / (floater.maxLife * 0.6));
    const y = floater.y - camera.y - (1.4 - floater.life) * 34;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = 'rgba(20, 12, 4, 0.8)';
    ctx.lineWidth = 3;
    ctx.strokeText(floater.text, floater.x - camera.x, y);
    ctx.fillStyle = floater.color;
    ctx.fillText(floater.text, floater.x - camera.x, y);
  }
  ctx.restore();
}

function drawParticles(ctx, state, camera) {
  ctx.save();
  for (const particle of state.particles) {
    const alpha = Math.max(0, particle.life / particle.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = particle.kind === 'chip' ? '#c98f4e' : '#ffd94d';
    ctx.fillRect(particle.x - camera.x, particle.y - camera.y, 4, 4);
  }
  ctx.restore();
}

function drawWorld(ctx, state) {
  const camera = cameraFor(state);
  drawGround(ctx, state, camera);
  // Sort the valley's things by y so near things overlap far ones.
  const drawables = [];
  for (const tree of state.valley.trees) drawables.push({ y: tree.y, draw: () => drawTree(ctx, tree, camera, state.time) });
  for (const rock of state.valley.rocks) drawables.push({ y: rock.y, draw: () => drawRock(ctx, rock, camera) });
  for (const bush of state.valley.bushes) drawables.push({ y: bush.y, draw: () => drawBush(ctx, bush, camera) });
  for (const tuft of state.valley.grass) drawables.push({ y: tuft.y, draw: () => drawGrassTuft(ctx, tuft, camera, state.time) });
  for (const stump of state.valley.stumps) drawables.push({ y: stump.y, draw: () => drawStump(ctx, stump, camera) });
  for (const structure of state.structures) {
    if (structure.kind === 'campfire') drawables.push({ y: structure.y, draw: () => drawCampfire(ctx, structure, camera, state.time, structure.x) });
    if (structure.kind === 'shelter') drawables.push({ y: structure.y, draw: () => drawShelter(ctx, structure, camera) });
    if (structure.kind === 'wall') drawables.push({ y: structure.y, draw: () => drawWall(ctx, structure, camera) });
    if (structure.kind === 'torch') drawables.push({ y: structure.y, draw: () => drawTorchPost(ctx, structure, camera, state.time) });
  }
  for (const wolf of state.wolves) drawables.push({ y: wolf.y, draw: () => drawWolf(ctx, wolf, camera, state.time) });
  drawables.push({ y: state.player.y, draw: () => drawPlayer(ctx, state, camera) });
  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) item.draw();
  drawParticles(ctx, state, camera);
  drawFloaters(ctx, state, camera);
  drawNightOverlay(ctx, state, camera);
  drawLightGlows(ctx, state, camera);
  // Drifting leaves and embers ride above the world, below the HUD.
  ctx.save();
  for (const leaf of state.valley.leaves) {
    const sx = leaf.x - camera.x + Math.sin(state.time * 0.5 + leaf.phase) * 12;
    const sy = leaf.y - camera.y + Math.cos(state.time * 0.3 + leaf.phase) * 8;
    if (sx < 0 || sx > VIEW_WIDTH || sy < 0 || sy > VIEW_HEIGHT) continue;
    ctx.fillStyle = state.isNight ? 'rgba(200, 160, 60, 0.35)' : 'rgba(220, 160, 60, 0.55)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 4, 2, leaf.phase, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHud(ctx, state) {
  drawWoodPanel(ctx, 14, 12, 240, 54);
  drawStatusBar(ctx, 26, 30, 216, '❤ Health', state.player.hp, '#d94f3d', '#8f2418');
  drawStatusBar(ctx, 26, 52, 216, '🍖 Hunger', state.player.hunger, '#e8a13a', '#9a6414');
  drawDayDial(ctx, VIEW_WIDTH - 210, 12, state.dayFraction, state.day, state.isNight);
  drawHotbar(ctx, state.selectedHotbar, state.inv);
  drawInventoryBar(ctx, state.inv, VIEW_HEIGHT - 62);
  drawMessage(ctx, state.message, state.messageAlpha);
  if (state.craftingOpen) {
    state.craftingAffordable = {};
    for (const recipe of recipeList(state)) state.craftingAffordable[recipe.id] = recipe.affordable;
    drawCraftingMenu(ctx, state);
  }
  if (state.isNight && state.wolves.length > 0) {
    ctx.save();
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillStyle = '#ffb3a0';
    ctx.strokeStyle = 'rgba(20, 12, 4, 0.85)';
    ctx.lineWidth = 3;
    ctx.textAlign = 'center';
    const warning = `⚠ ${state.wolves.length} ${state.wolves.length === 1 ? 'wolf' : 'wolves'} in the dark — stay near the fire!`;
    ctx.strokeText(warning, VIEW_WIDTH / 2, 116);
    ctx.fillText(warning, VIEW_WIDTH / 2, 116);
    ctx.restore();
  }
}

function drawTitleScreen(ctx, state) {
  drawWorld(ctx, state);
  ctx.save();
  ctx.fillStyle = 'rgba(12, 20, 10, 0.55)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.strokeStyle = 'rgba(20, 12, 4, 0.9)';
  ctx.lineWidth = 6;
  ctx.strokeText('EMBERFALL VALE', VIEW_WIDTH / 2, 190);
  ctx.fillText('EMBERFALL VALE', VIEW_WIDTH / 2, 190);
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText('A lone forager. A pine valley. One long night at a time.', VIEW_WIDTH / 2, 232);
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#e8dcc0';
  const lines = [
    'WASD / arrows — walk the valley      Click — chop, mine, fight with your axe',
    'E — gather berries & fibre      C — craft: campfire, torch, shelter, wall, cooked berries',
    '1–4 — hotbar      M — mute      P — pause',
    'Gather by day. Wolves hunt by night — firelight is the only safe ground.',
  ];
  lines.forEach((line, index) => ctx.fillText(line, VIEW_WIDTH / 2, 300 + index * 30));
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 20px Georgia, serif';
  const blink = 0.65 + 0.35 * Math.abs(Math.sin(state.time * 3));
  ctx.globalAlpha = blink;
  ctx.fillText(state.bestDays > 0 ? `Click or press Enter to begin  ·  Best: ${state.bestDays} days` : 'Click or press Enter to begin', VIEW_WIDTH / 2, 470);
  ctx.globalAlpha = 1;
  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = '#b7a98c';
  ctx.fillText('An original survival game — procedural art, synthesized sound, no downloads.', VIEW_WIDTH / 2, 512);
  ctx.restore();
}

function drawPauseScreen(ctx, state) {
  drawWorld(ctx, state);
  drawHud(ctx, state);
  ctx.save();
  ctx.fillStyle = 'rgba(12, 20, 10, 0.55)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('Paused — the valley waits', VIEW_WIDTH / 2, 320);
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#e8dcc0';
  ctx.fillText(scoreLine(state), VIEW_WIDTH / 2, 360);
  ctx.fillText('Press P or Esc to keep foraging.', VIEW_WIDTH / 2, 396);
  ctx.restore();
}

function drawGameOverScreen(ctx, state) {
  drawWorld(ctx, state);
  ctx.save();
  ctx.fillStyle = 'rgba(20, 8, 8, 0.62)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff9a7a';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText('The vale claims another forager…', VIEW_WIDTH / 2, 280);
  ctx.fillStyle = '#fff3d6';
  ctx.font = '20px Georgia, serif';
  ctx.fillText(`You survived ${state.day} ${state.day === 1 ? 'day' : 'days'} in Emberfall Vale.`, VIEW_WIDTH / 2, 330);
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#e8dcc0';
  ctx.fillText(scoreLine(state), VIEW_WIDTH / 2, 366);
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 20px Georgia, serif';
  const blink = 0.65 + 0.35 * Math.abs(Math.sin(state.time * 3));
  ctx.globalAlpha = blink;
  ctx.fillText('Press R to try again', VIEW_WIDTH / 2, 420);
  ctx.restore();
}

/** Draw the whole game for the current screen. */
export function renderGame(ctx, state) {
  ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  if (state.screen === SCREEN_TITLE) {
    drawTitleScreen(ctx, state);
    return;
  }
  if (state.screen === SCREEN_OVER) {
    drawGameOverScreen(ctx, state);
    return;
  }
  if (state.screen === SCREEN_PAUSE) {
    drawPauseScreen(ctx, state);
    return;
  }
  drawWorld(ctx, state);
  drawHud(ctx, state);
}

/** Mark a recipe affordable cache as stale (the menu rebuilds it each draw). */
export function invalidateCraftingCache(state) {
  state.craftingAffordable = {};
}
