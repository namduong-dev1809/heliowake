// Keyboard and mouse: maps the letterboxed canvas back to 1280x720 game space, picks worlds and
// dock buttons, and turns keys into captain's orders.

import { VIEW } from './config.js';
import { worldPos } from './solarPhysics.js';

export function toGame(canvas, ev) {
  const r = canvas.getBoundingClientRect();
  const scale = Math.min(r.width / VIEW.w, r.height / VIEW.h);
  const ox = (r.width - VIEW.w * scale) / 2, oy = (r.height - VIEW.h * scale) / 2;
  return { x: (ev.clientX - r.left - ox) / scale, y: (ev.clientY - r.top - oy) / scale };
}

export function pickWorld(s, p) {
  let best = null, bd = Infinity;
  for (const w of s.worlds) {
    if (w.hidden) continue;
    const q = worldPos(w, s.cycle);
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < w.radius + 16 && d < bd) { bd = d; best = w.id; }
  }
  return best;
}

export function pickButton(buttons, p) {
  return buttons.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) || null;
}

const KEYS = { j: 'jump', enter: 'jump', ' ': 'jump', s: 'scan', r: 'rove', b: 'beacon', k: 'skim', u: 'side', w: 'wait', tab: 'codex', f: 'field', l: 'chronicle', escape: 'back', n: 'new', 1: 'pick1', 2: 'pick2', 3: 'pick3' };

export function bindInput(canvas, handlers) {
  window.addEventListener('keydown', (ev) => {
    const k = ev.key.toLowerCase();
    if (k === 'tab') ev.preventDefault();
    if (k === ' ') ev.preventDefault();
    const act = KEYS[k];
    if (act) handlers.order(act);
  });
  canvas.addEventListener('mousemove', (ev) => handlers.move(toGame(canvas, ev)));
  canvas.addEventListener('mousedown', (ev) => handlers.click(toGame(canvas, ev), ev.button));
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
}
