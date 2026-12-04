// Pre-baked art: the nebula sea, lit planet globes, ringed giants, the ark wreck, Haven Spire,
// the solar-clipper schooner and the rover diorama. Baked once per seed into offscreen canvases.

import { PAL, STAR, WORLD, FONT } from './config.js';
import { fbm, makeRng, valueNoise } from './random.js';

const mk = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w); c.height = Math.ceil(h);
  return c;
};

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (x) => Math.max(0, Math.min(1, x));

// The sky of the world canvas: sunward dust, the teal nebula sea with ochre shoals, the dark rim.
export function bakeNebula(seed) {
  const W = WORLD.w, H = WORLD.h, S = 3;
  const lw = Math.ceil(W / S), lh = Math.ceil(H / S);
  const low = mk(lw, lh);
  const g = low.getContext('2d');
  const img = g.createImageData(lw, lh);
  const dust = hex(PAL.dust), sea1 = hex(PAL.sea1), sea2 = hex(PAL.sea2), rim = hex(PAL.rim), shoal = hex(PAL.shoal), hot = hex(PAL.sunHot);
  for (let y = 0; y < lh; y++) {
    for (let x = 0; x < lw; x++) {
      const u = x / lw, v = y / lh;
      const n = fbm(u * 5.5, v * 3.2, seed);
      const n2 = fbm(u * 11 + 3, v * 7 - 2, seed + 9);
      let c = u < 0.32 ? mix(dust, sea1, u / 0.32) : u < 0.66 ? mix(sea1, sea2, (u - 0.32) / 0.34) : mix(sea2, rim, clamp01((u - 0.66) / 0.3));
      c = mix(c, [c[0] * 1.6 + 10, c[1] * 1.5 + 12, c[2] * 1.4 + 14], clamp01((n - 0.45) * 2.2));
      // ochre shoal wisps in the middle band
      const shoalBand = Math.exp(-Math.pow((u - 0.5) / 0.2, 2));
      const wisp = clamp01((n2 - 0.52) * 3.2) * shoalBand;
      c = mix(c, shoal, wisp * 0.55);
      // the star's warm glow from the west edge
      const dx = x * S - STAR.x, dy = y * S + WORLD.y - STAR.y;
      const d = Math.hypot(dx, dy);
      const glow = Math.exp(-(d - STAR.r) / 260) * 0.85;
      c = mix(c, hot, clamp01(glow) * (0.65 + 0.35 * n));
      // a cold vignette on the far rim
      c = mix(c, [8, 14, 26], clamp01((u - 0.8) * 1.4) * 0.5);
      const i = (y * lw + x) * 4;
      img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const out = mk(W, H);
  const o = out.getContext('2d');
  o.imageSmoothingEnabled = true;
  o.imageSmoothingQuality = 'high';
  o.drawImage(low, 0, 0, W, H);
  // stars
  const rng = makeRng(seed + 101);
  for (let i = 0; i < 520; i++) {
    const x = rng.range(0, W), y = rng.range(0, H);
    const br = rng.next();
    const warm = x < W * 0.3;
    o.fillStyle = `rgba(${warm ? '255,224,180' : '220,240,255'},${0.25 + br * 0.6})`;
    const r = br > 0.97 ? 1.6 : br > 0.85 ? 1.1 : 0.7;
    o.beginPath(); o.arc(x, y, r, 0, Math.PI * 2); o.fill();
    if (br > 0.985) {
      o.strokeStyle = 'rgba(255,255,255,0.35)';
      o.lineWidth = 0.6;
      o.beginPath(); o.moveTo(x - 5, y); o.lineTo(x + 5, y); o.moveTo(x, y - 5); o.lineTo(x, y + 5); o.stroke();
    }
  }
  // distant dust lanes
  o.globalAlpha = 0.12;
  o.strokeStyle = PAL.shoal;
  for (let i = 0; i < 14; i++) {
    const y0 = rng.range(0, H), x0 = rng.range(W * 0.25, W * 0.8);
    o.lineWidth = rng.range(6, 18);
    o.beginPath();
    o.moveTo(x0, y0);
    o.bezierCurveTo(x0 + 80, y0 - 30, x0 + 160, y0 + 30, x0 + 260, y0 + rng.range(-20, 20));
    o.stroke();
  }
  o.globalAlpha = 1;
  return out;
}

const SURF = {
  ember: { a: '#2E2224', b: '#5A3A30', glow: '#FF7A2F', atm: 'rgba(255,140,70,0.35)' },
  rocky: { a: '#7A5A44', b: '#C99A68', glow: null, atm: 'rgba(240,190,130,0.30)' },
  ice: { a: '#6E9DB4', b: '#E3F1F4', glow: null, atm: 'rgba(170,230,255,0.40)' },
  giant: { a: '#B8693A', b: '#F0CF90', glow: null, atm: 'rgba(255,210,150,0.35)' },
  giant2: { a: '#6E7F8C', b: '#D8D2B8', glow: null, atm: 'rgba(200,220,230,0.35)' },
};

// A lit globe, light arriving from the star at angle `lightAng` (radians, direction toward the star).
export function bakeGlobe(w, lightAng) {
  const R = Math.round(w.radius);
  const pad = 10;
  const size = R * 2 + pad * 2;
  const c = mk(size, size);
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  const pal = w.kind === 'giant' && w.band === 2 ? SURF.giant2 : SURF[w.kind] || SURF.rocky;
  const A = hex(pal.a), B = hex(pal.b);
  const lx = Math.cos(lightAng), ly = Math.sin(lightAng);
  const seed = w.id * 97 + 3;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = (x - size / 2 + 0.5) / R, py = (y - size / 2 + 0.5) / R;
      const rr = px * px + py * py;
      if (rr > 1) continue;
      const pz = Math.sqrt(1 - rr);
      // texture coordinates on the sphere
      const tu = Math.atan2(px, pz) * 1.4 + w.hueShift, tv = py * 2.2;
      let t;
      if (w.kind === 'giant') t = clamp01(0.5 + 0.5 * Math.sin(tv * 5.5 + fbm(tu * 2, tv * 2, seed) * 3.2));
      else t = fbm(tu * 2.4 + 5, tv * 2.4, seed, 5);
      let col = mix(A, B, clamp01((t - 0.3) * 1.8));
      if (w.kind === 'ice') col = mix(col, [250, 255, 255], clamp01((Math.abs(py) - 0.6) * 3));
      const lam = px * lx + py * ly + pz * 0.35;
      const lit = clamp01(lam * 1.05 + 0.08);
      let r = col[0] * (0.1 + lit * 1.0), gg = col[1] * (0.12 + lit * 0.98), b = col[2] * (0.2 + lit * 0.95);
      // warm terminator band
      const term = Math.exp(-Math.pow(lam / 0.12, 2)) * 0.35;
      r += 120 * term; gg += 55 * term;
      if (pal.glow && lit < 0.25) {
        const crack = valueNoise(tu * 9, tv * 9, seed + 4);
        if (crack > 0.78) { r += 200 * (crack - 0.78) * 4; gg += 80 * (crack - 0.78) * 4; }
      }
      const i = (y * size + x) * 4;
      img.data[i] = Math.min(255, r); img.data[i + 1] = Math.min(255, gg); img.data[i + 2] = Math.min(255, b);
      img.data[i + 3] = rr > 0.96 ? 255 * (1 - (rr - 0.96) / 0.04) : 255;
    }
  }
  g.putImageData(img, 0, 0);
  // atmosphere rim on the lit limb
  g.globalCompositeOperation = 'lighter';
  const ag = g.createRadialGradient(size / 2 + lx * R * 0.2, size / 2 + ly * R * 0.2, R * 0.85, size / 2, size / 2, R + 6);
  ag.addColorStop(0, 'rgba(0,0,0,0)');
  ag.addColorStop(0.7, pal.atm);
  ag.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = ag;
  g.beginPath(); g.arc(size / 2, size / 2, R + 6, 0, Math.PI * 2); g.fill();
  g.globalCompositeOperation = 'source-over';
  return c;
}

