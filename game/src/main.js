// HELIOWAKE boot: canvas and letterbox, the frame loop, turning orders into engine actions with
// their animations and sounds, the screens, and window.__game for playtests.

import { VIEW, WORLD } from './config.js';
import * as E from './worldEngine.js';
import { bakeNebula, bakeWorldSprites } from './surfaceSprites.js';
import { makeWind, renderSpace, stepWind } from './renderSpace.js';
import { dockButtons, renderChronicle, renderCodex, renderDock, renderSidebar, renderTitle, renderTopBar } from './renderHudAndScreens.js';
import { bindInput, pickButton, pickWorld } from './input.js';
import { initAudio, sfx } from './audio.js';
import { runShot } from './shots.js';
import { worldPos } from './solarPhysics.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let seed = Number(params.get('seed')) || 7;

let s, art, view;

function start(newSeed) {
  seed = newSeed;
  s = E.newVoyage(seed);
  art = { nebula: bakeNebula(seed), globes: bakeWorldSprites(s.worlds) };
  view = { t: 0, wind: makeWind(seed), selected: null, hover: null, hoverBtn: null, pops: [], jumpAnim: null, scanAnim: null, flareBurst: null, roverInset: null, screen: 'title', frozen: false };
  for (let i = 0; i < 60; i++) stepWind(view.wind, 0.1);
}

function resize() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}

function pop(text, color) {
  const p = s.shipPos();
  view.pops.push({ x: p.x, y: p.y - 26, text, color, age: 0 });
}

// Run one engine action and dress it with animation and sound.
function act(name, arg) {
  if (view.screen !== 'play') return;
  const before = { cycle: s.cycle, cargo: s.ship.cargo, banked: s.ship.banked, hull: s.ship.hull, log: s.log.length };
  let res;
  switch (name) {
    case 'jump': {
      if (view.selected == null || view.selected === s.ship.at) { sfx.deny(); return; }
      const r = E.previewJump(s, view.selected);
      res = E.jump(s, view.selected);
      if (res.ok) { view.jumpAnim = { route: r, age: 0, dur: 0.8 + r.cycles * 0.35 }; sfx.whoosh(); view.selected = null; }
      break;
    }
    case 'scan': res = E.scan(s); if (res.ok) { view.scanAnim = { age: 0, spore: s.lastScan.spore }; (s.lastScan.spore ? sfx.spore : sfx.ping)(); pop(res.msg, s.lastScan.spore ? '#4EF2D2' : '#FFE29A'); } break;
    case 'rove': res = E.rove(s); if (res.ok) { view.roverInset = { id: s.rover.id, age: 0, yieldText: `CORE +${s.rover.parts} PARTS +${s.rover.data} DATA` }; sfx.clunk(); pop(res.msg, '#E8854A'); } break;
    case 'beacon': res = E.placeBeacon(s); if (res.ok) { sfx.chime(); pop('RELAY LIT', '#F2C14E'); } break;
    case 'skim': res = E.skim(s); if (res.ok) { sfx.whoosh(); pop(res.msg, '#F2B23A'); } break;
    case 'side': res = E.toggleSide(s); if (res.ok) sfx.shelter(); break;
    case 'wait': res = E.wait(s); break;
    case 'refit': res = E.buyRefit(s, arg); if (res.ok) { sfx.chime(); pop(res.msg.toUpperCase(), '#B9A7F0'); } break;
    default: return;
  }
  if (!res.ok) { sfx.deny(); flash(res.msg); return; }
  // a flare landed during this action?
  const landed = s.flares.find((f) => f.cycle > before.cycle && f.cycle <= s.cycle);
  if (landed) {
    const hitNow = s.ship.hull < before.hull;
    view.flareBurst = { age: 0, super: landed.super, text: `${landed.super ? 'CORONAL SUPER-FLARE' : 'SOLAR FLARE'} · ${hitNow ? `HULL STRUCK -${before.hull - s.ship.hull}` : 'SHELTERED IN UMBRA · 0 DMG'}` };
    sfx.rumble();
    if (s.ship.hull < before.hull) pop(`-${before.hull - s.ship.hull} HULL`, '#FF6A50');
    else pop('SHELTERED', '#4EF2D2');
  }
  if (s.ship.banked > before.banked) pop(`BANKED +${s.ship.banked - before.banked}`, '#F2C14E');
  say(s.log[s.log.length - 1].text);
  if (s.over) setTimeout(() => { view.screen = 'chronicle'; }, 1600);
}

let flashMsg = null;
function flash(msg) { flashMsg = { msg, age: 0 }; say(msg); }
function say(t) { if (status) status.textContent = t; }

