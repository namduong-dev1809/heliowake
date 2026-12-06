// The editorial print-poster chrome: ivory cards with dark-ink borders, top telemetry bar, target
// sidebar with the captain's call and the expedition log, the action dock with analog gauges and
// the pick-1-of-3 refit draft, and the full screens (title, Turnaround Refit / Field Codex,
// Voyage Chronicle with its flight recorder, forewarned-flare audit and 16 ribbons).

import { CARD, FONT, MONO, PAL, RULES, SERIF, VIEW, WORLD } from './config.js';
import { isDock, SPECIMENS } from './sectorGen.js';
import { BIOMES, RARITY, REFITS, REFIT_BRANCHES, SYNERGIES, draftRefits, refitAvailable, specimenById } from './discoverySystem.js';
import { beaconCost, flareHullDamage, fuelMax, here, hullMax, previewJump, pwrMax, roveCost, scanCost, streakMult, warnedFlare } from './worldEngine.js';
import { chronicle } from './chronicleAudit.js';
import { worldPos } from './solarPhysics.js';
import { drawRefitArt, drawRibbon, drawShip } from './surfaceSprites.js';
import { card } from './renderSpace.js';

const f = (size, bold = true) => `${bold ? 'bold ' : ''}${size}px ${FONT}`;
const serif = (size, style = 'bold') => `${style} ${size}px ${SERIF}`;
const mono = (size, bold = true) => `${bold ? 'bold ' : ''}${size}px ${MONO}`;
const BRANCH_COL = ['#D9822B', '#3C8F7E', '#2F6F96'];
const BRANCH_LIT = ['#F2B23A', '#4EF2D2', '#FF8A6A'];

function panel(g, x, y, w, h, fill = CARD.fill) {
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
  g.strokeStyle = CARD.ink;
  g.lineWidth = 2;
  g.strokeRect(x + 1, y + 1, w - 2, h - 2);
  g.strokeStyle = PAL.brass;
  g.lineWidth = 1;
  g.strokeRect(x + 5.5, y + 5.5, w - 11, h - 11);
}

function text(g, s, x, y, font, color = PAL.ink, align = 'left', base = 'alphabetic') {
  g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = base;
  g.fillText(s, x, y);
}

function bar(g, x, y, w, h, v, max, col, label) {
  g.fillStyle = CARD.recess;
  g.fillRect(x, y, w, h);
  g.fillStyle = col;
  g.fillRect(x, y, Math.max(3, (w * Math.max(0, Math.min(v, max))) / max), h);
  g.strokeStyle = CARD.ink; g.lineWidth = 2;
  g.strokeRect(x, y, w, h);
  text(g, label, x + 7, y + h / 2 + 1, mono(12), CARD.ink, 'left', 'middle');
}

function pill(g, x, y, w, h, fill, label, color = '#FFF7E6', font = f(11)) {
  g.fillStyle = fill;
  g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill();
  g.strokeStyle = CARD.ink; g.lineWidth = 2; g.stroke();
  text(g, label, x + w / 2, y + h / 2 + 1, font, color, 'center', 'middle');
}

export function renderTopBar(g, s) {
  const sh = s.ship;
  g.fillStyle = CARD.fill;
  g.fillRect(0, 0, VIEW.w, WORLD.y);
  g.fillStyle = CARD.ink; g.fillRect(0, WORLD.y - 2, VIEW.w, 2);
  text(g, 'HELIOWAKE', 14, 30, serif(25), CARD.ink);
  text(g, 'SOLAR-SAIL SURVEY', 15, 47, mono(10), PAL.brass);
  const cx = 182;
  text(g, 'CYCLE', cx, 17, mono(10), PAL.inkSoft);
  text(g, `${s.cycle}/${s.epoch}`, cx, 40, serif(22), CARD.ink);
  g.fillStyle = CARD.recess; g.fillRect(cx, 45, 70, 5);
  g.fillStyle = PAL.brass; g.fillRect(cx, 45, (70 * s.cycle) / s.epoch, 5);
  bar(g, 266, 9, 150, 20, sh.fuel, fuelMax(s), '#E8A03A', `FUEL ${sh.fuel}/${fuelMax(s)}`);
  bar(g, 424, 9, 126, 20, sh.pwr, pwrMax(s), '#6FD8E0', `PWR ${sh.pwr}/${pwrMax(s)}`);
  text(g, 'HULL', 560, 20, mono(12), CARD.ink, 'left', 'middle');
  const hm = hullMax(s);
  for (let i = 0; i < RULES.hullMax; i++) {
    g.fillStyle = i >= hm ? 'rgba(29,34,43,0.5)' : i < sh.hull ? (sh.hull <= 3 ? PAL.flare : '#3C8F7E') : CARD.recess;
    g.fillRect(600 + i * 11, 10, 8, 19);
    g.strokeStyle = CARD.ink; g.lineWidth = 1; g.strokeRect(600.5 + i * 11, 10.5, 7, 18);
  }
  text(g, 'DATA', 718, 20, mono(12), CARD.ink, 'left', 'middle');
  text(g, `${sh.banked}`, 758, 21, serif(20), CARD.ink, 'left', 'middle');
  g.font = serif(20);
  const bw = g.measureText(`${sh.banked}`).width;
  text(g, sh.cargo ? `+${sh.cargo} hold` : 'banked', 763 + bw, 21, mono(11), sh.cargo ? '#A8661E' : PAL.inkSoft, 'left', 'middle');
  text(g, 'PARTS', 872, 20, mono(12), CARD.ink, 'left', 'middle');
  text(g, `${sh.parts}`, 920, 21, serif(20), CARD.ink, 'left', 'middle');
  const side = sh.side === 'umbra';
  pill(g, 946, 9, 140, 24, side ? PAL.teal : '#D9822B', side ? 'IN UMBRA · SHELTERED' : 'SUN-SIDE · CHARGING');
  const wf = warnedFlare(s);
  pill(g, 1094, 9, 174, 24, wf ? PAL.flare : CARD.recess, wf ? `${wf.super ? 'SUPER-FLARE' : 'FLARE'} IN ${wf.cycle - s.cycle} CYC` : 'SOLAR WIND STEADY', wf ? '#FFF3E0' : PAL.inkSoft, f(12));
  const charted = s.worlds.filter((w) => w.scanned).length;
  const relays = s.worlds.filter((w) => w.relay && !isDock(w)).length;
  const strip = `16 WORLDS + CAIRN DOCK · ${charted} CHARTED · ${relays} RELAYS · ${s.found.length}/${SPECIMENS.length} SPECIMENS · ${s.refits.length}/12 REFITS · ${s.stats.slings} SLINGS`;
  text(g, strip, 266, 48, mono(10), PAL.inkSoft);
}

const KIND_NAME = { haven: 'Home station', outpost: 'Forward outpost', ember: 'Ember world', rocky: 'Rock world', ice: 'Ice world', giant: 'Ringed giant', ark: 'Derelict ark', monolith: 'Hidden spindle' };

function yieldRows(s, w) {
  const m = RULES.bandMult[w.band];
  const rows = [];
  if (w.kind === 'haven') {
    rows.push(['HOME DOCK', 'refuel · +2 hull', true]);
    rows.push(['RELAY + REFIT', 'banks cargo · clears scorch', true]);
    return rows;
  }
  if (w.kind === 'outpost') {
    rows.push(['RESUPPLY', w.resupplied ? 'used ✓' : `+${RULES.outpostFuel} FUEL +1 HULL (once)`, w.resupplied]);
    rows.push(['RELAY + REFIT', 'banks cargo · clears scorch', true]);
    return rows;
  }
  const mult = streakMult(s);
  const scanVal = w.kind === 'monolith' ? RULES.monolithData : Math.round(RULES.scanData * m * (s.has('long_ear') ? 1.25 : 1) * mult);
  rows.push(['SUN SURVEY', w.scanned ? `${specimenById(w.sun).name} ✓` : `+${scanVal} DATA · -${scanCost(s)} PWR`, w.scanned]);
  rows.push(['UMBRA SPORES', w.spore ? (w.sporeScanned ? `${specimenById(w.spore).name} ✓` : `${specimenById(w.spore).name} +${Math.round(RULES.sporeData * m * (s.has('spore_lens') ? 1.5 : 1) * mult)}`) : 'none in shadow', w.sporeScanned]);
  if (w.site) rows.push(['ROVER SITE', w.roved ? 'extracted ✓' : `+${(w.kind === 'ark' ? 3 : [1, 2, 3][w.band]) + (s.has('rover_drill') ? 1 : 0)} PARTS${w.scanned ? ' · or overdrill' : ' (survey 1st)'}`, w.roved]);
  if (w.kind === 'giant') rows.push(['GAS SKIM', `+${RULES.skimFuel + s.trade('skim')} FUEL / cyc`, false]);
  rows.push(['RELAY', w.relay ? 'lit · banks cargo' : `-${beaconCost(s)} PWR`, w.relay]);
  return rows;
}

