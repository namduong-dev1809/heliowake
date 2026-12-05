// The physical rules of the sector: orbits, eclipse umbra cones, solar wind on a route,
// slingshot curves around giants, and the flare schedule.

import { RULES, STAR } from './config.js';
import { orbitPos } from './sectorGen.js';
import { makeRng } from './random.js';

export function worldPos(w, cycle) {
  return orbitPos(w, cycle);
}

export function sunDir(p) {
  const dx = p.x - STAR.x, dy = p.y - STAR.y;
  const d = Math.hypot(dx, dy) || 1;
  return { x: dx / d, y: dy / d };
}

export function coneLength(w) {
  return w.radius * (w.kind === 'giant' ? 7.5 : 6.5);
}

// The umbra cone of a world: apex far from the star, base on the night limb.
export function umbraCone(w, cycle) {
  const c = worldPos(w, cycle);
  const d = sunDir(c);
  const len = coneLength(w);
  const n = { x: -d.y, y: d.x };
  return {
    c, d, len,
    a: { x: c.x + n.x * w.radius, y: c.y + n.y * w.radius },
    b: { x: c.x - n.x * w.radius, y: c.y - n.y * w.radius },
    apex: { x: c.x + d.x * len, y: c.y + d.y * len },
  };
}

// Which world's shadow (if any) covers point p at this cycle.
export function umbraOwner(p, worlds, cycle) {
  for (const w of worlds) {
    if (w.hidden) continue;
    const c = worldPos(w, cycle);
    const d = sunDir(c);
    const vx = p.x - c.x, vy = p.y - c.y;
    const along = vx * d.x + vy * d.y;
    const len = coneLength(w);
    if (along <= 0 || along >= len) continue;
    const perp = Math.abs(vx * d.y - vy * d.x);
    if (perp < w.radius * (1 - along / len)) return w;
  }
  return null;
}

export const inUmbra = (p, worlds, cycle) => umbraOwner(p, worlds, cycle) !== null;

// Where the ship rides at a world: sunward of it, or tucked into its shadow.
export function anchorPos(w, side, cycle) {
  const c = worldPos(w, cycle);
  const d = sunDir(c);
  // clear of the hero-scale schooner's hull: 26px behind the night limb, 40px sunward of the day limb
  const off = side === 'umbra' ? w.radius + 26 : -(w.radius + 40);
  return { x: c.x + d.x * off, y: c.y + d.y * off };
}

function bezier(a, k, b, t) {
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * k.x + t * t * b.x, y: u * u * a.y + 2 * u * t * k.y + t * t * b.y };
}

// A route from one anchor to a world, bent through the gravity ring of a giant it passes.
export function planRoute(state, toId) {
  const { worlds, cycle, ship } = state;
  const from = state.shipPos();
  const target = worlds[toId];
  const to = anchorPos(target, ship.side, cycle);
  let ctrl = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  let sling = null;
  let best = Infinity;
  for (const g of worlds) {
    if (g.kind !== 'giant' || g.id === toId || g.id === ship.at) continue;
    const gp = worldPos(g, cycle);
    const sx = to.x - from.x, sy = to.y - from.y;
    const L2 = sx * sx + sy * sy || 1;
    const t = ((gp.x - from.x) * sx + (gp.y - from.y) * sy) / L2;
    if (t < 0.12 || t > 0.88) continue;
    const qx = from.x + sx * t, qy = from.y + sy * t;
    const dist = Math.hypot(gp.x - qx, gp.y - qy);
    if (dist < g.gravR + 46 && dist < best) {
      best = dist;
      let nx = qx - gp.x, ny = qy - gp.y;
      const nl = Math.hypot(nx, ny);
      if (nl < 1) { nx = -sy; ny = sx; } else { nx /= nl; ny /= nl; }
      const nl2 = Math.hypot(nx, ny);
      nx /= nl2; ny /= nl2;
      const mid = { x: gp.x + nx * g.gravR, y: gp.y + ny * g.gravR };
      ctrl = { x: 2 * mid.x - (from.x + to.x) / 2, y: 2 * mid.y - (from.y + to.y) / 2 };
      sling = g;
    }
  }
  const pts = [];
  const N = 32;
  for (let i = 0; i <= N; i++) pts.push(bezier(from, ctrl, to, i / N));
  let len = 0, raw = 0, sunlitLen = 0;
  const tailwind = state.has('wide_sails') ? 0.4 : RULES.tailwind;
  const headwind = state.has('tacking_vanes') ? 1.0 : RULES.headwind + (state.trade ? state.trade('headwind') : 0);
  for (let i = 1; i <= N; i++) {
    const a = pts[i - 1], b = pts[i];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    len += seg;
    let f = 1;
    if (!inUmbra(m, worlds, cycle)) {
      sunlitLen += seg;
      const d = sunDir(m);
      const out = ((b.x - a.x) * d.x + (b.y - a.y) * d.y) / (seg || 1);
      f = out >= 0 ? 1 - (1 - tailwind) * out : 1 + (headwind - 1) * -out;
    }
    raw += seg * RULES.fuelPerPx * f;
  }
  raw *= jumpFuelMult(state);
  const slingDisc = sling ? Math.min(RULES.slingMax, 0.33 + (state.has('grav_keel') ? 0.12 : 0)) : 0;
  const fuel = Math.max(1, Math.round(raw * (1 - slingDisc)));
  const noSling = Math.max(1, Math.round(raw));
  const speed = state.has('ion_plume') ? 1.4 : 1;
  const cycles = Math.max(1, Math.ceil(len / (RULES.pxPerCycle * speed)));
  const sunlitCycles = Math.round(cycles * (sunlitLen / (len || 1)));
  return { from, to, ctrl, pts, sling, slingDisc, len, fuel, noSling, cycles, sunlitCycles, target };
}

// Sail Scorch stacks and heavy refits make every jump burn more fuel.
export function jumpFuelMult(state) {
  return (1 + RULES.scorch * (state.scorch || 0)) * (1 + (state.trade ? state.trade('jumpFuel') : 0));
}

export function routePoint(route, t) {
  return bezier(route.from, route.ctrl, route.to, Math.max(0, Math.min(1, t)));
}

// Flares: a regular pulse every 4-6 cycles and one coronal super-flare in the late epoch.
export function flareSchedule(seed, epoch) {
  const rng = makeRng(seed * 31 + 5);
  const flares = [];
  let c = rng.int(5, 6);
  while (c <= epoch) {
    flares.push({ cycle: c, super: false });
    c += rng.int(4, 6);
  }
  const sup = rng.int(Math.round(epoch * 0.6), Math.round(epoch * 0.7));
  const near = flares.reduce((a, f) => (Math.abs(f.cycle - sup) < Math.abs(a.cycle - sup) ? f : a), flares[0]);
  near.super = true;
  return flares;
}
