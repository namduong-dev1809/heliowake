// The rules of a voyage: ship state, the actions a captain takes, and the cycle clock that
// charges sails, lands flares, banks data at relays and ends the epoch. No drawing here, so the
// same engine runs in the browser and in the headless exploit sim.

import { EPOCH_CYCLES, RULES } from './config.js';
import { generateSector, isDock, SPECIMENS } from './sectorGen.js';
import { anchorPos, flareSchedule, inUmbra, planRoute, routePoint, worldPos } from './solarPhysics.js';
import { discoveryEffects, refitAvailable, refitById, specimenById, tradeSum } from './discoverySystem.js';

export function newVoyage(seed) {
  const sector = generateSector(seed);
  const s = {
    seed,
    worlds: sector.worlds,
    cycle: 0,
    epoch: EPOCH_CYCLES,
    ship: {
      at: 0, side: 'umbra', fuel: RULES.startFuel, pwr: RULES.startPwr, hull: RULES.hullMax,
      cargo: 0, banked: 0, parts: 0,
    },
    refits: [],
    tethers: [],
    flares: flareSchedule(seed, EPOCH_CYCLES),
    log: [],
    history: [],
    losses: [],
    routeNodes: [0],
    found: [],
    over: false,
    endReason: '',
    lastRoute: null,
    rover: null,
    decisionCycle: 0,
    scorch: 0,
    streak: 0,
    stats: { jumps: 0, slings: 0, fuelSaved: 0, scans: 0, roves: 0, overdrills: 0, flaresDodged: 0, flaresTaken: 0, bestStreak: 0, resupplies: 0, skims: 0, hullMin: RULES.hullMax, scorchMax: 0 },
  };
  s.shipPos = () => (s.ship.at < 0 ? routePoint(s.lastRoute, 1) : anchorPos(s.worlds[s.ship.at], s.ship.side, s.cycle));
  s.has = (id) => s.refits.includes(id);
  s.trade = (key) => tradeSum(s.refits, key);
  Object.defineProperty(s, 'parts', { get: () => s.ship.parts });
  s.history.push(snapshot(s, false, false));
  addLog(s, `Sails unfurled at Haven Spire. ${EPOCH_CYCLES} cycles of solar wind.`, 'info');
  return s;
}

function snapshot(s, flare, sun) {
  const { fuel, pwr, hull, cargo, banked } = s.ship;
  return { cycle: s.cycle, fuel, pwr, hull, cargo, banked, flare, sun, scorch: s.scorch };
}

export function addLog(s, text, kind = 'info') {
  s.log.push({ cycle: s.cycle, text, kind });
  if (s.log.length > 60) s.log.shift();
}

export const fuelMax = (s) => RULES.fuelMax + (s.has('cold_tanks') ? 20 : 0) + s.trade('fuelCap');
export const pwrMax = (s) => RULES.pwrMax + s.trade('pwrCap');
export const hullMax = (s) => RULES.hullMax + s.trade('hullCap');
export const scanCost = (s) => RULES.scanCost + s.trade('scanPwr');
export const roveCost = (s) => RULES.roveCost + s.trade('rovePwr');
// Clean-Sail Streak: every flare sheltered adds +10% data, up to +40%; a sunlit hit resets it.
export const streakMult = (s) => 1 + RULES.streakStep * Math.min(RULES.streakMax, s.streak);
export const here = (s) => s.worlds[s.ship.at];

export function nextFlare(s) {
  return s.flares.find((f) => f.cycle > s.cycle) || null;
}

// A flare is "warned" once it is at most warnCycles away.
export function warnedFlare(s) {
  const f = nextFlare(s);
  return f && f.cycle - s.cycle <= RULES.warnCycles ? f : null;
}

function bandMult(w) {
  return RULES.bandMult[w.band];
}

function findSpecimen(s, id) {
  if (id && !s.found.includes(id)) s.found.push(id);
}