function worldBriefRows(s, w) {
  const m = RULES.bandMult[w.band], mult = streakMult(s);
  const rows = [];
  if (w.kind === 'haven') {
    rows.push(['#1F7A6E', 'Haven Spire Relay', 'banks cargo · safe dock']);
    rows.push(['#A8661E', 'Hull & Sail Repair', 'clears scorch · refit bay']);
    return rows;
  }
  if (w.kind === 'outpost') {
    rows.push(['#A8661E', 'Outpost Resupply', w.resupplied ? 'used ✓' : `+${RULES.outpostFuel} FUEL +1 HULL`]);
    rows.push(['#1F7A6E', 'Relay + Refit Bay', 'banks cargo · clears scorch']);
    return rows;
  }
  const scanVal = w.kind === 'monolith' ? RULES.monolithData : Math.round(RULES.scanData * m * (s.has('long_ear') ? 1.25 : 1) * mult);
  if (w.sun) rows.push(['#A8661E', specimenById(w.sun).name, w.scanned ? 'FOUND ✓' : `+${scanVal} DATA`]);
  if (w.spore) {
    const spVal = Math.round(RULES.sporeData * m * (s.has('spore_lens') ? 1.5 : 1) * mult);
    rows.push(['#1F7A6E', specimenById(w.spore).name, w.sporeScanned ? 'FOUND ✓' : `+${spVal} DATA`]);
  }
  if (w.kind === 'monolith') {
    rows.push(['#2F6F96', 'Relay Anchor', w.relay ? 'LIT ✓' : `-${beaconCost(s)} PWR`]);
    rows.push(['#B87A2B', 'Outer Maw Site', 'x5 DATA · Ark Log']);
  } else if (w.site) {
    const parts = (w.kind === 'ark' ? 3 : [1, 2, 3][w.band]) + (s.has('rover_drill') ? 1 : 0);
    rows.push(['#6A4FA0', w.kind === 'ark' ? 'Ark Salvage' : 'Canyon Core', w.roved ? 'EXTRACTED ✓' : `+${parts} PARTS`]);
  } else if (w.kind === 'giant') {
    rows.push(['#2F6F96', 'Gravity Sling', '-45% jump fuel']);
    rows.push(['#1F7A6E', 'Hydrogen Skim', `+${RULES.skimFuel + s.trade('skim')} FUEL / cyc`]);
  }
  return rows.slice(0, 3);
}

export function renderSidebar(g, s, view, art) {
  const X = WORLD.w, Y = WORLD.y, W = VIEW.w - WORLD.w, H = VIEW.h - WORLD.y;
  panel(g, X, Y, W, H);
  const tid = view.selected != null && view.selected !== s.ship.at ? view.selected : s.ship.at >= 0 ? s.ship.at : 0;
  const w = s.worlds[tid];
  const isHere = tid === s.ship.at;
  text(g, isHere ? 'DOCKED AT' : 'TARGET', X + 16, Y + 24, mono(11), PAL.brass);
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
  g.strokeStyle = CARD.ink; g.lineWidth = 2;
  g.beginPath(); g.arc(p.x, p.y, 28, 0, Math.PI * 2); g.stroke();
  text(g, w.name.toUpperCase(), X + 82, Y + 52, serif(17), CARD.ink);
  text(g, `${KIND_NAME[w.kind]} · ${['Ember Reach', 'Glass Shoals', 'Outer Maw'][w.band]}`, X + 82, Y + 70, f(11, false), PAL.inkSoft);
  text(g, `DATA x${RULES.bandMult[w.band]}`, X + 82, Y + 86, mono(11), w.band === 2 ? '#2F6F96' : '#A8661E');
  let y = Y + 108;
  for (const [k, v, done] of yieldRows(s, w)) {
    g.fillStyle = done ? 'rgba(31,122,110,0.12)' : CARD.recess;
    g.fillRect(X + 12, y - 12, W - 24, 20);
    text(g, k, X + 18, y + 2, mono(10), PAL.inkSoft);
    text(g, v, X + W - 18, y + 2, f(11), done ? PAL.teal : CARD.ink, 'right');
    y += 22;
  }
  if (!isHere && s.ship.at >= 0) {
    const r = previewJump(s, tid);
    if (r) {
      text(g, 'ROUTE', X + 18, y + 2, mono(10), PAL.inkSoft);
      text(g, `-${r.fuel} FUEL · ${r.cycles} CYC${r.sling ? ' · SLING' : ''}`, X + W - 18, y + 2, mono(11), r.fuel <= s.ship.fuel ? CARD.ink : PAL.flare, 'right');
      y += 22;
    }
  }
  y += 6;
  const boxH = 118;
  card(g, X + 12, y, W - 27, boxH, CARD.fill);
  g.fillStyle = PAL.teal; g.fillRect(X + 14, y + 2, W - 31, 4);
  text(g, 'DISCOVERABLE SPECIMENS', X + 22, y + 22, mono(11), PAL.teal);
  const brief = worldBriefRows(s, w);
  brief.forEach(([col, label, reward], i) => {
    const ry = y + 40 + i * 24;
    g.fillStyle = CARD.recess;
    g.fillRect(X + 18, ry - 11, W - 39, 20);
    g.fillStyle = col; g.beginPath(); g.arc(X + 26, ry - 1, 3.5, 0, Math.PI * 2); g.fill();
    text(g, label, X + 35, ry + 3, f(11), CARD.ink);
    text(g, reward, X + W - 24, ry + 3, mono(10), reward.includes('✓') ? PAL.teal : col, 'right');
  });
  y += boxH + 16;
  text(g, 'EXPEDITION LOG', X + 16, y + 4, mono(11), PAL.brass);
  g.fillStyle = CARD.ink; g.fillRect(X + 126, y, W - 142, 2);
  y += 12;
  const colors = { flare: PAL.flare, safe: PAL.teal, find: '#A8661E', spore: '#178F7E', bank: '#8A6A1E', jump: '#2F6F96', refit: '#6A4FA0', info: PAL.inkSoft };
  const room = Math.floor((VIEW.h - 14 - y) / 34);
  const entries = s.log.slice(-room).reverse();
  for (const e of entries) {
    g.fillStyle = colors[e.kind] || PAL.inkSoft;
    g.beginPath(); g.arc(X + 20, y + 8, 3.5, 0, Math.PI * 2); g.fill();
    text(g, `C${e.cycle}`, X + 28, y + 12, mono(10), PAL.brass);
    const words = e.text.split(' ');
    let line = '', ly = y + 12, lines = 0;
    g.font = f(11, false);
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (g.measureText(test).width > W - 80 && line) {
        text(g, line, X + 56, ly, f(11, false), CARD.ink);
        line = word; ly += 14; lines++;
        if (lines >= 2) break;
      } else line = test;
    }
    if (lines < 2) text(g, line, X + 56, ly, f(11, false), CARD.ink);
    y += 34;
  }
}

// ---------- the dock: actions, refit draft pills, streak badge and two analog gauges ----------

const DOCK_Y = WORLD.y + WORLD.h;

