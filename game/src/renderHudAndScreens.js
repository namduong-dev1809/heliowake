// The vellum-and-brass chrome: top telemetry bar, target sidebar with the captain's dilemma and
// the expedition log, the two-row action/refit dock, and the full screens (title, Solar Codex,
// Voyage Chronicle with its avoidable-loss audit).

import { FONT, PAL, RULES, VIEW, WORLD } from './config.js';
import { SPECIMENS } from './sectorGen.js';
import { BIOMES, REFITS, REFIT_BRANCHES, SYNERGIES, refitAvailable, specimenById } from './discoverySystem.js';
import { beaconCost, fuelMax, here, previewJump, warnedFlare } from './worldEngine.js';
import { chronicle } from './chronicleAudit.js';
import { worldPos } from './solarPhysics.js';
import { drawShip } from './surfaceSprites.js';

const f = (size, bold = true) => `${bold ? 'bold ' : ''}${size}px ${FONT}`;

function panel(g, x, y, w, h, fill = PAL.vellum) {
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
  g.strokeStyle = PAL.brass;
  g.lineWidth = 1;
  g.strokeRect(x + 2.5, y + 2.5, w - 5, h - 5);
  g.strokeRect(x + 5.5, y + 5.5, w - 11, h - 11);
}

function text(g, s, x, y, font, color = PAL.ink, align = 'left', base = 'alphabetic') {
  g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = base;
  g.fillText(s, x, y);
}

function bar(g, x, y, w, h, v, max, col, label) {
  g.fillStyle = 'rgba(29,34,43,0.14)';
  g.beginPath(); g.roundRect(x, y, w, h, 3); g.fill();
  g.fillStyle = col;
  g.beginPath(); g.roundRect(x, y, Math.max(3, (w * Math.max(0, v)) / max), h, 3); g.fill();
  g.strokeStyle = 'rgba(29,34,43,0.5)'; g.lineWidth = 1;
  g.beginPath(); g.roundRect(x, y, w, h, 3); g.stroke();
  text(g, label, x + 6, y + h / 2 + 1, f(12), '#1D222B', 'left', 'middle');
}

export function renderTopBar(g, s) {
  const sh = s.ship;
  g.fillStyle = PAL.vellum;
  g.fillRect(0, 0, VIEW.w, WORLD.y);
  g.strokeStyle = PAL.brass;
  g.lineWidth = 1;
  g.beginPath(); g.moveTo(0, WORLD.y - 3.5); g.lineTo(VIEW.w, WORLD.y - 3.5); g.moveTo(0, WORLD.y - 0.5); g.lineTo(VIEW.w, WORLD.y - 0.5); g.stroke();
  text(g, 'HELIOWAKE', 14, 27, f(22), PAL.ink);
  text(g, 'SOLAR-SAIL SURVEY', 15, 46, f(10), PAL.brass);
  // cycle clock
  const cx = 178;
  text(g, 'CYCLE', cx, 18, f(10), PAL.inkSoft);
  text(g, `${s.cycle}/${s.epoch}`, cx, 40, f(22), PAL.ink);
  g.fillStyle = 'rgba(29,34,43,0.15)'; g.fillRect(cx, 45, 70, 4);
  g.fillStyle = PAL.brass; g.fillRect(cx, 45, (70 * s.cycle) / s.epoch, 4);
  bar(g, 262, 9, 150, 18, sh.fuel, fuelMax(s), '#E8A03A', `FUEL ${sh.fuel}/${fuelMax(s)}`);
  bar(g, 420, 9, 130, 18, sh.pwr, RULES.pwrMax, '#6FD8E0', `PWR ${sh.pwr}`);
  // hull pips
  text(g, 'HULL', 560, 22, f(12), PAL.ink, 'left', 'middle');
  for (let i = 0; i < RULES.hullMax; i++) {
    g.fillStyle = i < sh.hull ? (sh.hull <= 3 ? PAL.flare : '#3C8F7E') : 'rgba(29,34,43,0.15)';
    g.beginPath(); g.roundRect(598 + i * 11, 12, 8, 18, 2); g.fill();
  }
  text(g, 'DATA', 718, 22, f(12), PAL.ink, 'left', 'middle');
  text(g, `${sh.banked}`, 756, 23, f(20), PAL.ink, 'left', 'middle');
  g.font = f(20);
  const bw = g.measureText(`${sh.banked}`).width;
  text(g, sh.cargo ? `+${sh.cargo} in hold` : 'banked', 760 + bw, 23, f(12), sh.cargo ? '#A8661E' : PAL.inkSoft, 'left', 'middle');
  text(g, 'PARTS', 880, 22, f(12), PAL.ink, 'left', 'middle');
  text(g, `${sh.parts}`, 924, 23, f(20), PAL.ink, 'left', 'middle');
  const side = sh.side === 'umbra';
  g.fillStyle = side ? PAL.teal : '#D9822B';
  g.beginPath(); g.roundRect(952, 10, 132, 24, 12); g.fill();
  text(g, side ? 'IN UMBRA · SHELTERED' : 'SUN-SIDE · CHARGING', 1018, 23, f(11), '#FFF7E6', 'center', 'middle');
  const wf = warnedFlare(s);
  g.fillStyle = wf ? PAL.flare : 'rgba(29,34,43,0.12)';
  g.beginPath(); g.roundRect(1092, 10, 176, 24, 12); g.fill();
  text(g, wf ? `${wf.super ? 'SUPER-FLARE' : 'FLARE'} IN ${wf.cycle - s.cycle} CYC` : 'SOLAR WIND STEADY', 1180, 23, f(12), wf ? '#FFF3E0' : PAL.inkSoft, 'center', 'middle');
  // the counts strip
  const charted = s.worlds.filter((w) => w.scanned).length;
  const relays = s.worlds.filter((w) => w.relay && w.kind !== 'haven').length;
  const strip = `16 WORLDS · 3 BANDS · ${charted} CHARTED · ${relays} RELAYS · ${s.found.length}/${SPECIMENS.length} SPECIMENS · ${s.refits.length}/12 REFITS · ${s.stats.slings} SLINGS`;
  text(g, strip, 262, 46, f(11), PAL.inkSoft);
}

