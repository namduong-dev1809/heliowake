// Screenshot scenes (?shot=cover|crisis|codex|chronicle&seed=N): the careful autopilot plays the
// real rules forward, then the view is frozen on the moment worth showing.

import * as E from './worldEngine.js';
import { honestStep } from './autopilot.js';

function playUntil(s, stop, opts, max = 400) {
  for (let i = 0; i < max && !s.over && !stop(); i++) honestStep(s, opts);
}

function bestSlingTarget(s) {
  let best = null, bs = -Infinity;
  for (const w of s.worlds) {
    if (w.id === s.ship.at || w.hidden) continue;
    const r = E.previewJump(s, w.id);
    if (!r || r.fuel > s.ship.fuel) continue;
    const sc = (r.sling ? 100 : 0) + (w.scanned ? 0 : 20) + w.band * 10 - r.cycles * 8;
    if (sc > bs) { bs = sc; best = w.id; }
  }
  return best;
}

export function runShot(name, ctx) {
  const { s, view } = ctx;
  ctx.setScreen('play');
  view.t = 3.2;
  if (name === 'cover') {
    playUntil(s, () => s.cycle >= 8 && s.ship.banked >= 100 && s.ship.cargo >= 25 && E.warnedFlare(s) && E.warnedFlare(s).cycle - s.cycle === 2 && s.ship.at >= 0);
    s.ship.side = 'umbra';
    view.selected = bestSlingTarget(s);
    view.scanAnim = { age: 0.7, spore: false };
  } else if (name === 'crisis') {
    // stop as soon as the super-flare is telegraphed at a site worth roving, survey it in sunlight,
    // duck into umbra, sit the flare out, then open the surface ops stage on the live [1]/[2] call
    playUntil(s, () => {
      const f = E.warnedFlare(s);
      return f && f.super && s.ship.at >= 0;
    });
    const w = E.here(s);
    if (w.site && !w.scanned && s.ship.pwr >= E.scanCost(s)) { s.ship.side = 'sun'; E.scan(s); }
    s.ship.side = 'umbra';
    while (!s.over && E.warnedFlare(s)) E.wait(s);
    while (!s.over && E.roveBlock(s) && /PWR/.test(E.roveBlock(s))) E.wait(s);
    if (!E.roveBlock(s)) view.roverStage = { id: s.ship.at, age: 0, result: null };
    else view.roverStage = { id: s.ship.at, age: 0, result: { parts: 3, data: 15, hull: 0, deep: false } };
    const hit = s.losses.find((l) => l.super);
    view.flareBurst = { age: 0.5, super: true, text: hit ? `CORONAL SUPER-FLARE · HULL STRUCK -${hit.hull}` : `CORONAL SUPER-FLARE · SHELTERED IN ${E.here(s).name.toUpperCase()} UMBRA · 0 DMG` };
    view.selected = null;
  } else if (name === 'codex') {
    playUntil(s, () => s.cycle >= 26 && s.ship.at >= 0 && E.here(s).relay && s.ship.parts >= 3);
    view.codexTab = 'refit';
    ctx.setScreen('codex');
  } else if (name === 'chronicle') {
    // a captain who gambles twice: stays sunlit through the first two warned flares after C12,
    // then plays the rest carefully
    const gambles = s.flares.filter((f) => f.cycle >= 12 && !f.super).slice(0, 2).map((f) => f.cycle);
    for (let i = 0; i < 600 && !s.over; i++) {
      const f = E.warnedFlare(s);
      if (f && gambles.includes(f.cycle) && s.ship.at >= 0) {
        if (s.ship.side !== 'sun') E.toggleSide(s);
        honestStep(s, { heedFlares: false });
      } else honestStep(s);
    }
    ctx.setScreen('chronicle');
  }
  view.frozen = true;
}
