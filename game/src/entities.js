// Player and creature factories and helpers.
import { ENEMY, PLAYER } from './config.js';

export function createPlayer(x, y) {
  return { x, y, vx: 0, vy: 0, health: PLAYER.maxHealth, hunger: PLAYER.maxHunger, invulnerable: 0, attackCooldown: 0, attackFlash: 0, facingX: 1, facingY: 0, hasAxe: false, hasSpear: false, hasTorch: false, inventory: { wood: 2, stone: 1, berry: 1, meat: 0, cooked: 0 } };
}
export function createEnemy(x, y, random) {
  return { x, y, health: ENEMY.health, flash: 0, speed: ENEMY.speed + (random ? random() * 20 : 0) };
}
export function moveTowards(e, tx, ty, dt) {
  const dx = tx - e.x, dy = ty - e.y;
  const m = Math.hypot(dx, dy) || 1;
  e.x += (dx / m) * e.speed * dt;
  e.y += (dy / m) * e.speed * dt;
}