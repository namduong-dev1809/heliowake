// A careful captain that plays by the same rules as the player: it reads only the 2-cycle flare
// warning, shelters in umbra, surveys in sunlight and strings relays. Used for the screenshot
// scenes and as the honest baseline in the exploit sim.

import { RULES } from './config.js';
import { REFITS, refitAvailable, sporeKnown } from './discoverySystem.js';
import * as E from './worldEngine.js';
import { isDock } from './sectorGen.js';
import { jumpFuelMult, worldPos } from './solarPhysics.js';

const REFIT_ORDER = ['umbral_plating', 'wide_sails', 'long_ear', 'grav_keel', 'faraday_vault', 'spore_lens', 'rover_drill', 'cold_tanks', 'ion_plume', 'deep_array', 'tacking_vanes', 'ablative_skin'];

export function worldValue(s, w) {
  const m = RULES.bandMult[w.band];
  let v = 0;
  if (w.kind === 'monolith' && !w.hidden && !w.scanned) v += RULES.monolithData;
  else if (!w.scanned && !isDock(w)) v += RULES.scanData * m;
  if (w.kind === 'ark' && !w.scanned) v += 30; // the ark log reveals the spindle
  if (!w.visited && !isDock(w)) v += 8;
  if (w.site && !w.roved) v += RULES.roveData * m + 6;
  if (w.spore && !w.sporeScanned) v += RULES.sporeData * m * (w.scanned ? 1 : 0.5);
  return v;
}

// One decision; returns the action name taken.
export function honestStep(s, opts = {}) {
  const heedFlares = opts.heedFlares !== false;
  const useSun = opts.useSun !== false;
  const w = E.here(s), sh = s.ship;
  const warned = E.warnedFlare(s);
  const left = s.epoch - s.cycle;

  if (w.relay) {
    for (const id of REFIT_ORDER) {
      const r = REFITS.find((x) => x.id === id);
      if (refitAvailable(s, r).ok) { E.buyRefit(s, id); return 'refit'; }
    }
  }
  if (heedFlares && warned) {
    if (sh.side === 'sun') E.toggleSide(s);
    if (!E.roveBlock(s)) return E.rove(s).ok ? 'rove' : 'wait';
    if (sporeKnown(s, w) && !w.sporeScanned && sh.pwr >= RULES.sporeCost) return E.scan(s).ok ? 'spore' : 'wait';
    if (!w.relay && w.scanned && sh.pwr >= E.beaconCost(s) && sh.cargo >= 25) return E.placeBeacon(s).ok ? 'beacon' : 'wait';
    // a short hop that docks in the next world's umbra before the flare lands is safe
    if (sh.side === 'umbra') { const j = goNext(s, useSun, warned.cycle - s.cycle); if (j) return j; }
    E.wait(s);
    return 'shelter';
  }
  if (useSun && !w.scanned && !isDock(w) && sh.pwr >= E.scanCost(s)) {
    if (sh.side !== 'sun') E.toggleSide(s);
    if (E.scan(s).ok) return 'scan';
  }
  // overdrill only with hull to spare and no flare on the way
  if (!E.roveBlock(s)) { if (E.rove(s, sh.hull >= E.hullMax(s) - 1 && !warned && w.band >= 1).ok) return 'rove'; }
  if (w.spore && (w.scanned || !useSun) && !w.sporeScanned && sh.pwr >= RULES.sporeCost) {
    if (sh.side !== 'umbra') E.toggleSide(s);
    if (E.scan(s).ok) return 'spore';
  }
  const relays = s.worlds.filter((o) => o.relay).length;
  if (!w.relay && (w.scanned || w.kind === 'giant') && w.band >= 1 && sh.pwr >= E.beaconCost(s) && relays < 6 && (sh.cargo >= 20 || w.band === 2)) {
    if (E.placeBeacon(s).ok) return 'beacon';
  }
  if (w.kind === 'giant' && sh.fuel < E.fuelMax(s) * 0.6) { E.skim(s); return 'skim'; }
  if (sh.pwr < E.scanCost(s) + 2 && useSun) {
    if (sh.side !== 'sun') E.toggleSide(s);
    E.wait(s);
    return 'charge';
  }

  return goNext(s, useSun, Infinity) || (E.wait(s), 'wait');
}

// Rough fuel to reach the nearest fuel source (giant skim or dock) from world t, headwind included.
function fuelHome(s, t) {
  const p = worldPos(t, s.cycle);
  let best = Infinity;
  for (const o of s.worlds) {
    if (o.id === t.id || o.hidden || !(isDock(o) || o.kind === 'giant')) continue;
    const q = worldPos(o, s.cycle);
    best = Math.min(best, Math.hypot(q.x - p.x, q.y - p.y));
  }
  return best * RULES.fuelPerPx * RULES.headwind * jumpFuelMult(s);
}

// Pick and fly the best-value jump that lands within maxCycles; null if none is worth it.
function goNext(s, useSun, maxCycles) {
  const w = E.here(s), sh = s.ship, left = s.epoch - s.cycle;
  let best = null, bestScore = -Infinity;
  for (const t of s.worlds) {
    if (t.id === w.id || t.hidden) continue;
    const r = E.previewJump(s, t.id);
    if (!r || r.fuel > sh.fuel) continue;
    if (r.cycles >= left || r.cycles > maxCycles) continue;
    const after = sh.fuel - r.fuel;
    if (after < 6 + fuelHome(s, t) && !isDock(t) && t.kind !== 'giant') continue;
    let v = useSun ? worldValue(s, t) : (t.spore && !t.sporeScanned ? RULES.sporeData * RULES.bandMult[t.band] : 0);
    if (t.relay && sh.cargo > 0) v += sh.cargo * (left < 8 ? 1.2 : 0.5);
    if (t.kind === 'giant' && sh.fuel < 30) v += 25;
    if (t.kind === 'haven' && (sh.fuel < 22 || sh.hull <= 4)) v += 40;
    if (t.kind === 'outpost' && !t.resupplied && sh.fuel < E.fuelMax(s) - 20) v += 35;
    if (isDock(t) && s.scorch) v += 12 * s.scorch;
    const sc = v / (r.fuel + r.cycles * 5 + 4);
    if (sc > bestScore) { bestScore = sc; best = t; }
  }
  if (best && bestScore > 0.05 && E.jump(s, best.id).ok) return 'jump';
  return null;
}

export function runHonest(s, maxSteps = 400, opts) {
  for (let i = 0; i < maxSteps && !s.over; i++) honestStep(s, opts);
  return s;
}