export function bakeWorldSprites(worlds) {
  const map = new Map();
  for (const w of worlds) {
    if (w.kind === 'ark' || w.kind === 'monolith' || w.kind === 'haven') continue;
    const ang = Math.atan2(STAR.y - w.y, STAR.x - w.x);
    map.set(w.id, bakeGlobe(w, ang));
  }
  return map;
}

// Ring halves for a giant, drawn behind and in front of the globe.
export function drawRing(g, x, y, w, front) {
  const rx = w.radius * 2.05, ry = w.radius * 0.62;
  g.save();
  g.translate(x, y);
  g.rotate(w.tilt * 0.5);
  for (let k = 0; k < 4; k++) {
    g.strokeStyle = k % 2 ? 'rgba(240,215,160,0.75)' : 'rgba(205,160,95,0.6)';
    g.lineWidth = 2.6 - k * 0.4;
    g.beginPath();
    g.ellipse(0, 0, rx - k * 4, ry - k * 1.3, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
    g.stroke();
  }
  g.restore();
}

export function drawArk(g, x, y, ang, t) {
  g.save();
  g.translate(x, y);
  g.rotate(ang + 0.6);
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath(); g.ellipse(4, 6, 26, 8, 0, 0, Math.PI * 2); g.fill();
  // keel
  g.fillStyle = '#6B5A48';
  g.beginPath(); g.moveTo(-28, 0); g.quadraticCurveTo(0, 9, 28, 0); g.quadraticCurveTo(0, 4, -28, 0); g.fill();
  // ribs, sunlit on the west face
  for (let i = -5; i <= 5; i++) {
    const xx = i * 4.6;
    const h = 13 - Math.abs(i) * 1.4;
    g.strokeStyle = i < 0 ? '#E8C08A' : '#8E7458';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(xx, 2); g.quadraticCurveTo(xx - 3, -h * 0.6, xx + 1, -h); g.stroke();
  }
  g.fillStyle = '#F2D29A';
  g.fillRect(-6, -14, 3, 6);
  g.fillStyle = `rgba(89,227,240,${0.5 + 0.5 * Math.sin(t * 3)})`;
  g.beginPath(); g.arc(18, -6, 1.8, 0, Math.PI * 2); g.fill();
  g.restore();
}

export function drawMonolith(g, x, y, t) {
  g.save();
  g.translate(x, y);
  const pulse = 0.5 + 0.5 * Math.sin(t * 2);
  const gl = g.createRadialGradient(0, 0, 2, 0, 0, 30);
  gl.addColorStop(0, `rgba(185,167,240,${0.5 + pulse * 0.3})`);
  gl.addColorStop(1, 'rgba(185,167,240,0)');
  g.fillStyle = gl;
  g.beginPath(); g.arc(0, 0, 30, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#1A1630';
  g.beginPath(); g.moveTo(0, -18); g.lineTo(6, 0); g.lineTo(0, 18); g.lineTo(-6, 0); g.closePath(); g.fill();
  g.strokeStyle = '#B9A7F0';
  g.lineWidth = 1.2;
  g.stroke();
  g.fillStyle = '#E8DEFF';
  g.beginPath(); g.moveTo(0, -18); g.lineTo(-6, 0); g.lineTo(-2, 0); g.closePath(); g.fill();
  g.restore();
}

export function drawHaven(g, x, y, t) {
  g.save();
  g.translate(x, y);
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath(); g.ellipse(6, 20, 20, 6, 0, 0, Math.PI * 2); g.fill();
  // ring habitat
  g.strokeStyle = '#E9D8B0';
  g.lineWidth = 3;
  g.beginPath(); g.ellipse(0, 6, 18, 6, 0, 0, Math.PI * 2); g.stroke();
  // spire
  const sg = g.createLinearGradient(-6, 0, 6, 0);
  sg.addColorStop(0, '#FFE3A8'); sg.addColorStop(1, '#7A5A3A');
  g.fillStyle = sg;
  g.beginPath(); g.moveTo(-5, 14); g.lineTo(-3, -22); g.lineTo(0, -30); g.lineTo(3, -22); g.lineTo(5, 14); g.closePath(); g.fill();
  g.strokeStyle = '#B87A2B'; g.lineWidth = 1; g.stroke();
  // gantry arms
  g.strokeStyle = '#D9B57A'; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(-3, -8); g.lineTo(-14, -14); g.moveTo(3, -2); g.lineTo(15, -9); g.stroke();
  g.fillStyle = `rgba(242,193,78,${0.6 + 0.4 * Math.sin(t * 4)})`;
  g.beginPath(); g.arc(0, -30, 2.4, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#E9D8B0'; g.lineWidth = 3;
  g.beginPath(); g.ellipse(0, 6, 18, 6, 0, 0, Math.PI); g.stroke();
  g.restore();
}

// The solar clipper: a brass lens hull, two golden sail wings that open in sunlight and fold in
// shadow, and twin cyan ion plumes when thrusting.
export function drawShip(g, x, y, ang, opts) {
  const { open = 1, thrust = 0, t = 0, scale = 1 } = opts;
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  // shadow on the void plane for depth
  g.fillStyle = 'rgba(0,0,0,0.28)';
  g.beginPath(); g.ellipse(5, 9, 15, 5, ang, 0, Math.PI * 2); g.fill();
  g.rotate(ang);
  if (thrust > 0) {
    for (const oy of [-3.5, 3.5]) {
      const len = 18 + thrust * 26 + Math.sin(t * 30 + oy) * 3;
      const pg = g.createLinearGradient(-10, 0, -10 - len, 0);
      pg.addColorStop(0, 'rgba(200,255,255,0.95)');
      pg.addColorStop(0.3, 'rgba(78,242,210,0.7)');
      pg.addColorStop(1, 'rgba(78,242,210,0)');
      g.fillStyle = pg;
      g.beginPath(); g.moveTo(-10, oy - 2.2); g.lineTo(-10 - len, oy); g.lineTo(-10, oy + 2.2); g.closePath(); g.fill();
    }
  }
  // sail wings
  const span = 6 + 20 * open;
  for (const sgn of [-1, 1]) {
    const sg = g.createLinearGradient(0, 0, -4, sgn * span);
    sg.addColorStop(0, 'rgba(255,236,170,0.98)');
    sg.addColorStop(1, open > 0.5 ? 'rgba(255,170,60,0.9)' : 'rgba(150,120,80,0.9)');
    g.fillStyle = sg;
    g.beginPath();
    g.moveTo(6, sgn * 2);
    g.quadraticCurveTo(-2, sgn * (span * 0.9), -10, sgn * span);
    g.lineTo(-6, sgn * 3);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(120,70,20,0.8)';
    g.lineWidth = 0.8;
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.beginPath(); g.moveTo(2, sgn * 3); g.lineTo(-8, sgn * span * 0.85); g.stroke();
  }
  // hull
  const hg = g.createLinearGradient(0, -5, 0, 5);
  hg.addColorStop(0, '#FFF1D0'); hg.addColorStop(0.5, '#E2B872'); hg.addColorStop(1, '#7A4F22');
  g.fillStyle = hg;
  g.beginPath(); g.moveTo(16, 0); g.quadraticCurveTo(4, -6, -11, -4); g.lineTo(-11, 4); g.quadraticCurveTo(4, 6, 16, 0); g.fill();
  g.strokeStyle = '#4A2E14'; g.lineWidth = 1; g.stroke();
  // cockpit
  g.fillStyle = '#59E3F0';
  g.beginPath(); g.ellipse(7, -0.5, 3.2, 1.8, 0, 0, Math.PI * 2); g.fill();
  // mast
  g.strokeStyle = '#4A2E14'; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(-2, 0); g.lineTo(-2, -2); g.stroke();
  g.restore();
}

// The surface diorama of a roving site: a 6-wheeled rover on a ridge under the world's sky.
export function drawRoverDiorama(g, x, y, w, h, world, t, info) {
  g.save();
  g.translate(x, y);
  g.beginPath();
  g.roundRect(0, 0, w, h, 8);
  g.clip();
  const kindSky = { ember: ['#3A1A1A', '#C8582A'], rocky: ['#2A2030', '#D99A5A'], ice: ['#1A2A40', '#9FD3E0'], ark: ['#1E2230', '#B8935A'] };
  const [s0, s1] = kindSky[world.kind] || kindSky.rocky;
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, s0); sky.addColorStop(0.75, s1);
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  // the star low on the horizon
  const sun = g.createRadialGradient(w * 0.12, h * 0.55, 2, w * 0.12, h * 0.55, 60);
  sun.addColorStop(0, 'rgba(255,245,200,1)'); sun.addColorStop(0.2, 'rgba(255,184,77,0.8)'); sun.addColorStop(1, 'rgba(255,184,77,0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, w, h);
  // ridges, far to near
  const ground = { ember: ['#4A2A26', '#2A1818'], rocky: ['#8A5E3C', '#5A3A24'], ice: ['#9DBFCC', '#5E8296'], ark: ['#6A5A48', '#3A3028'] }[world.kind] || ['#8A5E3C', '#5A3A24'];
  for (let layer = 0; layer < 3; layer++) {
    g.fillStyle = layer === 0 ? 'rgba(0,0,0,0.25)' : ground[layer - 1];
    g.beginPath();
    g.moveTo(0, h);
    const base = h * (0.52 + layer * 0.14);
    for (let i = 0; i <= 24; i++) {
      const xx = (i / 24) * w;
      g.lineTo(xx, base - Math.abs(Math.sin(i * 0.9 + layer * 2 + world.id)) * (18 - layer * 4) - valueNoise(i * 0.7, layer, world.id) * 10);
    }
    g.lineTo(w, h);
    g.closePath();
    g.fill();
  }
  // surface texture
  const rng = makeRng(world.id * 13);
  for (let i = 0; i < 70; i++) {
    g.fillStyle = `rgba(255,230,190,${rng.range(0.05, 0.2)})`;
    g.fillRect(rng.range(0, w), rng.range(h * 0.72, h), rng.range(2, 6), 1.2);
  }
  // rover
  const rx = w * 0.56, ry = h * 0.74;
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath(); g.ellipse(rx, ry + 15, 44, 6, 0, 0, Math.PI * 2); g.fill();
  for (let i = 0; i < 3; i++) {
    for (const dz of [0, 1]) {
      const wx = rx - 28 + i * 28 + dz * 4, wy = ry + 9 - dz * 3;
      g.fillStyle = dz ? '#2A2622' : '#1A1714';
      g.beginPath(); g.arc(wx, wy, 7, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#B9A888'; g.lineWidth = 1.4;
      g.beginPath(); g.arc(wx, wy, 4.2, t * 2, t * 2 + 4); g.stroke();
    }
  }
  g.strokeStyle = '#6A5A44'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(rx - 30, ry + 3); g.lineTo(rx + 30, ry + 3); g.stroke();
  const bg = g.createLinearGradient(0, ry - 14, 0, ry + 2);
  bg.addColorStop(0, '#FFF1D0'); bg.addColorStop(1, '#C89A5A');
  g.fillStyle = bg;
  g.beginPath(); g.roundRect(rx - 32, ry - 12, 60, 14, 3); g.fill();
  g.strokeStyle = '#4A2E14'; g.lineWidth = 1; g.stroke();
  // mast camera + solar panel
  g.fillStyle = '#E8B04A';
  g.fillRect(rx - 26, ry - 17, 26, 4);
  g.strokeStyle = '#4A2E14';
  g.beginPath(); g.moveTo(rx + 16, ry - 12); g.lineTo(rx + 18, ry - 30); g.stroke();
  g.fillStyle = '#1D222B'; g.fillRect(rx + 14, ry - 34, 9, 6);
  g.fillStyle = '#59E3F0'; g.fillRect(rx + 20, ry - 33, 2, 3);
  // drill beam into the ridge
  const pulse = 0.5 + 0.5 * Math.sin(t * 8);
  g.strokeStyle = `rgba(78,242,210,${0.6 + pulse * 0.4})`;
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(rx + 28, ry - 2); g.lineTo(rx + 54, ry + 14); g.stroke();
  g.fillStyle = `rgba(255,200,110,${0.6 + pulse * 0.4})`;
  for (let i = 0; i < 7; i++) {
    const a = t * 5 + i;
    g.beginPath(); g.arc(rx + 54 + Math.cos(a) * (6 + i), ry + 12 - Math.abs(Math.sin(a)) * (8 + i), 1.6, 0, Math.PI * 2); g.fill();
  }
  // tracks
  g.strokeStyle = 'rgba(40,24,14,0.5)'; g.lineWidth = 2;
  g.setLineDash([3, 3]);
  g.beginPath(); g.moveTo(0, ry + 18); g.quadraticCurveTo(w * 0.3, ry + 22, rx - 34, ry + 16); g.stroke();
  g.setLineDash([]);
  g.restore();
  // frame + caption
  g.save();
  g.strokeStyle = PAL.brass; g.lineWidth = 2;
  g.beginPath(); g.roundRect(x, y, w, h, 8); g.stroke();
  g.fillStyle = 'rgba(243,233,210,0.94)';
  g.beginPath(); g.roundRect(x + 8, y + 8, w - 16, 22, 4); g.fill();
  g.fillStyle = PAL.ink;
  g.font = `bold 13px ${FONT}`;
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillText(`ROVE: ${world.name.toUpperCase()} ${info.site}`, x + 16, y + 19);
  g.fillStyle = PAL.teal;
  g.beginPath(); g.roundRect(x + w - 132, y + h - 32, 122, 24, 4); g.fill();
  g.fillStyle = '#F3E9D2';
  g.font = `bold 12px ${FONT}`;
  g.fillText(info.button, x + w - 124, y + h - 20);
  g.fillStyle = 'rgba(29,34,43,0.8)';
  g.beginPath(); g.roundRect(x + 8, y + h - 32, 150, 24, 4); g.fill();
  g.fillStyle = '#F2C14E';
  g.fillText(info.yield, x + 16, y + h - 20);
  g.restore();
}
