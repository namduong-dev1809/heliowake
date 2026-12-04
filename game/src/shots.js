// Screenshot scenes (?shot=cover|crisis|codex|chronicle&seed=N): the careful autopilot plays the
// real rules forward, then the view is frozen on the moment worth showing.

import * as E from './worldEngine.js';
import { honestStep } from './autopilot.js';
import { RULES } from './config.js';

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
    playUntil(s, () => s.cycle >= 8 && E.warnedFlare(s) && E.warnedFlare(s).cycle - s.cycle === 2 && s.ship.at >= 0);
    s.ship.side = 'umbra';
    view.selected = bestSlingTarget(s);
    view.scanAnim = { age: 0.7, spore: false };
  } else if (name === 'crisis') {
    // stop as soon as the super-flare is telegraphed, then play the textbook answer by hand:
    // survey in sunlight while it is still 2 cycles out, duck into umbra and rove as it lands
    playUntil(s, () => {
      const f = E.warnedFlare(s);
      return f && f.super && s.ship.at >= 0;
    });
    const w = E.here(s);
    if (E.warnedFlare(s).cycle - s.cycle === 2 && w.site && !w.scanned && s.ship.pwr >= RULES.scanCost) {
      s.ship.side = 'sun';
      E.scan(s);
    }
    s.ship.side = 'umbra';
    while (!s.over && E.warnedFlare(s)) {
      if (w.site && w.scanned && !w.roved && s.ship.pwr >= RULES.roveCost) E.rove(s);
      else E.wait(s);
    }
    const rv = s.rover || { id: s.ship.at, parts: 2, data: 8 };
    view.roverInset = { id: rv.id, age: 1, yieldText: `CORE +${rv.parts} PARTS +${rv.data} DATA` };
    const hit = s.losses.find((l) => l.super);
    view.flareBurst = { age: 0.5, super: true, text: hit ? `CORONAL SUPER-FLARE · HULL STRUCK -${hit.hull}` : `CORONAL SUPER-FLARE · SHELTERED IN ${E.here(s).name.toUpperCase()} UMBRA · 0 DMG` };
    view.selected = null;
  } else if (name === 'codex') {
    playUntil(s, () => s.cycle >= 26);
    ctx.setScreen('codex');
  } else if (name === 'chronicle') {
    // a bolder captain: works through the mid-epoch warnings, then plays carefully
    playUntil(s, () => s.cycle >= 9);
    playUntil(s, () => s.cycle >= 21, { heedFlares: false });
    playUntil(s, () => s.over);
    ctx.setScreen('chronicle');
  }
  view.frozen = true;
}
