// Headless exploit check: the honest captain must beat the obvious cheats by >= 25% on 10 seeds.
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
    return { score: c.score, grade: c.grade, end: s.endReason, hull: s.ship.hull, relays: c.breakdown.relays, found: s.found.length, taken: s.stats.flaresTaken };
  });
  tot[name] = scores.reduce((a, r) => a + r.score, 0) / seeds.length;
  console.log(name.padEnd(13), 'mean', tot[name].toFixed(1), '|', scores.map((r) => `${r.score}${r.grade}${r.end === 'LOST' ? '!' : ''}`).join(' '));
  if (name === 'honest' || name === 'sun_rusher') console.log('   ', scores.map((r) => `h${r.hull}/r${r.relays}/f${r.found}/x${r.taken}`).join(' '));
}
let ok = true;
for (const k of ['umbra_camper', 'sun_rusher', 'idler']) {
  const ratio = tot.honest / Math.max(1, tot[k]);
  const pass = ratio >= 1.25;
  ok &&= pass;
  console.log(`honest / ${k} = ${ratio.toFixed(2)} ${pass ? 'PASS' : 'FAIL'}`);
}
process.exit(ok ? 0 : 1);