export function dockButtons(s, view) {
  const hw = s.ship.at >= 0 ? here(s) : null;
  const sun = s.ship.side === 'sun';
  const route = view.selected != null && view.selected !== s.ship.at ? previewJump(s, view.selected) : null;
  const acts = [
    { id: 'jump', key: 'J', label: 'JUMP', sub: route ? `-${route.fuel} FUEL` : 'pick a world', on: !!route && route.fuel <= s.ship.fuel },
    { id: 'scan', key: 'S', label: sun ? 'SURVEY' : 'SPORES', sub: sun ? `-${scanCost(s)} PWR` : `-${RULES.sporeCost} PWR`, on: !!hw && !isDock(hw) && (sun ? !hw.scanned : !!hw.spore && !hw.sporeScanned) },
    { id: 'rove', key: 'R', label: 'ROVE', sub: `-${roveCost(s)} PWR`, on: !!hw && hw.site && hw.scanned && !hw.roved },
    { id: 'beacon', key: 'B', label: 'BEACON', sub: `-${beaconCost(s)} PWR`, on: !!hw && !hw.relay && (hw.scanned || hw.kind === 'giant') },
    { id: 'skim', key: 'K', label: 'SKIM', sub: `+${RULES.skimFuel + s.trade('skim')} FUEL`, on: !!hw && hw.kind === 'giant' },
    { id: 'side', key: 'U', label: sun ? 'UMBRA' : 'TO SUN', sub: sun ? 'shelter' : 'charge', on: true },
    { id: 'wait', key: 'W', label: 'WAIT', sub: '1 cycle', on: true },
    { id: 'codex', key: 'TAB', label: 'REFIT', sub: 'pick 1 of 3', on: true },
  ];
  const out = [];
  const x0 = 10, y0 = DOCK_Y + 6, aw = 800 / acts.length;
  acts.forEach((a, i) => out.push({ ...a, kind: 'act', x: x0 + i * aw, y: y0, w: aw - 6, h: 40 }));
  const draft = draftRefits(s);
  REFIT_BRANCHES.forEach((bn, b) => {
    const r = draft.find((d) => d.branch === b);
    const av = r ? refitAvailable(s, r) : null;
    out.push({ id: r ? r.id : `done${b}`, kind: r ? 'refit' : 'none', branch: b, bname: bn, refit: r, on: !!r && av.ok && !!hw && hw.relay, why: r ? (av.ok && !(hw && hw.relay) ? 'DOCK' : av.why.startsWith('NEEDS') ? 'LOCKED' : `NEED ${r.cost}P`) : 'COMPLETE', x: x0 + b * 197, y: y0 + 46, w: 191, h: 36 });
  });
  return out;
}

function actionIcon(g, id, x, y, col) {
  g.save();
  g.translate(x, y);
  g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 1.8; g.lineCap = 'round';
  const L = (pts) => { g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke(); };
  switch (id) {
    case 'jump': L([[-6, 5], [6, -5]]); L([[0, -5], [6, -5], [6, 1]]); break;
    case 'scan': g.beginPath(); g.arc(-5, 5, 2, 0, Math.PI * 2); g.fill(); for (const r of [5, 9]) { g.beginPath(); g.arc(-5, 5, r, -1.5, 0); g.stroke(); } break;
    case 'rove': g.beginPath(); g.arc(0, 0, 6, 0, Math.PI * 2); g.stroke(); for (let k = 0; k < 3; k++) { const a = k * Math.PI / 1.5; L([[0, 0], [Math.cos(a) * 6, Math.sin(a) * 6]]); } break;
    case 'beacon': L([[-5, 7], [0, -5], [5, 7]]); g.beginPath(); g.arc(0, -5, 2, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(0, -5, 6, -2.4, -0.7); g.stroke(); break;
    case 'skim': g.beginPath(); g.moveTo(0, -7); g.quadraticCurveTo(6, 1, 0, 7); g.quadraticCurveTo(-6, 1, 0, -7); g.fill(); break;
    case 'side': g.beginPath(); g.arc(0, 0, 6, 0.6, Math.PI * 2 - 0.6); g.arc(3, 0, 4, Math.PI * 2 - 1, 1, true); g.fill(); break;
    case 'wait': L([[-5, -7], [5, -7], [-5, 7], [5, 7], [-5, -7]]); break;
    case 'codex': g.strokeRect(-6, -6, 12, 12); L([[0, -6], [0, 6]]); break;
  }
  g.restore();
}

function dial(g, cx, cy, r, v, label, value, zones) {
  // v in [0,1] across a 240-degree sweep
  g.fillStyle = CARD.ink; g.beginPath(); g.arc(cx + 2, cy + 2, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = CARD.fill; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = CARD.ink; g.lineWidth = 2; g.stroke();
  const a0 = Math.PI * 0.75, sweep = Math.PI * 1.5;
  for (const [from, to, col] of zones) {
    g.strokeStyle = col; g.lineWidth = 5;
    g.beginPath(); g.arc(cx, cy, r - 6, a0 + sweep * from, a0 + sweep * to); g.stroke();
  }
  g.strokeStyle = CARD.ink; g.lineWidth = 1;
  for (let i = 0; i <= 8; i++) {
    const a = a0 + (sweep * i) / 8;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * (r - 10), cy + Math.sin(a) * (r - 10)); g.lineTo(cx + Math.cos(a) * (r - 14), cy + Math.sin(a) * (r - 14)); g.stroke();
  }
  const a = a0 + sweep * Math.max(0, Math.min(1, v));
  g.strokeStyle = PAL.flare; g.lineWidth = 2.5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * (r - 9), cy + Math.sin(a) * (r - 9)); g.stroke();
  g.fillStyle = PAL.brass; g.beginPath(); g.arc(cx, cy, 4, 0, Math.PI * 2); g.fill();
  text(g, label, cx, cy + r * 0.42, mono(8), PAL.inkSoft, 'center', 'middle');
  text(g, value, cx, cy + r * 0.72, mono(10), CARD.ink, 'center', 'middle');
}

export function renderDock(g, s, view) {
  const y0 = DOCK_Y;
  g.fillStyle = CARD.recess;
  g.fillRect(0, y0, WORLD.w, VIEW.h - y0);
  g.fillStyle = CARD.ink; g.fillRect(0, y0, WORLD.w, 2);
  for (const b of dockButtons(s, view)) {
    const hover = view.hoverBtn === b.id;
    if (b.kind === 'act') {
      g.fillStyle = b.on ? CARD.ink : 'rgba(29,34,43,0.25)';
      g.fillRect(b.x + 3, b.y + 3, b.w, b.h);
      g.fillStyle = b.on ? (hover ? '#FFF9EC' : CARD.fill) : '#E4D9C0';
      g.fillRect(b.x, b.y, b.w, b.h);
      g.strokeStyle = b.on ? CARD.ink : 'rgba(29,34,43,0.35)'; g.lineWidth = 2;
      g.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
      const kw = b.key.length > 1 ? 28 : 18;
      g.fillStyle = b.on ? CARD.ink : 'rgba(29,34,43,0.35)';
      g.fillRect(b.x + 6, b.y + 7, kw, 17);
      text(g, b.key, b.x + 6 + kw / 2, b.y + 16, mono(10), CARD.fill, 'center', 'middle');
      text(g, b.label, b.x + kw + 11, b.y + 16, f(12), b.on ? CARD.ink : 'rgba(29,34,43,0.4)', 'left', 'middle');
      text(g, b.sub, b.x + 7, b.y + 32, mono(9, false), b.on ? PAL.inkSoft : 'rgba(29,34,43,0.35)', 'left', 'middle');
      actionIcon(g, b.id, b.x + b.w - 12, b.y + 30, b.on ? PAL.brass : 'rgba(29,34,43,0.3)');
    } else {
      const col = BRANCH_COL[b.branch];
      g.fillStyle = CARD.ink; g.fillRect(b.x + 3, b.y + 3, b.w, b.h);
      g.fillStyle = b.on ? (hover ? '#FFF9EC' : CARD.fill) : '#E4D9C0';
      g.fillRect(b.x, b.y, b.w, b.h);
      g.fillStyle = col; g.fillRect(b.x, b.y, 7, b.h);
      g.strokeStyle = CARD.ink; g.lineWidth = 2; g.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
      const r = b.refit;
      text(g, `${b.bname} · ${r ? r.short : 'COMPLETE'}`, b.x + 14, b.y + 13, f(11), CARD.ink, 'left', 'middle');
      text(g, r ? `${r.cost}P · ${r.text.toUpperCase()} · ${b.on ? 'FIT NOW' : b.why}` : '4/4 FITTED', b.x + 14, b.y + 27, mono(8, false), b.on ? col : PAL.inkSoft, 'left', 'middle');
    }
  }
  // clean-sail streak badge
  const tier = Math.min(RULES.streakMax, s.streak);
  const bx = 601, by = y0 + 52;
  g.fillStyle = CARD.ink; g.beginPath(); g.roundRect(bx + 3, by + 3, 207, 36, 18); g.fill();
  g.fillStyle = tier ? PAL.brass : '#CDBF9F'; g.beginPath(); g.roundRect(bx, by, 207, 36, 18); g.fill();
  g.strokeStyle = CARD.ink; g.lineWidth = 2; g.stroke();
  text(g, `CLEAN STREAK x${streakMult(s).toFixed(1)}`, bx + 104, by + 14, f(13), '#FFF7E6', 'center', 'middle');
  text(g, `${s.streak} SHELTERED · SCORCH +${s.scorch * Math.round(RULES.scorch * 100)}%`, bx + 104, by + 28, mono(9), s.scorch ? '#5A1A10' : '#FFF3D6', 'center', 'middle');
  // analog gauges: sail trim against the wind, hull heat / flux
  const route = view.selected != null && view.selected !== s.ship.at ? previewJump(s, view.selected) : null;
  const trim = route ? 1 - Math.min(1, route.fuel / Math.max(1, route.noSling) * 0.9) : s.ship.side === 'sun' ? 0.82 : 0.12;
  dial(g, 862, y0 + 48, 40, trim, 'SAIL TRIM', route ? `${Math.round(trim * 100)}% WIND` : s.ship.side === 'sun' ? 'FULL SAIL' : 'FURLED', [[0, 0.33, '#C9583B'], [0.33, 0.66, '#E8A03A'], [0.66, 1, '#3C8F7E']]);
  const wf = warnedFlare(s);
  const flux = wf ? (wf.super ? 0.95 : 0.78) - (wf.cycle - s.cycle - 1) * 0.12 : 0.18 + s.scorch * 0.14;
  const heat = s.ship.side === 'umbra' ? flux * 0.35 : flux;
  dial(g, 958, y0 + 48, 40, heat, 'HULL HEAT', `FLUX ${Math.round(flux * 100)}%`, [[0, 0.55, '#3C8F7E'], [0.55, 0.8, '#E8A03A'], [0.8, 1, '#C93B2B']]);
}

