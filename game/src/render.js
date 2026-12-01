// Rendering: world, entities, overlays, HUD, crafting menu.
import { DAY, FONT, INVENTORY_SLOTS, PALETTE, PLAYER, VIEW, WORLD } from './config.js';
import { isNight as isNightPhase, lightLevel } from './daynight.js';
import { STRUCT_CAMPFIRE, STRUCT_WALL } from './world.js';
import { drawParticles } from './particles.js';
import { drawHUD } from './hud.js';
import { STRUCTURE } from './config.js';
import { RES_TREE, RES_STONE, RES_BERRY } from './world.js';

const SCREEN_TITLE = 'title';
const SCREEN_PLAY = 'play';
const SCREEN_PAUSED = 'paused';
const SCREEN_OVER = 'over';
const SCREEN_VICTORY = 'victory';

export { SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER, SCREEN_VICTORY };

function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const w = Math.round(window.innerWidth * ratio);
    const h = Math.round(window.innerHeight * ratio);
    canvas.width = w; canvas.height = h;
    view.scale = Math.min(w / VIEW.width, h / VIEW.height);
    view.x = (w - VIEW.width * view.scale) / 2;
    view.y = (h - VIEW.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(str, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    ctx.font = fonts.get(size);
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = baseline || 'top';
    ctx.fillText(str, x, y);
  }

  function drawTerrain(state) {
    const cam = state.camera;
    // water
    ctx.fillStyle = PALETTE.water;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // island grass: draw circle approximated
    ctx.fillStyle = PALETTE.grass;
    ctx.beginPath();
    ctx.arc(WORLD.centerX - cam.x, WORLD.centerY - cam.y, WORLD.radius, 0, Math.PI * 2);
    ctx.fill();
    // edge highlight (animated water edge) - draw shoreline
    const t = performance.now() / 1000;
    ctx.strokeStyle = PALETTE.waterLight;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 2; a += 0.05) {
      const r = WORLD.radius + Math.sin(a * 8 + t * 2) * 4;
      const x = WORLD.centerX + Math.cos(a) * r - cam.x;
      const y = WORLD.centerY + Math.sin(a) * r - cam.y;
      if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // foam edge
    ctx.strokeStyle = 'rgba(235,248,255,0.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 2; a += 0.05) {
      const r = WORLD.radius + 3 + Math.sin(a * 10 + t * 3) * 3;
      const x = WORLD.centerX + Math.cos(a) * r - cam.x;
      const y = WORLD.centerY + Math.sin(a) * r - cam.y;
      if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // darker grass patches
    ctx.fillStyle = PALETTE.grassDark;
    for (let i = 0; i < 12; i++) {
      const a = i * 1.3;
      const r = 100 + i * 40;
      ctx.beginPath();
      ctx.arc(WORLD.centerX + Math.cos(a) * r - cam.x, WORLD.centerY + Math.sin(a) * r - cam.y, 40 + (i % 3) * 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawResources(state) {
    const cam = state.camera;
    for (const r of state.resources) {
      const sx = r.x - cam.x, sy = r.y - cam.y;
      if (r.type === RES_TREE) {
        // trunk
        ctx.fillStyle = '#5a3a1a';
        ctx.fillRect(sx - 4, sy - 2, 8, r.radius + 6);
        // canopy shadow
        ctx.fillStyle = PALETTE.grassDark;
        ctx.beginPath(); ctx.arc(sx + 2, sy - 4, r.radius + 2, 0, Math.PI * 2); ctx.fill();
        // canopy
        ctx.fillStyle = PALETTE.tree;
        ctx.beginPath(); ctx.arc(sx, sy - 6, r.radius, 0, Math.PI * 2); ctx.fill();
        // highlight
        ctx.fillStyle = PALETTE.treeLight;
        ctx.beginPath(); ctx.arc(sx - 5, sy - 10, r.radius * 0.5, 0, Math.PI * 2); ctx.fill();
      } else if (r.type === RES_STONE) {
        // faceted rock
        ctx.fillStyle = PALETTE.stone;
        ctx.beginPath();
        ctx.moveTo(sx - r.radius, sy + r.radius * 0.3);
        ctx.lineTo(sx - r.radius * 0.4, sy - r.radius);
        ctx.lineTo(sx + r.radius * 0.5, sy - r.radius * 0.7);
        ctx.lineTo(sx + r.radius, sy + r.radius * 0.2);
        ctx.lineTo(sx + r.radius * 0.2, sy + r.radius);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#9a9a9a';
        ctx.beginPath();
        ctx.moveTo(sx - r.radius * 0.4, sy - r.radius);
        ctx.lineTo(sx + r.radius * 0.5, sy - r.radius * 0.7);
        ctx.lineTo(sx + r.radius * 0.1, sy);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#555';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        // bush cluster distinct from grass
        ctx.fillStyle = '#2f5a2a';
        ctx.beginPath(); ctx.arc(sx, sy, r.radius + 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = PALETTE.treeLight;
        ctx.beginPath(); ctx.arc(sx - 4, sy - 3, r.radius * 0.7, 0, Math.PI * 2); ctx.fill();
        // berries
        ctx.fillStyle = PALETTE.berry;
        for (let i = 0; i < (r.berries || 3); i++) {
          const a = i * 2.1;
          ctx.beginPath();
          ctx.arc(sx + Math.cos(a) * 5, sy + Math.sin(a) * 5, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#ff5577';
        for (let i = 0; i < (r.berries || 3); i++) {
          const a = i * 2.1 + 0.5;
          ctx.beginPath();
          ctx.arc(sx + Math.cos(a) * 3, sy + Math.sin(a) * 3, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawStructures(state) {
    const cam = state.camera;
    for (const s of state.structures) {
      const sx = s.x - cam.x, sy = s.y - cam.y;
      if (s.type === STRUCT_CAMPFIRE) {
        // stone ring
        ctx.fillStyle = '#6a6a6a';
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4;
          ctx.beginPath(); ctx.arc(sx + Math.cos(a) * 16, sy + Math.sin(a) * 16, 4, 0, Math.PI * 2); ctx.fill();
        }
        // base
        ctx.fillStyle = '#5a3a1a';
        ctx.beginPath(); ctx.arc(sx, sy, 12, 0, Math.PI * 2); ctx.fill();
        // fire
        const t = performance.now() / 1000;
        const h = 14 + Math.sin(t * 8) * 4;
        ctx.fillStyle = PALETTE.fire;
        ctx.beginPath();
        ctx.moveTo(sx, sy - h);
        ctx.quadraticCurveTo(sx + 8, sy - 4, sx + 4, sy);
        ctx.quadraticCurveTo(sx, sy + 2, sx - 4, sy);
        ctx.quadraticCurveTo(sx - 8, sy - 4, sx, sy - h);
        ctx.fill();
        ctx.fillStyle = '#ffcc44';
        ctx.beginPath();
        ctx.arc(sx, sy - 6, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = PALETTE.wall;
        ctx.fillRect(sx, sy, s.w, s.h);
        ctx.strokeStyle = '#5a3a1a';
        ctx.strokeRect(sx, sy, s.w, s.h);
        // hp bar
        ctx.fillStyle = '#333';
        ctx.fillRect(sx, sy - 6, s.w, 4);
        ctx.fillStyle = PALETTE.uiAccent;
        ctx.fillRect(sx, sy - 6, s.w * (s.hp / STRUCTURE.wall.hp), 4);
      }
    }
  }

  function drawEnemies(state) {
    const cam = state.camera;
    for (const e of state.enemies) {
      const sx = e.x - cam.x, sy = e.y - cam.y;
      const flash = e.flash > 0;
      // legs
      ctx.fillStyle = flash ? '#fff' : '#3a1f5a';
      for (let i = 0; i < 4; i++) {
        const lx = sx - 8 + i * 5;
        ctx.fillRect(lx, sy + 6, 3, 10);
      }
      // body
      ctx.fillStyle = flash ? '#fff' : PALETTE.enemy;
      ctx.beginPath(); ctx.ellipse(sx, sy, 16, 11, 0, 0, Math.PI * 2); ctx.fill();
      // head
      ctx.fillStyle = flash ? '#fff' : '#4a2a70';
      ctx.beginPath(); ctx.arc(sx + 10, sy - 6, 8, 0, Math.PI * 2); ctx.fill();
      // red eyes
      ctx.fillStyle = '#ff3333';
      ctx.beginPath(); ctx.arc(sx + 13, sy - 8, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(sx + 13, sy - 3, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111';
      ctx.beginPath(); ctx.arc(sx + 14, sy - 8, 1, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(sx + 14, sy - 3, 1, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawPlayer(state) {
    const cam = state.camera;
    const p = state.player;
    const sx = p.x - cam.x, sy = p.y - cam.y;
    if (p.invulnerable > 0 && Math.floor(p.invulnerable * 10) % 2 === 0) return;
    // body
    ctx.fillStyle = '#7a5a3a';
    ctx.beginPath(); ctx.ellipse(sx, sy + 2, 10, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.player;
    ctx.beginPath(); ctx.ellipse(sx, sy, 9, 11, 0, 0, Math.PI * 2); ctx.fill();
    // head
    ctx.fillStyle = '#e8c090';
    ctx.beginPath(); ctx.arc(sx, sy - 12, 7, 0, Math.PI * 2); ctx.fill();
    // eyes
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(sx + p.facingX * 3 - 2, sy - 13, 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + p.facingX * 3 + 2, sy - 13, 1.2, 0, Math.PI * 2); ctx.fill();
    // facing indicator
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + p.facingX * 18, sy + p.facingY * 18);
    ctx.stroke();
    // tool
    if (p.hasAxe || p.hasSpear) {
      ctx.strokeStyle = p.hasSpear ? '#ccc' : '#8b5a2b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + p.facingX * 26, sy + p.facingY * 26);
      ctx.stroke();
    }
    if (p.attackFlash > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, PLAYER.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawOverlays(state) {
    const ll = lightLevel({ state });
    // night darkness overlay
    if (ll < 1) {
      ctx.fillStyle = `rgba(5,8,20,${(1 - ll) * 0.75})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    // fire glow
    for (const s of state.structures) {
      if (s.type !== STRUCT_CAMPFIRE || s.fuel <= 0) continue;
      const sx = s.x - state.camera.x, sy = s.y - state.camera.y;
      const grd = ctx.createRadialGradient(sx, sy, 0, sx, sy, STRUCTURE.campfire.lightRadius);
      grd.addColorStop(0, 'rgba(255,170,80,0.6)');
      grd.addColorStop(0.3, 'rgba(255,140,60,0.35)');
      grd.addColorStop(1, 'rgba(255,140,60,0)');
      ctx.fillStyle = grd;
      ctx.fillRect(sx - STRUCTURE.campfire.lightRadius, sy - STRUCTURE.campfire.lightRadius, STRUCTURE.campfire.lightRadius * 2, STRUCTURE.campfire.lightRadius * 2);
    }
    // torch glow if hasTorch
    if (state.player.hasTorch) {
      const p = state.player;
      const sx = p.x - state.camera.x, sy = p.y - state.camera.y;
      const grd = ctx.createRadialGradient(sx, sy, 0, sx, sy, 120);
      grd.addColorStop(0, 'rgba(255,200,100,0.25)');
      grd.addColorStop(1, 'rgba(255,200,100,0)');
      ctx.fillStyle = grd;
      ctx.fillRect(sx - 120, sy - 120, 240, 240);
    }
    // vignette
    const vg = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.width * 0.3, VIEW.width / 2, VIEW.height / 2, VIEW.width * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // weather clouds
    for (const c of state.weather.clouds) {
      const sx = c.x - state.camera.x, sy = c.y - state.camera.y;
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, c.w / 2, c.w / 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // rain
    if (state.weather.rain) {
      ctx.strokeStyle = 'rgba(180,200,255,0.3)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 60; i++) {
        const rx = (i * 37 + performance.now() * 0.3) % VIEW.width;
        const ry = (i * 53 + performance.now() * 0.8) % VIEW.height;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 2, ry + 8);
      }
      ctx.stroke();
    }
    // shake
    if (state.shake > 0) {
      const mag = state.shake * 8;
      ctx.setTransform(view.scale, 0, 0, view.scale, view.x + (Math.random() - 0.5) * mag, view.y + (Math.random() - 0.5) * mag);
    }
  }


  function drawPanel(title, lines) {
    const w = 520, h = 120 + lines.length * 26;
    const x = (VIEW.width - w) / 2, y = (VIEW.height - h) / 2;
    ctx.fillStyle = PALETTE.uiBg;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.uiAccent;
    ctx.stroke();
    text(title, VIEW.width / 2, y + 36, 32, PALETTE.uiText, 'center');
    for (let i = 0; i < lines.length; i++) {
      text(lines[i], VIEW.width / 2, y + 74 + i * 26, 15, PALETTE.uiMuted, 'center');
    }
  }

  function draw(state, screen, best) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.water;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    if (state.shake > 0) {
      ctx.save();
      ctx.translate((Math.random() - 0.5) * state.shake * 10, (Math.random() - 0.5) * state.shake * 10);
    }

    drawTerrain(state);
    drawResources(state);
    drawStructures(state);
    drawEnemies(state);
    drawPlayer(state);
    drawParticles(ctx, state.particles, state.camera);
    drawOverlays(state);

    if (state.shake > 0) ctx.restore();

    if (screen === SCREEN_TITLE) {
      drawHUD(ctx, state, screen);
      drawPanel('Emberwatch', ['A lone wanderer keeps the campfire alive.', 'WASD move, mouse aim, click/Space attack.', 'E gather, C crafting, F campfire, Q wall, R eat.', 'Survive ' + (7) + ' nights.']);
      return;
    }
    if (screen === SCREEN_PAUSED) {
      drawHUD(ctx, state, screen);
      drawPanel('Paused', ['The night will wait.']);
      return;
    }
    if (screen === SCREEN_OVER) {
      drawHUD(ctx, state, screen);
      drawPanel('Fallen', ['Health or hunger gave out.', 'Press Space or click to try again.']);
      return;
    }
    if (screen === SCREEN_VICTORY) {
      drawHUD(ctx, state, screen);
      drawPanel('Dawn of the Eighth Day', ['You survived the nights.', 'Press Space or click.']);
      return;
    }
    drawHUD(ctx, state, screen);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, resize, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER, SCREEN_VICTORY };
}