function yieldRows(s, w) {
  const m = RULES.bandMult[w.band];
  const rows = [];
  if (w.kind === 'haven') {
    rows.push(['HOME DOCK', 'refuel · +2 hull', true]);
    rows.push(['RELAY', 'banks all cargo', true]);
    return rows;
  }
  const scanVal = w.kind === 'monolith' ? RULES.monolithData : Math.round(RULES.scanData * m * (s.has('long_ear') ? 1.25 : 1));
  rows.push(['SUN SURVEY', w.scanned ? `${specimenById(w.sun).name} ✓` : `+${scanVal} DATA · -${RULES.scanCost} PWR`, w.scanned]);
  rows.push(['UMBRA SPORES', w.spore ? (w.sporeScanned ? `${specimenById(w.spore).name} ✓` : `${specimenById(w.spore).name} +${Math.round(RULES.sporeData * m * (s.has('spore_lens') ? 1.5 : 1))}`) : 'none in shadow', w.sporeScanned]);
  if (w.site) rows.push(['ROVER SITE', w.roved ? 'extracted ✓' : `+${(w.kind === 'ark' ? 3 : [1, 2, 3][w.band]) + (s.has('rover_drill') ? 1 : 0)} PARTS${w.scanned ? '' : ' (survey 1st)'}`, w.roved]);
  if (w.kind === 'giant') rows.push(['GAS SKIM', `+${RULES.skimFuel} FUEL / cyc`, false]);
  rows.push(['RELAY', w.relay ? 'lit · banks cargo' : `-${beaconCost(s)} PWR`, w.relay]);
  return rows;
}

