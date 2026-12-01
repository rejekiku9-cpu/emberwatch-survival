// Boot and main loop for Emberwatch.
import { BEST_KEY, STEP, WIN_NIGHTS } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_NIGHT, EVENT_OVER, EVENT_VICTORY } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_VICTORY } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas);

let screen = SCREEN_TITLE;
let best = readBest();
let accumulator = 0;
let last = performance.now();

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(v) { try { window.localStorage.setItem(BEST_KEY, String(v)); } catch {} }

// crafting click handling
canvas.addEventListener('pointerdown', (e) => {
  if (!world.state.craftingOpen || screen !== SCREEN_PLAY) return;
  const rect = canvas.getBoundingClientRect();
  const mx = (e.clientX - rect.left) * (canvas.width / rect.width) / (window.devicePixelRatio || 1);
  const my = (e.clientY - rect.top) * (canvas.height / rect.height) / (window.devicePixelRatio || 1);
  // convert to view coords (approx 1:1 since view scale ~1)
  const vx = mx / (window.devicePixelRatio || 1);
  const vy = my / (window.devicePixelRatio || 1);
  const w = 320, h = 360;
  const x = 1280 - w - 20, y = 80;
  const list = ['axe', 'spear', 'torch', 'cooked', 'campfire', 'wall'];
  for (let i = 0; i < list.length; i++) {
    const iy = y + 44 + i * 46;
    const bx = x + w - 70, by = iy + 6;
    if (vx >= bx && vx <= bx + 56 && vy >= by && vy <= by + 26) {
      const r = list[i];
      if (r === 'campfire') { if (world.placeCampfire()) audio.place(); }
      else if (r === 'wall') { if (world.placeWall()) audio.place(); }
      else { if (world.craft(r)) audio.craft(); }
    }
  }
});

function startGame() {
  world.reset();
  accumulator = 0;
  screen = SCREEN_PLAY;
  status.textContent = 'Playing';
}

function endGame() {
  screen = SCREEN_OVER;
  if (world.state.day > best) { best = world.state.day; saveBest(best); }
  status.textContent = 'Game over';
}

function victory() {
  screen = SCREEN_VICTORY;
  if (world.state.day > best) { best = world.state.day; saveBest(best); }
}

function handleActions() {
  const actions = input.takeActions();
  if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_VICTORY)) startGame();
  else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; }
  else if ((actions & (ACTION_PAUSE | ACTION_CONFIRM)) && screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; }
}

function step() {
  if (screen === SCREEN_TITLE) {
    world.step(STEP, { moveX: 0, moveY: 0, attack: false, interact: false, craftToggle: false, placeCampfire: false, placeWall: false, eat: false }, false);
    // world.step expects input with getters? We pass plain object; world reads properties. But getters on input not here. world.step uses input.moveX etc. Plain object works.
    return;
  }
  // convert input to object expected by world
  const inp = {
    moveX: input.moveX,
    moveY: input.moveY,
    get attack() { return input.attack; },
    get interact() { return input.interact; },
    get craftToggle() { return input.craftToggle; },
    get placeCampfire() { return input.placeCampfire; },
    get placeWall() { return input.placeWall; },
    get eat() { return input.eat; },
  };
  // mouse aim: convert screen mouse to world facing
  const p = world.state.player;
  const cam = world.state.camera;
  const ratio = window.devicePixelRatio || 1;
  const canvasRect = canvas.getBoundingClientRect();
  // input.mouse are CSS pixels relative to canvas; scale
  const mx = input.mouse.x;
  const my = input.mouse.y;
  const viewScale = Math.min(canvas.width / 1280, canvas.height / 720);
  const worldX = (mx / viewScale) + cam.x - (canvas.width / viewScale - 1280) / 2; // rough
  // Actually renderer centers; approximate by using offset
  // We'll compute more accurately:
  const sx = canvas.width, sy = canvas.height;
  const scale = Math.min(sx / 1280, sy / 720);
  const offX = (sx - 1280 * scale) / 2;
  const offY = (sy - 720 * scale) / 2;
  const wmx = (mx * (window.devicePixelRatio||1) - offX) / scale + cam.x;
  const wmy = (my * (window.devicePixelRatio||1) - offY) / scale + cam.y;
  const dx = wmx - p.x, dy = wmy - p.y;
  const m = Math.hypot(dx, dy) || 1;
  p.facingX = dx / m;
  p.facingY = dy / m;

  const events = world.step(STEP, inp, false);
  if (events & EVENT_HIT) audio.hurt();
  if (events & EVENT_NIGHT) audio.night();
  if (events & EVENT_ATTACK) audio.attack();
  if (events & EVENT_OVER) endGame();
  if (events & EVENT_VICTORY) victory();
  // pickup sfx: detect? world doesn't event pickup; play on message? skip
}

function frame(now) {
  requestAnimationFrame(frame);
  accumulator += Math.min((now - last) / 1000, MAX_FRAME);
  last = now;
  handleActions();
  if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
    while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
      step();
      accumulator -= STEP;
    }
  } else {
    accumulator = 0;
  }
  renderer.draw(world.state, screen, best);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; }
});

status.textContent = 'Emberwatch. Press Space or click to start.';

// shot handling
function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() { requestAnimationFrame(frame); }
if (shot) runShot(shot);
else runGame();
