// Draws the world canvas: star glow, solar-wind streamlines that stop dead in eclipse cones,
// flare wavefronts, relay tethers, worlds, the slingshot route preview with its delta math,
// and the schooner itself.

import { FONT, MONO, PAL, RULES, STAR, WORLD } from './config.js';
import { anchorPos, inUmbra, routePoint, sunDir, umbraCone, worldPos } from './solarPhysics.js';
import { drawArk, drawHaven, drawMonolith, drawRing, drawRoverDiorama, drawShip } from './surfaceSprites.js';
import { previewJump, warnedFlare, nextFlare } from './worldEngine.js';
import { specimenById } from './discoverySystem.js';
import { makeRng } from './random.js';

export function makeWind(seed, n = 300) {
  const rng = makeRng(seed + 55);
  const parts = [];
  for (let i = 0; i < n; i++) {
    parts.push({ r: rng.range(STAR.r, 1250), a: rng.range(-0.62, 0.62), sp: rng.range(70, 150), len: rng.range(10, 26) });
  }
  return parts;
}

export function stepWind(parts, dt) {
  for (const p of parts) {
    p.r += p.sp * dt;
    if (p.r > 1250) p.r = STAR.r + ((p.a * 9973) % 1 + 1) % 1 * 40;
  }
}

function drawStar(g, t) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  const pulse = 1 + Math.sin(t * 0.8) * 0.03;
  const gl = g.createRadialGradient(STAR.x, STAR.y, STAR.r * 0.6, STAR.x, STAR.y, 420 * pulse);
  gl.addColorStop(0, 'rgba(255,243,196,0.95)');
  gl.addColorStop(0.32, 'rgba(255,184,77,0.55)');
  gl.addColorStop(0.62, 'rgba(232,111,44,0.18)');
  gl.addColorStop(1, 'rgba(232,111,44,0)');
  g.fillStyle = gl;
  g.fillRect(0, WORLD.y, 520, WORLD.h);
  // corona streamers
  for (let i = 0; i < 9; i++) {
    const a = -0.7 + i * 0.175 + Math.sin(t * 0.3 + i) * 0.02;
    const len = 300 + 60 * Math.sin(t * 0.7 + i * 1.7);
    const x1 = STAR.x + Math.cos(a) * STAR.r, y1 = STAR.y + Math.sin(a) * STAR.r;
    const x2 = STAR.x + Math.cos(a) * (STAR.r + len), y2 = STAR.y + Math.sin(a) * (STAR.r + len);
    const lg = g.createLinearGradient(x1, y1, x2, y2);
    lg.addColorStop(0, 'rgba(255,220,140,0.35)');
    lg.addColorStop(1, 'rgba(255,220,140,0)');
    g.strokeStyle = lg;
    g.lineWidth = 10 + (i % 3) * 6;
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  }
  g.restore();
  // the limb of the star at the west edge
  g.save();
  const lg = g.createRadialGradient(STAR.x, STAR.y, STAR.r - 10, STAR.x, STAR.y, STAR.r + 70);
  lg.addColorStop(0, 'rgba(255,250,225,1)');
  lg.addColorStop(0.4, 'rgba(255,214,120,0.9)');
  lg.addColorStop(1, 'rgba(255,184,77,0)');
  g.fillStyle = lg;
  g.beginPath(); g.arc(STAR.x, STAR.y, STAR.r + 70, 0, Math.PI * 2); g.fill();
  g.restore();
}

function drawOrbits(g, s) {
  g.save();
  g.setLineDash([2, 7]);
  g.lineWidth = 1;
  for (const w of s.worlds) {
    if (w.hidden || w.kind === 'haven') continue;
    g.strokeStyle = w.band === 2 ? 'rgba(160,200,230,0.16)' : 'rgba(255,220,170,0.16)';
    g.beginPath();
    g.arc(STAR.x, STAR.y, w.r, -0.62, 0.62);
    g.stroke();
  }
  g.restore();
}

