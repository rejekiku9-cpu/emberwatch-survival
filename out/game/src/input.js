// Keyboard + mouse input.
export const ACTION_ATTACK = 1;
export const ACTION_INTERACT = 2;
export const ACTION_CRAFT = 4;
export const ACTION_PAUSE = 8;
export const ACTION_CONFIRM = 16;

const KEY = {
  up: new Set(['ArrowUp','KeyW']),
  down: new Set(['ArrowDown','KeyS']),
  left: new Set(['ArrowLeft','KeyA']),
  right: new Set(['ArrowRight','KeyD']),
};

export function createInput(target) {
  const keys = new Set();
  let mouse = { x: 0, y: 0, down: false };
  let actions = 0;
  let interact = false;
  let craftToggle = false;
  let placeCampfire = false;
  let placeWall = false;
  let eat = false;
  let craftRecipe = null;
  let attack = false;
  let pause = false;
  let confirm = false;

  window.addEventListener('keydown', (e) => {
    if (KEY.up.has(e.code) || KEY.down.has(e.code) || KEY.left.has(e.code) || KEY.right.has(e.code)) {
      keys.add(e.code); e.preventDefault(); return;
    }
    if (e.code === 'Space') { attack = true; e.preventDefault(); }
    else if (e.code === 'KeyE') { interact = true; e.preventDefault(); }
    else if (e.code === 'KeyC' || e.code === 'Tab') { craftToggle = true; e.preventDefault(); }
    else if (e.code === 'KeyF') { placeCampfire = true; e.preventDefault(); }
    else if (e.code === 'KeyQ') { placeWall = true; e.preventDefault(); }
    else if (e.code === 'KeyR') { eat = true; e.preventDefault(); }
    else if (e.code === 'KeyP' || e.code === 'Escape') { pause = true; e.preventDefault(); }
    else if (e.code === 'Enter') { confirm = true; e.preventDefault(); }
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });
  target.addEventListener('pointermove', (e) => {
    const rect = target.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
  });
  target.addEventListener('pointerdown', (e) => {
    mouse.down = true;
    attack = true;
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });
  window.addEventListener('blur', () => keys.clear());

  return {
    get mouse() { return mouse; },
    direction() {
      let x = 0, y = 0;
      if ([...KEY.left].some(k=>keys.has(k))) x -= 1;
      if ([...KEY.right].some(k=>keys.has(k))) x += 1;
      if ([...KEY.up].some(k=>keys.has(k))) y -= 1;
      if ([...KEY.down].some(k=>keys.has(k))) y += 1;
      return { x, y };
    },
    // world-space movement vector (pixels) for world.step
    get moveX() {
      let x = 0;
      if ([...KEY.left].some(k=>keys.has(k))) x -= 1;
      if ([...KEY.right].some(k=>keys.has(k))) x += 1;
      return x;
    },
    get moveY() {
      let y = 0;
      if ([...KEY.up].some(k=>keys.has(k))) y -= 1;
      if ([...KEY.down].some(k=>keys.has(k))) y += 1;
      return y;
    },
    get attack() {
      const a = attack; attack = false; return a;
    },
    get interact() {
      const v = interact; interact = false; return v;
    },
    get craftToggle() {
      const v = craftToggle; craftToggle = false; return v;
    },
    get placeCampfire() {
      const v = placeCampfire; placeCampfire = false; return v;
    },
    get placeWall() {
      const v = placeWall; placeWall = false; return v;
    },
    get eat() {
      const v = eat; eat = false; return v;
    },
    get pause() {
      const v = pause; pause = false; return v;
    },
    get confirm() {
      const v = confirm; confirm = false; return v;
    },
    set craftRecipe(r) { craftRecipe = r; },
    get craftRecipe() { const v = craftRecipe; craftRecipe = null; return v; },
    takeActions() {
      let a = 0;
      if (confirm) { a |= ACTION_CONFIRM; confirm = false; }
      if (pause) { a |= ACTION_PAUSE; pause = false; }
      return a;
    },
    // compat
    directionVec() { return this.direction(); },
  };
}