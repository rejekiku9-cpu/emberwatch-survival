// Crafting menu logic.
import { RECIPES } from './config.js';
import { canCraft } from './items.js';

export const CRAFT_LIST = ['axe', 'spear', 'torch', 'cooked', 'campfire', 'wall'];

export function craftable(world, recipe) {
  if (recipe === 'campfire' || recipe === 'wall') return true;
  return canCraft(world.state.player.inventory, recipe);
}
export function recipeLabel(recipe) { return RECIPES[recipe] ? RECIPES[recipe].label : recipe; }