export function renderTitle(g, t) {
  g.fillStyle = 'rgba(8,12,24,0.4)';
  g.fillRect(0, 0, VIEW.w, VIEW.h);
  const x = 300, y = 140, w = 680, h = 420;
  card(g, x, y, w, h);
  g.strokeStyle = PAL.brass; g.lineWidth = 1; g.strokeRect(x + 8.5, y + 8.5, w - 17, h - 17);
  drawShip(g, x + w / 2, y + 86, -0.2, { open: 1, thrust: 0.6, t, scale: 3.2, glow: true });
  text(g, 'HELIOWAKE', x + w / 2, y + 178, serif(56), CARD.ink, 'center');
  text(g, 'Sail the golden solar wind. Hide from flares in the eclipse shadows planets cast.', x + w / 2, y + 210, serif(16, 'italic'), PAL.inkSoft, 'center');
  const lines = [
    'Click a world to plot a route · J / Enter to jump (giants bend it: slingshot)',
    'S survey in sunlight, spores in shadow · R rove, then 1 bank or 2 overdrill',
    'Flare warned 2 cycles out: 1 dive into umbra, 2 burn through · U swap sides',
    'B relay beacon · K skim · Tab refit draft (1/2/3 pick, F field codex) · L chronicle',
    `Bank data at relays. Cairn Dock resupplies once. ${RULES.warnCycles}-cycle warnings, 48 cycles.`,
  ];
  lines.forEach((l, i) => text(g, l, x + w / 2, y + 246 + i * 22, f(13, false), CARD.ink, 'center'));
  const pulse = 0.75 + 0.25 * Math.sin(t * 3);
  g.globalAlpha = pulse;
  pill(g, x + w / 2 - 140, y + h - 54, 280, 38, PAL.teal, 'CLICK OR ENTER TO SET SAIL', '#FFF7E6', f(15));
  g.globalAlpha = 1;
}

// ---------- Turnaround Refit (pick 1 of 3) and Field Codex ----------

const CARD_X = [40, 300, 560], CARD_Y = 142, CARD_W = 245, CARD_H = 340;

export function codexButtons(s, view) {
  const out = [
    { id: 'refit', kind: 'tab', x: 930, y: 24, w: 160, h: 26 },
    { id: 'field', kind: 'tab', x: 1096, y: 24, w: 150, h: 26 },
  ];
  if (view.codexTab === 'refit') {
    const atRelay = s.ship.at >= 0 && here(s).relay;
    draftRefits(s).forEach((r, i) => {
      if (atRelay && refitAvailable(s, r).ok) out.push({ id: r.id, kind: 'pick', x: CARD_X[i] + 16, y: CARD_Y + CARD_H - 46, w: CARD_W - 32, h: 32 });
    });
  }
  return out;
}

export function renderCodex(g, s, view = { codexTab: 'refit' }) {
  g.fillStyle = 'rgba(8,12,24,0.55)';
  g.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(g, 14, 14, VIEW.w - 28, VIEW.h - 28);
  for (const b of codexButtons(s, view).filter((b) => b.kind === 'tab')) {
    const on = view.codexTab === b.id;
    g.fillStyle = on ? CARD.ink : CARD.fill; g.fillRect(b.x, b.y, b.w, b.h);
    g.strokeStyle = CARD.ink; g.lineWidth = 2; g.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
    text(g, b.id === 'refit' ? '[TAB] REFIT DRAFT' : '[F] FIELD CODEX', b.x + b.w / 2, b.y + 14, mono(11), on ? CARD.fill : CARD.ink, 'center', 'middle');
  }
  if (view.codexTab === 'field') renderField(g, s);
  else renderRefitDraft(g, s);
}

function progressTrack(g, s, x, y, w) {
  const visitedBand = (b) => s.routeNodes.some((id) => s.worlds[id].band === b && !isDock(s.worlds[id]));
  const nodes = [
    ['HAVEN', true],
    ['EMBER REACH', visitedBand(0)],
    ['GLASS SHOALS', visitedBand(1)],
    ['CAIRN DOCK', s.worlds.some((o) => o.kind === 'outpost' && o.visited)],
    ['OUTER MAW', visitedBand(2)],
    ['SPINDLE', s.worlds.some((o) => o.kind === 'monolith' && o.visited)],
  ];
  const step = w / (nodes.length - 1);
  g.fillStyle = CARD.recess; g.fillRect(x, y - 3, w, 6);
  let last = 0;
  nodes.forEach(([, on], i) => { if (on) last = i; });
  g.fillStyle = PAL.brass; g.fillRect(x, y - 3, step * last, 6);
  g.strokeStyle = CARD.ink; g.lineWidth = 1.5; g.strokeRect(x, y - 3, w, 6);
  nodes.forEach(([name, on], i) => {
    const nx = x + i * step;
    g.fillStyle = on ? PAL.brass : CARD.fill;
    g.beginPath(); g.arc(nx, y, 9, 0, Math.PI * 2); g.fill();
    g.strokeStyle = CARD.ink; g.lineWidth = 2; g.stroke();
    if (on) { g.fillStyle = CARD.ink; g.beginPath(); g.arc(nx, y, 3, 0, Math.PI * 2); g.fill(); }
    text(g, name, nx, y + 23, mono(10), on ? CARD.ink : PAL.inkSoft, i === 0 ? 'left' : i === nodes.length - 1 ? 'right' : 'center');
  });
}

function renderRefitDraft(g, s) {
  const atRelay = s.ship.at >= 0 && here(s).relay;
  text(g, 'TURNAROUND REFIT — PICK 1 OF 3', 40, 60, serif(32), CARD.ink);
  text(g, `C${s.cycle}/${s.epoch} · ${atRelay ? `DOCKED AT ${here(s).name.toUpperCase()}` : 'NOT AT A RELAY: FIT AT HAVEN, CAIRN DOCK OR ANY BEACON'} · ${s.ship.parts} PARTS IN HOLD · ${s.refits.length}/12 FITTED`, 42, 84, mono(11), atRelay ? PAL.teal : PAL.flare);
  progressTrack(g, s, 52, 108, 740);
  draftRefits(s).forEach((r, i) => refitCard(g, s, r, i, CARD_X[i], CARD_Y, atRelay));
  blueprint(g, s, 840, CARD_Y, 400, CARD_H);
  // specimen tokens
  const ty = 518;
  text(g, `FIELD SPECIMENS ${s.found.length}/${SPECIMENS.length}`, 40, ty - 16, mono(12), PAL.brass);
  SPECIMENS.forEach((sp, i) => specimenToken(g, sp, 64 + i * 74.6, ty + 28, 22, s.found.includes(sp.id)));
  // the ark log -> spindle chain
  const cy = 646;
  text(g, 'SYNERGY CHAIN', 40, cy + 4, mono(12), PAL.brass);
  const mono0 = s.worlds.find((o) => o.kind === 'monolith');
  const steps = [
    ['WREN ARK', s.worlds.some((o) => o.kind === 'ark' && o.visited)],
    ['ARK LOG', s.found.includes('logbook')],
    ['SPINDLE (+40)', !!mono0 && mono0.scanned],
  ];
  let cx = 160;
  steps.forEach(([l, on], i) => {
    pill(g, cx, cy - 14, 150, 28, on ? PAL.brass : CARD.fill, l, on ? '#FFF7E6' : CARD.ink, f(12));
    if (i < 2) {
      g.strokeStyle = CARD.ink; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(cx + 154, cy); g.lineTo(cx + 182, cy); g.stroke();
      g.fillStyle = CARD.ink; g.beginPath(); g.moveTo(cx + 190, cy); g.lineTo(cx + 180, cy - 6); g.lineTo(cx + 180, cy + 6); g.fill();
    }
    cx += 196;
  });
  text(g, 'also: Spore Lens x1.5 spores · Drill II +1 part · Ring Ice + Cold Tanks +4 skim', 1240, cy + 4, f(11, false), PAL.inkSoft, 'right');
  text(g, '[1] [2] [3] PICK · [F] FIELD CODEX · [TAB] CLOSE', VIEW.w - 40, VIEW.h - 26, mono(11), PAL.brass, 'right');
}