export function renderSidebar(g, s, view, art) {
  const X = WORLD.w, Y = WORLD.y, W = VIEW.w - WORLD.w, H = VIEW.h - WORLD.y;
  panel(g, X, Y, W, H);
  const tid = view.selected != null && view.selected !== s.ship.at ? view.selected : s.ship.at >= 0 ? s.ship.at : 0;
  const w = s.worlds[tid];
  const isHere = tid === s.ship.at;
  text(g, isHere ? 'DOCKED AT' : 'TARGET', X + 16, Y + 24, f(11), PAL.brass);
  // portrait
  const p = { x: X + 44, y: Y + 62 };
  g.fillStyle = '#16303D';
  g.beginPath(); g.arc(p.x, p.y, 28, 0, Math.PI * 2); g.fill();
  const spr = art.globes.get(w.id);
  if (spr) {
    const sc = Math.min(1, 46 / spr.width * 1.4);
    g.drawImage(spr, p.x - (spr.width * sc) / 2, p.y - (spr.height * sc) / 2, spr.width * sc, spr.height * sc);
  } else {
    g.fillStyle = w.kind === 'monolith' ? '#B9A7F0' : '#E9D8B0';
    g.beginPath(); g.arc(p.x, p.y, 8, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = PAL.brass; g.lineWidth = 1.5;
  g.beginPath(); g.arc(p.x, p.y, 28, 0, Math.PI * 2); g.stroke();
  text(g, w.name.toUpperCase(), X + 82, Y + 52, f(16), PAL.ink);
  const kindName = { haven: 'Home station', ember: 'Ember world', rocky: 'Rock world', ice: 'Ice world', giant: 'Ringed giant', ark: 'Derelict ark', monolith: 'Hidden spindle' }[w.kind];
  text(g, `${kindName} · ${['Ember Reach', 'Glass Shoals', 'Outer Maw'][w.band]}`, X + 82, Y + 70, f(11, false), PAL.inkSoft);
  text(g, `DATA x${RULES.bandMult[w.band]}`, X + 82, Y + 86, f(11), w.band === 2 ? '#2F6F96' : '#A8661E');
  let y = Y + 108;
  for (const [k, v, done] of yieldRows(s, w)) {
    g.fillStyle = done ? 'rgba(31,122,110,0.12)' : 'rgba(184,122,43,0.08)';
    g.fillRect(X + 12, y - 12, W - 24, 20);
    text(g, k, X + 18, y + 2, f(11), PAL.inkSoft);
    text(g, v, X + W - 18, y + 2, f(11), done ? PAL.teal : PAL.ink, 'right');
    y += 22;
  }
  if (!isHere && s.ship.at >= 0) {
    const r = previewJump(s, tid);
    if (r) {
      text(g, 'ROUTE', X + 18, y + 2, f(11), PAL.inkSoft);
      text(g, `-${r.fuel} FUEL · ${r.cycles} CYC${r.sling ? ' · SLING' : ''}`, X + W - 18, y + 2, f(11), r.fuel <= s.ship.fuel ? PAL.ink : PAL.flare, 'right');
      y += 22;
    }
  }
  // captain's call: the live dilemma
  y += 6;
  const wf = warnedFlare(s);
  const hw = s.ship.at >= 0 ? here(s) : w;
  const boxH = 118;
  g.fillStyle = wf ? 'rgba(201,59,43,0.10)' : 'rgba(31,122,110,0.08)';
  g.strokeStyle = wf ? PAL.flare : PAL.teal;
  g.lineWidth = 1.5;
  g.beginPath(); g.roundRect(X + 12, y, W - 24, boxH, 6); g.fill(); g.stroke();
  if (wf) {
    const k = wf.cycle - s.cycle;
    const hull = (wf.super ? RULES.superHull : RULES.flareHull) - (s.has('umbral_plating') ? 1 : 0);
    text(g, `${wf.super ? 'SUPER-FLARE' : 'FLARE'} IN ${k} CYCLE${k > 1 ? 'S' : ''} · CHOOSE`, X + 22, y + 20, f(12), PAL.flare);
    text(g, `A  SHELTER in ${hw.name} umbra`, X + 22, y + 42, f(12), PAL.ink);
    text(g, `0 DMG · spores/rove still open`, X + 40, y + 58, f(11, false), PAL.teal);
    text(g, `B  STAY SUNLIT and work`, X + 22, y + 82, f(12), PAL.ink);
    text(g, `-${hull} HULL · -35% PWR · -50% hold (${Math.round(s.ship.cargo * RULES.flareScramble)})`, X + 40, y + 98, f(11, false), PAL.flare);
  } else {
    text(g, "CAPTAIN'S CALL", X + 22, y + 20, f(12), PAL.teal);
    const lines = [];
    if (s.ship.cargo > 0) lines.push(`${s.ship.cargo} DATA unbanked: reach a relay`);
    if (s.ship.fuel < 20) lines.push('Fuel low: skim a giant or Haven');
    if (s.ship.pwr < 6) lines.push('PWR low: sail sun-side [U] to charge');
    lines.push('Outer Maw pays x5 per find');
    lines.push('Flares are telegraphed 2 cycles out');
    lines.slice(0, 4).forEach((l, i) => text(g, `· ${l}`, X + 22, y + 42 + i * 19, f(11, false), PAL.ink));
  }
  y += boxH + 14;
  // expedition log
  text(g, 'EXPEDITION LOG', X + 16, y + 4, f(11), PAL.brass);
  g.strokeStyle = PAL.brass; g.lineWidth = 1;
  g.beginPath(); g.moveTo(X + 120, y); g.lineTo(X + W - 16, y); g.stroke();
  y += 12;
  const colors = { flare: PAL.flare, safe: PAL.teal, find: '#A8661E', spore: '#178F7E', bank: '#8A6A1E', jump: '#2F6F96', refit: '#6A4FA0', info: PAL.inkSoft };
  const room = Math.floor((VIEW.h - 14 - y) / 34);
  const entries = s.log.slice(-room).reverse();
  g.font = f(11, false);
  for (const e of entries) {
    g.fillStyle = colors[e.kind] || PAL.inkSoft;
    g.beginPath(); g.arc(X + 20, y + 8, 3.5, 0, Math.PI * 2); g.fill();
    text(g, `C${e.cycle}`, X + 28, y + 12, f(11), PAL.brass);
    const words = e.text.split(' ');
    let line = '', ly = y + 12, lines = 0;
    g.font = f(11, false);
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (g.measureText(test).width > W - 80 && line) {
        text(g, line, X + 56, ly, f(11, false), PAL.ink);
        line = word; ly += 14; lines++;
        if (lines >= 2) break;
      } else line = test;
    }
    if (lines < 2) text(g, line, X + 56, ly, f(11, false), PAL.ink);
    y += 34;
  }
}

// The dock: row 1 is actions, row 2 the 12 refits.
export function dockButtons(s, view) {
  const hw = s.ship.at >= 0 ? here(s) : null;
  const sun = s.ship.side === 'sun';
  const route = view.selected != null && view.selected !== s.ship.at ? previewJump(s, view.selected) : null;
  const acts = [
    { id: 'jump', key: 'J', label: 'JUMP', sub: route ? `-${route.fuel} FUEL` : 'pick a world', on: !!route && route.fuel <= s.ship.fuel },
    { id: 'scan', key: 'S', label: sun ? 'SURVEY' : 'SPORES', sub: sun ? `-${RULES.scanCost} PWR` : `-${RULES.sporeCost} PWR`, on: !!hw && hw.kind !== 'haven' && (sun ? !hw.scanned : !!hw.spore && !hw.sporeScanned) },
    { id: 'rove', key: 'R', label: 'ROVE', sub: `-${RULES.roveCost} PWR`, on: !!hw && hw.site && hw.scanned && !hw.roved },
    { id: 'beacon', key: 'B', label: 'BEACON', sub: `-${beaconCost(s)} PWR`, on: !!hw && !hw.relay && (hw.scanned || hw.kind === 'giant') },
    { id: 'skim', key: 'K', label: 'SKIM', sub: `+${RULES.skimFuel} FUEL`, on: !!hw && hw.kind === 'giant' },
    { id: 'side', key: 'U', label: sun ? 'TO UMBRA' : 'TO SUN', sub: sun ? 'shelter' : 'charge', on: true },
    { id: 'wait', key: 'W', label: 'WAIT', sub: '1 cycle', on: true },
    { id: 'codex', key: 'TAB', label: 'CODEX', sub: 'refit tree', on: true },
  ];
  const out = [];
  const x0 = 10, y0 = WORLD.y + WORLD.h + 6, aw = 990 / acts.length;
  acts.forEach((a, i) => out.push({ ...a, kind: 'act', x: x0 + i * aw, y: y0, w: aw - 6, h: 40 }));
  const rw = 990 / REFITS.length;
  REFITS.forEach((r, i) => {
    const av = refitAvailable(s, r);
    const fitted = s.refits.includes(r.id);
    out.push({ id: r.id, kind: 'refit', label: r.short, sub: fitted ? 'FITTED' : `${r.cost} PARTS${av.ok || s.ship.parts >= r.cost ? '' : ''}${!av.ok && av.why.startsWith('NEEDS') ? ' · LOCK' : ''}`, on: av.ok && !!hw && hw.relay, fitted, branch: r.branch, x: x0 + i * rw, y: y0 + 45, w: rw - 4, h: 38 });
  });
  return out;
}

const BRANCH_COL = ['#D9822B', '#3C8F7E', '#2F6F96'];

export function renderDock(g, s, view) {
  const y0 = WORLD.y + WORLD.h;
  g.fillStyle = '#E9DDC2';
  g.fillRect(0, y0, WORLD.w, VIEW.h - y0);
  g.strokeStyle = PAL.brass; g.lineWidth = 1;
  g.beginPath(); g.moveTo(0, y0 + 0.5); g.lineTo(WORLD.w, y0 + 0.5); g.moveTo(0, y0 + 3.5); g.lineTo(WORLD.w, y0 + 3.5); g.stroke();
  for (const b of dockButtons(s, view)) {
    const hover = view.hoverBtn === b.id;
    if (b.kind === 'act') {
      g.fillStyle = b.on ? (hover ? '#FFF6E2' : PAL.vellum) : 'rgba(243,233,210,0.5)';
      g.strokeStyle = b.on ? PAL.brass : 'rgba(184,122,43,0.35)';
      g.lineWidth = 1.2;
      g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 5); g.fill(); g.stroke();
      g.fillStyle = b.on ? PAL.ink : 'rgba(29,34,43,0.35)';
      g.beginPath(); g.roundRect(b.x + 6, b.y + 7, b.key.length > 1 ? 30 : 20, 18, 3); g.fill();
      text(g, b.key, b.x + 6 + (b.key.length > 1 ? 15 : 10), b.y + 17, f(11), PAL.vellum, 'center', 'middle');
      text(g, b.label, b.x + (b.key.length > 1 ? 42 : 32), b.y + 17, f(13), b.on ? PAL.ink : 'rgba(29,34,43,0.4)', 'left', 'middle');
      text(g, b.sub, b.x + (b.key.length > 1 ? 42 : 32), b.y + 32, f(10, false), b.on ? PAL.inkSoft : 'rgba(29,34,43,0.35)', 'left', 'middle');
    } else {
      const col = BRANCH_COL[b.branch];
      g.fillStyle = b.fitted ? col : b.on ? '#FFF6E2' : 'rgba(243,233,210,0.6)';
      g.strokeStyle = col; g.lineWidth = b.fitted || b.on ? 1.5 : 0.8;
      g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 4); g.fill(); g.stroke();
      text(g, b.label, b.x + b.w / 2, b.y + 14, f(10), b.fitted ? '#FFF7E6' : PAL.ink, 'center', 'middle');
      text(g, b.sub, b.x + b.w / 2, b.y + 28, f(9, false), b.fitted ? '#FFF7E6' : PAL.inkSoft, 'center', 'middle');
    }
  }
}

