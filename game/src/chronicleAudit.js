// End-of-voyage reckoning: score by source, grade, medals, and the avoidable-loss audit that
// prices every flare taken after its warning.

import { SPECIMENS } from './sectorGen.js';

export function scoreBreakdown(s) {
  const lost = s.endReason === 'LOST';
  const relays = s.worlds.filter((w) => w.relay && w.kind !== 'haven').length;
  const rows = [
    { label: 'Banked data', value: s.ship.banked },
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
  return score >= 330 ? 'S' : score >= 250 ? 'A' : score >= 180 ? 'B' : score >= 110 ? 'C' : 'D';
}

export function medals(s) {
  const m = [];
  const outer = new Set(s.routeNodes.filter((id) => s.worlds[id].band === 2)).size;
  const spores = s.worlds.filter((w) => w.sporeScanned).length;
  const relays = s.worlds.filter((w) => w.relay && w.kind !== 'haven').length;
  if (s.stats.flaresDodged >= 4) m.push({ name: 'Shadow Sailor', why: `${s.stats.flaresDodged} flares sat out in umbra` });
  if (s.stats.slings >= 3) m.push({ name: 'Slinger', why: `${s.stats.slings} slingshots, ${s.stats.fuelSaved} fuel saved` });
  if (relays >= 4) m.push({ name: 'Relay Weaver', why: `${relays} beacons tethered` });
  if (outer >= 3) m.push({ name: 'Deep Maw', why: `${outer} outer worlds reached` });
  if (spores >= 4) m.push({ name: 'Spore Hunter', why: `${spores} umbra blooms logged` });
  if (!s.losses.some((l) => l.warned)) m.push({ name: 'Clean Log', why: 'no warned flare taken' });
  return m;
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
    audit: avoidableLosses(s),
  };
}