// Run the clock forward; posAt(k) gives the ship's position in the k-th cycle of this action.
function advance(s, n, posAt) {
  for (let k = 1; k <= n && !s.over; k++) {
    s.cycle++;
    const p = posAt ? posAt(k, n) : s.shipPos();
    const sunlit = !inUmbra(p, s.worlds, s.cycle);
    const sh = s.ship;
    if (sunlit) sh.pwr = Math.min(pwrMax(s), sh.pwr + (posAt ? RULES.transitCharge : RULES.sunCharge + s.trade('sunCharge')));
    const flare = s.flares.find((f) => f.cycle === s.cycle);
    if (flare) landFlare(s, flare, sunlit, p);
    if (!posAt && s.worlds[sh.at].relay && sh.cargo > 0) bank(s);
    s.history.push(snapshot(s, !!flare, sunlit));
    if (sh.hull <= 0) end(s, 'LOST', 'Hull breached by the flare.');
    else if (s.cycle >= s.epoch) end(s, 'EPOCH', `The ${EPOCH_CYCLES}-cycle epoch closed.`);
  }
}

function landFlare(s, f, sunlit, p) {
  const sh = s.ship;
  const name = f.super ? 'CORONAL SUPER-FLARE' : 'Solar flare';
  if (!sunlit) {
    s.stats.flaresDodged++;
    s.streak++;
    s.stats.bestStreak = Math.max(s.stats.bestStreak, s.streak);
    addLog(s, `${name} passed. Sheltered in umbra: 0 damage.`, 'safe');
    return;
  }
  const hull = flareHullDamage(s, f);
  const pwr = Math.round(sh.pwr * RULES.flarePwrLoss);
  const data = Math.round(sh.cargo * (s.has('faraday_vault') ? RULES.flareScramble / 3 : RULES.flareScramble));
  const parts = sh.parts > 0 && !s.has('faraday_vault') ? 1 : 0;
  sh.hull -= hull; sh.pwr -= pwr; sh.cargo -= data; sh.parts -= parts;
  s.stats.flaresTaken++;
  s.stats.hullMin = Math.min(s.stats.hullMin, sh.hull);
  s.streak = 0;
  s.scorch++;
  s.stats.scorchMax = Math.max(s.stats.scorchMax, s.scorch);
  const warned = s.decisionCycle >= f.cycle - RULES.warnCycles;
  s.losses.push({ cycle: s.cycle, super: f.super, hull, pwr, data, parts, warned, ahead: warned ? Math.min(RULES.warnCycles, f.cycle - s.decisionCycle) : 0, x: p.x, y: p.y });
  addLog(s, `${name} struck sunlit hull: -${hull} HULL, -${pwr} PWR, -${data} DATA. Sails scorched (+${Math.round(RULES.scorch * 100)}% fuel).`, 'flare');
}

// Hull a flare would take on a sunlit hull, after plating and ablative skin.
export function flareHullDamage(s, f) {
  let hull = f.super ? RULES.superHull : RULES.flareHull;
  if (s.has('umbral_plating')) hull -= 1;
  if (f.super && s.has('ablative_skin')) hull = Math.ceil(hull / 2);
  return hull;
}

function bank(s) {
  const sh = s.ship;
  addLog(s, `Relay ${s.worlds[sh.at].name} banked ${sh.cargo} DATA.`, 'bank');
  sh.banked += sh.cargo;
  sh.cargo = 0;
}

function end(s, reason, text) {
  if (s.over) return;
  s.over = true;
  s.endReason = reason;
  addLog(s, text, reason === 'LOST' ? 'flare' : 'info');
}

function guard(s) {
  if (s.over) return { ok: false, msg: 'Voyage over' };
  s.decisionCycle = s.cycle;
  return null;
}

export function previewJump(s, id) {
  if (id === s.ship.at || !s.worlds[id] || s.worlds[id].hidden) return null;
  return planRoute(s, id);
}