function drawWind(g, s, wind, t) {
  g.save();
  g.lineCap = 'round';
  for (const p of wind) {
    const x = STAR.x + Math.cos(p.a) * p.r, y = STAR.y + Math.sin(p.a) * p.r;
    if (x < -10 || x > WORLD.w + 10 || y < WORLD.y || y > WORLD.y + WORLD.h) continue;
    if (inUmbra({ x, y }, s.worlds, s.cycle)) continue;
    const fade = Math.max(0, 1 - (p.r - STAR.r) / 1150);
    g.strokeStyle = `rgba(255,${200 + Math.round(30 * fade)},120,${0.18 + 0.5 * fade})`;
    g.lineWidth = 1 + fade * 1.4;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - Math.cos(p.a) * p.len, y - Math.sin(p.a) * p.len);
    g.stroke();
  }
  g.restore();
  void t;
}

function drawCones(g, s, t) {
  for (const w of s.worlds) {
    if (w.hidden) continue;
    const c = umbraCone(w, s.cycle);
    const grad = g.createLinearGradient(c.c.x, c.c.y, c.apex.x, c.apex.y);
    grad.addColorStop(0, 'rgba(8,12,34,0.86)');
    grad.addColorStop(0.7, 'rgba(12,18,46,0.72)');
    grad.addColorStop(1, 'rgba(12,18,46,0.2)');
    g.fillStyle = grad;
    g.beginPath(); g.moveTo(c.a.x, c.a.y); g.lineTo(c.apex.x, c.apex.y); g.lineTo(c.b.x, c.b.y); g.closePath(); g.fill();
    // bright refraction edges
    g.save();
    g.strokeStyle = 'rgba(247,185,85,0.75)';
    g.lineWidth = 1.3;
    g.shadowColor = 'rgba(247,185,85,0.8)';
    g.shadowBlur = 6;
    g.beginPath(); g.moveTo(c.a.x, c.a.y); g.lineTo(c.apex.x, c.apex.y); g.lineTo(c.b.x, c.b.y); g.stroke();
    g.restore();
    // spores that only show in shadow
    if (w.spore) {
      const rng = makeRng(w.id * 31);
      for (let i = 0; i < 22; i++) {
        const along = rng.range(0.15, 0.8), across = rng.range(-0.6, 0.6) * (1 - along);
        const x = c.c.x + c.d.x * c.len * along + -c.d.y * w.radius * across;
        const y = c.c.y + c.d.y * c.len * along + c.d.x * w.radius * across;
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.7 + i));
        g.fillStyle = w.sporeScanned ? `rgba(78,242,210,${0.35 * tw})` : `rgba(78,242,210,${0.9 * tw})`;
        g.beginPath(); g.arc(x, y, i % 4 === 0 ? 2.2 : 1.3, 0, Math.PI * 2); g.fill();
      }
    }
  }
}