function refitCard(g, s, r, i, x, y, atRelay) {
  const col = BRANCH_COL[r.branch];
  const av = refitAvailable(s, r);
  const can = atRelay && av.ok;
  g.fillStyle = CARD.ink; g.fillRect(x + 5, y + 5, CARD_W, CARD_H);
  card(g, x, y, CARD_W, CARD_H, CARD.fill, false);
  // rarity ribbon
  const rar = RARITY[r.tier];
  g.fillStyle = rar === 'LEGENDARY' ? '#6A4FA0' : rar === 'RARE' ? col : '#8A7A5A';
  g.fillRect(x + 2, y + 2, CARD_W - 4, 26);
  text(g, `${rar} · ${REFIT_BRANCHES[r.branch]}`, x + 12, y + 16, mono(11), '#FFF7E6', 'left', 'middle');
  text(g, `[${i + 1}]`, x + CARD_W - 12, y + 16, mono(12), '#FFF7E6', 'right', 'middle');
  // illustration plate
  g.fillStyle = CARD.recess; g.fillRect(x + 14, y + 38, CARD_W - 28, 118);
  g.strokeStyle = CARD.ink; g.lineWidth = 1.5; g.strokeRect(x + 14, y + 38, CARD_W - 28, 118);
  g.strokeStyle = 'rgba(29,34,43,0.12)'; g.lineWidth = 1;
  for (let k = 1; k < 6; k++) { g.beginPath(); g.moveTo(x + 14, y + 38 + k * 20); g.lineTo(x + CARD_W - 14, y + 38 + k * 20); g.stroke(); }
  drawRefitArt(g, r.id, x + CARD_W / 2, y + 97, 112);
  text(g, r.name, x + CARD_W / 2, y + 184, serif(21), CARD.ink, 'center');
  text(g, `TIER ${r.tier + 1} OF 4`, x + CARD_W / 2, y + 202, mono(10), PAL.inkSoft, 'center');
  g.fillStyle = 'rgba(31,122,110,0.12)'; g.fillRect(x + 14, y + 212, CARD_W - 28, 26);
  text(g, r.text.toUpperCase(), x + CARD_W / 2, y + 226, f(13), PAL.teal, 'center', 'middle');
  g.fillStyle = 'rgba(201,59,43,0.1)'; g.fillRect(x + 14, y + 242, CARD_W - 28, 44);
  text(g, `-${r.cost} PARTS · ${r.text.toUpperCase()}`, x + CARD_W / 2, y + 256, mono(10), CARD.ink, 'center', 'middle');
  text(g, `TRADEOFF: ${r.tradeText}`, x + CARD_W / 2, y + 275, mono(11), PAL.flare, 'center', 'middle');
  const bx = x + 16, by = y + CARD_H - 46, bw = CARD_W - 32;
  g.fillStyle = can ? CARD.ink : 'rgba(29,34,43,0.2)'; g.fillRect(bx + 3, by + 3, bw, 32);
  g.fillStyle = can ? col : '#E4D9C0'; g.fillRect(bx, by, bw, 32);
  g.strokeStyle = CARD.ink; g.lineWidth = 2; g.strokeRect(bx + 1, by + 1, bw - 2, 30);
  text(g, can ? `[${i + 1}] FIT · ${r.cost} PARTS` : !atRelay ? 'DOCK AT A RELAY' : av.why, bx + bw / 2, by + 17, f(13), can ? '#FFF7E6' : PAL.inkSoft, 'center', 'middle');
}

// Top-down ship schematic on deep slate: fitted refits lit by branch, the draft ringed, leader callouts.
const SPOTS = {
  wide_sails: [-78, -8], grav_keel: [0, 58], ion_plume: [0, 92], tacking_vanes: [78, -8],
  umbral_plating: [-16, 8], faraday_vault: [0, 26], cold_tanks: [16, 8], ablative_skin: [0, -46],
  long_ear: [-12, -78], spore_lens: [12, -78], rover_drill: [-30, 46], deep_array: [30, 46],
};

function blueprint(g, s, x, y, w, h) {
  card(g, x, y, w, h, '#102836');
  g.strokeStyle = 'rgba(110,238,248,0.22)'; g.lineWidth = 1;
  for (let gx = x + 20; gx < x + w; gx += 20) { g.beginPath(); g.moveTo(gx, y + 2); g.lineTo(gx, y + h - 2); g.stroke(); }
  for (let gy = y + 20; gy < y + h; gy += 20) { g.beginPath(); g.moveTo(x + 2, gy); g.lineTo(x + w - 2, gy); g.stroke(); }
  text(g, 'SHIP BLUEPRINT · HS-7 SOLAR SCHOONER', x + 14, y + 20, mono(11), '#B8F6FF');
  text(g, `${s.refits.length}/12 FITTED`, x + w - 14, y + 20, mono(11), '#FFD25A', 'right');
  const cx = x + w / 2, cy = y + h / 2 + 12;
  g.save();
  g.translate(cx, cy);
  g.shadowColor = '#59E3F0'; g.shadowBlur = 7;
  g.strokeStyle = '#C4F8FF'; g.lineWidth = 2.6;
  // hull lens, nose up
  g.beginPath(); g.moveTo(0, -96); g.quadraticCurveTo(26, -20, 18, 88); g.lineTo(-18, 88); g.quadraticCurveTo(-26, -20, 0, -96); g.stroke();
  g.beginPath(); g.ellipse(0, -60, 7, 13, 0, 0, Math.PI * 2); g.stroke();
  // wings with ribs
  for (const sg of [-1, 1]) {
    g.beginPath(); g.moveTo(sg * 16, -40); g.bezierCurveTo(sg * 70, -60, sg * 130, -20, sg * 124, 40); g.quadraticCurveTo(sg * 70, 20, sg * 18, 30); g.stroke();
    g.save(); g.shadowBlur = 0; g.strokeStyle = 'rgba(176,246,255,0.75)'; g.lineWidth = 1.5;
    for (let k = 1; k <= 5; k++) { g.beginPath(); g.moveTo(sg * 18, -30 + k * 10); g.lineTo(sg * (40 + k * 16), -48 + k * 16); g.stroke(); }
    g.restore();
  }
  g.shadowBlur = 0;
  g.strokeStyle = 'rgba(242,193,78,0.65)'; g.lineWidth = 1.4;
  g.setLineDash([4, 4]);
  g.beginPath(); g.moveTo(0, -110); g.lineTo(0, 110); g.stroke();
  g.setLineDash([]);
  g.restore();
  const draft = draftRefits(s).map((r) => r.id);
  const fitted = REFITS.filter((r) => s.refits.includes(r.id));
  for (const r of REFITS) {
    const [dx, dy] = SPOTS[r.id];
    const px = cx + dx, py = cy + dy;
    const on = s.refits.includes(r.id);
    if (on) {
      g.save(); g.shadowColor = BRANCH_LIT[r.branch]; g.shadowBlur = 14;
      g.fillStyle = BRANCH_LIT[r.branch]; g.beginPath(); g.arc(px, py, 8, 0, Math.PI * 2); g.fill();
      g.shadowBlur = 0; g.strokeStyle = '#FFF7E6'; g.lineWidth = 1.6; g.stroke();
      g.restore();
    } else {
      g.strokeStyle = draft.includes(r.id) ? '#FFE08A' : 'rgba(176,246,255,0.48)';
      g.lineWidth = draft.includes(r.id) ? 2.4 : 1.2;
      if (draft.includes(r.id)) g.setLineDash([3, 3]);
      g.beginPath(); g.arc(px, py, 6.5, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    }
  }
  // leader callouts for the fitted refits, stacked down both margins
  const left = fitted.filter((r) => SPOTS[r.id][0] <= 0), right = fitted.filter((r) => SPOTS[r.id][0] > 0);
  [[left, x + 12, 'left'], [right, x + w - 12, 'right']].forEach(([list, lx, al]) => {
    list.slice(0, 6).forEach((r, k) => {
      const ly = y + 52 + k * 44;
      const [dx, dy] = SPOTS[r.id];
      g.strokeStyle = BRANCH_LIT[r.branch]; g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(cx + dx, cy + dy); g.lineTo(al === 'left' ? lx + 86 : lx - 86, ly + 4); g.lineTo(al === 'left' ? lx + 80 : lx - 80, ly + 4); g.stroke();
      text(g, r.short, lx, ly, mono(11), BRANCH_LIT[r.branch], al);
      text(g, r.text, lx, ly + 14, f(10, false), '#EAF8FC', al);
    });
  });
  const legend = [['SAILS', 0], ['HULL', 1], ['SENSORS', 2]];
  legend.forEach(([l, b], i) => {
    g.fillStyle = BRANCH_LIT[b]; g.beginPath(); g.arc(x + 20 + i * 90, y + h - 18, 5, 0, Math.PI * 2); g.fill();
    text(g, l, x + 30 + i * 90, y + h - 14, mono(10), '#EAF8FC');
  });
  text(g, '◌ ON OFFER', x + w - 14, y + h - 14, mono(10), '#FFE08A', 'right');
}

function specimenToken(g, sp, x, y, r, got) {
  g.fillStyle = CARD.ink; g.beginPath(); g.arc(x + 2, y + 2, r, 0, Math.PI * 2); g.fill();
  const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.35, 2, x, y, r);
  gr.addColorStop(0, got ? '#FFFFFF' : '#EADEC4');
  gr.addColorStop(0.4, got ? sp.hue : '#D8CCB0');
  gr.addColorStop(1, got ? (sp.sun ? '#5A3A1A' : '#0E2A30') : '#B8AC90');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = CARD.ink; g.lineWidth = 2; g.stroke();
  g.save(); g.translate(x, y);
  g.globalAlpha = got ? 1 : 0.45;
  g.strokeStyle = got ? '#FFF7E6' : '#8A7E66'; g.fillStyle = g.strokeStyle; g.lineWidth = 1.6;
  if (sp.sun) { g.beginPath(); g.moveTo(0, -10); g.lineTo(7, -2); g.lineTo(4, 9); g.lineTo(-4, 9); g.lineTo(-7, -2); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(0, -10); g.lineTo(0, 9); g.stroke(); }
  else { for (const [a, b, rr] of [[0, 2, 4], [-6, -5, 2.6], [6, -4, 2.2], [-5, 7, 1.8], [6, 6, 2]]) { g.beginPath(); g.arc(a, b, rr, 0, Math.PI * 2); g.fill(); } }
  g.restore();
  text(g, got ? sp.name : '· · ·', x, y + r + 14, f(9), got ? CARD.ink : PAL.inkSoft, 'center');
  text(g, sp.sun ? 'SUN' : 'UMBRA', x, y + r + 25, mono(8), sp.sun ? '#A8661E' : '#178F7E', 'center');
}

