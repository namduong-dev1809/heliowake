// The rules of a voyage: ship state, the actions a captain takes, and the cycle clock that
// charges sails, lands flares, banks data at relays and ends the epoch. No drawing here, so the
// same engine runs in the browser and in the headless exploit sim.

import { EPOCH_CYCLES, RULES } from './config.js';
import { generateSector, SPECIMENS } from './sectorGen.js';
import { anchorPos, flareSchedule, inUmbra, planRoute, routePoint, worldPos } from './solarPhysics.js';
import { discoveryEffects, refitAvailable, refitById, specimenById } from './discoverySystem.js';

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
    stats: { jumps: 0, slings: 0, fuelSaved: 0, scans: 0, roves: 0, flaresDodged: 0, flaresTaken: 0 },
  };
  s.shipPos = () => (s.ship.at < 0 ? routePoint(s.lastRoute, 1) : anchorPos(s.worlds[s.ship.at], s.ship.side, s.cycle));
  s.has = (id) => s.refits.includes(id);
  Object.defineProperty(s, 'parts', { get: () => s.ship.parts });
  s.history.push(snapshot(s, false));
  addLog(s, 'Sails unfurled at Haven Spire. 36 cycles of solar wind.', 'info');
  return s;
}

function snapshot(s, flare) {
  const { fuel, pwr, hull, cargo, banked } = s.ship;
  return { cycle: s.cycle, fuel, pwr, hull, cargo, banked, flare };
}

export function addLog(s, text, kind = 'info') {
  s.log.push({ cycle: s.cycle, text, kind });
  if (s.log.length > 60) s.log.shift();
}

export const fuelMax = (s) => RULES.fuelMax + (s.has('cold_tanks') ? 20 : 0);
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
    if (sunlit) sh.pwr = Math.min(RULES.pwrMax, sh.pwr + (posAt ? RULES.transitCharge : RULES.sunCharge));
    const flare = s.flares.find((f) => f.cycle === s.cycle);
    if (flare) landFlare(s, flare, sunlit, p);
    if (!posAt && s.worlds[sh.at].relay && sh.cargo > 0) bank(s);
    s.history.push(snapshot(s, !!flare));
    if (sh.hull <= 0) end(s, 'LOST', 'Hull breached by the flare.');
    else if (s.cycle >= s.epoch) end(s, 'EPOCH', 'The 36-cycle epoch closed.');
  }
}

function landFlare(s, f, sunlit, p) {
  const sh = s.ship;
  const name = f.super ? 'CORONAL SUPER-FLARE' : 'Solar flare';
  if (!sunlit) {
    s.stats.flaresDodged++;
    addLog(s, `${name} passed. Sheltered in umbra: 0 damage.`, 'safe');
    return;
  }
  let hull = f.super ? RULES.superHull : RULES.flareHull;
  if (s.has('umbral_plating')) hull -= 1;
  if (f.super && s.has('ablative_skin')) hull = Math.ceil(hull / 2);
  const pwr = Math.round(sh.pwr * RULES.flarePwrLoss);
  const data = Math.round(sh.cargo * (s.has('faraday_vault') ? RULES.flareScramble / 3 : RULES.flareScramble));
  const parts = sh.parts > 0 && !s.has('faraday_vault') ? 1 : 0;
  sh.hull -= hull; sh.pwr -= pwr; sh.cargo -= data; sh.parts -= parts;
  s.stats.flaresTaken++;
  const warned = s.decisionCycle >= f.cycle - RULES.warnCycles;
  s.losses.push({ cycle: s.cycle, super: f.super, hull, pwr, data, parts, warned, ahead: warned ? Math.min(RULES.warnCycles, f.cycle - s.decisionCycle) : 0, x: p.x, y: p.y });
  addLog(s, `${name} struck sunlit hull: -${hull} HULL, -${pwr} PWR, -${data} DATA`, 'flare');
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
    s.ship.hull = Math.min(RULES.hullMax, s.ship.hull + 2);
  }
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
  if (w.kind === 'haven') return { ok: false, msg: 'Nothing to scan at Haven' };
  if (sh.side === 'sun') {
    if (w.scanned) return { ok: false, msg: 'Surface already surveyed' };
    if (sh.pwr < RULES.scanCost) return { ok: false, msg: `Need ${RULES.scanCost} PWR` };
    sh.pwr -= RULES.scanCost;
    let data = w.kind === 'monolith' ? RULES.monolithData : RULES.scanData * bandMult(w);
    if (s.has('long_ear')) data *= 1.25;
    data = Math.round(data);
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
  const data = Math.round(RULES.sporeData * bandMult(w) * (s.has('spore_lens') ? 1.5 : 1));
  w.sporeScanned = true;
  sh.cargo += data;
  s.stats.scans++;
  findSpecimen(s, w.spore);
  addLog(s, `Umbra bloom at ${w.name}: ${specimenById(w.spore).name} +${data} DATA`, 'spore');
  s.lastScan = { id: w.id, cycle: s.cycle, data, spore: true };
  advance(s, 1);
  return { ok: true, msg: `+${data} DATA` };
}

export function rove(s) {
  const g = guard(s); if (g) return g;
  const w = here(s), sh = s.ship;
  if (!w.site) return { ok: false, msg: 'No landing site' };
  if (!w.scanned) return { ok: false, msg: 'Survey first (sun-side scan)' };
  if (w.roved) return { ok: false, msg: 'Site already roved' };
  if (sh.pwr < RULES.roveCost) return { ok: false, msg: `Need ${RULES.roveCost} PWR` };
  sh.pwr -= RULES.roveCost;
  const parts = (w.kind === 'ark' ? 3 : [1, 2, 3][w.band]) + (s.has('rover_drill') ? 1 : 0);
  const data = Math.round(RULES.roveData * bandMult(w));
  w.roved = true;
  sh.parts += parts;
  sh.cargo += data;
  s.stats.roves++;
  s.rover = { id: w.id, cycle: s.cycle, parts, data };
  addLog(s, `Rover on ${w.name}: ${w.kind === 'ark' ? 'salvage' : 'core'} +${parts} PARTS +${data} DATA`, 'find');
  advance(s, 1);
  return { ok: true, msg: `+${parts} PARTS` };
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
  const add = RULES.skimFuel + (s.found.includes('ringice') && s.has('cold_tanks') ? 4 : 0);
  sh.fuel = Math.min(max, sh.fuel + add);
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
  addLog(s, `Refit fitted: ${r.name} (${r.text})`, 'refit');
  return { ok: true, msg: r.name };
}

export function endVoyage(s, reason = 'RECALLED') {
  if (!s.over) end(s, reason, 'Captain recalled the voyage.');
}

export const SPECIMEN_COUNT = SPECIMENS.length;
