// What can be found and fitted: the 12-node refit tree (drafted pick-1-of-3, each with a tradeoff), the four biomes, relic synergy chains,
// and the discoveries that change the next move (an ark log that reveals a hidden monolith).

import { SPECIMENS } from './sectorGen.js';

export const REFIT_BRANCHES = ['SAILS', 'HULL', 'SENSORS'];

// Each branch is a chain: a node needs the one before it.
export const REFITS = [
  { id: 'wide_sails', branch: 0, tier: 0, name: 'Wide Sails', short: 'WIDE SAILS', cost: 2, icon: 'sail', text: 'Tailwind cost x0.40', trade: { headwind: 0.15 }, tradeText: 'HEADWIND x1.40' },
  { id: 'grav_keel', branch: 0, tier: 1, name: 'Grav Keel', short: 'GRAV KEEL', cost: 3, icon: 'keel', text: 'Slingshot -45%', trade: { hullCap: -1 }, tradeText: '-1 HULL CAP' },
  { id: 'ion_plume', branch: 0, tier: 2, name: 'Ion Plume II', short: 'ION PLUME', cost: 4, icon: 'plume', text: 'Jumps 40% faster', trade: { fuelCap: -5 }, tradeText: '-5 FUEL CAP' },
  { id: 'tacking_vanes', branch: 0, tier: 3, name: 'Tacking Vanes', short: 'TACK VANES', cost: 5, icon: 'vane', text: 'No headwind', trade: { pwrCap: -4 }, tradeText: '-4 PWR CAP' },
  { id: 'umbral_plating', branch: 1, tier: 0, name: 'Umbral Plating', short: 'PLATING', cost: 2, icon: 'plate', text: 'Flare hull -1', trade: { jumpFuel: 0.08 }, tradeText: 'JUMPS +8% FUEL' },
  { id: 'faraday_vault', branch: 1, tier: 1, name: 'Faraday Vault', short: 'FARADAY', cost: 3, icon: 'vault', text: 'Cargo safe 2/3', trade: { pwrCap: -4 }, tradeText: '-4 PWR CAP' },
  { id: 'cold_tanks', branch: 1, tier: 2, name: 'Cold Tanks', short: 'COLD TANKS', cost: 3, icon: 'tank', text: 'Fuel max +20', trade: { skim: -4 }, tradeText: 'SKIM -4 FUEL' },
  { id: 'ablative_skin', branch: 1, tier: 3, name: 'Ablative Skin', short: 'ABLATIVE', cost: 5, icon: 'skin', text: 'Super-flare /2', trade: { jumpFuel: 0.08 }, tradeText: 'JUMPS +8% FUEL' },
  { id: 'long_ear', branch: 2, tier: 0, name: 'Long Ear', short: 'LONG EAR', cost: 2, icon: 'ear', text: 'Scan data +25%', trade: { scanPwr: 1 }, tradeText: 'SURVEY +1 PWR' },
  { id: 'spore_lens', branch: 2, tier: 1, name: 'Spore Lens', short: 'SPORE LENS', cost: 3, icon: 'lens', text: 'Spore data x1.5', trade: { sunCharge: -1 }, tradeText: 'SUN CHARGE -1' },
  { id: 'rover_drill', branch: 2, tier: 2, name: 'Rover Drill II', short: 'DRILL II', cost: 3, icon: 'drill', text: 'Rove parts +1', trade: { rovePwr: 1 }, tradeText: 'ROVE +1 PWR' },
  { id: 'deep_array', branch: 2, tier: 3, name: 'Deep Array', short: 'DEEP ARRAY', cost: 4, icon: 'array', text: 'Beacons -4 PWR', trade: { hullCap: -1 }, tradeText: '-1 HULL CAP' },
];

export const refitById = Object.fromEntries(REFITS.map((r) => [r.id, r]));

export const RARITY = ['FIELD', 'RARE', 'RARE', 'LEGENDARY'];

// Sum of one tradeoff key over the fitted refits.
export function tradeSum(refits, key) {
  let v = 0;
  for (const id of refits) v += (refitById[id].trade || {})[key] || 0;
  return v;
}

// The turnaround draft: the next unfitted node of each branch, so every pick is 1 of up to 3.
export function draftRefits(state) {
  return REFIT_BRANCHES.map((_, b) => REFITS.find((r) => r.branch === b && !state.refits.includes(r.id))).filter(Boolean);
}


export function refitAvailable(state, r) {
  if (state.refits.includes(r.id)) return { ok: false, why: 'FITTED' };
  const prev = REFITS.find((o) => o.branch === r.branch && o.tier === r.tier - 1);
  if (prev && !state.refits.includes(prev.id)) return { ok: false, why: `NEEDS ${prev.name.toUpperCase()}` };
  if (state.parts < r.cost) return { ok: false, why: `${r.cost} PARTS` };
  return { ok: true, why: `${r.cost} PARTS` };
}

export const BIOMES = [
  { name: 'Ember Reach', tone: '#E8854A', sun: 'Basalt Glass, Ember Lichen, Iron Bloom', shade: 'Gloam Spore, Rime Lantern', wind: 'Fierce tailwind', risk: 'Flares hit first', mult: 'x1 data' },
  { name: 'Glass Shoals', tone: '#C88A4B', sun: 'Salt Halo, Storm Amber', shade: 'Night Kelp, Shade Coral', wind: 'Giant slingshots', risk: 'Ark debris', mult: 'x2.5 data' },
  { name: 'Outer Maw', tone: '#6FA8C9', sun: 'Frost Pearl, Ring Ice', shade: 'Dusk Jelly, Veil Fern', wind: 'Thin wind, long hauls', risk: 'Far from relays', mult: 'x5 data' },
  { name: 'Eclipse Umbra', tone: '#4EF2D2', sun: 'none (dark)', shade: 'all spores, hidden spindles', wind: 'No charge, no flare', risk: 'PWR starves', mult: 'spore x1.5' },
];

// Relic synergy chains shown in the codex: find A, then B pays more.
export const SYNERGIES = [
  { from: 'Ark Logbook', to: 'Monolith Hum', effect: 'reveals Quiet Spindle (+40 data)' },
  { from: 'Gloam Spore', to: 'Spore Lens', effect: 'spore scans x1.5' },
  { from: 'Basalt Glass', to: 'Rover Drill II', effect: 'cores give +1 part' },
  { from: 'Ring Ice', to: 'Cold Tanks', effect: 'skims fill +20 tank' },
];

export function specimenById(id) {
  return SPECIMENS.find((s) => s.id === id);
}

export function sporeKnown(state, w) {
  return !!w.spore && (w.scanned || w.sporeScanned || (state.ship.at === w.id && state.ship.side === 'umbra'));
}

// Called after a surface scan: some finds open the next move.
export function discoveryEffects(state, w) {
  const notes = [];
  if (w.kind === 'ark') {
    const mono = state.worlds.find((o) => o.kind === 'monolith');
    if (mono && mono.hidden) {
      mono.hidden = false;
      notes.push(`ARK LOG: coordinates of ${mono.name.toUpperCase()} (+40 DATA site)`);
    }
  }
  if (w.spore && !w.sporeScanned) notes.push(`Faint ${specimenById(w.spore).name} trace in ${w.name}'s shadow`);
  return notes;
}