function renderField(g, s) {
  text(g, 'FIELD CODEX', 40, 60, serif(32), CARD.ink);
  text(g, `Cycle ${s.cycle}/${s.epoch} · ${s.found.length}/${SPECIMENS.length} specimens · biomes, synergies and flare doctrine`, 42, 84, mono(11), PAL.inkSoft);
  let x = 40, y = 116;
  text(g, 'BIOME MATRIX', x, y, mono(12), PAL.brass);
  const cols = [['BIOME', 0], ['SUNLIT FINDS', 130], ['SHADOW FINDS', 300], ['WIND / RISK', 470], ['DATA', 620]];
  y += 20;
  cols.forEach(([c, dx]) => text(g, c, x + dx, y, mono(10), PAL.inkSoft));
  y += 8;
  BIOMES.forEach((b, i) => {
    const ry = y + i * 50;
    g.fillStyle = i % 2 ? CARD.fill : CARD.recess;
    g.fillRect(x - 6, ry, 690, 46);
    g.fillStyle = b.tone;
    g.beginPath(); g.arc(x + 9, ry + 23, 9, 0, Math.PI * 2); g.fill();
    g.strokeStyle = CARD.ink; g.lineWidth = 1.5; g.stroke();
    text(g, b.name, x + 24, ry + 27, serif(14), CARD.ink);
    wrap(g, b.sun, x + 130, ry + 20, 160, f(11, false), CARD.ink);
    wrap(g, b.shade, x + 300, ry + 20, 160, f(11, false), '#178F7E');
    wrap(g, `${b.wind} · ${b.risk}`, x + 470, ry + 20, 140, f(11, false), CARD.ink);
    text(g, b.mult, x + 620, ry + 27, mono(12), CARD.ink);
  });
  g.strokeStyle = CARD.ink; g.lineWidth = 2; g.strokeRect(x - 6, y, 690, 200);
  y = 384;
  text(g, 'RELIC SYNERGY CHAINS', x, y, mono(12), PAL.brass);
  SYNERGIES.forEach((sy, i) => {
    const ry = y + 16 + i * 38;
    pill(g, x, ry, 150, 28, '#C9A46A', sy.from, CARD.ink);
    g.strokeStyle = CARD.ink; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x + 156, ry + 14); g.lineTo(x + 184, ry + 14); g.stroke();
    pill(g, x + 190, ry, 150, 28, '#7FB3C9', sy.to, CARD.ink);
    text(g, sy.effect, x + 352, ry + 18, f(12, false), CARD.ink);
  });
  y = 566;
  text(g, 'FLARE DOCTRINE', x, y, mono(12), PAL.brass);
  const doc = [
    `Sunlit at impact: -${RULES.flareHull} HULL (super -${RULES.superHull}), -${Math.round(RULES.flarePwrLoss * 100)}% PWR, -${Math.round(RULES.flareScramble * 100)}% unbanked data, 1 part; sails scorch +${Math.round(RULES.scorch * 100)}% fuel.`,
    `Inside an umbra cone: 0 damage and the clean streak grows (+${Math.round(RULES.streakStep * 100)}% data, up to +${RULES.streakMax * 10}%).`,
    'Sun-side: +6 PWR / cycle, cheap outward tailwind. Umbra: no charge. Cones swing as worlds orbit.',
    `A LOST voyage keeps only ${Math.round(RULES.lostBankKeep * 100)}% of banked data. Haven and Cairn Dock patch scorched sails.`,
  ];
  doc.forEach((d, i) => text(g, `· ${d}`, x, y + 22 + i * 21, f(12, false), CARD.ink));
  // specimen ledger on the right: 2 columns x 8
  const sx = 760, sy0 = 116;
  text(g, `SPECIMEN LEDGER ${s.found.length}/${SPECIMENS.length}`, sx, sy0, mono(12), PAL.brass);
  SPECIMENS.forEach((sp, i) => {
    const cx = sx + (i % 2) * 240, cy = sy0 + 14 + Math.floor(i / 2) * 68;
    const got = s.found.includes(sp.id);
    card(g, cx, cy, 228, 58, got ? CARD.fill : CARD.recess, got);
    specimenMini(g, sp, cx + 28, cy + 29, 17, got);
    text(g, got ? sp.name : 'Uncatalogued', cx + 54, cy + 25, serif(14), got ? CARD.ink : PAL.inkSoft);
    text(g, sp.sun ? 'SUNLIT SURVEY' : 'UMBRA ONLY', cx + 54, cy + 44, mono(10), sp.sun ? '#A8661E' : '#178F7E');
  });
}

function specimenMini(g, sp, x, y, r, got) {
  const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.35, 1, x, y, r);
  gr.addColorStop(0, got ? '#FFFFFF' : '#EADEC4');
  gr.addColorStop(0.45, got ? sp.hue : '#D8CCB0');
  gr.addColorStop(1, got ? '#2A2A2A' : '#B8AC90');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = CARD.ink; g.lineWidth = 1.5; g.stroke();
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

// ---------- Voyage Chronicle: seal, flight recorder, route replay, score bars, audit, ribbons ----------

const RIBBON_COL = ['#2F4F86', '#D9822B', '#B8862B', '#2F6F96', '#178F7E', '#6A4FA0', '#8A5A2A', '#A8661E', '#5A4FA0', '#3C8F7E', '#C9583B', '#B87A2B', '#4A7A9A', '#7A5A3A', '#3C5A6A', '#9A3A4A'];

