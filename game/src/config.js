// Emberwatch tuning and palette. Fixed 1280x720 viewport; world is larger and camera follows.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2400, height: 1600, centerX: 1200, centerY: 800, radius: 560 };
export const STEP = 1 / 60;

export const PLAYER = { speed: 230, radius: 14, maxHealth: 100, maxHunger: 100, invulnerable: 1.2, attackRange: 62, attackCooldown: 0.35, gatherRange: 58 };

export const ENEMY = { speed: 95, radius: 15, health: 3, damage: 8, spawnInterval: 6, maxCount: 14, nightOnly: true };

export const RESOURCE = {
  tree: { hp: 4, wood: 2, radius: 18 },
  stone: { hp: 5, stone: 2, radius: 16 },
  berry: { berries: 3, radius: 16 },
};

export const STRUCTURE = {
  campfire: { cost: { wood: 5, stone: 3 }, radius: 20, fuelMax: 120, fuelDrain: 0.9, lightRadius: 200 },
  wall: { cost: { wood: 4 }, width: 40, height: 40, hp: 20 },
};

export const RECIPES = {
  axe: { cost: { wood: 3, stone: 2 }, label: 'Axe' },
  spear: { cost: { wood: 2, stone: 3 }, label: 'Spear' },
  torch: { cost: { wood: 2, stone: 1 }, label: 'Torch' },
  cooked: { cost: { berry: 2, wood: 1 }, label: 'Cooked Berry' },
};

export const DAY = { length: 60, dawn: 0.92, dayEnd: 0.5, duskEnd: 0.55, nightEnd: 0.92 };
// timeOfDay 0..1 over DAY.length; day 0-0.5, dusk 0.5-0.55, night 0.55-0.92, dawn 0.92-1

export const HUNGER_DRAIN_DAY = 1.6;
export const HUNGER_DRAIN_NIGHT = 2.4;
export const HEALTH_REGEN_FIRE = 4;
export const WIN_NIGHTS = 7;

export const PALETTE = {
  skyDay: '#87ceeb',
  skyNight: '#0b1020',
  grass: '#3f6b3a',
  grassDark: '#2f532c',
  water: '#2b5f7a',
  waterLight: '#3a7a99',
  tree: '#2d5a27',
  treeLight: '#4a8a3f',
  stone: '#7a7a7a',
  berry: '#c43a5a',
  player: '#d9a066',
  enemy: '#6b3fa0',
  enemyLight: '#9b6fd0',
  fire: '#ff8a3d',
  wall: '#8b5a2b',
  uiBg: 'rgba(20,16,12,0.75)',
  uiText: '#f2e6d0',
  uiMuted: '#b8a88a',
  uiAccent: '#ff8a3d',
  uiDanger: '#e05545',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'emberwatch.best';
export const INVENTORY_SLOTS = 8;