// Item definitions, recipes and inventory helpers.
import { RECIPES, RESOURCE } from './config.js';

export const ITEM_DEFS = {
  wood: { label: 'Wood', color: '#8b5a2b' },
  stone: { label: 'Stone', color: '#7a7a7a' },
  berry: { label: 'Berry', color: '#c43a5a' },
  meat: { label: 'Meat', color: '#a03030' },
  cooked: { label: 'Cooked', color: '#e8a040' },
};

export function recipeCost(recipe) { return RECIPES[recipe].cost; }
export function canCraft(inv, recipe) {
  const c = RECIPES[recipe].cost;
  for (const k in c) if ((inv[k] || 0) < c[k]) return false;
  return true;
}
export function resourceValue(type) { return RESOURCE[type]; }