// Best score across voyages, read once when a voyage first shows its chronicle.
function bestCheck(s, score) {
  if (s.bestPrev !== undefined || !s.over) return;
  let prev = 0;
  try { prev = Number(localStorage.getItem('heliowake.best')) || 0; } catch { prev = 0; }
  s.bestPrev = prev;
  s.newBest = score > prev && s.endReason !== 'LOST';
  try { if (s.newBest) localStorage.setItem('heliowake.best', String(score)); } catch { /* storage off: no record */ }
}

export function renderChronicle(g, s) {
  const c = chronicle(s);
  bestCheck(s, c.score);
  g.fillStyle = 'rgba(8,12,24,0.55)';
  g.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(g, 14, 14, VIEW.w - 28, VIEW.h - 28);
  text(g, 'VOYAGE CHRONICLE', 40, 58, serif(32), CARD.ink);
  const why = s.over ? (s.endReason === 'LOST' ? 'Hull lost to a flare' : s.endReason === 'EPOCH' ? 'Epoch closed' : 'Recalled') : 'Voyage in progress';
  const worlds = new Set(s.routeNodes.filter((id) => s.worlds[id].kind !== 'haven')).size;
  text(g, `SEED ${s.seed} · ${s.cycle}/${s.epoch} CYCLES · ${why.toUpperCase()} · ${worlds} WORLDS · ${s.found.length}/${SPECIMENS.length} SPECIMENS · ${s.stats.slings} SLINGS SAVED ${s.stats.fuelSaved} FUEL`, 42, 84, mono(11), PAL.inkSoft);
  // seal + score
  const gx = 1176, gy = 70;
  g.fillStyle = CARD.ink; g.beginPath(); g.arc(gx + 3, gy + 3, 44, 0, Math.PI * 2); g.fill();
  g.fillStyle = c.grade === 'F' ? PAL.flare : c.grade === 'S' ? '#B8862B' : PAL.teal;
  g.beginPath(); g.arc(gx, gy, 44, 0, Math.PI * 2); g.fill();
  g.strokeStyle = CARD.ink; g.lineWidth = 2; g.stroke();
  g.strokeStyle = '#FFF3D6'; g.lineWidth = 2.5; g.beginPath(); g.arc(gx, gy, 37, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 1; g.beginPath(); g.arc(gx, gy, 32, 0, Math.PI * 2); g.stroke();
  text(g, c.grade, gx, gy + 3, serif(46), '#FFF7E6', 'center', 'middle');
  text(g, 'SCORE', 1108, 42, mono(11), PAL.inkSoft, 'right');
  text(g, `${c.score}`, 1108, 86, serif(44), CARD.ink, 'right');
  if (s.newBest) {
    g.save();
    g.translate(gx - 14, gy + 32);
    g.rotate(-0.22);
    g.fillStyle = CARD.ink; g.fillRect(-48, -11, 104, 24);
    g.fillStyle = '#D9452B'; g.fillRect(-50, -13, 104, 24);
    g.strokeStyle = CARD.ink; g.lineWidth = 2; g.strokeRect(-50, -13, 104, 24);
    text(g, 'NEW BEST!', 2, 0, f(13), '#FFF7E6', 'center', 'middle');
    g.restore();
  }
  flightRecorder(g, s, 40, 128, 580, 215);
  routeReplay(g, s, 640, 128, 300, 215);
  scoreBars(g, c, 956, 128, 284, 215);
  audit(g, s, c, 40, 362, 1200, 126);
  ribbonStrip(g, s, c, 40, 504);
}

function frame(g, x, y, w, h, title, fill = '#163847') {
  text(g, title, x, y - 7, mono(11), PAL.brass);
  card(g, x, y, w, h, fill);
}

// Solar flux per cycle: calm wind plus a ramp through each flare's warning window.
function fluxAt(s, cy) {
  let v = 0.22 + 0.06 * Math.sin(cy * 1.3 + s.seed);
  for (const fl of s.flares) {
    const d = fl.cycle - cy;
    if (d >= 0 && d <= RULES.warnCycles) v = Math.max(v, (fl.super ? 1 : 0.78) * (1 - d * 0.28));
    else if (d === -1) v = Math.max(v, 0.4);
  }
  return Math.min(1, v);
}

function flightRecorder(g, s, x, y, w, h) {
  frame(g, x, y, w, h, 'FLIGHT RECORDER: SOLAR FLUX & HEAT vs HULL & DATA');
  const n = Math.max(s.epoch, 1);
  const X = (cy) => x + 10 + (cy / n) * (w - 20);
  const top = y + 30, plotH = h - 88;
  const Y = (v) => top + plotH - v * plotH;
  g.strokeStyle = 'rgba(243,233,210,0.1)'; g.lineWidth = 1;
  for (let i = 0; i <= n; i += 8) { g.beginPath(); g.moveTo(X(i), y + 2); g.lineTo(X(i), y + h - 2); g.stroke(); text(g, `C${i}`, X(i), y + h - 5, mono(9), 'rgba(243,233,210,0.6)', 'center'); }
  // flux area
  g.fillStyle = 'rgba(226,90,40,0.35)';
  g.beginPath(); g.moveTo(X(0), Y(0));
  for (let cy = 0; cy <= n; cy++) g.lineTo(X(cy), Y(fluxAt(s, cy)));
  g.lineTo(X(n), Y(0)); g.closePath(); g.fill();
  g.strokeStyle = '#FF7A4A'; g.lineWidth = 1.6; g.stroke();
  // hull heat: rises sunlit, cools in shade, spikes on a hit
  let heat = 0.2;
  g.strokeStyle = '#FFD27A'; g.lineWidth = 2; g.setLineDash([5, 3]);
  g.beginPath();
  s.history.forEach((hh, i) => {
    heat += hh.sun ? 0.07 : -0.09;
    if (hh.flare && s.losses.some((l) => l.cycle === hh.cycle)) heat += 0.55;
    heat = Math.max(0.05, Math.min(1, heat * 0.96));
    if (i === 0) g.moveTo(X(hh.cycle), Y(heat)); else g.lineTo(X(hh.cycle), Y(heat));
  });
  g.stroke(); g.setLineDash([]);
  g.strokeStyle = '#FF4A3A'; g.lineWidth = 1.2; g.setLineDash([8, 4]);
  g.beginPath(); g.moveTo(x + 4, Y(0.8)); g.lineTo(x + w - 4, Y(0.8)); g.stroke(); g.setLineDash([]);
  tag(g, 'CRITICAL HEAT', x + 12, Y(0.8) + 10, '#FF8A7A');
  // flare spikes
  for (const fl of s.flares) {
    if (fl.cycle > Math.max(s.cycle, 1)) continue;
    const hit = s.losses.find((l) => l.cycle === fl.cycle);
    g.fillStyle = hit ? '#FF4A3A' : '#4EF2D2';
    g.beginPath(); g.moveTo(X(fl.cycle), Y(fl.super ? 1 : 0.8) - 2); g.lineTo(X(fl.cycle) - 5, Y(fl.super ? 1 : 0.8) - 10); g.lineTo(X(fl.cycle) + 5, Y(fl.super ? 1 : 0.8) - 10); g.fill();
    if (hit) tag(g, `C${fl.cycle} HIT`, X(fl.cycle) + 7, Y(fl.super ? 1 : 0.8) - 8 + 13 * (s.losses.indexOf(hit) % 2), '#FFB0A0');
  }
  // fuel / power / data lines
  const maxB = Math.max(40, ...s.history.map((hh) => hh.banked + hh.cargo));
  const line = (fn, col) => {
    g.strokeStyle = col; g.lineWidth = 2;
    g.beginPath();
    s.history.forEach((hh, i) => { const yy = Y(fn(hh)); if (i === 0) g.moveTo(X(hh.cycle), yy); else g.lineTo(X(hh.cycle), yy); });
    g.stroke();
  };
  line((hh) => hh.fuel / 95, '#F2B23A');
  line((hh) => hh.pwr / RULES.pwrMax, '#6FD8E0');
  line((hh) => (hh.banked + hh.cargo) / maxB, '#F5EFE0');
  // hull bars
  const base = y + h - 16;
  for (const hh of s.history) {
    const bh = (Math.max(0, hh.hull) / RULES.hullMax) * 36;
    g.fillStyle = hh.hull <= 4 ? '#E0503A' : '#3C8F7E';
    g.fillRect(X(hh.cycle) - 3, base - bh, 6, bh);
  }
  [['FLUX', '#FF7A4A'], ['HEAT', '#FFD27A'], ['FUEL', '#F2B23A'], ['PWR', '#6FD8E0'], ['DATA', '#F5EFE0'], ['HULL', '#3C8F7E']].forEach(([l, col], i) => {
    g.fillStyle = col; g.fillRect(x + 12 + i * 70, y + 10, 10, 6);
    text(g, l, x + 26 + i * 70, y + 17, mono(9), '#F5EFE0');
  });
}

// A chart label on a dark chip so plot lines never run through its letters.
function tag(g, str, x, y, col) {
  g.font = mono(9);
  g.fillStyle = 'rgba(14,26,43,0.92)';
  g.fillRect(x - 3, y - 9, g.measureText(str).width + 6, 12);
  text(g, str, x, y, mono(9), col);
}

function routeReplay(g, s, x, y, w, h) {
  const n = s.routeNodes.length - 1;
  frame(g, x, y, w, h, `STAR ROUTE REPLAY · ${n} LEGS`);
  const P = (wd) => {
    const p = worldPos(wd, s.cycle);
    return { x: x + 12 + (p.x / WORLD.w) * (w - 24), y: y + 12 + ((p.y - WORLD.y) / WORLD.h) * (h - 24) };
  };
  for (const [a, b] of s.tethers) {
    const p = P(s.worlds[a]), q = P(s.worlds[b]);
    g.strokeStyle = 'rgba(242,193,78,0.35)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke();
  }
  g.strokeStyle = '#FFD27A'; g.lineWidth = 2;
  g.beginPath();
  s.routeNodes.forEach((id, i) => { const p = P(s.worlds[id]); if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y); });
  g.stroke();
  for (const wd of s.worlds) {
    if (wd.hidden) continue;
    const p = P(wd);
    g.fillStyle = wd.visited ? '#F2C14E' : 'rgba(243,233,210,0.25)';
    g.beginPath(); g.arc(p.x, p.y, wd.kind === 'giant' ? 6 : 4, 0, Math.PI * 2); g.fill();
    if (wd.visited) { g.strokeStyle = CARD.ink; g.lineWidth = 1; g.stroke(); }
  }
  const seen = new Set();
  s.routeNodes.slice(1).forEach((id, i) => {
    if (seen.has(id) || seen.size >= 13) return;
    seen.add(id);
    const p = P(s.worlds[id]);
    text(g, `${i + 1}`, p.x + 6, p.y - 5, mono(9), '#FFE29A');
  });
  for (const l of s.losses) {
    const px = x + 12 + (l.x / WORLD.w) * (w - 24), py = y + 12 + ((l.y - WORLD.y) / WORLD.h) * (h - 24);
    g.strokeStyle = '#FF4A3A'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(px - 6, py - 6); g.lineTo(px + 6, py + 6); g.moveTo(px + 6, py - 6); g.lineTo(px - 6, py + 6); g.stroke();
  }
  text(g, `${seen.size} WORLDS · X = FLARE HIT`, x + w - 8, y + h - 8, mono(9), '#F5EFE0', 'right');
}