function drawFlare(g, s, view, t) {
  const f = warnedFlare(s);
  const burst = view.flareBurst;
  g.save();
  if (burst) {
    const age = burst.age;
    const r = STAR.r + age * 900;
    const band = 240;
    const fg = g.createRadialGradient(STAR.x, STAR.y, Math.max(1, r - band), STAR.x, STAR.y, r);
    fg.addColorStop(0, 'rgba(201,59,43,0)');
    fg.addColorStop(0.75, burst.super ? 'rgba(232,70,40,0.55)' : 'rgba(232,90,40,0.38)');
    fg.addColorStop(1, 'rgba(255,214,120,0.8)');
    g.fillStyle = fg;
    g.beginPath(); g.arc(STAR.x, STAR.y, r, 0, Math.PI * 2); g.arc(STAR.x, STAR.y, Math.max(1, r - band), 0, Math.PI * 2, true); g.fill();
    if (burst.super) {
      g.fillStyle = 'rgba(201,59,43,0.16)';
      g.fillRect(0, WORLD.y, WORLD.w, WORLD.h);
    }
    if (burst.text) {
      g.font = `bold 17px ${FONT}`;
      const tw = g.measureText(burst.text).width + 40;
      const bx = WORLD.w / 2 - tw / 2 + 60, by = WORLD.y + 14;
      g.fillStyle = 'rgba(160,36,24,0.94)';
      g.beginPath(); g.roundRect(bx, by, tw, 34, 6); g.fill();
      g.strokeStyle = '#FFD27A'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = '#FFF3E0'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(burst.text, bx + tw / 2, by + 18);
    }
  }
  if (f) {
    const k = f.cycle - s.cycle;
    const r = STAR.r + (k <= 1 ? 420 : 250) + Math.sin(t * 3) * 6;
    g.strokeStyle = f.super ? 'rgba(255,90,60,0.95)' : 'rgba(232,111,44,0.9)';
    g.lineWidth = f.super ? 5 : 3;
    g.setLineDash([16, 9]);
    g.shadowColor = 'rgba(255,120,60,0.9)';
    g.shadowBlur = 12;
    g.beginPath(); g.arc(STAR.x, STAR.y, r, -0.75, 0.75); g.stroke();
    g.setLineDash([]);
    g.shadowBlur = 0;
    // telegraph arrow and tag
    const ay = WORLD.y + 30;
    const ax = STAR.x + Math.sqrt(Math.max(0, r * r - (ay - STAR.y) ** 2));
    g.strokeStyle = PAL.flare; g.lineWidth = 2.5;
    g.setLineDash([6, 5]);
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + 120, ay); g.stroke();
    g.setLineDash([]);
    g.fillStyle = PAL.flare;
    g.beginPath(); g.moveTo(ax + 132, ay); g.lineTo(ax + 120, ay - 7); g.lineTo(ax + 120, ay + 7); g.fill();
    const label = `${f.super ? 'SUPER-FLARE' : 'FLARE'} IN ${k} CYCLE${k > 1 ? 'S' : ''}`;
    g.font = `bold 14px ${FONT}`;
    const tw = g.measureText(label).width;
    g.fillStyle = 'rgba(201,59,43,0.95)';
    g.beginPath(); g.roundRect(ax + 140, ay - 13, tw + 16, 26, 4); g.fill();
    g.fillStyle = '#FFF3E0';
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillText(label, ax + 148, ay + 1);
  }
  g.restore();
}