function order(o) {
  initAudio();
  if (view.screen === 'title') { if (o === 'jump' || o === 'new') view.screen = 'play'; return; }
  if (o === 'codex') { view.screen = view.screen === 'codex' ? 'play' : 'codex'; return; }
  if (o === 'chronicle') { view.screen = view.screen === 'chronicle' ? 'play' : 'chronicle'; return; }
  if (o === 'back') { if (view.screen !== 'play') view.screen = 'play'; else view.selected = null; return; }
  if (o === 'new') { if (s.over) { start(seed + 1); view.screen = 'play'; } return; }
  if (view.screen !== 'play') return;
  act(o);
}

function click(p, button) {
  initAudio();
  if (view.screen === 'title') { view.screen = 'play'; return; }
  if (view.screen !== 'play') { view.screen = s.over && view.screen === 'chronicle' ? 'chronicle' : 'play'; return; }
  if (button === 2) { view.selected = null; return; }
  const b = pickButton(dockButtons(s, view), p);
  if (b) {
    if (b.kind === 'refit') act('refit', b.id);
    else if (b.id === 'codex') order('codex');
    else act(b.id);
    return;
  }
  if (p.x < WORLD.w && p.y > WORLD.y && p.y < WORLD.y + WORLD.h) {
    const id = pickWorld(s, p);
    if (id == null) { view.selected = null; return; }
    if (id === view.selected && id !== s.ship.at) act('jump');
    else view.selected = id === s.ship.at ? null : id;
  }
}

function move(p) {
  view.hover = p.x < WORLD.w && p.y > WORLD.y && p.y < WORLD.y + WORLD.h ? pickWorld(s, p) : null;
  const b = pickButton(dockButtons(s, view), p);
  view.hoverBtn = b ? b.id : null;
  canvas.style.cursor = view.hover != null || b ? 'pointer' : 'default';
}

function update(dt) {
  view.t += dt;
  stepWind(view.wind, dt);
  for (const p of view.pops) p.age += dt;
  view.pops = view.pops.filter((p) => p.age < 2.2);
  if (view.jumpAnim) { view.jumpAnim.age += dt; if (view.jumpAnim.age > view.jumpAnim.dur) view.jumpAnim = null; }
  if (view.scanAnim) { view.scanAnim.age += dt; if (view.scanAnim.age > 2.4) view.scanAnim = null; }
  if (view.flareBurst) { view.flareBurst.age += dt; if (view.flareBurst.age > 1.6) view.flareBurst = null; }
  if (view.roverInset) { view.roverInset.age += dt; if (view.roverInset.age > 4) view.roverInset = null; }
  if (flashMsg) { flashMsg.age += dt; if (flashMsg.age > 2) flashMsg = null; }
}

function draw() {
  const scale = Math.min(canvas.width / VIEW.w, canvas.height / VIEW.h);
  const ox = (canvas.width - VIEW.w * scale) / 2, oy = (canvas.height - VIEW.h * scale) / 2;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#0B1220';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.setTransform(scale, 0, 0, scale, ox, oy);
  renderSpace(g, s, view, art);
  renderTopBar(g, s);
  renderSidebar(g, s, view, art);
  renderDock(g, s, view);
  if (flashMsg) {
    g.font = 'bold 15px "Trebuchet MS", sans-serif';
    const w = g.measureText(flashMsg.msg).width + 30;
    g.fillStyle = 'rgba(201,59,43,0.92)';
    g.beginPath(); g.roundRect(WORLD.w / 2 - w / 2, WORLD.y + WORLD.h - 50, w, 30, 15); g.fill();
    g.fillStyle = '#FFF3E0'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(flashMsg.msg, WORLD.w / 2, WORLD.y + WORLD.h - 35);
  }
  if (view.screen === 'title') renderTitle(g, view.t);
  if (view.screen === 'codex') renderCodex(g, s);
  if (view.screen === 'chronicle') renderChronicle(g, s);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!view.frozen) update(dt);
  draw();
  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
resize();
start(seed);
bindInput(canvas, { order, click, move });
if (shot) runShot(shot, { get s() { return s; }, view, art, act, setScreen: (x) => { view.screen = x; } });
requestAnimationFrame(frame);

// Playtest hooks: read the live state and drive the same orders a player gives.
window.__game = {
  get state() { return s; },
  get view() { return view; },
  order,
  act,
  select: (id) => { view.selected = id; },
  jumpTo: (id) => { view.selected = id; act('jump'); },
  scan: () => act('scan'),
  rove: () => act('rove'),
  buyRefit: (id) => act('refit', id),
  setScreen: (x) => { view.screen = x; },
  step: (sec) => { for (let i = 0; i < sec * 20; i++) update(0.05); },
  worldScreenPos: (id) => worldPos(s.worlds[id], s.cycle),
};