function scoreBars(g, c, x, y, w, h) {
  frame(g, x, y, w, h, 'SCORE BY SOURCE', CARD.fill);
  const rows = c.breakdown.rows;
  const max = Math.max(1, ...rows.map((r) => r.value), c.audit.scorePenalty);
  const rowH = 30, lw = 96;
  const all = [...rows.filter((r) => !r.note), { label: 'Forfeit to flares', value: -c.audit.scorePenalty }];
  all.forEach((r, i) => {
    const ry = y + 14 + i * rowH;
    text(g, r.label.replace('Specimens ', 'Specimens\n').split('\n')[0], x + 10, ry + 12, f(10), CARD.ink);
    const bw = ((w - lw - 56) * Math.abs(r.value)) / max;
    g.fillStyle = r.value < 0 ? PAL.flare : ['#B8862B', '#E8A03A', '#178F7E', '#3C8F7E'][i % 4];
    g.fillRect(x + lw, ry + 2, Math.max(2, bw), 16);
    g.strokeStyle = CARD.ink; g.lineWidth = 1.5; g.strokeRect(x + lw, ry + 2, Math.max(2, bw), 16);
    text(g, `${r.value < 0 ? '' : '+'}${r.value}`, x + lw + Math.max(2, bw) + 5, ry + 14, mono(11), r.value < 0 ? PAL.flare : CARD.ink);
  });
  const ty = y + h - 22;
  g.fillStyle = CARD.ink; g.fillRect(x + 8, ty - 8, w - 16, 2);
  text(g, 'TOTAL', x + 10, ty + 10, mono(12), CARD.ink);
  text(g, `${c.score}`, x + w - 12, ty + 12, serif(20), CARD.ink, 'right');
}

function audit(g, s, c, x, y, w, h) {
  card(g, x, y, w, h, '#FBF1E8');
  g.fillStyle = PAL.flare; g.fillRect(x + 2, y + 2, w - 4, 6);
  text(g, 'AVOIDABLE LOSSES & FORECAST AUDIT', x + 14, y + 28, serif(17), PAL.flare);
  const rows = c.audit.rows;
  const unav = s.losses.filter((l) => !l.warned).length;
  text(g, `${rows.length} forewarned hit${rows.length === 1 ? '' : 's'} · ${s.stats.flaresDodged} flares sheltered${unav ? ` · ${unav} unwarned mid-jump hit(s) not counted` : ''}`, x + w - 14, y + 28, mono(10), PAL.inkSoft, 'right');
  if (!rows.length) {
    text(g, 'No flare was taken after its warning. Every warned impact was sat out in umbra.', x + 14, y + 66, serif(16, 'italic'), PAL.teal);
  }
  rows.slice(0, 2).forEach((r, i) => {
    const ry = y + 40 + i * 28;
    g.fillStyle = 'rgba(201,59,43,0.12)'; g.fillRect(x + 12, ry, w - 24, 24);
    text(g, `C${r.cycle}`, x + 22, ry + 17, mono(13), PAL.flare);
    text(g, `${r.super ? 'SUPER-FLARE' : 'FLARE'} · WARNED ${r.ahead} CYCLE${r.ahead > 1 ? 'S' : ''} AHEAD · SHIP SUNLIT · SAILS SCORCHED`, x + 74, ry + 17, f(12), CARD.ink);
    text(g, `-${r.hull} HULL  -${r.pwr} PWR  -${r.data} DATA${r.parts ? `  -${r.parts} PART` : ''}`, x + w - 24, ry + 17, mono(12), PAL.flare, 'right');
  });
  if (rows.length > 2) text(g, `+${rows.length - 2} more`, x + w - 24, y + 38, mono(9), PAL.flare, 'right');
  const tot = c.audit.tot;
  const by = y + h - 32;
  g.fillStyle = PAL.flare; g.fillRect(x + 12, by, w - 24, 24);
  text(g, `AVOIDABLE TOTAL -${tot.hull} HULL · -${tot.pwr} PWR · -${tot.data} DATA · -${tot.parts} PARTS = -${c.audit.scorePenalty} SCORE`, x + 22, by + 13, mono(12), '#FFF3E0', 'left', 'middle');
  text(g, `COUNTERFACTUAL: SHELTERED ON WARNED CYCLES = ${c.score + c.audit.scorePenalty}`, x + w - 22, by + 13, mono(12), '#FFF3E0', 'right', 'middle');
}

function ribbonStrip(g, s, c, x, y) {
  const earned = c.ribbons.filter((r) => r.earned).length;
  text(g, `16-RIBBON STRIP · ${earned}/16 RIBBONS EARNED`, x, y + 8, mono(12), PAL.brass);
  text(g, s.over ? '[N] NEW VOYAGE · [ESC] MAP' : '[L] / [ESC] BACK TO MAP', x + 1200, y + 8, mono(11), PAL.brass, 'right');
  c.ribbons.forEach((r, i) => {
    const cx = x + (i % 8) * 150, cy = y + 22 + Math.floor(i / 8) * 86;
    card(g, cx, cy, 142, 78, r.earned ? CARD.fill : CARD.recess, r.earned);
    drawRibbon(g, cx + 26, cy + 26, 15, RIBBON_COL[i], r.icon, r.earned);
    wrap(g, r.name.toUpperCase(), cx + 50, cy + 22, 88, f(10), r.earned ? CARD.ink : PAL.inkSoft);
    wrap(g, r.why, cx + 50, cy + 52, 88, f(9, false), r.earned ? PAL.inkSoft : 'rgba(90,82,70,0.6)');
  });
}
