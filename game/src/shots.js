// Screenshot scenes: stageShot(name, world) simulates rules forward via autopilot.
import { DAY, STEP } from './config.js';
import { isLand } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const VIEW = { width: 1280, height: 720 };

function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
function timeOfDay(w) { return w.state.time / DAY.length; }
function isNight(w) { const t = timeOfDay(w); return t >= 0.55 && t < 0.92; }

function nearestResource(state) {
  let best = null, bd = Infinity;
  for (const r of state.resources) {
    const d = dist(state.player.x, state.player.y, r.x, r.y);
    if (d < bd) { bd = d; best = r; }
  }
  return best;
}
function nearestEnemy(state) {
  let best = null, bd = Infinity;
  for (const e of state.enemies) {
    const d = dist(state.player.x, state.player.y, e.x, e.y);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
function hasCampfire(state) {
  return state.structures.some(s => s.type === 0);
}

function autopilot(world) {
  const state = world.state;
  const p = state.player;
  // crafting
  if (!p.hasAxe && world.hasItems({ wood: 3, stone: 2 })) world.craft('axe');
  if (!p.hasSpear && world.hasItems({ wood: 2, stone: 3 })) world.craft('spear');
  if (p.hunger < 50 && world.hasItems({ berry: 2, wood: 1 })) world.craft('cooked');
  if (isNight(world) === false && timeOfDay(world) > 0.4 && !hasCampfire(state) && world.hasItems({ wood: 5, stone: 3 })) world.placeCampfire();
  if (isNight(world) && world.hasItems({ wood: 4 }) && state.enemies.length > 0) {
    const e = nearestEnemy(state);
    if (e && dist(p.x, p.y, e.x, e.y) < 120) world.placeWall();
  }
  // eat
  let eat = false;
  if (p.hunger < 40) eat = true;

  // attack decision
  let attack = false;
  const res = nearestResource(state);
  const enemy = nearestEnemy(state);
  if (isNight(world)) {
    if (enemy && dist(p.x, p.y, enemy.x, enemy.y) < 70) attack = true;
  } else {
    if (res && dist(p.x, p.y, res.x, res.y) < 60) attack = true;
  }

  // interact (berries)
  let interact = false;
  if (res && res.type === 2 && dist(p.x, p.y, res.x, res.y) < 60) interact = true;

  // movement target
  let tx = p.x, ty = p.y;
  if (isNight(world)) {
    const cf = state.structures.find(s => s.type === 0);
    if (cf) { tx = cf.x; ty = cf.y; }
    else { tx = 1200; ty = 800; }
    // if enemy close, attack and maybe retreat
    if (enemy && dist(p.x, p.y, enemy.x, enemy.y) < 90) {
      // move away from enemy
      tx = p.x + (p.x - enemy.x);
      ty = p.y + (p.y - enemy.y);
    }
  } else {
    if (res) { tx = res.x; ty = res.y; }
    else { tx = 1200 + Math.sin(world.state.time) * 100; ty = 800; }
  }
  const dx = tx - p.x, dy = ty - p.y;
  const m = Math.hypot(dx, dy) || 1;
  const moveX = dx / m;
  const moveY = dy / m;

  return { moveX, moveY, attack, interact, craftToggle: false, placeCampfire: false, placeWall: false, eat };
}

export function stageShot(name, world) {
  world.reset();
  if (name === 'start') {
    for (let i = 0; i < 3 / STEP; i++) world.step(STEP, autopilot(world), false);
    world.state.craftingOpen = false;
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let i = 0; i < 20 / STEP; i++) world.step(STEP, autopilot(world), false);
    world.state.craftingOpen = true;
    // boost inventory for readability
    world.state.player.inventory.wood = Math.max(world.state.player.inventory.wood, 8);
    world.state.player.inventory.stone = Math.max(world.state.player.inventory.stone, 5);
    world.state.player.inventory.berry = Math.max(world.state.player.inventory.berry, 4);
    world.state.player.health = 80;
    world.state.player.hunger = 70;
    world.rebuildSlots();
    return { screen: SCREEN_PLAY, best: world.state.day };
  }
  if (name === 'night') {
    // simulate to night
    let steps = 0;
    const maxSteps = 60 / STEP;
    while (steps < maxSteps && !isNight(world)) {
      world.step(STEP, autopilot(world), false);
      steps++;
    }
    // a few more seconds into night
    for (let i = 0; i < 4 / STEP; i++) world.step(STEP, autopilot(world), false);
    world.state.craftingOpen = false;
    world.state.player.health = 55;
    world.state.player.hunger = 35;
    return { screen: SCREEN_PLAY, best: world.state.day };
  }
  // end / late game
  const totalSeconds = 240;
  for (let i = 0; i < totalSeconds / STEP; i++) {
    if (world.state.gameOver || world.state.victory) break;
    world.step(STEP, autopilot(world), false);
  }
  world.state.craftingOpen = false;
  if (world.state.gameOver) {
    // revive for screenshot
    world.state.gameOver = false;
    world.state.player.health = 60;
  }
  return { screen: world.state.gameOver ? SCREEN_OVER : SCREEN_PLAY, best: world.state.day };
}