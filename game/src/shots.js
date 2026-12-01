// Screenshot scenes: stageShot(name, world) simulates rules forward via autopilot.
import { DAY, STEP, WORLD } from './config.js';
import { isLand } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createEnemy } from './entities.js';
import { STRUCT_CAMPFIRE, STRUCT_WALL } from './world.js';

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
  if (!p.hasAxe && world.hasItems({ wood: 3, stone: 2 })) world.craft('axe');
  if (!p.hasSpear && world.hasItems({ wood: 2, stone: 3 })) world.craft('spear');
  if (p.hunger < 50 && world.hasItems({ berry: 2, wood: 1 })) world.craft('cooked');
  if (isNight(world) === false && timeOfDay(world) > 0.4 && !hasCampfire(state) && world.hasItems({ wood: 5, stone: 3 })) world.placeCampfire();
  if (isNight(world) && world.hasItems({ wood: 4 }) && state.enemies.length > 0) {
    const e = nearestEnemy(state);
    if (e && dist(p.x, p.y, e.x, e.y) < 120) world.placeWall();
  }
  let eat = false;
  if (p.hunger < 40) eat = true;

  let attack = false;
  const res = nearestResource(state);
  const enemy = nearestEnemy(state);
  if (isNight(world)) {
    if (enemy && dist(p.x, p.y, enemy.x, enemy.y) < 70) attack = true;
  } else {
    if (res && dist(p.x, p.y, res.x, res.y) < 60) attack = true;
  }

  let interact = false;
  if (res && res.type === 2 && dist(p.x, p.y, res.x, res.y) < 60) interact = true;

  let tx = p.x, ty = p.y;
  if (isNight(world)) {
    const cf = state.structures.find(s => s.type === 0);
    if (cf) { tx = cf.x; ty = cf.y; }
    else { tx = WORLD.centerX; ty = WORLD.centerY; }
    if (enemy && dist(p.x, p.y, enemy.x, enemy.y) < 90) {
      tx = p.x + (p.x - enemy.x);
      ty = p.y + (p.y - enemy.y);
    }
  } else {
    if (res) { tx = res.x; ty = res.y; }
    else { tx = WORLD.centerX + Math.sin(world.state.time) * 100; ty = WORLD.centerY; }
  }
  const dx = tx - p.x, dy = ty - p.y;
  const m = Math.hypot(dx, dy) || 1;
  const moveX = dx / m;
  const moveY = dy / m;

  return { moveX, moveY, attack, interact, craftToggle: false, placeCampfire: false, placeWall: false, eat };
}

function boostPlayer(state, inv, tools) {
  state.player.inventory = Object.assign({ wood: 0, stone: 0, berry: 0, meat: 0, cooked: 0 }, inv || {});
  if (tools) {
    state.player.hasAxe = true; state.player.hasSpear = true; state.player.hasTorch = true;
  }
}

export function stageShot(name, world) {
  world.reset();
  if (name === 'start') {
    for (let i = 0; i < 3 / STEP; i++) world.step(STEP, autopilot(world));
    world.state.craftingOpen = false;
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let i = 0; i < 15 / STEP; i++) world.step(STEP, autopilot(world));
    const state = world.state;
    const p = state.player;
    boostPlayer(state, { wood: 16, stone: 10, berry: 6, meat: 2, cooked: 2 }, true);
    state.player.health = 85;
    state.player.hunger = 75;
    world.rebuildSlots();
    const px = p.x, py = p.y;
    world.placeCampfire();
    p.x = px + 45; p.y = py - 20; world.placeWall();
    p.x = px - 35; p.y = py + 30; world.placeWall();
    p.x = px; p.y = py;
    state.craftingOpen = true;
    return { screen: SCREEN_PLAY, best: state.day };
  }
  if (name === 'night') {
    const state = world.state;
    state.time = 0.62 * DAY.length;
    state.day = 2;
    state.nightsSurvived = 1;
    boostPlayer(state, { wood: 20, stone: 10, berry: 6, meat: 2, cooked: 2 }, true);
    state.player.health = 55;
    state.player.hunger = 35;
    world.rebuildSlots();
    const cx = WORLD.centerX, cy = WORLD.centerY;
    state.player.x = cx; state.player.y = cy;
    world.placeCampfire();
    state.player.x = cx - 50; state.player.y = cy;
    world.placeWall();
    state.player.x = cx - 50; state.player.y = cy + 50;
    world.placeWall();
    state.player.x = cx - 30; state.player.y = cy;
    const angles = [0.3, 2.3, 4.5];
    for (const a of angles) {
      const ex = cx + Math.cos(a) * 330;
      const ey = cy + Math.sin(a) * 330;
      state.enemies.push(createEnemy(ex, ey, Math.random));
    }
    state.craftingOpen = false;
    return { screen: SCREEN_PLAY, best: state.day };
  }
  // end / late game
  const state = world.state;
  let steps = 0;
  const maxSteps = 360 / STEP;
  while (steps < maxSteps && state.day < 6 && !state.victory) {
    if (state.gameOver) {
      state.gameOver = false;
      state.player.health = 70;
    }
    world.step(STEP, autopilot(world));
    steps++;
  }
  if (state.gameOver) {
    state.gameOver = false;
    state.player.health = 60;
  }
  state.time = 0.25 * DAY.length;
  if (state.day < 6) state.day = 6;
  if (state.nightsSurvived < 5) state.nightsSurvived = 5;
  state.victory = false;
  boostPlayer(state, { wood: 18, stone: 12, berry: 8, meat: 3, cooked: 4 }, true);
  state.player.health = 70;
  state.player.hunger = 60;
  world.rebuildSlots();
  const p = state.player;
  const px = p.x, py = p.y;
  if (!hasCampfire(state)) world.placeCampfire();
  const offsets = [[40, -30], [-45, 20], [30, 50], [-30, -50]];
  for (const [ox, oy] of offsets) {
    p.x = px + ox; p.y = py + oy; world.placeWall();
  }
  p.x = px; p.y = py;
  state.craftingOpen = false;
  return { screen: state.gameOver ? SCREEN_OVER : SCREEN_PLAY, best: state.day };
}