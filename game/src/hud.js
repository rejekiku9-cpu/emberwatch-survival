// HUD drawing: bars, clock, inventory slots, messages, crafting menu.
import { DAY, FONT, INVENTORY_SLOTS, PALETTE, PLAYER, VIEW } from './config.js';
import { isNight as isNightPhase } from './daynight.js';
import { STRUCTURE } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const fonts = new Map();
function text(ctx, str, x, y, size, color, align, baseline) {
  if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
  ctx.font = fonts.get(size);
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = baseline || 'top';
  ctx.fillText(str, x, y);
}

export function drawHUD(ctx, state, screen) {
  const p = state.player;
  ctx.fillStyle = PALETTE.uiBg;
  ctx.fillRect(10, 10, 260, 70);
  text(ctx, 'HP', 18, 16, 12, PALETTE.uiText, 'left');
  ctx.fillStyle = '#333'; ctx.fillRect(40, 18, 220, 12);
  ctx.fillStyle = PALETTE.uiDanger; ctx.fillRect(40, 18, 220 * (p.health / PLAYER.maxHealth), 12);
  text(ctx, 'Hunger', 18, 36, 12, PALETTE.uiText, 'left');
  ctx.fillStyle = '#333'; ctx.fillRect(70, 38, 190, 12);
  ctx.fillStyle = '#e8a040'; ctx.fillRect(70, 38, 190 * (p.hunger / PLAYER.maxHunger), 12);
  text(ctx, 'Day ' + state.day, VIEW.width - 12, 12, 18, PALETTE.uiText, 'right');
  const phase = isNightPhase({ state }) ? 'Night' : 'Day';
  text(ctx, phase, VIEW.width - 12, 34, 14, PALETTE.uiAccent, 'right');
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(VIEW.width - 170, 56, 160, 8);
  ctx.fillStyle = PALETTE.uiAccent; ctx.fillRect(VIEW.width - 170, 56, 160 * (state.time / DAY.length), 8);

  const slotSize = 44;
  const startX = 10, startY = VIEW.height - slotSize - 10;
  for (let i = 0; i < INVENTORY_SLOTS; i++) {
    const x = startX + i * (slotSize + 6);
    ctx.fillStyle = PALETTE.uiBg; ctx.fillRect(x, startY, slotSize, slotSize);
    ctx.strokeStyle = PALETTE.uiMuted; ctx.strokeRect(x, startY, slotSize, slotSize);
  }
  const items = state.player.slots || [];
  for (let i = 0; i < items.length && i < INVENTORY_SLOTS; i++) {
    const it = items[i];
    const x = startX + i * (slotSize + 6);
    if (it.count > 0) {
      ctx.fillStyle = it.color; ctx.fillRect(x + 6, startY + 6, slotSize - 12, slotSize - 12);
      text(ctx, String(it.count), x + slotSize - 4, startY + slotSize - 16, 12, PALETTE.uiText, 'right');
      text(ctx, it.label, x + 4, startY + 4, 10, PALETTE.uiText, 'left');
    }
  }
  text(ctx, (state.player.hasAxe ? 'Axe ' : '') + (state.player.hasSpear ? 'Spear ' : '') + (state.player.hasTorch ? 'Torch' : ''), 10, VIEW.height - slotSize - 28, 12, PALETTE.uiMuted, 'left');

  if (state.messageTimer > 0 && state.message) {
    text(ctx, state.message, VIEW.width / 2, 12, 16, PALETTE.uiAccent, 'center');
  }
  if (state.craftingOpen) drawCrafting(ctx, state);
}

export function drawCrafting(ctx, state) {
  const w = 320, h = 360;
  const x = VIEW.width - w - 20, y = 80;
  ctx.fillStyle = PALETTE.uiBg;
  roundRect(ctx, x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = PALETTE.uiAccent; ctx.stroke();
  text(ctx, 'Crafting', x + 16, y + 12, 18, PALETTE.uiText, 'left');
  const list = ['axe', 'spear', 'torch', 'cooked', 'campfire', 'wall'];
  const labels = { axe: 'Axe (3w 2s)', spear: 'Spear (2w 3s)', torch: 'Torch (2w 1s)', cooked: 'Cooked (2b 1w)', campfire: 'Campfire (5w 3s)', wall: 'Wall (4w)' };
  for (let i = 0; i < list.length; i++) {
    const r = list[i];
    const iy = y + 44 + i * 46;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(x + 10, iy, w - 20, 38);
    text(ctx, labels[r], x + 16, iy + 10, 13, PALETTE.uiText, 'left');
    ctx.fillStyle = PALETTE.uiAccent;
    ctx.fillRect(x + w - 70, iy + 6, 56, 26);
    text(ctx, 'Craft', x + w - 62, iy + 10, 12, '#1a1208', 'left');
  }
  text(ctx, 'Click craft / keys', x + 16, y + h - 24, 11, PALETTE.uiMuted, 'left');
}