export function jump(s, id) {
  const g = guard(s); if (g) return g;
  const r = previewJump(s, id);
  if (!r) return { ok: false, msg: 'No route' };
  if (r.fuel > s.ship.fuel) return { ok: false, msg: `Need ${r.fuel} FUEL` };
  s.ship.fuel -= r.fuel;
  s.stats.jumps++;
  if (r.sling) { s.stats.slings++; s.stats.fuelSaved += r.noSling - r.fuel; }
  s.lastRoute = { ...r, startCycle: s.cycle, fromId: s.ship.at };
  s.ship.at = -1;
  // During transit the ship is in open space; it docks on the last cycle.
  const w = s.worlds[id];
  advance(s, r.cycles, (k, n) => (k === n ? anchorPos(w, s.ship.side, s.cycle) : routePoint(r, k / n)));
  s.ship.at = id;
  w.visited = true;
  s.routeNodes.push(id);
  if (w.kind === 'haven') {
    s.ship.fuel = fuelMax(s);
    s.ship.hull = Math.min(hullMax(s), s.ship.hull + 2);
  }
  if (w.kind === 'outpost' && !w.resupplied) {
    w.resupplied = true;
    s.stats.resupplies++;
    s.ship.fuel = Math.min(fuelMax(s), s.ship.fuel + RULES.outpostFuel);
    s.ship.hull = Math.min(hullMax(s), s.ship.hull + 1);
    addLog(s, `Cairn Dock resupply: +${RULES.outpostFuel} FUEL +1 HULL`, 'bank');
  }
  if (isDock(w) && s.scorch) { addLog(s, `Scorched sails patched at ${w.name}.`, 'info'); s.scorch = 0; }
  if (w.relay && s.ship.cargo > 0 && !s.over) bank(s);
  addLog(s, `${r.sling ? `Slingshot round ${r.sling.name}, ` : ''}arrived ${w.name} (-${r.fuel} FUEL, ${r.cycles} cyc)`, 'jump');
  return { ok: true, msg: `Arrived ${w.name}` };
}

export function toggleSide(s) {
  if (s.over) return { ok: false, msg: 'Voyage over' };
  s.ship.side = s.ship.side === 'sun' ? 'umbra' : 'sun';
  return { ok: true, msg: s.ship.side === 'umbra' ? 'Tucked into umbra' : 'Sails to the sun' };
}

export function scan(s) {
  const g = guard(s); if (g) return g;
  const w = here(s), sh = s.ship;
  if (isDock(w)) return { ok: false, msg: `Nothing to scan at ${w.name}` };
  if (sh.side === 'sun') {
    if (w.scanned) return { ok: false, msg: 'Surface already surveyed' };
    if (sh.pwr < scanCost(s)) return { ok: false, msg: `Need ${scanCost(s)} PWR` };
    sh.pwr -= scanCost(s);
    let data = w.kind === 'monolith' ? RULES.monolithData : RULES.scanData * bandMult(w);
    if (s.has('long_ear')) data *= 1.25;
    data = Math.round(data * streakMult(s));
    w.scanned = true;
    sh.cargo += data;
    s.stats.scans++;
    findSpecimen(s, w.sun);
    addLog(s, `Scanned ${w.name}: ${specimenById(w.sun).name} +${data} DATA`, 'find');
    for (const n of discoveryEffects(s, w)) addLog(s, n, 'find');
    s.lastScan = { id: w.id, cycle: s.cycle, data, spore: false };
    advance(s, 1);
    return { ok: true, msg: `+${data} DATA` };
  }
  if (!w.spore) return { ok: false, msg: 'No life in this shadow' };
  if (w.sporeScanned) return { ok: false, msg: 'Spores already logged' };
  if (sh.pwr < RULES.sporeCost) return { ok: false, msg: `Need ${RULES.sporeCost} PWR` };
  sh.pwr -= RULES.sporeCost;
  const data = Math.round(RULES.sporeData * bandMult(w) * (s.has('spore_lens') ? 1.5 : 1) * streakMult(s));
  w.sporeScanned = true;
  sh.cargo += data;
  s.stats.scans++;
  findSpecimen(s, w.spore);
  addLog(s, `Umbra bloom at ${w.name}: ${specimenById(w.spore).name} +${data} DATA`, 'spore');
  s.lastScan = { id: w.id, cycle: s.cycle, data, spore: true };
  advance(s, 1);
  return { ok: true, msg: `+${data} DATA` };
}

// Why the rover cannot go down here, or null.
export function roveBlock(s) {
  if (s.over) return 'Voyage over';
  const w = here(s);
  if (!w || !w.site) return 'No landing site';
  if (!w.scanned) return 'Survey first (sun-side scan)';
  if (w.roved) return 'Site already roved';
  if (s.ship.pwr < roveCost(s)) return `Need ${roveCost(s)} PWR`;
  return null;
}

// What a rove would yield: bank the core safely, or overdrill the seam for more at a hull cost.
export function roveYield(s, deep) {
  const w = here(s);
  const parts = (w.kind === 'ark' ? 3 : [1, 2, 3][w.band]) + (s.has('rover_drill') ? 1 : 0) + (deep ? RULES.deepParts : 0);
  const data = Math.round(RULES.roveData * bandMult(w) * (deep ? RULES.deepData : 1) * streakMult(s)) + (deep ? 6 : 0);
  return { parts, data, hull: deep ? RULES.deepHull : 0 };
}

