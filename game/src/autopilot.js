// A careful captain that plays by the same rules as the player: it reads only the 2-cycle flare
// warning, shelters in umbra, surveys in sunlight and strings relays. Used for the screenshot
// scenes and as the honest baseline in the exploit sim.

import { RULES } from './config.js';
import { REFITS, refitAvailable, sporeKnown } from './discoverySystem.js';
import * as E from './worldEngine.js';

const REFIT_ORDER = ['umbral_plating', 'wide_sails', 'long_ear', 'grav_keel', 'faraday_vault', 'spore_lens', 'rover_drill', 'cold_tanks', 'ion_plume', 'deep_array', 'tacking_vanes', 'ablative_skin'];

export function worldValue(s, w) {
  const m = RULES.bandMult[w.band];
  let v = 0;
  if (w.kind === 'monolith' && !w.hidden && !w.scanned) v += RULES.monolithData;
  else if (!w.scanned && w.kind !== 'haven') v += RULES.scanData * m;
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
    if (w.site && w.scanned && !w.roved && sh.pwr >= RULES.roveCost) return E.rove(s).ok ? 'rove' : 'wait';
    if (sporeKnown(s, w) && !w.sporeScanned && sh.pwr >= RULES.sporeCost) return E.scan(s).ok ? 'spore' : 'wait';
    if (!w.relay && w.scanned && sh.pwr >= E.beaconCost(s) && sh.cargo >= 25) return E.placeBeacon(s).ok ? 'beacon' : 'wait';
    E.wait(s);
    return 'shelter';
  }
  if (useSun && !w.scanned && w.kind !== 'haven' && sh.pwr >= RULES.scanCost) {
    if (sh.side !== 'sun') E.toggleSide(s);
    if (E.scan(s).ok) return 'scan';
  }
  if (w.site && w.scanned && !w.roved && sh.pwr >= RULES.roveCost) { if (E.rove(s).ok) return 'rove'; }
  if (w.spore && (w.scanned || !useSun) && !w.sporeScanned && sh.pwr >= RULES.sporeCost) {
    if (sh.side !== 'umbra') E.toggleSide(s);
    if (E.scan(s).ok) return 'spore';
  }
  const relays = s.worlds.filter((o) => o.relay).length;
  if (!w.relay && (w.scanned || w.kind === 'giant') && w.band >= 1 && sh.pwr >= E.beaconCost(s) && relays < 6 && (sh.cargo >= 20 || w.band === 2)) {
    if (E.placeBeacon(s).ok) return 'beacon';
  }
  if (w.kind === 'giant' && sh.fuel < E.fuelMax(s) * 0.6) { E.skim(s); return 'skim'; }
  if (sh.pwr < RULES.scanCost + 2 && useSun) {
    if (sh.side !== 'sun') E.toggleSide(s);
    E.wait(s);
    return 'charge';
  }

  // Choose where to go next.
  let best = null, bestScore = -Infinity;
  for (const t of s.worlds) {
    if (t.id === w.id || t.hidden) continue;
    const r = E.previewJump(s, t.id);
    if (!r || r.fuel > sh.fuel) continue;
    if (r.cycles >= left) continue;
    const after = sh.fuel - r.fuel;
    const reserve = t.relay || t.kind === 'giant' ? 0 : 12;
    if (after < reserve && t.kind !== 'haven') continue;
    let v = useSun ? worldValue(s, t) : (t.spore && !t.sporeScanned ? RULES.sporeData * RULES.bandMult[t.band] : 0);
    if (t.relay && sh.cargo > 0) v += sh.cargo * (left < 8 ? 1.2 : 0.5);
    if (t.kind === 'giant' && sh.fuel < 30) v += 25;
    if (t.kind === 'haven' && (sh.fuel < 22 || sh.hull <= 4)) v += 40;
    const sc = v / (r.fuel + r.cycles * 5 + 4);
    if (sc > bestScore) { bestScore = sc; best = t; }
  }
  if (best && bestScore > 0.05) {
    const res = E.jump(s, best.id);
    if (res.ok) return 'jump';
  }
  E.wait(s);
  return 'wait';
}

export function runHonest(s, maxSteps = 400, opts) {
  for (let i = 0; i < maxSteps && !s.over; i++) honestStep(s, opts);
  return s;
}
