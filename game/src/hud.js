// The HUD: wooden panels and parchment text drawn in the same hand-painted
// style as the valley. Health and hunger bars, the day-and-night clock with
// its travelling sun and moon, the inventory bar, the hotbar, the crafting
// menu, and the messages that tell the forager what just happened.

import { VIEW_WIDTH, VIEW_HEIGHT, RECIPES, RECIPE_ORDER, HOTBAR } from './config.js';

/** A rounded wooden panel: bark-brown fill, darker rim, soft shadow. */
export function drawWoodPanel(ctx, x, y, width, height) {
  ctx.save();
  ctx.shadowColor = 'rgba(20, 12, 4, 0.45)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#5a3d24';
  ctx.strokeStyle = '#2e1d0e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 10);
  ctx.fill();
  ctx.stroke();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = 'rgba(255, 225, 170, 0.10)';
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, width - 6, height * 0.42, 8);
  ctx.fill();
  ctx.restore();
}

/** A labelled bar (health red, hunger amber) with a parchment value. */
export function drawStatusBar(ctx, x, y, width, label, value, color, dark) {
  ctx.save();
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillStyle = '#fff3d6';
  ctx.strokeStyle = 'rgba(20, 12, 4, 0.8)';
  ctx.lineWidth = 3;
  ctx.strokeText(label, x, y - 6);
  ctx.fillText(label, x, y - 6);
  ctx.fillStyle = 'rgba(20, 12, 4, 0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, width, 16, 8);
  ctx.fill();
  const fillWidth = Math.max(0, (width - 4) * (value / 100));
  const gradient = ctx.createLinearGradient(x, y, x, y + 16);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, dark);
  ctx.fillStyle = gradient;
  if (fillWidth > 4) {
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, fillWidth, 12, 6);
    ctx.fill();
  }
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(Math.ceil(value)), x + width - 6, y + 12);
  ctx.textAlign = 'left';
  ctx.restore();
}