export function rove(s, deep = false) {
  const why = roveBlock(s);
  if (why) return { ok: false, msg: why };
  if (deep && s.ship.hull <= RULES.deepHull) return { ok: false, msg: 'Hull too thin to overdrill' };
  guard(s);
  const w = here(s), sh = s.ship;
  sh.pwr -= roveCost(s);
  const y = roveYield(s, deep);
  w.roved = true;
  sh.parts += y.parts;
  sh.cargo += y.data;
  sh.hull -= y.hull;
  s.stats.roves++;
  if (deep) { s.stats.overdrills++; s.stats.hullMin = Math.min(s.stats.hullMin, sh.hull); }
  s.rover = { id: w.id, cycle: s.cycle, parts: y.parts, data: y.data, deep };
  addLog(s, `Rover on ${w.name}: ${deep ? 'overdrilled seam' : w.kind === 'ark' ? 'salvage' : 'core banked'} +${y.parts} PARTS +${y.data} DATA${deep ? ` -${y.hull} HULL` : ''}`, 'find');
  advance(s, 1);
  return { ok: true, msg: `+${y.parts} PARTS` };
}

export function beaconCost(s) {
  return RULES.beaconCost - (s.has('deep_array') ? 4 : 0);
}

export function placeBeacon(s) {
  const g = guard(s); if (g) return g;
  const w = here(s), sh = s.ship;
  if (w.relay) return { ok: false, msg: 'Relay already here' };
  if (!w.scanned && w.kind !== 'giant') return { ok: false, msg: 'Chart it first (scan)' };
  const cost = beaconCost(s);
  if (sh.pwr < cost) return { ok: false, msg: `Need ${cost} PWR` };
  sh.pwr -= cost;
  const p = worldPos(w, s.cycle);
  let best = null, bd = Infinity;
  for (const o of s.worlds) {
    if (!o.relay) continue;
    const q = worldPos(o, s.cycle);
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < bd) { bd = d; best = o; }
  }
  w.relay = true;
  s.tethers.push([best.id, w.id]);
  addLog(s, `Relay beacon lit at ${w.name}, tethered to ${best.name}`, 'bank');
  advance(s, 1);
  return { ok: true, msg: 'Relay lit' };
}

export function skim(s) {
  const g = guard(s); if (g) return g;
  const w = here(s), sh = s.ship;
  if (w.kind !== 'giant') return { ok: false, msg: 'Skim only at a gas giant' };
  const max = fuelMax(s);
  if (sh.fuel >= max) return { ok: false, msg: 'Tanks full' };
  const add = RULES.skimFuel + s.trade('skim') + (s.found.includes('ringice') && s.has('cold_tanks') ? 4 : 0);
  sh.fuel = Math.min(max, sh.fuel + add);
  s.stats.skims++;
  addLog(s, `Skimmed ${w.name}'s upper cloud: +${add} FUEL`, 'info');
  advance(s, 1);
  return { ok: true, msg: `+${add} FUEL` };
}

export function wait(s) {
  const g = guard(s); if (g) return g;
  advance(s, 1);
  return { ok: true, msg: 'Held position' };
}

export function buyRefit(s, id) {
  if (s.over) return { ok: false, msg: 'Voyage over' };
  const r = refitById[id];
  if (!r) return { ok: false, msg: 'Unknown refit' };
  if (!here(s).relay) return { ok: false, msg: 'Refit only at a relay dock' };
  const a = refitAvailable(s, r);
  if (!a.ok) return { ok: false, msg: a.why };
  s.ship.parts -= r.cost;
  s.refits.push(id);
  const sh = s.ship;
  sh.hull = Math.min(sh.hull, hullMax(s)); sh.pwr = Math.min(sh.pwr, pwrMax(s)); sh.fuel = Math.min(sh.fuel, fuelMax(s));
  addLog(s, `Refit fitted: ${r.name} (${r.text}; ${r.tradeText})`, 'refit');
  return { ok: true, msg: r.name };
}

export function endVoyage(s, reason = 'RECALLED') {
  if (!s.over) end(s, reason, 'Captain recalled the voyage.');
}

export const SPECIMEN_COUNT = SPECIMENS.length;
