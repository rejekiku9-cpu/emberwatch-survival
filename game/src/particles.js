// Particle helpers: spawn bursts, update, draw.
export function spawnBurst(list, x, y, color, count, speed) {
  speed = speed || 120;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = Math.random() * speed;
    list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.4, maxLife: 0.9, color, size: 2 + Math.random() * 2 });
  }
}
export function spawnPop(list, x, y, text, color) {
  list.push({ x, y, vx: 0, vy: -40, life: 0.9, maxLife: 0.9, color, size: 0, text });
}
export function updateParticles(list, dt) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 60 * dt;
    p.life -= dt;
    if (p.life <= 0) list.splice(i, 1);
  }
}
export function drawParticles(ctx, list, camera) {
  for (const p of list) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = a;
    if (p.text) {
      ctx.fillStyle = p.color;
      ctx.font = 'bold 14px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(p.text, p.x - camera.x, p.y - camera.y);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - camera.x, p.y - camera.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}