export function renderTitle(g, t) {
  g.fillStyle = 'rgba(8,12,24,0.35)';
  g.fillRect(0, 0, VIEW.w, VIEW.h);
  const x = 300, y = 150, w = 680, h = 400;
  panel(g, x, y, w, h);
  drawShip(g, x + w / 2, y + 86, -0.2, { open: 1, thrust: 0.6, t, scale: 3 });
  text(g, 'HELIOWAKE', x + w / 2, y + 170, f(54), PAL.ink, 'center');
  text(g, 'Sail the golden solar wind. Hide from flares in the eclipse shadows planets cast.', x + w / 2, y + 204, f(14, false), PAL.inkSoft, 'center');
  const lines = [
    'Click a world to plot a route · J / Enter to jump (giants bend it: slingshot)',
    'S survey in sunlight, spores in shadow · R rove · B relay beacon · K skim fuel',
    'U swap sun-side (charge) / umbra (shelter) · W wait · Tab codex · L chronicle',
    'Bank data at relays. Flares are warned 2 cycles ahead. 36 cycles per epoch.',
  ];
  lines.forEach((l, i) => text(g, l, x + w / 2, y + 246 + i * 22, f(13, false), PAL.ink, 'center'));
  const pulse = 0.6 + 0.4 * Math.sin(t * 3);
  g.fillStyle = `rgba(31,122,110,${pulse})`;
  g.beginPath(); g.roundRect(x + w / 2 - 130, y + h - 58, 260, 38, 19); g.fill();
  text(g, 'CLICK OR ENTER TO SET SAIL', x + w / 2, y + h - 38, f(15), '#FFF7E6', 'center', 'middle');
}