function drawGravityRings(g, s, slingId, t) {
  for (const w of s.worlds) {
    if (w.kind !== 'giant') continue;
    const p = worldPos(w, s.cycle);
    g.save();
    const active = w.id === slingId;
    g.strokeStyle = active ? 'rgba(255,214,120,0.95)' : 'rgba(255,214,120,0.32)';
    g.lineWidth = active ? 2 : 1;
    g.setLineDash(active ? [] : [4, 6]);
    g.lineDashOffset = -t * 10;
    g.beginPath(); g.arc(p.x, p.y, w.gravR, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(p.x, p.y, w.gravR + 10, 0, Math.PI * 2); g.globalAlpha = 0.4; g.stroke();
    g.restore();
  }
}

function drawTethers(g, s, t) {
  g.save();
  g.lineCap = 'round';
  for (const [a, b] of s.tethers) {
    const p = worldPos(s.worlds[a], s.cycle), q = worldPos(s.worlds[b], s.cycle);
    g.strokeStyle = 'rgba(242,193,78,0.35)';
    g.lineWidth = 7;
    g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke();
    g.strokeStyle = 'rgba(255,226,150,0.95)';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke();
    g.strokeStyle = 'rgba(89,227,240,0.9)';
    g.lineWidth = 1;
    g.setLineDash([3, 14]);
    g.lineDashOffset = -t * 30;
    g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke();
    g.setLineDash([]);
  }
  for (const w of s.worlds) {
    if (!w.relay || w.kind === 'haven') continue;
    const p = worldPos(w, s.cycle);
    const bx = p.x + w.radius * 0.8 + 6, by = p.y - w.radius * 0.8 - 6;
    g.fillStyle = '#F2C14E';
    g.strokeStyle = '#4A2E14';
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(bx, by - 7); g.lineTo(bx + 5, by); g.lineTo(bx, by + 7); g.lineTo(bx - 5, by); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = `rgba(89,227,240,${0.5 + 0.5 * Math.sin(t * 4 + w.id)})`;
    g.beginPath(); g.arc(bx, by, 2, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

function drawWorlds(g, s, art, view, t) {
  for (const w of s.worlds) {
    if (w.hidden) continue;
    const p = worldPos(w, s.cycle);
    const ang = Math.atan2(STAR.y - p.y, STAR.x - p.x);
    // contact shadow for 2.5D depth
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.beginPath(); g.ellipse(p.x + 5, p.y + w.radius * 0.95, w.radius * 0.9, w.radius * 0.22, 0, 0, Math.PI * 2); g.fill();
    if (w.kind === 'giant') drawRing(g, p.x, p.y, w, false);
    if (w.kind === 'ark') drawArk(g, p.x, p.y, ang, t);
    else if (w.kind === 'monolith') drawMonolith(g, p.x, p.y, t);
    else if (w.kind === 'haven') drawHaven(g, p.x, p.y, t);
    else {
      const spr = art.globes.get(w.id);
      g.drawImage(spr, p.x - spr.width / 2, p.y - spr.height / 2);
    }
    if (w.kind === 'giant') drawRing(g, p.x, p.y, w, true);
    if (view.selected === w.id || view.hover === w.id) {
      g.save();
      g.strokeStyle = view.selected === w.id ? '#FFE29A' : 'rgba(255,226,154,0.6)';
      g.lineWidth = 1.6;
      g.setLineDash([5, 4]);
      g.lineDashOffset = t * 8;
      g.beginPath(); g.arc(p.x, p.y, w.radius + 9, 0, Math.PI * 2); g.stroke();
      g.restore();
    }
    drawLabel(g, s, w, p);
  }
}

function drawLabel(g, s, w, p) {
  g.save();
  g.font = `bold 12px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  const y = p.y + w.radius + (w.kind === 'giant' ? 10 : 7);
  const name = w.name.toUpperCase();
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(10,14,24,0.85)';
  g.strokeText(name, p.x, y);
  g.fillStyle = w.visited ? '#F3E9D2' : '#D8C9A8';
  g.fillText(name, p.x, y);
  // status pips: surveyed, spores, roved, relay
  const pips = [];
  if (w.kind !== 'haven') pips.push(w.scanned ? '#F2B23A' : 'rgba(243,233,210,0.35)');
  if (w.spore) pips.push(w.sporeScanned ? '#4EF2D2' : 'rgba(78,242,210,0.45)');
  if (w.site) pips.push(w.roved ? '#E8854A' : 'rgba(232,133,74,0.35)');
  const total = pips.length * 8;
  pips.forEach((c, i) => {
    g.fillStyle = c;
    g.beginPath(); g.arc(p.x - total / 2 + 4 + i * 8, y + 18, 2.6, 0, Math.PI * 2); g.fill();
  });
  g.restore();
}

function routeVerdict(s, r) {
  const f = warnedFlare(s) || nextFlare(s);
  if (!f) return { text: 'NO FLARE AHEAD', safe: true };
  const arrive = s.cycle + r.cycles;
  if (f.cycle > arrive) {
    const warned = f.cycle - s.cycle <= RULES.warnCycles;
    if (!warned) return { text: 'CLEAR SKY', safe: true };
    return s.ship.side === 'umbra' ? { text: `UMBRA SAFE T+${r.cycles}`, safe: true } : { text: `ARRIVE SUN-SIDE, FLARE T+${f.cycle - s.cycle}`, safe: false };
  }
  const k = f.cycle - s.cycle;
  const p = k === r.cycles ? anchorPos(r.target, s.ship.side, f.cycle) : routePoint(r, k / r.cycles);
  const shaded = inUmbra(p, s.worlds, f.cycle);
  if (f.cycle - s.cycle > RULES.warnCycles) return { text: 'CLEAR SKY', safe: true };
  return shaded ? { text: `UMBRA SAFE T+${k}`, safe: true } : { text: `FLARE HITS T+${k}`, safe: false };
}

function drawRoute(g, s, r, t) {
  if (!r) return;
  g.save();
  g.lineCap = 'round';
  const ok = r.fuel <= s.ship.fuel;
  g.strokeStyle = ok ? 'rgba(255,226,150,0.35)' : 'rgba(201,59,43,0.4)';
  g.lineWidth = 8;
  g.beginPath(); g.moveTo(r.pts[0].x, r.pts[0].y);
  for (const p of r.pts) g.lineTo(p.x, p.y);
  g.stroke();
  g.strokeStyle = ok ? '#FFE29A' : '#E05A40';
  g.lineWidth = 2.4;
  g.setLineDash([10, 7]);
  g.lineDashOffset = -t * 30;
  g.beginPath(); g.moveTo(r.pts[0].x, r.pts[0].y);
  for (const p of r.pts) g.lineTo(p.x, p.y);
  g.stroke();
  g.setLineDash([]);
  // turn pips
  g.font = `bold 11px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let k = 1; k <= r.cycles; k++) {
    const p = routePoint(r, k / r.cycles);
    g.fillStyle = '#1D222B';
    g.strokeStyle = '#FFE29A';
    g.lineWidth = 1.5;
    g.beginPath(); g.arc(p.x, p.y, 9, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#FFE29A';
    g.fillText(`T${k}`, p.x, p.y + 0.5);
  }
  // delta math callout
  const v = routeVerdict(s, r);
  const left = s.ship.fuel - r.fuel;
  const pct = Math.round((1 - r.fuel / Math.max(1, r.noSling)) * 100);
  const line1 = r.sling ? `SLING ${r.sling.name.toUpperCase()}  -${r.fuel} FUEL (-${pct}%)` : `JUMP  -${r.fuel} FUEL`;
  const line2 = ok ? `FUEL ${s.ship.fuel} -> ${left}  ·  +${r.sunlitCycles * RULES.transitCharge} PWR  ·  ${r.cycles} CYC` : `NEED ${r.fuel} FUEL, HAVE ${s.ship.fuel}`;
  const anchor = routePoint(r, 0.55);
  g.font = `bold 13px ${FONT}`;
  const w = Math.max(g.measureText(line1).width, g.measureText(line2).width, g.measureText(v.text).width) + 22;
  let bx = anchor.x + 18, by = anchor.y - 74;
  if (bx + w > WORLD.w - 8) bx = anchor.x - w - 18;
  if (by < WORLD.y + 8) by = anchor.y + 22;
  g.fillStyle = 'rgba(243,233,210,0.95)';
  g.strokeStyle = PAL.brass;
  g.lineWidth = 1.5;
  g.beginPath(); g.roundRect(bx, by, w, 62, 5); g.fill(); g.stroke();
  g.strokeStyle = 'rgba(184,122,43,0.7)';
  g.beginPath(); g.moveTo(anchor.x, anchor.y); g.lineTo(bx + (bx > anchor.x ? 0 : w), by + 31); g.stroke();
  g.textAlign = 'left';
  g.fillStyle = PAL.ink;
  g.fillText(line1, bx + 11, by + 13);
  g.font = `12px ${FONT}`;
  g.fillStyle = ok ? PAL.inkSoft : PAL.flare;
  g.fillText(line2, bx + 11, by + 31);
  g.font = `bold 12px ${FONT}`;
  g.fillStyle = v.safe ? PAL.teal : PAL.flare;
  g.fillText(v.text, bx + 11, by + 49);
  g.restore();
}

function drawShipNow(g, s, view, t) {
  let p, ang, thrust = 0;
  const j = view.jumpAnim;
  if (j && j.age < j.dur) {
    const k = Math.min(1, j.age / j.dur);
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    p = routePoint(j.route, e);
    const q = routePoint(j.route, Math.min(1, e + 0.02));
    ang = Math.atan2(q.y - p.y, q.x - p.x);
    thrust = 1;
    // wake
    g.save();
    g.strokeStyle = 'rgba(78,242,210,0.45)';
    g.lineWidth = 2;
    g.beginPath();
    for (let i = 0; i <= 20; i++) {
      const pt = routePoint(j.route, Math.max(0, e - 0.25 + (i / 20) * 0.25));
      if (i === 0) g.moveTo(pt.x, pt.y); else g.lineTo(pt.x, pt.y);
    }
    g.stroke();
    g.restore();
  } else {
    p = s.shipPos();
    const d = sunDir(p);
    ang = Math.atan2(d.y, d.x) + Math.sin(t * 0.9) * 0.06;
    p = { x: p.x + Math.sin(t * 1.3) * 1.5, y: p.y + Math.cos(t * 1.1) * 1.5 };
    thrust = view.thrustHint || 0;
  }
  const shaded = inUmbra(p, s.worlds, s.cycle);
  if (!shaded) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    const gl = g.createRadialGradient(p.x, p.y, 2, p.x, p.y, 30);
    gl.addColorStop(0, 'rgba(255,214,120,0.5)');
    gl.addColorStop(1, 'rgba(255,214,120,0)');
    g.fillStyle = gl;
    g.beginPath(); g.arc(p.x, p.y, 30, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  drawShip(g, p.x, p.y, ang, { open: shaded ? 0.45 : 1, thrust, t, scale: 1.5 });
  // sonar ring
  const sc = view.scanAnim;
  if (sc && sc.age < 2.2) {
    for (let i = 0; i < 3; i++) {
      const a = sc.age - i * 0.35;
      if (a < 0) continue;
      const rr = 10 + a * 70;
      g.strokeStyle = sc.spore ? `rgba(78,242,210,${Math.max(0, 0.9 - a * 0.45)})` : `rgba(89,227,240,${Math.max(0, 0.9 - a * 0.45)})`;
      g.lineWidth = 2.5;
      g.beginPath(); g.arc(p.x, p.y, rr, 0, Math.PI * 2); g.stroke();
    }
  }
  return p;
}

function drawPops(g, view) {
  g.save();
  g.font = `bold 15px ${FONT}`;
  g.textAlign = 'center';
  for (const pop of view.pops) {
    const a = Math.max(0, 1 - pop.age / 2.2);
    g.globalAlpha = a;
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(10,14,24,0.9)';
    g.strokeText(pop.text, pop.x, pop.y - pop.age * 24);
    g.fillStyle = pop.color;
    g.fillText(pop.text, pop.x, pop.y - pop.age * 24);
  }
  g.restore();
}

export function renderSpace(g, s, view, art) {
  const t = view.t;
  g.save();
  g.beginPath(); g.rect(WORLD.x, WORLD.y, WORLD.w, WORLD.h); g.clip();
  g.drawImage(art.nebula, WORLD.x, WORLD.y);
  drawStar(g, t);
  drawOrbits(g, s);
  drawFlare(g, s, view, t);
  drawWind(g, s, view.wind, t);
  drawCones(g, s, t);
  const route = view.selected != null && !view.jumpAnim && !s.over ? previewJump(s, view.selected) : null;
  drawGravityRings(g, s, route && route.sling ? route.sling.id : -1, t);
  drawTethers(g, s, t);
  drawWorlds(g, s, art, view, t);
  drawRoute(g, s, route, t);
  drawShipNow(g, s, view, t);
  drawPops(g, view);
  if (view.roverInset) {
    const w = s.worlds[view.roverInset.id];
    const spec = specimenById(w.sun);
    drawRoverDiorama(g, 14, WORLD.y + WORLD.h - 196, 340, 182, w, t, {
      site: w.kind === 'ark' ? 'SALVAGE BAY' : `${spec ? spec.name.split(' ')[0].toUpperCase() : 'BASALT'} RIDGE`,
      button: w.kind === 'ark' ? '[R] SALVAGE HULL' : '[R] EXTRACT CORE',
      yield: view.roverInset.yieldText,
    });
  }
  g.restore();
  return { route };
}

export { MONO };
