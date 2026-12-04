// Builds one seeded sector: Haven Spire plus 16 worlds in three bands around the western star.

import { BANDS, EPOCH_CYCLES, STAR, WORLD } from './config.js';
import { makeRng } from './random.js';

// The 14 specimens of the codex: 8 found by sunlit survey, 6 only in eclipse shadow.
export const SPECIMENS = [
  { id: 'basalt', name: 'Basalt Glass', sun: true, hue: '#D9784A' },
  { id: 'lichen', name: 'Ember Lichen', sun: true, hue: '#E8A03A' },
  { id: 'salt', name: 'Salt Halo', sun: true, hue: '#EFE2C0' },
  { id: 'pearl', name: 'Frost Pearl', sun: true, hue: '#BFE6F2' },
  { id: 'amber', name: 'Storm Amber', sun: true, hue: '#F2B23A' },
  { id: 'ringice', name: 'Ring Ice', sun: true, hue: '#9FD3E0' },
  { id: 'logbook', name: 'Ark Logbook', sun: true, hue: '#C9A46A' },
  { id: 'hum', name: 'Monolith Hum', sun: true, hue: '#B9A7F0' },
  { id: 'gloam', name: 'Gloam Spore', sun: false, hue: '#4EF2D2' },
  { id: 'moss', name: 'Umbra Moss', sun: false, hue: '#3BD6A8' },
  { id: 'kelp', name: 'Night Kelp', sun: false, hue: '#5BC8F5' },
  { id: 'coral', name: 'Shade Coral', sun: false, hue: '#8CF0E0' },
  { id: 'jelly', name: 'Dusk Jelly', sun: false, hue: '#7FE7FF' },
  { id: 'fern', name: 'Veil Fern', sun: false, hue: '#46E0B0' },
];

const NAMES = [
  ['Cinder Vault', 'Pyre-IV', 'Ashgrove', 'Kettle Moon', 'Saltmere'],
  ['Lumen Shoal', 'Ochre Drift', 'Brine Halo', 'Obsidian Rim'],
  ['Gallow Ice', 'Hollowmark', 'Nadir Glass'],
];

const SUN_BY_KIND = { ember: ['basalt', 'lichen'], rocky: ['basalt', 'salt', 'amber'], ice: ['pearl', 'salt'], giant: ['ringice', 'amber'], ark: ['logbook'], monolith: ['hum'] };
const SPORES = ['gloam', 'moss', 'kelp', 'coral', 'jelly', 'fern'];

export const OMEGA_K = 0.006;

export function orbitPos(w, cycle) {
  const th = w.theta0 + w.omega * cycle;
  return { x: STAR.x + w.r * Math.cos(th), y: STAR.y + w.r * Math.sin(th) };
}

export function generateSector(seed) {
  const rng = makeRng(seed * 7919 + 13);
  const worlds = [];
  const top = WORLD.y + 46, bottom = WORLD.y + WORLD.h - 46;

  const place = (w) => {
    w.omega = OMEGA_K * Math.pow(400 / w.r, 1.5);
    for (let tries = 0; tries < 400; tries++) {
      // keep the whole epoch's orbit arc on screen
      const lo = Math.asin((top - STAR.y) / w.r), hi = Math.asin((bottom - STAR.y) / w.r) - w.omega * EPOCH_CYCLES;
      if (hi <= lo) break;
      w.theta0 = rng.range(lo, hi);
      const p = orbitPos(w, 0);
      if (p.x < 70 || p.x > WORLD.w - 56) continue;
      const clear = worlds.every((o) => {
        const q = orbitPos(o, 0);
        return Math.hypot(q.x - p.x, q.y - p.y) > (tries < 300 ? 104 : 84) + (w.radius + o.radius) * 0.6;
      });
      if (clear) break;
    }
    w.x = orbitPos(w, 0).x;
    w.y = orbitPos(w, 0).y;
    worlds.push(w);
    return w;
  };

  const haven = {
    id: 0, name: 'Haven Spire', kind: 'haven', band: 0, r: 300, radius: 15,
    theta0: 0, omega: 0, sun: null, spore: null, site: false,
  };
  haven.theta0 = rng.range(-0.08, 0.04);
  haven.x = orbitPos(haven, 0).x; haven.y = orbitPos(haven, 0).y;
  worlds.push(haven);

  const plan = [
    ['ember', 'ember', 'rocky', 'rocky', 'ice'],
    ['giant', 'ark', 'rocky', 'ice', 'rocky', 'ember'],
    ['giant', 'monolith', 'ice', 'rocky', 'ice'],
  ];
  const sporeSlots = [1, 3, 2];
  const names = NAMES.map((n) => rng.shuffle(n.slice()));
  let id = 1;
  plan.forEach((kinds, band) => {
    const B = BANDS[band];
    kinds.forEach((kind, i) => {
      const radius = kind === 'giant' ? rng.range(32, 36) : kind === 'ark' ? 13 : kind === 'monolith' ? 12 : rng.range(15, 21);
      let name;
      if (kind === 'giant') name = band === 1 ? 'Vesper Ring' : 'Tallow Giant';
      else if (kind === 'ark') name = 'Wren Ark';
      else if (kind === 'monolith') name = 'Quiet Spindle';
      else name = names[band].pop() || `Drift ${id}`;
      const w = {
        id: id++, name, kind, band, radius,
        r: B.rMin + (B.rMax - B.rMin) * ((i + rng.range(0.15, 0.85)) / kinds.length),
        sun: rng.pick(SUN_BY_KIND[kind]),
        spore: null,
        site: kind !== 'giant' && kind !== 'monolith',
        ring: kind === 'giant',
        gravR: kind === 'giant' ? radius * 3.1 : 0,
        hidden: kind === 'monolith',
        tilt: rng.range(-0.5, 0.5),
        hueShift: rng.range(-1, 1),
      };
      place(w);
    });
  });

  // Spores go on rocky/ice/ember worlds, fixed count per band, each species once where possible.
  const sporePool = rng.shuffle(SPORES.slice());
  for (let band = 0; band < 3; band++) {
    const cands = rng.shuffle(worlds.filter((w) => w.band === band && ['rocky', 'ice', 'ember'].includes(w.kind)));
    cands.slice(0, sporeSlots[band]).forEach((w) => { w.spore = sporePool.pop() || 'gloam'; });
  }

  // State fields every world carries.
  for (const w of worlds) {
    Object.assign(w, { scanned: false, sporeScanned: false, roved: false, relay: w.kind === 'haven', visited: w.kind === 'haven' });
  }
  return { seed, worlds, haven };
}
