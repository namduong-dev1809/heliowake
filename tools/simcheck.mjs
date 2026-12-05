// Headless exploit check on 10 seeds: the honest captain must visit >= 10 worlds, log >= 9 specimens
// and beat the obvious cheats (sun_rusher x1.50, umbra_camper x2.0, idler x6.0).
//   umbra_camper: never leaves the shadows (spores only, never takes a flare)
//   sun_rusher:   ignores every flare warning and keeps scanning in sunlight
//   idler:        sits at Haven for the whole epoch
// Usage: node tools/simcheck.mjs
import * as E from '../game/src/worldEngine.js';
import { honestStep, runHonest } from '../game/src/autopilot.js';
import { chronicle } from '../game/src/chronicleAudit.js';

const policies = {
  honest: (s) => runHonest(s),
  umbra_camper: (s) => {
    s.ship.side = 'umbra';
    for (let i = 0; i < 400 && !s.over; i++) {
      honestStep(s, { useSun: false });
      if (s.ship.side === 'sun') E.toggleSide(s);
    }
  },
  sun_rusher: (s) => runHonest(s, 400, { heedFlares: false }),
  idler: (s) => { while (!s.over) E.wait(s); },
};

const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const tot = {};
for (const [name, run] of Object.entries(policies)) {
  const scores = seeds.map((seed) => {
    const s = E.newVoyage(seed);
    run(s);
    const c = chronicle(s);
    const worlds = new Set(s.routeNodes.filter((id) => s.worlds[id].kind !== 'haven')).size;
    return { score: c.score, grade: c.grade, end: s.endReason, hull: s.ship.hull, relays: c.breakdown.relays, found: s.found.length, taken: s.stats.flaresTaken, worlds };
  });
  const mean = (k) => scores.reduce((a, r) => a + r[k], 0) / seeds.length;
  tot[name] = mean('score');
  if (name === 'honest') { tot.worlds = mean('worlds'); tot.found = mean('found'); }
  console.log(name.padEnd(13), 'mean', tot[name].toFixed(1), '|', scores.map((r) => `${r.score}${r.grade}${r.end === 'LOST' ? '!' : ''}`).join(' '));
  if (name === 'honest' || name === 'sun_rusher') console.log('   ', scores.map((r) => `h${r.hull}/r${r.relays}/f${r.found}/w${r.worlds}/x${r.taken}`).join(' '));
}
let ok = tot.worlds >= 10 && tot.found >= 9;
console.log(`honest worlds ${tot.worlds.toFixed(1)} (>= 10), specimens ${tot.found.toFixed(1)} (>= 9) ${ok ? 'PASS' : 'FAIL'}`);
const bars = { umbra_camper: 2.0, sun_rusher: 1.5, idler: 6.0 };
for (const k of Object.keys(bars)) {
  const ratio = tot.honest / Math.max(1, tot[k]);
  const pass = ratio >= bars[k];
  ok &&= pass;
  console.log(`honest / ${k} = ${ratio.toFixed(2)} ${pass ? 'PASS' : 'FAIL'}`);
}
process.exit(ok ? 0 : 1);
