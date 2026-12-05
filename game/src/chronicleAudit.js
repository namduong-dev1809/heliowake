// End-of-voyage reckoning: score by source, grade, medals, and the avoidable-loss audit that
// prices every flare taken after its warning.

import { isDock, SPECIMENS } from './sectorGen.js';
import { RULES } from './config.js';

export function scoreBreakdown(s) {
  const lost = s.endReason === 'LOST';
  const relays = s.worlds.filter((w) => w.relay && !isDock(w)).length;
  const rows = [
    { label: lost ? 'Banked data (half lost)' : 'Banked data', value: lost ? Math.floor(s.ship.banked * RULES.lostBankKeep) : s.ship.banked },
    { label: `Relay web x${relays}`, value: lost ? 0 : relays * 8 },
    { label: `Specimens ${s.found.length}/${SPECIMENS.length}`, value: lost ? 0 : s.found.length * 5 },
    { label: `Hull kept ${Math.max(0, s.ship.hull)}`, value: lost ? 0 : Math.max(0, s.ship.hull) * 4 },
    { label: 'Unbanked cargo', value: 0, note: `${s.ship.cargo} lost in hold` },
  ];
  return { rows, total: rows.reduce((a, r) => a + r.value, 0), relays };
}

export function finalScore(s) {
  return scoreBreakdown(s).total;
}

export function gradeFor(score, lost) {
  if (lost) return 'F';
  return score >= 420 ? 'S' : score >= 320 ? 'A' : score >= 220 ? 'B' : score >= 130 ? 'C' : 'D';
}

// The 16 ribbons of a voyage; each carries whether it was earned and why.
export function ribbons(s) {
  const lost = s.endReason === 'LOST';
  const outer = new Set(s.routeNodes.filter((id) => s.worlds[id].band === 2)).size;
  const worlds = new Set(s.routeNodes.filter((id) => s.worlds[id].kind !== 'haven')).size;
  const spores = s.worlds.filter((w) => w.sporeScanned).length;
  const relays = s.worlds.filter((w) => w.relay && !isDock(w)).length;
  const st = s.stats;
  const R = (name, icon, earned, why) => ({ name, icon, earned: !!earned, why });
  return [
    R('Shadow Sailor', 'moon', st.flaresDodged >= 4, `${st.flaresDodged} flares sat out in umbra`),
    R('Slinger', 'sling', st.slings >= 3, `${st.slings} slingshots, ${st.fuelSaved} fuel saved`),
    R('Relay Weaver', 'relay', relays >= 4, `${relays} beacons tethered`),
    R('Deep Maw', 'maw', outer >= 3, `${outer} outer worlds reached`),
    R('Spore Hunter', 'spore', spores >= 4, `${spores} umbra blooms logged`),
    R('Clean Log', 'quill', !s.losses.some((l) => l.warned), 'no warned flare taken'),
    R('Codex Keeper', 'book', s.found.length >= 10, `${s.found.length}/${SPECIMENS.length} specimens`),
    R('Ark Reader', 'ark', s.found.includes('logbook'), 'read the Wren Ark log'),
    R('Spindle Listener', 'spindle', s.found.includes('hum'), 'heard the Quiet Spindle'),
    R('Cairn Resupply', 'cairn', st.resupplies >= 1, 'refuelled at Cairn Dock'),
    R('Overdriller', 'drill', st.overdrills >= 1, `${st.overdrills} seams overdrilled`),
    R('Streak Master', 'streak', st.bestStreak >= 4, `clean streak x${st.bestStreak}`),
    R('Gas Skimmer', 'skim', st.skims >= 2, `${st.skims} giant skims`),
    R('Refit Wright', 'gear', s.refits.length >= 5, `${s.refits.length} refits fitted`),
    R('Iron Hull', 'shield', !lost && st.hullMin >= 7, `hull never under ${st.hullMin}`),
    R('Long Haul', 'route', worlds >= 10, `${worlds} worlds visited`),
  ];
}

export function medals(s) {
  return ribbons(s).filter((r) => r.earned);
}

// Every flare hit that came after its warning, with what it cost.
export function avoidableLosses(s) {
  const rows = s.losses.filter((l) => l.warned).map((l) => ({
    ...l,
    text: `C${l.cycle} ${l.super ? 'SUPER-FLARE' : 'FLARE'} - WARNED ${l.ahead} CYC AHEAD: -${l.hull} HULL -${l.pwr} PWR -${l.data} DATA${l.parts ? ` -${l.parts} PART` : ''}`,
  }));
  const tot = rows.reduce((a, l) => ({ hull: a.hull + l.hull, pwr: a.pwr + l.pwr, data: a.data + l.data, parts: a.parts + l.parts }), { hull: 0, pwr: 0, data: 0, parts: 0 });
  return { rows, tot, scorePenalty: tot.data + tot.hull * 4 + tot.parts * 5 };
}

export function chronicle(s) {
  const b = scoreBreakdown(s);
  return {
    score: b.total,
    grade: gradeFor(b.total, s.endReason === 'LOST'),
    breakdown: b,
    medals: medals(s),
    ribbons: ribbons(s),
    audit: avoidableLosses(s),
  };
}
