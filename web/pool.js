// Lives the next day, over and over, on a canvas.
import { CELL, COLS, HEIGHT, ROWS, TICKS_PER_DAY, WIDTH, beginDay, depthMap, stepTick, tideLevel } from './src/world.js';
import { drawCreature } from './draw.js';

const TICK_MS = 750;

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export function startPool(canvas, saved, { onClock, onPick }) {
  const ctx = canvas.getContext('2d');
  const depth = depthMap(saved.seed);
  const ground = document.createElement('canvas');
  ground.width = COLS;
  ground.height = ROWS;
  const groundCtx = ground.getContext('2d');

  let state;
  let tick;
  let before; // positions one tick ago, for smooth movement
  let selected = null;
  let elapsed = 0;
  let last = null;
  let paused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function restart() {
    state = structuredClone(saved);
    beginDay(state);
    tick = 0;
    before = new Map();
  }

  function advance() {
    if (tick >= TICKS_PER_DAY) return restart();
    before = new Map(state.creatures.map((c) => [c.id, [c.x, c.y]]));
    stepTick(state, tick, depth);
    tick++;
    onClock(state.day, tick, state.creatures.length);
  }

  function paintGround(tide) {
    const image = groundCtx.createImageData(COLS, ROWS);
    for (let i = 0; i < COLS * ROWS; i++) {
      let rgb = mix([72, 143, 150], [10, 48, 66], depth[i]);
      rgb = mix(rgb, [86, 150, 82], state.algae[i] * 0.6);
      if (depth[i] < tide) rgb = mix(rgb, [186, 164, 122], 0.75);
      image.data.set([...rgb, 255], i * 4);
    }
    groundCtx.putImageData(image, 0, 0);
  }

  function position(c, t) {
    const from = before.get(c.id);
    return from ? [from[0] + (c.x - from[0]) * t, from[1] + (c.y - from[1]) * t] : [c.x, c.y];
  }

  function paint(t, now) {
    const scale = canvas.width / WIDTH;
    paintGround(tideLevel(state.day, Math.min(tick, TICKS_PER_DAY - 1)));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(ground, 0, 0, COLS * CELL * scale, ROWS * CELL * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    ctx.fillStyle = 'rgb(214 190 160 / 0.55)';
    state.carrion.forEach((amount, i) => {
      if (amount < 3) return;
      ctx.beginPath();
      ctx.arc((i % COLS) * CELL + 2, Math.floor(i / COLS) * CELL + 2, Math.min(1.1, amount / 30), 0, Math.PI * 2);
      ctx.fill();
    });

    for (const c of state.creatures) {
      const [x, y] = position(c, t);
      drawCreature(ctx, c.g, x, y, c.dx, c.dy, paused ? 0 : now / 140 + c.id);
      if (c.id === selected) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 0.4;
        ctx.beginPath();
        ctx.arc(x, y, 3 + c.g.size * 1.6, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function frame(now) {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(canvas.clientWidth * ratio);
    if (canvas.width !== width) {
      canvas.width = width;
      canvas.height = Math.round((width * HEIGHT) / WIDTH);
    }
    if (!paused) {
      elapsed += last === null ? 0 : Math.min(now - last, TICK_MS);
      if (elapsed >= TICK_MS) {
        elapsed -= TICK_MS;
        advance();
      }
    }
    last = now;
    paint(paused ? 1 : elapsed / TICK_MS, now);
    requestAnimationFrame(frame);
  }

  canvas.addEventListener('click', (event) => {
    const box = canvas.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * WIDTH;
    const y = ((event.clientY - box.top) / box.height) * HEIGHT;
    let best = null;
    let bestD = 25;
    for (const c of state.creatures) {
      const d = (c.x - x) ** 2 + (c.y - y) ** 2;
      if (d < bestD) {
        best = c;
        bestD = d;
      }
    }
    selected = best?.id ?? null;
    onPick(best, state);
  });

  restart();
  onClock(state.day, 0, state.creatures.length);
  requestAnimationFrame(frame);

  return {
    get paused() {
      return paused;
    },
    toggle() {
      paused = !paused;
      return paused;
    },
  };
}