// ---------- Solar Codex & Refit Foundry ----------

export function renderCodex(g, s) {
  g.fillStyle = 'rgba(8,12,24,0.5)';
  g.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(g, 14, 14, VIEW.w - 28, VIEW.h - 28);
  text(g, 'SOLAR CODEX & REFIT FOUNDRY', 40, 54, f(26), PAL.ink);
  text(g, `Cycle ${s.cycle}/${s.epoch} · ${s.found.length}/14 specimens · ${s.refits.length}/12 refits · ${s.ship.parts} parts in hold · Tab to close`, 42, 76, f(13, false), PAL.inkSoft);

  // biome matrix
  let x = 40, y = 104;
  text(g, 'BIOME MATRIX', x, y, f(13), PAL.brass);
  const cols = [['BIOME', 0], ['SUNLIT FINDS', 120], ['SHADOW FINDS', 260], ['WIND / RISK', 402], ['DATA', 520]];
  y += 20;
  cols.forEach(([c, dx]) => text(g, c, x + dx, y, f(10), PAL.inkSoft));
  y += 8;
  BIOMES.forEach((b, i) => {
    const ry = y + i * 46;
    g.fillStyle = i % 2 ? 'rgba(184,122,43,0.07)' : 'rgba(184,122,43,0.14)';
    g.fillRect(x - 6, ry, 590, 42);
    g.fillStyle = b.tone;
    g.beginPath(); g.arc(x + 9, ry + 21, 9, 0, Math.PI * 2); g.fill();
    text(g, b.name, x + 24, ry + 25, f(12), PAL.ink);
    wrap(g, b.sun, x + 120, ry + 18, 132, f(11, false), PAL.ink);
    wrap(g, b.shade, x + 260, ry + 18, 136, f(11, false), '#178F7E');
    wrap(g, `${b.wind} · ${b.risk}`, x + 402, ry + 18, 112, f(11, false), PAL.ink);
    text(g, b.mult, x + 520, ry + 25, f(12), PAL.ink);
  });

  // synergy chains
  y = 340;
  text(g, 'RELIC SYNERGY CHAINS', x, y, f(13), PAL.brass);
  SYNERGIES.forEach((sy, i) => {
    const ry = y + 18 + i * 40;
    chip(g, x, ry, 140, sy.from, '#C9A46A');
    g.strokeStyle = PAL.ink; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x + 146, ry + 14); g.lineTo(x + 176, ry + 14); g.stroke();
    g.fillStyle = PAL.ink;
    g.beginPath(); g.moveTo(x + 182, ry + 14); g.lineTo(x + 174, ry + 9); g.lineTo(x + 174, ry + 19); g.fill();
    chip(g, x + 186, ry, 140, sy.to, '#7FB3C9');
    text(g, sy.effect, x + 336, ry + 18, f(11, false), PAL.ink);
  });

  // flare doctrine
  y = 530;
  text(g, 'FLARE DOCTRINE', x, y, f(13), PAL.brass);
  const doc = [
    `Sunlit at impact: -${RULES.flareHull} HULL (super -${RULES.superHull}), -35% PWR, -50% unbanked data, 1 part spoiled`,
    'Inside an umbra cone: 0 damage. Cones swing as worlds orbit each cycle.',
    'Sun-side: +6 PWR / cycle, -50% fuel on outward tailwind. Umbra: no charge.',
    'Slingshot through a giant\'s gravity ring: -33% route fuel (-45% with Grav Keel).',
  ];
  doc.forEach((d, i) => text(g, `· ${d}`, x, y + 22 + i * 20, f(12, false), PAL.ink));

  // refit tree
  const tx = 660, ty = 104;
  text(g, 'SHIP REFIT TREE · 3 BRANCHES · 12 NODES', tx, ty, f(13), PAL.brass);
  REFIT_BRANCHES.forEach((bn, bi) => {
    const cx = tx + bi * 110;
    text(g, bn, cx + 50, ty + 26, f(12), BRANCH_COL[bi], 'center');
    for (let tier = 0; tier < 4; tier++) {
      const r = REFITS.find((o) => o.branch === bi && o.tier === tier);
      const ny = ty + 40 + tier * 74;
      if (tier > 0) {
        g.strokeStyle = BRANCH_COL[bi]; g.lineWidth = 2;
        g.beginPath(); g.moveTo(cx + 50, ny - 16); g.lineTo(cx + 50, ny); g.stroke();
      }
      const fitted = s.refits.includes(r.id);
      const av = refitAvailable(s, r);
      g.fillStyle = fitted ? BRANCH_COL[bi] : av.ok ? '#FFF6E2' : 'rgba(243,233,210,0.7)';
      g.strokeStyle = BRANCH_COL[bi]; g.lineWidth = fitted ? 2 : 1;
      g.beginPath(); g.roundRect(cx, ny, 100, 58, 6); g.fill(); g.stroke();
      text(g, r.name, cx + 50, ny + 18, f(11), fitted ? '#FFF7E6' : PAL.ink, 'center');
      text(g, r.text, cx + 50, ny + 34, f(10, false), fitted ? '#FFF7E6' : PAL.inkSoft, 'center');
      text(g, fitted ? 'FITTED' : `${r.cost} PARTS`, cx + 50, ny + 50, f(10), fitted ? '#FFF7E6' : BRANCH_COL[bi], 'center');
    }
  });

  // specimens
  const sx = 1000, sy0 = 104;
  text(g, `SPECIMENS ${s.found.length}/14`, sx, sy0, f(13), PAL.brass);
  SPECIMENS.forEach((sp, i) => {
    const cx = sx + (i % 2) * 124, cy = sy0 + 22 + Math.floor(i / 2) * 64;
    const got = s.found.includes(sp.id);
    g.fillStyle = got ? 'rgba(31,122,110,0.08)' : 'rgba(29,34,43,0.06)';
    g.beginPath(); g.roundRect(cx, cy, 116, 56, 6); g.fill();
    g.strokeStyle = got ? (sp.sun ? '#D9822B' : '#178F7E') : 'rgba(29,34,43,0.2)';
    g.lineWidth = 1; g.stroke();
    g.fillStyle = got ? sp.hue : 'rgba(29,34,43,0.15)';
    g.beginPath(); g.arc(cx + 20, cy + 24, 12, 0, Math.PI * 2); g.fill();
    if (got) {
      g.fillStyle = 'rgba(255,255,255,0.6)';
      g.beginPath(); g.arc(cx + 16, cy + 20, 4, 0, Math.PI * 2); g.fill();
    } else text(g, '?', cx + 20, cy + 29, f(14), 'rgba(29,34,43,0.4)', 'center');
    wrap(g, got ? sp.name : 'Uncatalogued', cx + 38, cy + 20, 74, f(11), got ? PAL.ink : 'rgba(29,34,43,0.45)');
    text(g, sp.sun ? 'SUNLIT' : 'UMBRA ONLY', cx + 38, cy + 48, f(9), sp.sun ? '#A8661E' : '#178F7E');
  });
}

