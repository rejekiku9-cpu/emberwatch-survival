// World rules and state: terrain, resources, enemies, structures, player, day/night, camera.
import { DAY, ENEMY, HUNGER_DRAIN_DAY, HUNGER_DRAIN_NIGHT, PALETTE, PLAYER, RECIPES, RESOURCE, STRUCTURE, VIEW, WIN_NIGHTS, WORLD } from './config.js';
import { createEnemy } from './entities.js';
import { spawnBurst } from './particles.js';

export const RES_TREE = 0;
export const RES_STONE = 1;
export const RES_BERRY = 2;

export const STRUCT_CAMPFIRE = 0;
export const STRUCT_WALL = 1;

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_OVER = 4;
export const EVENT_NIGHT = 8;
export const EVENT_ATTACK = 16;
export const EVENT_VICTORY = 32;

function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export function isLand(x, y) {
  const dx = x - WORLD.centerX, dy = y - WORLD.centerY;
  const d = Math.hypot(dx, dy);
  // noise based on angle
  const a = Math.atan2(dy, dx);
  const wobble = Math.sin(a * 5) * 24 + Math.cos(a * 3) * 18;
  return d < WORLD.radius + wobble;
}

export function createWorld(random) {
  const state = {
    player: null,
    resources: [],
    enemies: [],
    structures: [],
    particles: [],
    time: 0, // seconds within day
    day: 1,
    nightsSurvived: 0,
    gameOver: false,
    victory: false,
    craftingOpen: false,
    paused: false,
    shake: 0,
    message: '',
    messageTimer: 0,
    enemyTimer: 2,
    weather: { clouds: [], rain: false, rainTimer: 0 },
    camera: { x: WORLD.centerX - VIEW.width / 2, y: WORLD.centerY - VIEW.height / 2 },
  };

  // player
  state.player = {
    x: WORLD.centerX, y: WORLD.centerY,
    vx: 0, vy: 0,
    health: PLAYER.maxHealth, hunger: PLAYER.maxHunger,
    invulnerable: 0, attackCooldown: 0, attackFlash: 0,
    facingX: 1, facingY: 0,
    hasAxe: false, hasSpear: false, hasTorch: false,
    inventory: { wood: 2, stone: 1, berry: 1, meat: 0, cooked: 0 },
    slots: [],
  };

  function rebuildSlots() {
    const p = state.player;
    const items = [
      { id: 'wood', count: p.inventory.wood, color: '#8b5a2b', label: 'Wd' },
      { id: 'stone', count: p.inventory.stone, color: '#7a7a7a', label: 'St' },
      { id: 'berry', count: p.inventory.berry, color: '#c43a5a', label: 'Br' },
      { id: 'cooked', count: p.inventory.cooked, color: '#e8a040', label: 'Ck' },
      { id: 'meat', count: p.inventory.meat, color: '#a03030', label: 'Mt' },
    ];
    p.slots = items;
  }
  rebuildSlots();

  function addResource(type, x, y) {
    if (type === RES_TREE) state.resources.push({ type, x, y, hp: RESOURCE.tree.hp, maxHp: RESOURCE.tree.hp, radius: RESOURCE.tree.radius });
    else if (type === RES_STONE) state.resources.push({ type, x, y, hp: RESOURCE.stone.hp, maxHp: RESOURCE.stone.hp, radius: RESOURCE.stone.radius });
    else state.resources.push({ type, x, y, berries: RESOURCE.berry.berries, radius: RESOURCE.berry.radius });
  }

  function generate() {
    state.resources = [];
    state.enemies = [];
    state.structures = [];
    state.particles = [];
    // scatter resources
    for (let i = 0; i < 46; i++) {
      const a = random() * Math.PI * 2;
      const r = random() * (WORLD.radius - 60);
      const x = WORLD.centerX + Math.cos(a) * r;
      const y = WORLD.centerY + Math.sin(a) * r;
      if (!isLand(x, y)) continue;
      addResource(RES_TREE, x, y);
    }
    for (let i = 0; i < 34; i++) {
      const a = random() * Math.PI * 2;
      const r = random() * (WORLD.radius - 60);
      const x = WORLD.centerX + Math.cos(a) * r;
      const y = WORLD.centerY + Math.sin(a) * r;
      if (!isLand(x, y)) continue;
      addResource(RES_STONE, x, y);
    }
    for (let i = 0; i < 28; i++) {
      const a = random() * Math.PI * 2;
      const r = random() * (WORLD.radius - 60);
      const x = WORLD.centerX + Math.cos(a) * r;
      const y = WORLD.centerY + Math.sin(a) * r;
      if (!isLand(x, y)) continue;
      addResource(RES_BERRY, x, y);
    }
    // clouds
    state.weather.clouds = [];
    for (let i = 0; i < 8; i++) state.weather.clouds.push({ x: random() * WORLD.width, y: random() * WORLD.height * 0.5, w: 80 + random() * 120, speed: 10 + random() * 20 });
  }

  function reset() {
    state.player.x = WORLD.centerX; state.player.y = WORLD.centerY;
    state.player.vx = 0; state.player.vy = 0;
    state.player.health = PLAYER.maxHealth; state.player.hunger = PLAYER.maxHunger;
    state.player.invulnerable = 0; state.player.attackCooldown = 0; state.player.attackFlash = 0;
    state.player.hasAxe = false; state.player.hasSpear = false; state.player.hasTorch = false;
    state.player.inventory = { wood: 2, stone: 1, berry: 1, meat: 0, cooked: 0 };
    rebuildSlots();
    state.time = 0.1 * DAY.length; // daytime
    state.day = 1;
    state.nightsSurvived = 0;
    state.gameOver = false;
    state.victory = false;
    state.craftingOpen = false;
    state.shake = 0;
    state.message = ''; state.messageTimer = 0;
    state.enemyTimer = 2;
    state.camera.x = state.player.x - VIEW.width / 2;
    state.camera.y = state.player.y - VIEW.height / 2;
    generate();
  }

  function timeOfDay() { return state.time / DAY.length; }
  function isNight() { const t = timeOfDay(); return t >= DAY.duskEnd && t < DAY.nightEnd; }
  function isDay() { return !isNight(); }

  function setMessage(msg) { state.message = msg; state.messageTimer = 3; }

  function addItem(id, n) {
    state.player.inventory[id] = (state.player.inventory[id] || 0) + n;
    rebuildSlots();
  }

  function removeItem(id, n) {
    state.player.inventory[id] = Math.max(0, (state.player.inventory[id] || 0) - n);
    rebuildSlots();
  }

  function hasItems(cost) {
    for (const k in cost) if ((state.player.inventory[k] || 0) < cost[k]) return false;
    return true;
  }

  function craft(recipe) {
    if (!hasItems(RECIPES[recipe].cost)) return false;
    for (const k in RECIPES[recipe].cost) removeItem(k, RECIPES[recipe].cost[k]);
    if (recipe === 'axe') state.player.hasAxe = true;
    if (recipe === 'spear') state.player.hasSpear = true;
    if (recipe === 'torch') state.player.hasTorch = true;
    if (recipe === 'cooked') addItem('cooked', 1);
    setMessage('Crafted ' + RECIPES[recipe].label);
    return true;
  }

  function placeCampfire() {
    const p = state.player;
    const cost = STRUCTURE.campfire.cost;
    if (!hasItems(cost)) { setMessage('Need wood+stone'); return false; }
    for (const k in cost) removeItem(k, cost[k]);
    state.structures.push({ type: STRUCT_CAMPFIRE, x: p.x, y: p.y, fuel: STRUCTURE.campfire.fuelMax, radius: STRUCTURE.campfire.radius });
    setMessage('Campfire placed');
    return true;
  }

  function placeWall() {
    const p = state.player;
    const cost = STRUCTURE.wall.cost;
    if (!hasItems(cost)) { setMessage('Need wood'); return false; }
    for (const k in cost) removeItem(k, cost[k]);
    state.structures.push({ type: STRUCT_WALL, x: p.x - STRUCTURE.wall.width / 2, y: p.y - STRUCTURE.wall.height / 2, w: STRUCTURE.wall.width, h: STRUCTURE.wall.height, hp: STRUCTURE.wall.hp });
    setMessage('Wall placed');
    return true;
  }

  function nearestCampfire(x, y) {
    let best = null, bd = Infinity;
    for (const s of state.structures) {
      if (s.type !== STRUCT_CAMPFIRE) continue;
      const d = dist(x, y, s.x, s.y);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  function inFireLight(x, y) {
    for (const s of state.structures) {
      if (s.type !== STRUCT_CAMPFIRE) continue;
      if (s.fuel <= 0) continue;
      if (dist(x, y, s.x, s.y) < STRUCTURE.campfire.lightRadius) return true;
    }
    return false;
  }

  function spawnEnemy() {
    if (state.enemies.length >= ENEMY.maxCount) return;
    // spawn at edge of island toward a random angle
    const a = random() * Math.PI * 2;
    const x = WORLD.centerX + Math.cos(a) * (WORLD.radius + 20);
    const y = WORLD.centerY + Math.sin(a) * (WORLD.radius + 20);
    if (!isLand(x, y)) {
      // try inward
    }
    state.enemies.push(createEnemy(x, y, random));
  }

  function gatherResource(res, p) {
    if (res.type === RES_BERRY) {
      if (res.berries > 0) {
        res.berries -= 1;
        addItem('berry', 1);
        state.shake = 0.1;
        spawnBurst(state.particles, res.x, res.y, PALETTE.berry, 6, 80);
        setMessage('+1 berry');
        if (res.berries <= 0) {
          // remove bush
          const idx = state.resources.indexOf(res);
          if (idx >= 0) state.resources.splice(idx, 1);
        }
      }
      return;
    }
    const dmg = p.hasAxe ? 2 : 1;
    res.hp -= dmg;
    spawnBurst(state.particles, res.x, res.y, res.type === RES_TREE ? PALETTE.treeLight : PALETTE.stone, 4, 60);
    if (res.hp <= 0) {
      if (res.type === RES_TREE) addItem('wood', RESOURCE.tree.wood + (p.hasAxe ? 1 : 0));
      else addItem('stone', RESOURCE.stone.stone);
      const idx = state.resources.indexOf(res);
      if (idx >= 0) state.resources.splice(idx, 1);
      spawnBurst(state.particles, res.x, res.y, '#fff', 10, 120);
      setMessage(res.type === RES_TREE ? '+wood' : '+stone');
    }
  }

  function step(dt, input) {
    if (state.gameOver || state.victory) return 0;
    let events = 0;
    const p = state.player;

    // time
    state.time += dt;
    if (state.time >= DAY.length) {
      state.time -= DAY.length;
      state.day += 1;
      state.nightsSurvived += 1;
      if (state.nightsSurvived >= WIN_NIGHTS) { state.victory = true; }
      setMessage('Day ' + state.day);
    }
    if (state.messageTimer > 0) state.messageTimer -= dt;

    // night sting event
    const wasNight = state._wasNight;
    const nowNight = isNight();
    if (nowNight && !wasNight) { events |= EVENT_NIGHT; }
    state._wasNight = nowNight;

    // hunger
    const drain = isNight() ? HUNGER_DRAIN_NIGHT : HUNGER_DRAIN_DAY;
    p.hunger = Math.max(0, p.hunger - drain * dt);
    if (p.hunger <= 0) {
      p.health = Math.max(0, p.health - 6 * dt);
      if (p.health <= 0) { state.gameOver = true; events |= EVENT_OVER; }
    }
    // regen near fire
    if (inFireLight(p.x, p.y)) {
      p.health = Math.min(PLAYER.maxHealth, p.health + HEALTH_REGEN_FIRE * dt);
    }

    // movement
    let mx = (input && input.moveX) || 0;
    let my = (input && input.moveY) || 0;
    const mag = Math.hypot(mx, my);
    if (mag > 1) { mx /= mag; my /= mag; }
    p.vx = mx * PLAYER.speed;
    p.vy = my * PLAYER.speed;
    if (mag > 0) { p.facingX = mx; p.facingY = my; }

    let nx = p.x + p.vx * dt;
    let ny = p.y + p.vy * dt;
    // land clamp
    if (!isLand(nx, ny)) {
      // push back
      nx = p.x; ny = p.y;
    }
    // walls collision (simple: cannot pass through wall rects)
    for (const s of state.structures) {
      if (s.type !== STRUCT_WALL) continue;
      if (nx + PLAYER.radius > s.x && nx - PLAYER.radius < s.x + s.w && ny + PLAYER.radius > s.y && ny - PLAYER.radius < s.y + s.h) {
        nx = p.x; ny = p.y;
      }
    }
    p.x = nx; p.y = ny;

    // attack cooldown
    if (p.attackCooldown > 0) p.attackCooldown -= dt;
    if (p.attackFlash > 0) p.attackFlash -= dt;
    if (p.invulnerable > 0) p.invulnerable -= dt;

    // interact/gather
    if (input && input.interact && !input._interactConsumed) {
      input._interactConsumed = true;
      // gather nearby resource
      let gathered = false;
      for (const res of state.resources) {
        if (dist(p.x, p.y, res.x, res.y) < PLAYER.gatherRange + res.radius) {
          gatherResource(res, p);
          gathered = true;
          break;
        }
      }
      // pickup? auto anyway
      // place? handled separately
    }
    if (input && !input.interact) input._interactConsumed = false;

    // attack
    if (input && input.attack && p.attackCooldown <= 0) {
      p.attackCooldown = PLAYER.attackCooldown;
      p.attackFlash = 0.15;
      events |= EVENT_ATTACK;
      // determine target resource or enemy in facing direction
      const ax = p.x + p.facingX * PLAYER.attackRange;
      const ay = p.y + p.facingY * PLAYER.attackRange;
      // resource
      for (const res of [...state.resources]) {
        if (dist(ax, ay, res.x, res.y) < res.radius + 20) {
          gatherResource(res, p);
          break;
        }
      }
      // enemy
      for (const e of state.enemies) {
        if (dist(ax, ay, e.x, e.y) < ENEMY.radius + 24) {
          const dmg = p.hasSpear ? 2 : 1;
          e.health -= dmg;
          e.flash = 0.15;
          spawnBurst(state.particles, e.x, e.y, PALETTE.enemyLight, 5, 90);
          if (e.health <= 0) {
            const idx = state.enemies.indexOf(e);
            if (idx >= 0) state.enemies.splice(idx, 1);
            addItem('meat', 1);
            setMessage('+meat');
          }
          break;
        }
      }
    }

    // crafting toggle
    if (input && input.craftToggle && !input._craftConsumed) {
      input._craftConsumed = true;
      state.craftingOpen = !state.craftingOpen;
    }
    if (input && !input.craftToggle) input._craftConsumed = false;

    // place campfire
    if (input && input.placeCampfire && !input._placeCConsumed) {
      input._placeCConsumed = true;
      if (placeCampfire()) { /* */ }
    }
    if (input && !input.placeCampfire) input._placeCConsumed = false;

    // place wall
    if (input && input.placeWall && !input._placeWConsumed) {
      input._placeWConsumed = true;
      placeWall();
    }
    if (input && !input.placeWall) input._placeWConsumed = false;

    // eat
    if (input && input.eat && !input._eatConsumed) {
      input._eatConsumed = true;
      if (state.player.inventory.cooked > 0) { removeItem('cooked', 1); p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 50); setMessage('Ate cooked'); }
      else if (state.player.inventory.berry > 0) { removeItem('berry', 1); p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 25); setMessage('Ate berry'); }
      else if (state.player.inventory.meat > 0) { removeItem('meat', 1); p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 35); setMessage('Ate meat'); }
    }
    if (input && !input.eat) input._eatConsumed = false;

    // recipe craft via input.craftRecipe
    if (input && input.craftRecipe) {
      const r = input.craftRecipe;
      input.craftRecipe = null;
      if (craft(r)) { /* */ }
    }

    // enemies (night)
    if (isNight()) {
      state.enemyTimer -= dt;
      if (state.enemyTimer <= 0) {
        state.enemyTimer = ENEMY.spawnInterval;
        spawnEnemy();
      }
    }
    // update enemies
    for (const e of state.enemies) {
      // avoid fire: if in fire light, flee
      let tx = p.x, ty = p.y;
      // if near fire, don't approach? shadows avoid fire radius
      if (inFireLight(e.x, e.y)) {
        // move away from nearest fire
        const cf = nearestCampfire(e.x, e.y);
        if (cf) { tx = e.x + (e.x - cf.x); ty = e.y + (e.y - cf.y); }
      }
      const d = dist(e.x, e.y, p.x, p.y);
      if (d > 0) {
        let dx = p.x - e.x, dy = p.y - e.y;
        // avoid walls? simple
        // if in fire radius of any campfire, steer away
        for (const s of state.structures) {
          if (s.type !== STRUCT_CAMPFIRE || s.fuel <= 0) continue;
          const fd = dist(e.x, e.y, s.x, s.y);
          if (fd < STRUCTURE.campfire.lightRadius) {
            dx += (e.x - s.x) * 2;
            dy += (e.y - s.y) * 2;
          }
        }
        const m = Math.hypot(dx, dy) || 1;
        e.x += (dx / m) * e.speed * dt;
        e.y += (dy / m) * e.speed * dt;
      }
      if (e.flash > 0) e.flash -= dt;
      // contact damage
      if (dist(e.x, e.y, p.x, p.y) < PLAYER.radius + ENEMY.radius) {
        if (p.invulnerable <= 0) {
          p.health = Math.max(0, p.health - ENEMY.damage * dt * 2);
          p.invulnerable = 0.0; // continuous contact; use cooldown
          // apply hit once per second
        }
      }
    }
    // contact damage cooldown handled separately
    if (p._hitCooldown === undefined) p._hitCooldown = 0;
    p._hitCooldown -= dt;
    for (const e of state.enemies) {
      if (dist(e.x, e.y, p.x, p.y) < PLAYER.radius + ENEMY.radius) {
        if (p._hitCooldown <= 0) {
          p.health -= ENEMY.damage;
          p.invulnerable = PLAYER.invulnerable;
          p._hitCooldown = 1.0;
          events |= EVENT_HIT;
          state.shake = 0.3;
          spawnBurst(state.particles, p.x, p.y, PALETTE.uiDanger, 8, 100);
          if (p.health <= 0) { state.gameOver = true; events |= EVENT_OVER; }
        }
      }
    }

    // campfire fuel
    for (const s of state.structures) {
      if (s.type !== STRUCT_CAMPFIRE) continue;
      if (s.fuel > 0) s.fuel -= STRUCTURE.campfire.fuelDrain * dt;
    }

    // walls hp? enemies damage walls if contact
    for (const e of state.enemies) {
      for (const s of state.structures) {
        if (s.type !== STRUCT_WALL) continue;
        if (e.x > s.x && e.x < s.x + s.w && e.y > s.y && e.y < s.y + s.h) {
          s.hp -= 5 * dt;
          if (s.hp <= 0) {
            const idx = state.structures.indexOf(s);
            if (idx >= 0) state.structures.splice(idx, 1);
          }
        }
      }
    }

    // particles update
    // (particles module update called by main? we'll update here)
    // inline update
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pp = state.particles[i];
      pp.x += pp.vx * dt;
      pp.y += pp.vy * dt;
      pp.vy += 60 * dt;
      pp.life -= dt;
      if (pp.life <= 0) state.particles.splice(i, 1);
    }

    // camera follows with lead
    const leadX = p.vx * 0.15;
    const leadY = p.vy * 0.15;
    const targetX = p.x - VIEW.width / 2 + leadX;
    const targetY = p.y - VIEW.height / 2 + leadY;
    state.camera.x += (targetX - state.camera.x) * Math.min(1, dt * 6);
    state.camera.y += (targetY - state.camera.y) * Math.min(1, dt * 6);
    state.camera.x = Math.max(0, Math.min(WORLD.width - VIEW.width, state.camera.x));
    state.camera.y = Math.max(0, Math.min(WORLD.height - VIEW.height, state.camera.y));

    // shake decay
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);

    // weather update
    for (const c of state.weather.clouds) {
      c.x += c.speed * dt;
      if (c.x > WORLD.width + 100) c.x = -100;
    }
    state.weather.rainTimer -= dt;
    if (state.weather.rainTimer <= 0) {
      state.weather.rain = !state.weather.rain;
      state.weather.rainTimer = 20 + random() * 30;
    }

    // auto pickup dropped? items are inventory already on gather; no drops.

    rebuildSlots();
    return events;
  }

  reset();
  return { state, reset, step, isLand, isNight, isDay, timeOfDay, setMessage, craft, placeCampfire, placeWall, hasItems, addItem, removeItem, rebuildSlots };
}