/** The day dial: a small arc the sun crosses by day and the moon by night. */
export function drawDayDial(ctx, x, y, dayFraction, day, isNight) {
  drawWoodPanel(ctx, x - 8, y - 8, 196, 64);
  ctx.save();
  ctx.strokeStyle = '#2e1d0e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x + 28, y + 38, 22, Math.PI, 0);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 243, 214, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x + 28, y + 38, 22, Math.PI, 0);
  ctx.stroke();
  const angle = Math.PI + dayFraction * Math.PI;
  const cx = x + 28 + Math.cos(angle) * 22;
  const cy = y + 38 + Math.sin(angle) * 22;
  if (isNight) {
    ctx.fillStyle = '#f4ead0';
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2e1d0e';
    ctx.beginPath();
    ctx.arc(cx + 3, cy - 1, 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#ffcf4d';
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff9d2e';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 11, cy + Math.sin(a) * 11);
      ctx.lineTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText(`Day ${day}`, x + 64, y + 18);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = isNight ? '#bcd0ff' : '#ffe9a8';
  ctx.fillText(isNight ? 'Night — wolves hunt' : 'Daylight — gather', x + 64, y + 40);
  ctx.restore();
}

/** The inventory bar along the bottom: wood, stone, berries, fibre, cooked. */
export function drawInventoryBar(ctx, inv, y) {
  const items = [
    { key: 'wood', label: 'Wood', icon: '🪵', color: '#c98f4e' },
    { key: 'stone', label: 'Stone', icon: '🪨', color: '#b9c0c7' },
    { key: 'berries', label: 'Berries', icon: '🫐', color: '#ff8fa3' },
    { key: 'fiber', label: 'Fibre', icon: '🌿', color: '#a8d97a' },
    { key: 'cooked', label: 'Cooked', icon: '🍲', color: '#ffb347' },
  ];
  const slotWidth = 104;
  const totalWidth = items.length * slotWidth + (items.length - 1) * 8;
  const startX = (VIEW_WIDTH - totalWidth) / 2;
  ctx.save();
  items.forEach((item, index) => {
    const x = startX + index * (slotWidth + 8);
    drawWoodPanel(ctx, x, y, slotWidth, 46);
    ctx.font = '20px serif';
    ctx.fillText(item.icon, x + 8, y + 30);
    ctx.fillStyle = '#fff3d6';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(String(inv[item.key] || 0), x + 38, y + 21);
    ctx.font = '11px Georgia, serif';
    ctx.fillStyle = '#e8dcc0';
    ctx.fillText(item.label, x + 38, y + 37);
  });
  ctx.restore();
}

/** The hotbar above the inventory: axe, torch, eat, campfire. */
export function drawHotbar(ctx, selected, inv) {
  const slotWidth = 148;
  const totalWidth = HOTBAR.length * slotWidth + (HOTBAR.length - 1) * 8;
  const startX = (VIEW_WIDTH - totalWidth) / 2;
  const y = VIEW_HEIGHT - 118;
  ctx.save();
  HOTBAR.forEach((slot, index) => {
    const x = startX + index * (slotWidth + 8);
    const active = selected === index;
    ctx.fillStyle = active ? '#7a5228' : '#5a3d24';
    ctx.strokeStyle = active ? '#ffd27a' : '#2e1d0e';
    ctx.lineWidth = active ? 3 : 2;
    ctx.beginPath();
    ctx.roundRect(x, y, slotWidth, 40, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff3d6';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText(`${index + 1} · ${slot.label}`, x + 10, y + 17);
    ctx.font = '10px Georgia, serif';
    ctx.fillStyle = '#e8dcc0';
    const hint = slot.id === 'fire' ? `Campfire (${inv.wood}🪵 ${inv.stone}🪨)` : slot.hint;
    ctx.fillText(hint, x + 10, y + 32);
  });
  ctx.restore();
}

/** The crafting menu (C): five recipes with costs and what they are for. */
export function drawCraftingMenu(ctx, state) {
  const panelWidth = 520;
  const panelHeight = 330;
  const x = 24; // left-anchored, so the forager stays visible while crafting
  const y = 110;
  drawWoodPanel(ctx, x, y, panelWidth, panelHeight);
  ctx.save();
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Crafting — what the valley gives, made useful', x + panelWidth / 2, y + 36);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = '#e8dcc0';
  ctx.fillText('Press 1–5 to craft · C or Esc to close', x + panelWidth / 2, y + 58);
  ctx.textAlign = 'left';
  RECIPE_ORDER.forEach((id, index) => {
    const recipe = RECIPES[id];
    const rowY = y + 78 + index * 48;
    const affordable = state.craftingAffordable[id];
    ctx.fillStyle = affordable ? 'rgba(255, 243, 214, 0.10)' : 'rgba(20, 12, 4, 0.25)';
    ctx.beginPath();
    ctx.roundRect(x + 16, rowY, panelWidth - 32, 42, 8);
    ctx.fill();
    ctx.fillStyle = affordable ? '#fff3d6' : '#b7a98c';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(`${index + 1}. ${recipe.name}`, x + 30, rowY + 18);
    ctx.font = '12px Georgia, serif';
    ctx.fillStyle = '#e8dcc0';
    ctx.fillText(recipe.blurb, x + 30, rowY + 34);
    ctx.textAlign = 'right';
    ctx.fillStyle = affordable ? '#ffd27a' : '#b7a98c';
    const cost = [];
    if (recipe.wood) cost.push(`${recipe.wood} wood`);
    if (recipe.stone) cost.push(`${recipe.stone} stone`);
    if (recipe.fiber) cost.push(`${recipe.fiber} fibre`);
    if (recipe.berries) cost.push(`${recipe.berries} berries`);
    ctx.fillText(cost.length ? cost.join(' · ') : 'free', x + panelWidth - 30, rowY + 26);
    ctx.textAlign = 'left';
  });
  ctx.restore();
}

/** The one-line message strip under the top panels. */
export function drawMessage(ctx, message, alpha) {
  if (!message) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = 'italic 15px Georgia, serif';
  const width = ctx.measureText(message).width + 28;
  drawWoodPanel(ctx, (VIEW_WIDTH - width) / 2, 66, width, 30);
  ctx.fillStyle = '#fff3d6';
  ctx.textAlign = 'center';
  ctx.fillText(message, VIEW_WIDTH / 2, 86);
  ctx.restore();
}

/** Score line for the game-over screen and the pause screen. */
export function scoreLine(state) {
  return `Days survived: ${state.day}  ·  Gathered: ${state.gathered}  ·  Built: ${state.built}  ·  Wolves driven off: ${state.kills}  ·  Score: ${state.score}`;
}