function chip(g, x, y, w, label, col) {
  g.fillStyle = col;
  g.beginPath(); g.roundRect(x, y, w, 28, 14); g.fill();
  text(g, label, x + w / 2, y + 15, f(11), PAL.ink, 'center', 'middle');
}

function wrap(g, str, x, y, w, font, color) {
  g.font = font;
  const words = str.split(' ');
  let line = '', ly = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (g.measureText(test).width > w && line) {
      text(g, line, x, ly, font, color);
      line = word; ly += 14;
    } else line = test;
  }
  text(g, line, x, ly, font, color);
}

// ---------- Voyage Chronicle & Avoidable-Loss Audit ----------

export function renderChronicle(g, s) {
  const c = chronicle(s);
  g.fillStyle = 'rgba(8,12,24,0.5)';
  g.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(g, 14, 14, VIEW.w - 28, VIEW.h - 28);
  text(g, 'VOYAGE CHRONICLE', 40, 54, f(26), PAL.ink);
  const why = s.over ? (s.endReason === 'LOST' ? 'Hull lost to a flare' : s.endReason === 'EPOCH' ? 'Epoch closed' : 'Recalled') : 'Voyage in progress';
  text(g, `Seed ${s.seed} · ${s.cycle}/${s.epoch} cycles · ${why} · ${s.stats.jumps} jumps · ${s.stats.slings} slingshots saved ${s.stats.fuelSaved} fuel`, 42, 76, f(13, false), PAL.inkSoft);
  // grade seal
  const gx = 1180, gy = 66;
  g.fillStyle = c.grade === 'F' ? PAL.flare : PAL.teal;
  g.beginPath(); g.arc(gx, gy, 40, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#F2C14E'; g.lineWidth = 3;
  g.beginPath(); g.arc(gx, gy, 34, 0, Math.PI * 2); g.stroke();
  text(g, c.grade, gx, gy + 2, f(40), '#FFF7E6', 'center', 'middle');
  text(g, `SCORE ${c.score}`, gx - 54, gy + 6, f(18), PAL.ink, 'right', 'middle');
  // medals
  let mx = 560;
  c.medals.slice(0, 4).forEach((m) => {
    g.font = f(11);
    const w = Math.max(g.measureText(m.name.toUpperCase()).width, 60) + 34;
    g.fillStyle = '#F2C14E';
    g.beginPath(); g.arc(mx + 10, 46, 9, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#8A5A1A'; g.lineWidth = 1.5; g.stroke();
    text(g, m.name.toUpperCase(), mx + 24, 44, f(11), PAL.ink);
    text(g, m.why, mx + 24, 58, f(9, false), PAL.inkSoft);
    mx += Math.max(w, g.measureText(m.why).width + 34);
  });

  // dual time series
  const G = { x: 52, y: 120, w: 600, h: 250 };
  text(g, 'FUEL & POWER vs HULL & FLARES, BY CYCLE', G.x - 10, G.y - 8, f(12), PAL.brass);
  g.fillStyle = 'rgba(22,56,71,0.92)';
  g.fillRect(G.x, G.y, G.w, G.h);
  const n = Math.max(s.epoch, 1);
  const X = (cy) => G.x + (cy / n) * G.w;
  const hist = s.history;
  g.strokeStyle = 'rgba(243,233,210,0.12)'; g.lineWidth = 1;
  for (let i = 0; i <= n; i += 6) { g.beginPath(); g.moveTo(X(i), G.y); g.lineTo(X(i), G.y + G.h); g.stroke(); text(g, `C${i}`, X(i), G.y + G.h + 14, f(10), PAL.inkSoft, 'center'); }
  // flares
  for (const fl of s.flares) {
    if (fl.cycle > n) continue;
    const hit = s.losses.find((l) => l.cycle === fl.cycle);
    g.fillStyle = hit ? 'rgba(201,59,43,0.55)' : 'rgba(78,242,210,0.22)';
    g.fillRect(X(fl.cycle) - 4, G.y, 8, G.h);
    text(g, hit ? (fl.super ? 'SUPER HIT' : 'HIT') : 'SHELTERED', X(fl.cycle), G.y + 12, f(9), hit ? '#FFB0A0' : '#8CF0E0', 'center');
  }
  // hull bars
  for (const h of hist) {
    g.fillStyle = h.hull <= 3 ? 'rgba(201,59,43,0.85)' : 'rgba(60,143,126,0.75)';
    const bh = (h.hull / RULES.hullMax) * 60;
    g.fillRect(X(h.cycle) - 3, G.y + G.h - bh, 6, bh);
  }
  const line = (key, max, col) => {
    g.strokeStyle = col; g.lineWidth = 2.5;
    g.beginPath();
    hist.forEach((h, i) => {
      const yy = G.y + G.h - 70 - (h[key] / max) * (G.h - 90);
      if (i === 0) g.moveTo(X(h.cycle), yy); else g.lineTo(X(h.cycle), yy);
    });
    g.stroke();
  };
  line('fuel', 80, '#F2B23A');
  line('pwr', RULES.pwrMax, '#6FD8E0');
  const maxB = Math.max(40, ...hist.map((h) => h.banked));
  line('banked', maxB, '#F3E9D2');
  [['FUEL', '#F2B23A'], ['PWR', '#6FD8E0'], ['BANKED DATA', '#F3E9D2'], ['HULL', '#3C8F7E']].forEach(([l, col], i) => {
    g.fillStyle = col; g.fillRect(G.x + 10 + i * 110, G.y + G.h - 16, 12, 6);
    text(g, l, G.x + 26 + i * 110, G.y + G.h - 10, f(10), '#F3E9D2');
  });

  // star-route graph
  const M = { x: 690, y: 120, w: 540, h: 250 };
  text(g, `STAR ROUTE · ${new Set(s.routeNodes).size} WORLDS VISITED`, M.x - 6, M.y - 8, f(12), PAL.brass);
  g.fillStyle = 'rgba(22,56,71,0.92)';
  g.fillRect(M.x, M.y, M.w, M.h);
  const P = (w) => {
    const p = worldPos(w, s.cycle);
    return { x: M.x + 14 + (p.x / WORLD.w) * (M.w - 28), y: M.y + 10 + ((p.y - WORLD.y) / WORLD.h) * (M.h - 20) };
  };
  for (const [a, b] of s.tethers) {
    const p = P(s.worlds[a]), q = P(s.worlds[b]);
    g.strokeStyle = 'rgba(242,193,78,0.5)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke();
  }
  g.strokeStyle = '#FFE29A'; g.lineWidth = 1.8;
  g.beginPath();
  s.routeNodes.forEach((id, i) => { const p = P(s.worlds[id]); if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y); });
  g.stroke();
  for (const w of s.worlds) {
    if (w.hidden) continue;
    const p = P(w);
    g.fillStyle = w.visited ? (w.band === 2 ? '#9FD3E0' : w.band === 1 ? '#E8B060' : '#E8854A') : 'rgba(243,233,210,0.3)';
    g.beginPath(); g.arc(p.x, p.y, w.kind === 'giant' ? 7 : 4.5, 0, Math.PI * 2); g.fill();
    if (w.relay) { g.strokeStyle = '#F2C14E'; g.lineWidth = 1.5; g.beginPath(); g.arc(p.x, p.y, 9, 0, Math.PI * 2); g.stroke(); }
  }
  s.routeNodes.slice(1, 14).forEach((id, i) => {
    const p = P(s.worlds[id]);
    text(g, `${i + 1}`, p.x + 7, p.y - 6, f(10), '#FFE29A');
  });
  for (const l of s.losses) {
    const px = M.x + 14 + (l.x / WORLD.w) * (M.w - 28), py = M.y + 10 + ((l.y - WORLD.y) / WORLD.h) * (M.h - 20);
    g.strokeStyle = PAL.flare; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(px - 5, py - 5); g.lineTo(px + 5, py + 5); g.moveTo(px + 5, py - 5); g.lineTo(px - 5, py + 5); g.stroke();
  }

  // score by source
  let y = 412;
  text(g, 'SCORE BY SOURCE', 40, y, f(13), PAL.brass);
  y += 10;
  c.breakdown.rows.forEach((r) => {
    y += 24;
    g.fillStyle = 'rgba(184,122,43,0.1)'; g.fillRect(40, y - 16, 300, 22);
    text(g, r.label, 50, y, f(13, false), PAL.ink);
    text(g, r.note || `+${r.value}`, 330, y, f(13), r.note ? PAL.flare : PAL.ink, 'right');
  });
  y += 30;
  text(g, `TOTAL ${c.score}`, 330, y, f(18), PAL.ink, 'right');
  text(g, `${s.found.length} specimens · ${s.stats.scans} scans · ${s.stats.roves} roves · ${s.stats.flaresDodged} flares sheltered`, 40, y + 34, f(11, false), PAL.inkSoft);

  // avoidable-loss audit
  const ax = 380, ay = 412;
  text(g, 'AVOIDABLE LOSSES & FORECAST AUDIT', ax, ay, f(13), PAL.flare);
  g.strokeStyle = PAL.flare; g.lineWidth = 1.5;
  g.strokeRect(ax - 6, ay + 10, 860, 252);
  const rows = c.audit.rows;
  if (rows.length === 0) {
    text(g, 'No flare was taken after its warning. Every warned impact was sat out in umbra.', ax + 8, ay + 44, f(14, false), PAL.teal);
  }
  rows.slice(0, 5).forEach((r, i) => {
    const ry = ay + 38 + i * 34;
    g.fillStyle = 'rgba(201,59,43,0.09)'; g.fillRect(ax, ry - 18, 848, 28);
    text(g, `C${r.cycle}`, ax + 8, ry, f(14), PAL.flare);
    text(g, `${r.super ? 'SUPER-FLARE' : 'FLARE'} · WARNED ${r.ahead} CYCLE${r.ahead > 1 ? 'S' : ''} AHEAD · SHIP SUNLIT`, ax + 52, ry, f(13), PAL.ink);
    text(g, `-${r.hull} HULL  -${r.pwr} PWR  -${r.data} DATA${r.parts ? `  -${r.parts} PART` : ''}`, ax + 836, ry, f(13), PAL.flare, 'right');
  });
  const tot = c.audit.tot;
  const ty = ay + 228;
  g.fillStyle = 'rgba(201,59,43,0.9)';
  g.beginPath(); g.roundRect(ax, ty - 20, 848, 34, 5); g.fill();
  text(g, `AVOIDABLE TOTAL: -${tot.hull} HULL · -${tot.pwr} PWR · -${tot.data} DATA · -${tot.parts} PARTS  =  -${c.audit.scorePenalty} SCORE`, ax + 12, ty + 2, f(14), '#FFF3E0');
  const unav = s.losses.filter((l) => !l.warned).length;
  text(g, unav ? `${unav} hit(s) came mid-jump before the warning: not counted as avoidable.` : `Sheltering in umbra on warned cycles would have kept the full ${c.score + c.audit.scorePenalty}.`, ax + 8, ty - 34, f(12, false), PAL.inkSoft);
  text(g, s.over ? '[N] NEW VOYAGE   [ESC] BACK TO MAP' : '[L] or [ESC] BACK TO MAP', VIEW.w - 40, VIEW.h - 30, f(12), PAL.brass, 'right');
}
