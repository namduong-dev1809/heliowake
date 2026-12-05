// Pre-baked art: the nebula sea, lit planet globes, ringed giants, the ark wreck, Haven Spire,
// the solar-clipper schooner and the rover diorama. Baked once per seed into offscreen canvases.

import { PAL, STAR, WORLD, FONT, MONO } from './config.js';

const MONO_F = MONO;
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
  // sail wings: curved gold-leaf sails with ribs, a corona rim when lit
  const span = 6 + 20 * open;
  for (const sgn of [-1, 1]) {
    const sg = g.createLinearGradient(0, 0, -4, sgn * span);
    sg.addColorStop(0, 'rgba(255,240,185,0.98)');
    sg.addColorStop(0.55, open > 0.5 ? 'rgba(242,184,74,0.95)' : 'rgba(170,135,90,0.92)');
    sg.addColorStop(1, open > 0.5 ? 'rgba(214,120,40,0.92)' : 'rgba(120,96,66,0.9)');
    const wing = () => {
      g.beginPath();
      g.moveTo(6, sgn * 2);
      g.bezierCurveTo(4, sgn * span * 0.55, -4, sgn * span * 1.02, -12, sgn * span);
      g.quadraticCurveTo(-9, sgn * span * 0.5, -6, sgn * 3);
      g.closePath();
    };
    if (opts.glow && open > 0.5) {
      g.save();
      g.shadowColor = 'rgba(255,200,90,0.95)';
      g.shadowBlur = 10;
      g.fillStyle = 'rgba(255,214,120,0.5)';
      wing(); g.fill();
      g.restore();
    }
    g.fillStyle = sg;
    wing(); g.fill();
    g.strokeStyle = 'rgba(110,62,18,0.9)';
    g.lineWidth = 0.9;
    g.stroke();
    // ribs fan out from the mast root
    g.strokeStyle = open > 0.5 ? 'rgba(140,82,24,0.75)' : 'rgba(90,70,50,0.7)';
    g.lineWidth = 0.55;
    for (let k = 1; k <= 4; k++) {
      const q = k / 5;
      g.beginPath(); g.moveTo(3 - q * 2, sgn * 2.5); g.quadraticCurveTo(-2 - q * 6, sgn * span * (0.35 + q * 0.3), -12 + (1 - q) * 9, sgn * span * (0.55 + q * 0.42)); g.stroke();
    }
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 0.7;
    g.beginPath(); g.moveTo(4, sgn * 3); g.quadraticCurveTo(-1, sgn * span * 0.6, -11, sgn * span * 0.96); g.stroke();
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

// ---------- Round 2 poster art ----------

// A crew radio portrait in a brass bezel: goggles with a visor glint, scarf and radio mic.
// role: 'navigator' (cyan visor, teal scarf) or 'geologist' (amber visor, coral scarf, helmet lamp).
export function drawCrewPortrait(g, x, y, size, role, t = 0) {
  const s = size / 44;
  const nav = role !== 'geologist';
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.beginPath(); g.roundRect(0, 0, 44, 44, 6); g.clip();
  const bg = g.createLinearGradient(0, 0, 0, 44);
  bg.addColorStop(0, nav ? '#1E4D5C' : '#5A2E24'); bg.addColorStop(1, nav ? '#0E1A2B' : '#2A1612');
  g.fillStyle = bg; g.fillRect(0, 0, 44, 44);
  // shoulders + coat
  g.fillStyle = nav ? '#2F3B4E' : '#4A3A2A';
  g.beginPath(); g.moveTo(2, 44); g.quadraticCurveTo(6, 31, 22, 30); g.quadraticCurveTo(38, 31, 42, 44); g.fill();
  // scarf
  g.fillStyle = nav ? '#1F7A6E' : '#C9583B';
  g.beginPath(); g.moveTo(11, 33); g.quadraticCurveTo(22, 38, 33, 33); g.lineTo(31, 38); g.quadraticCurveTo(22, 42, 13, 38); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(28, 36); g.lineTo(34, 44); g.lineTo(29, 44); g.lineTo(25, 37); g.fill();
  // head
  g.fillStyle = nav ? '#D9A57A' : '#B9805A';
  g.beginPath(); g.ellipse(22, 20, 9, 11, 0, 0, Math.PI * 2); g.fill();
  // cap / helmet
  g.fillStyle = nav ? '#6A4A2A' : '#C9A46A';
  g.beginPath(); g.ellipse(22, 12, 11, 7, 0, Math.PI, Math.PI * 2); g.fill();
  g.fillRect(11, 11, 22, 3);
  if (!nav) { g.fillStyle = `rgba(255,230,140,${0.75 + 0.25 * Math.sin(t * 5)})`; g.beginPath(); g.arc(22, 7, 2.4, 0, Math.PI * 2); g.fill(); }
  // brass goggles + visor glint
  for (const gx of [17.5, 26.5]) {
    g.fillStyle = '#B87A2B';
    g.beginPath(); g.arc(gx, 18, 4.6, 0, Math.PI * 2); g.fill();
    const vg = g.createLinearGradient(gx - 3, 15, gx + 3, 21);
    vg.addColorStop(0, nav ? '#BFF6FF' : '#FFE3A0'); vg.addColorStop(1, nav ? '#2A8FA8' : '#C8742A');
    g.fillStyle = vg;
    g.beginPath(); g.arc(gx, 18, 3.3, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath(); g.ellipse(gx - 1.2, 16.8, 1.3, 0.7, -0.6, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = '#6A4A1A'; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(21.9, 18); g.lineTo(22.1, 18); g.moveTo(12.9, 18); g.lineTo(10.5, 19); g.moveTo(31.1, 18); g.lineTo(33.5, 19); g.stroke();
  // mouth + radio mic boom
  g.strokeStyle = '#7A3E2A'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(19.5, 26); g.quadraticCurveTo(22, 27.2, 24.5, 26); g.stroke();
  g.strokeStyle = '#1D222B'; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(31, 21); g.quadraticCurveTo(31, 27, 25.5, 27.5); g.stroke();
  g.fillStyle = '#1D222B'; g.beginPath(); g.arc(25, 27.5, 1.8, 0, Math.PI * 2); g.fill();
  g.restore();
  g.save();
  g.strokeStyle = '#1D222B'; g.lineWidth = 2;
  g.beginPath(); g.roundRect(x, y, size, size, 6 * s); g.stroke();
  g.strokeStyle = '#B87A2B'; g.lineWidth = 1;
  g.beginPath(); g.roundRect(x + 3, y + 3, size - 6, size - 6, 4 * s); g.stroke();
  g.restore();
}

// Full-stage surface vista for a rove: flare sky split by the planet's umbra, a ridge cut away into
// mineral strata with a glowing vein and a buried relic core, and the articulated brass rover drilling.
export function drawRoverVista(g, x, y, w, h, world, t, opts = {}) {
  const deep = opts.deep;
  g.save();
  g.translate(x, y);
  g.beginPath(); g.rect(0, 0, w, h); g.clip();
  const kind = world.kind;
  const SK = { ember: ['#2A0E14', '#A8402A', '#F2A04A'], rocky: ['#1E1428', '#9A4A3A', '#F0B060'], ice: ['#10203A', '#4A6A8A', '#CFE8F0'], ark: ['#161826', '#6A4A3A', '#D8A860'] }[kind] || ['#1E1428', '#9A4A3A', '#F0B060'];
  const sky = g.createLinearGradient(0, 0, 0, h * 0.55);
  sky.addColorStop(0, SK[0]); sky.addColorStop(0.6, SK[1]); sky.addColorStop(1, SK[2]);
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  // the star, low and huge on the left
  const sx = w * 0.08, sy = h * 0.38;
  const sun = g.createRadialGradient(sx, sy, 4, sx, sy, 190);
  sun.addColorStop(0, 'rgba(255,250,220,1)'); sun.addColorStop(0.18, 'rgba(255,200,100,0.9)'); sun.addColorStop(1, 'rgba(255,150,60,0)');
  g.fillStyle = sun; g.fillRect(0, 0, w, h);
  // the coronal super-flare wave arching across the sunlit sky
  for (let i = 0; i < 4; i++) {
    const r = 170 + i * 62 + Math.sin(t * 2 + i) * 4;
    g.strokeStyle = i % 2 ? `rgba(255,210,110,${0.75 - i * 0.12})` : `rgba(226,64,40,${0.85 - i * 0.12})`;
    g.lineWidth = 9 - i * 1.6;
    g.beginPath(); g.arc(sx, sy, r, -1.05, 0.55); g.stroke();
  }
  g.fillStyle = 'rgba(255,150,80,0.9)';
  for (let i = 0; i < 26; i++) {
    const a = -1 + i * 0.06, rr = 180 + ((i * 37) % 160) + (t * 40) % 30;
    g.beginPath(); g.arc(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr, 1.6, 0, Math.PI * 2); g.fill();
  }
  // far ridges
  const ground = { ember: ['#5A2A24', '#3A1A18', '#2A1210'], rocky: ['#8A5A3A', '#6A4028', '#4A2C1C'], ice: ['#8FB0C2', '#6A8CA2', '#4A6A82'], ark: ['#6A5A48', '#4A3E32', '#2E2620'] }[kind] || ['#8A5A3A', '#6A4028', '#4A2C1C'];
  const crust = h * 0.6;
  const ridge = (base, amp, seed, col) => {
    g.fillStyle = col;
    g.beginPath(); g.moveTo(0, h);
    for (let i = 0; i <= 40; i++) {
      const xx = (i / 40) * w;
      g.lineTo(xx, base - Math.abs(Math.sin(i * 0.55 + seed)) * amp - valueNoise(i * 0.6, seed, world.id) * amp * 0.6);
    }
    g.lineTo(w, h); g.closePath(); g.fill();
  };
  ridge(h * 0.46, 46, 1, ground[0]);
  ridge(h * 0.54, 30, 4, ground[1]);
  // crust line with a canyon notch where the rover drills
  const cx = w * 0.58;
  const surf = (xx) => crust - 8 * Math.sin(xx * 0.012 + world.id) - (Math.abs(xx - cx) < 90 ? 0 : 14 * Math.min(1, (Math.abs(xx - cx) - 90) / 140));
  g.fillStyle = ground[2];
  g.beginPath(); g.moveTo(0, h);
  for (let xx = 0; xx <= w; xx += 8) g.lineTo(xx, surf(xx));
  g.lineTo(w, h); g.closePath(); g.fill();
  // cutaway strata below the crust
  const crustCol = { ember: '#3A2420', rocky: '#5A3A2A', ice: '#C8DCE6', ark: '#4A3E32' }[kind] || '#5A3A2A';
  const layers = [[18, crustCol], [26, kind === 'ice' ? '#9FC0D0' : '#6A4A34'], [30, '#4A3226'], [h, '#2A1E18']];
  let top = 0;
  layers.forEach(([th, col], li) => {
    g.fillStyle = col;
    g.beginPath();
    for (let xx = 0; xx <= w; xx += 8) g.lineTo(xx, surf(xx) + top + 3 * Math.sin(xx * 0.03 + li));
    for (let xx = w; xx >= 0; xx -= 8) g.lineTo(xx, surf(xx) + top + th + 3 * Math.sin(xx * 0.03 + li + 1));
    g.closePath(); g.fill();
    top += th;
  });
  // strata hatch lines
  g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1;
  for (let k = 0; k < 6; k++) {
    g.beginPath();
    for (let xx = 0; xx <= w; xx += 12) g.lineTo(xx, surf(xx) + 22 + k * 14 + 2 * Math.sin(xx * 0.05 + k));
    g.stroke();
  }
  // the mineral vein: amber in sunlit rock, teal in ice
  const veinCol = kind === 'ice' ? [89, 227, 240] : [255, 176, 64];
  const glow = 0.7 + 0.3 * Math.sin(t * 4);
  const vy = (xx) => surf(xx) + 54 + 14 * Math.sin(xx * 0.02 + 1);
  g.save();
  g.shadowColor = `rgba(${veinCol},1)`; g.shadowBlur = 14;
  g.strokeStyle = `rgba(${veinCol},${glow})`; g.lineWidth = 6;
  g.beginPath(); for (let xx = w * 0.18; xx <= w * 0.95; xx += 8) g.lineTo(xx, vy(xx)); g.stroke();
  g.strokeStyle = 'rgba(255,250,220,0.9)'; g.lineWidth = 1.5; g.stroke();
  g.restore();
  // buried relic core: a faceted glowing hexagon under the drill
  const rcx = cx + 46, rcy = vy(cx + 46) + 34;
  g.save();
  g.shadowColor = 'rgba(78,242,210,0.95)'; g.shadowBlur = 18;
  g.fillStyle = '#1D3A40';
  g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.3; g.lineTo(rcx + Math.cos(a) * 20, rcy + Math.sin(a) * 17); } g.closePath(); g.fill();
  g.fillStyle = `rgba(78,242,210,${0.55 + 0.35 * glow})`;
  g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.3; g.lineTo(rcx + Math.cos(a) * 11, rcy + Math.sin(a) * 9); } g.closePath(); g.fill();
  g.restore();
  g.strokeStyle = '#F2C14E'; g.lineWidth = 1.5;
  g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.3; g.lineTo(rcx + Math.cos(a) * 20, rcy + Math.sin(a) * 17); } g.closePath(); g.stroke();
  // bedrock label ticks
  g.font = `bold 10px ${MONO_F}`; g.textAlign = 'left'; g.textBaseline = 'middle';
  const lx = 14;
  [['CRUST', surf(lx) + 10], ['MINERAL VEIN', vy(lx + 140)], ['RELIC CORE', surf(lx) + 96], ['BEDROCK', surf(lx) + 128]].forEach(([l, yy]) => {
    g.fillStyle = 'rgba(245,239,224,0.92)';
    g.fillRect(lx - 4, yy - 8, g.measureText(l).width + 8, 16);
    g.fillStyle = '#1D222B'; g.fillText(l, lx, yy);
  });
  // boulders
  const rng = makeRng(world.id * 31 + 7);
  for (let i = 0; i < 9; i++) {
    const bx = rng.range(0.05, 0.95) * w;
    if (Math.abs(bx - cx) < 120) continue;
    const by = surf(bx) - 2, br = rng.range(6, 15);
    g.fillStyle = ground[1];
    g.beginPath(); g.ellipse(bx, by, br * 1.3, br, 0, Math.PI, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,230,190,0.25)';
    g.beginPath(); g.ellipse(bx - br * 0.4, by - br * 0.6, br * 0.5, br * 0.25, -0.3, 0, Math.PI * 2); g.fill();
  }
  // the planet's own umbra: a crisp indigo wedge cutting across the canyon ridge
  g.fillStyle = 'rgba(16,18,60,0.62)';
  g.beginPath(); g.moveTo(w * 0.42, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w * 0.7, h); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(247,185,85,0.9)'; g.lineWidth = 2; g.setLineDash([10, 6]);
  g.beginPath(); g.moveTo(w * 0.42, 0); g.lineTo(w * 0.7, h); g.stroke(); g.setLineDash([]);
  // wheel tracks
  const ry = surf(cx) - 2;
  g.strokeStyle = 'rgba(30,18,10,0.55)'; g.lineWidth = 3; g.setLineDash([4, 4]);
  for (const o of [0, 9]) { g.beginPath(); for (let xx = 30; xx <= cx - 80; xx += 8) g.lineTo(xx, surf(xx) - 1 + o * 0.3); g.stroke(); }
  g.setLineDash([]);
  // dust plumes behind the wheels
  for (let i = 0; i < 6; i++) {
    const a = (t * 0.6 + i * 0.17) % 1;
    g.fillStyle = `rgba(230,200,160,${0.35 * (1 - a)})`;
    g.beginPath(); g.arc(cx - 120 - a * 70, ry - 12 - a * 26 - i * 3, 8 + a * 16, 0, Math.PI * 2); g.fill();
  }
  drawRover(g, cx - 40, ry, 2.2, t, deep);
  // drill: plasma bit cutting down into the vein
  const dx0 = cx + 24, dy0 = ry - 4, dx1 = cx + 46, dy1 = vy(cx + 46) - 2;
  g.save();
  g.shadowColor = 'rgba(120,255,240,1)'; g.shadowBlur = 16;
  g.strokeStyle = `rgba(120,255,240,${0.7 + 0.3 * glow})`; g.lineWidth = deep ? 7 : 5;
  g.beginPath(); g.moveTo(dx0, dy0); g.lineTo(dx1, dy1 + (deep ? 34 : 0)); g.stroke();
  g.restore();
  for (let i = 0; i < 18; i++) {
    const a = t * 7 + i * 1.7, rr = 6 + (i * 5) % 30;
    g.fillStyle = i % 3 ? 'rgba(255,214,120,0.95)' : 'rgba(255,255,230,0.95)';
    g.beginPath(); g.arc(dx1 + Math.cos(a) * rr, dy1 - Math.abs(Math.sin(a)) * rr * 0.9, 1.8, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

// The articulated six-wheel brass rover in side view: bogie arms, gimbal mast camera, solar wing.
function drawRover(g, x, y, sc, t, deep) {
  g.save();
  g.translate(x, y);
  g.scale(sc, sc);
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath(); g.ellipse(0, 2, 40, 4, 0, 0, Math.PI * 2); g.fill();
  const wy = -6;
  const wheels = [-26, 0, 26];
  // rocker-bogie arms
  g.strokeStyle = '#4A2E14'; g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(-26, wy); g.lineTo(-12, wy - 10); g.lineTo(0, wy); g.moveTo(-12, wy - 10); g.lineTo(-2, wy - 15); g.lineTo(14, wy - 9); g.lineTo(26, wy); g.stroke();
  g.fillStyle = '#B87A2B';
  for (const [px, py] of [[-12, wy - 10], [14, wy - 9], [-2, wy - 15]]) { g.beginPath(); g.arc(px, py, 2, 0, Math.PI * 2); g.fill(); }
  for (const wx of wheels) {
    g.fillStyle = '#1A1714';
    g.beginPath(); g.arc(wx, wy, 6.5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#C9A46A'; g.lineWidth = 1.2;
    g.beginPath(); g.arc(wx, wy, 4.4, 0, Math.PI * 2); g.stroke();
    for (let k = 0; k < 6; k++) {
      const a = t * 2.4 + k * Math.PI / 3;
      g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx + Math.cos(a) * 4.4, wy + Math.sin(a) * 4.4); g.stroke();
    }
    g.strokeStyle = '#2A2622'; g.lineWidth = 1.6;
    for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5; g.beginPath(); g.moveTo(wx + Math.cos(a) * 6.5, wy + Math.sin(a) * 6.5); g.lineTo(wx + Math.cos(a) * 7.6, wy + Math.sin(a) * 7.6); g.stroke(); }
  }
  // body
  const bg = g.createLinearGradient(0, -30, 0, -16);
  bg.addColorStop(0, '#FFF1D0'); bg.addColorStop(0.5, '#E2B872'); bg.addColorStop(1, '#8A5A28');
  g.fillStyle = bg;
  g.beginPath(); g.roundRect(-24, -30, 46, 13, 3); g.fill();
  g.strokeStyle = '#1D222B'; g.lineWidth = 1.2; g.stroke();
  g.fillStyle = '#1D222B';
  for (let k = 0; k < 4; k++) g.fillRect(-19 + k * 10, -26, 6, 2);
  // solar wing
  g.fillStyle = '#2A5A8A';
  g.save(); g.translate(-22, -31); g.rotate(-0.28);
  g.fillRect(-18, -3, 24, 4);
  g.strokeStyle = '#9FD3E0'; g.lineWidth = 0.5;
  for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(-18 + k * 4, -3); g.lineTo(-18 + k * 4, 1); g.stroke(); }
  g.restore();
  // gimbal mast + camera
  g.strokeStyle = '#4A2E14'; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(10, -30); g.lineTo(12, -46); g.stroke();
  g.fillStyle = '#B87A2B'; g.beginPath(); g.arc(12, -46, 2, 0, Math.PI * 2); g.fill();
  g.save(); g.translate(12, -48); g.rotate(Math.sin(t * 1.3) * 0.25);
  g.fillStyle = '#1D222B'; g.fillRect(-2, -4, 10, 6);
  g.fillStyle = '#59E3F0'; g.fillRect(6, -3, 2, 3);
  g.restore();
  // drill arm
  g.strokeStyle = '#6A4A2A'; g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(20, -22); g.lineTo(28, -12); g.stroke();
  g.fillStyle = deep ? '#E8584A' : '#C9A46A';
  g.beginPath(); g.moveTo(26, -14); g.lineTo(32, -10); g.lineTo(29, -6); g.closePath(); g.fill();
  g.restore();
}

// Twelve small refit illustrations, drawn into a size x size box centred on (x, y).
export function drawRefitArt(g, id, x, y, size, t = 0) {
  g.save();
  g.translate(x, y);
  const k = size / 100;
  g.scale(k, k);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const ink = '#1D222B', gold = '#E2A23A', teal = '#1F7A6E', coral = '#C9583B', sky = '#2F6F96';
  const stroke = (col, w) => { g.strokeStyle = col; g.lineWidth = w; };
  switch (id) {
    case 'wide_sails':
      for (const s of [-1, 1]) { g.fillStyle = gold; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(10, s * 30, -20, s * 48, -38, s * 40); g.quadraticCurveTo(-20, s * 18, -8, s * 2); g.fill(); stroke(ink, 2.5); g.stroke(); stroke('#8A5218', 1.2); for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(-2, s * 2); g.lineTo(-12 - i * 7, s * (16 + i * 7)); g.stroke(); } }
      g.fillStyle = '#F5EFE0'; g.beginPath(); g.ellipse(6, 0, 16, 6, 0, 0, Math.PI * 2); g.fill(); stroke(ink, 2.5); g.stroke();
      break;
    case 'grav_keel':
      stroke(sky, 3); g.setLineDash([6, 5]); g.beginPath(); g.arc(0, 0, 36, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#D9B57A'; g.beginPath(); g.arc(0, 0, 18, 0, Math.PI * 2); g.fill(); stroke(ink, 2.5); g.stroke();
      stroke(gold, 4); g.beginPath(); g.moveTo(-44, 30); g.quadraticCurveTo(0, -60, 44, 30); g.stroke();
      g.fillStyle = gold; g.beginPath(); g.moveTo(46, 34); g.lineTo(34, 30); g.lineTo(44, 20); g.fill();
      break;
    case 'ion_plume':
      for (const oy of [-10, 10]) { const pg = g.createLinearGradient(-6, 0, -46, 0); pg.addColorStop(0, '#E8FFFF'); pg.addColorStop(1, 'rgba(78,242,210,0)'); g.fillStyle = pg; g.beginPath(); g.moveTo(-6, oy - 7); g.lineTo(-48, oy); g.lineTo(-6, oy + 7); g.fill(); }
      g.fillStyle = '#C9A46A'; g.beginPath(); g.roundRect(-8, -22, 34, 44, 8); g.fill(); stroke(ink, 2.5); g.stroke();
      g.fillStyle = ink; g.beginPath(); g.roundRect(-14, -16, 8, 12, 2); g.roundRect(-14, 4, 8, 12, 2); g.fill();
      stroke(teal, 2); g.beginPath(); g.arc(9, 0, 8, 0, Math.PI * 2); g.stroke();
      break;
    case 'tacking_vanes':
      for (let i = 0; i < 3; i++) { g.save(); g.rotate(-0.5 + i * 0.5); g.fillStyle = i === 1 ? gold : '#F2C14E'; g.beginPath(); g.moveTo(0, -4); g.lineTo(40, -12); g.lineTo(40, 12); g.lineTo(0, 4); g.fill(); stroke(ink, 2); g.stroke(); g.restore(); }
      g.fillStyle = ink; g.beginPath(); g.arc(0, 0, 8, 0, Math.PI * 2); g.fill();
      stroke(sky, 2.5); for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-44, -20 + i * 20); g.lineTo(-18, -20 + i * 20); g.stroke(); }
      break;
    case 'umbral_plating':
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { g.fillStyle = (r + c) % 2 ? '#3A3F5A' : '#4A5070'; g.beginPath(); g.roundRect(-36 + c * 24, -36 + r * 24, 22, 22, 3); g.fill(); stroke(ink, 2); g.stroke(); g.fillStyle = '#C9A46A'; g.beginPath(); g.arc(-31 + c * 24, -31 + r * 24, 1.6, 0, Math.PI * 2); g.fill(); }
      stroke(coral, 3); g.beginPath(); g.moveTo(-48, -44); g.lineTo(-30, -30); g.stroke();
      break;
    case 'faraday_vault':
      g.fillStyle = '#C9A46A'; g.beginPath(); g.roundRect(-30, -28, 60, 56, 6); g.fill(); stroke(ink, 2.5); g.stroke();
      stroke('#8A5218', 1.5); for (let i = -20; i <= 20; i += 10) { g.beginPath(); g.moveTo(i, -28); g.lineTo(i, 28); g.moveTo(-30, i); g.lineTo(30, i); g.stroke(); }
      g.fillStyle = '#F5EFE0'; g.beginPath(); g.arc(0, 0, 12, 0, Math.PI * 2); g.fill(); stroke(ink, 2.5); g.stroke();
      stroke(sky, 3); g.beginPath(); g.moveTo(-6, -4); g.lineTo(2, -4); g.lineTo(-2, 4); g.lineTo(6, 4); g.stroke();
      break;
    case 'cold_tanks':
      for (const cx of [-18, 18]) { const tg = g.createLinearGradient(cx - 14, 0, cx + 14, 0); tg.addColorStop(0, '#E8F6FA'); tg.addColorStop(1, '#6FA8C9'); g.fillStyle = tg; g.beginPath(); g.roundRect(cx - 14, -34, 28, 68, 14); g.fill(); stroke(ink, 2.5); g.stroke(); stroke('#FFFFFF', 2); g.beginPath(); g.moveTo(cx - 6, -22); g.lineTo(cx - 6, 18); g.stroke(); }
      stroke(sky, 2); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.beginPath(); g.moveTo(0, -44); g.lineTo(Math.cos(a) * 7, -44 + Math.sin(a) * 7); g.stroke(); }
      break;
    case 'ablative_skin':
      g.fillStyle = '#7A4F22'; g.beginPath(); g.moveTo(-36, 30); g.quadraticCurveTo(0, -50, 36, 30); g.closePath(); g.fill(); stroke(ink, 2.5); g.stroke();
      for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#C9583B' : '#E2A23A'; g.beginPath(); g.arc(-24 + i * 12, 14 - Math.abs(i - 2) * 8, 6, 0, Math.PI * 2); g.fill(); }
      stroke('#FFD27A', 2.5); for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-40 + i * 6, -40 + i * 4); g.lineTo(-24 + i * 6, -24 + i * 4); g.stroke(); }
      break;
    case 'long_ear':
      g.fillStyle = '#D9B57A'; g.beginPath(); g.ellipse(-6, 0, 14, 34, 0, -Math.PI / 2, Math.PI / 2); g.fill(); stroke(ink, 2.5); g.stroke();
      stroke(ink, 3); g.beginPath(); g.moveTo(-6, 0); g.lineTo(14, 0); g.stroke();
      stroke(teal, 2.5); for (let i = 1; i <= 3; i++) { g.beginPath(); g.arc(14, 0, i * 10, -0.6, 0.6); g.stroke(); }
      break;
    case 'spore_lens':
      g.fillStyle = 'rgba(78,242,210,0.35)'; g.beginPath(); g.arc(-6, -6, 26, 0, Math.PI * 2); g.fill(); stroke(ink, 3); g.stroke();
      stroke('#B87A2B', 7); g.beginPath(); g.moveTo(12, 12); g.lineTo(36, 36); g.stroke();
      g.fillStyle = '#4EF2D2'; for (const [px, py] of [[-12, -10], [0, 0], [-4, -18], [-16, 4]]) { g.beginPath(); g.arc(px, py, 3.5, 0, Math.PI * 2); g.fill(); }
      break;
    case 'rover_drill':
      g.fillStyle = '#C9A46A'; g.beginPath(); g.moveTo(-10, -36); g.lineTo(10, -36); g.lineTo(6, 10); g.lineTo(0, 30); g.lineTo(-6, 10); g.closePath(); g.fill(); stroke(ink, 2.5); g.stroke();
      stroke('#8A5218', 2); for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-9 + i * 1, -28 + i * 9); g.lineTo(8 - i * 1, -22 + i * 9); g.stroke(); }
      g.fillStyle = '#FFD27A'; for (let i = 0; i < 8; i++) { const a = i * 0.8 + t * 4; g.beginPath(); g.arc(Math.cos(a) * 16, 34 + Math.sin(a) * 6, 2.2, 0, Math.PI * 2); g.fill(); }
      break;
    case 'deep_array':
      stroke(ink, 2.5); g.beginPath(); g.moveTo(-30, 34); g.lineTo(0, -6); g.lineTo(30, 34); g.moveTo(-15, 14); g.lineTo(15, 14); g.stroke();
      g.fillStyle = '#F5EFE0'; g.beginPath(); g.ellipse(0, -14, 26, 10, -0.3, 0, Math.PI * 2); g.fill(); stroke(ink, 2.5); g.stroke();
      stroke(gold, 2.5); for (let i = 1; i <= 3; i++) { g.beginPath(); g.arc(0, -14, 12 + i * 9, -2.4, -0.7); g.stroke(); }
      break;
    default:
      g.fillStyle = gold; g.beginPath(); g.arc(0, 0, 20, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

// An enamel ribbon badge: two ribbon tails, a medal disc and a small emblem. dim when not earned.
export function drawRibbon(g, x, y, r, col, icon, earned) {
  g.save();
  g.translate(x, y);
  g.globalAlpha = earned ? 1 : 0.32;
  const tail = (sgn) => { g.fillStyle = sgn < 0 ? col : shade(col); g.beginPath(); g.moveTo(sgn * r * 0.15, 0); g.lineTo(sgn * r * 0.95, r * 1.55); g.lineTo(sgn * r * 0.55, r * 1.3); g.lineTo(sgn * r * 0.35, r * 1.75); g.lineTo(-sgn * r * 0.3, r * 0.2); g.closePath(); g.fill(); g.strokeStyle = '#1D222B'; g.lineWidth = 1.5; g.stroke(); };
  tail(-1); tail(1);
  g.fillStyle = earned ? '#F2C14E' : '#CBBFA6';
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#1D222B'; g.lineWidth = 2; g.stroke();
  g.fillStyle = col;
  g.beginPath(); g.arc(0, 0, r * 0.72, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#8A5A1A'; g.lineWidth = 1; g.stroke();
  drawEmblem(g, icon, r * 0.5);
  g.restore();
}

function shade(hex) {
  const [r, gg, b] = hex.slice(1).match(/../g).map((h) => Math.round(parseInt(h, 16) * 0.72));
  return `rgb(${r},${gg},${b})`;
}

function drawEmblem(g, icon, s) {
  g.strokeStyle = '#FFF7E6'; g.fillStyle = '#FFF7E6'; g.lineWidth = Math.max(1.4, s * 0.22); g.lineCap = 'round';
  const P = (pts) => { g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a * s, b * s) : g.moveTo(a * s, b * s))); g.stroke(); };
  switch (icon) {
    case 'moon': g.beginPath(); g.arc(0, 0, s * 0.8, 0.6, Math.PI * 2 - 0.6); g.arc(s * 0.35, 0, s * 0.55, Math.PI * 2 - 0.9, 0.9, true); g.fill(); break;
    case 'sling': g.beginPath(); g.arc(0, 0, s * 0.35, 0, Math.PI * 2); g.fill(); P([[-1, 0.7], [0, -0.9], [1, 0.7]]); break;
    case 'relay': P([[-0.9, 0.6], [0, -0.8], [0.9, 0.6]]); g.beginPath(); g.arc(0, -0.8 * s, s * 0.2, 0, Math.PI * 2); g.fill(); break;
    case 'maw': g.beginPath(); g.arc(0, 0, s * 0.85, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(0, 0, s * 0.3, 0, Math.PI * 2); g.fill(); break;
    case 'spore': for (const [a, b] of [[0, 0], [-0.5, -0.4], [0.5, -0.3], [-0.2, 0.55], [0.45, 0.45]]) { g.beginPath(); g.arc(a * s, b * s, s * 0.2, 0, Math.PI * 2); g.fill(); } break;
    case 'quill': P([[-0.8, 0.8], [0.8, -0.8]]); P([[0.1, -0.6], [0.8, -0.8], [0.6, -0.1]]); break;
    case 'book': g.strokeRect(-0.75 * s, -0.6 * s, 1.5 * s, 1.2 * s); P([[0, -0.6], [0, 0.6]]); break;
    case 'ark': P([[-0.9, 0.2], [-0.5, 0.6], [0.5, 0.6], [0.9, 0.2], [-0.9, 0.2]]); P([[0, 0.2], [0, -0.8]]); break;
    case 'spindle': P([[0, -0.9], [0.35, 0], [0, 0.9], [-0.35, 0], [0, -0.9]]); break;
    case 'cairn': for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(0, (0.55 - i * 0.5) * s, (0.7 - i * 0.18) * s, 0.22 * s, 0, 0, Math.PI * 2); g.fill(); } break;
    case 'drill': P([[-0.4, -0.8], [0.4, -0.8], [0, 0.9], [-0.4, -0.8]]); break;
    case 'streak': P([[-0.9, 0.5], [-0.3, -0.1], [0.1, 0.3], [0.9, -0.6]]); break;
    case 'skim': g.beginPath(); g.ellipse(0, 0, s * 0.9, s * 0.3, -0.3, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(0, 0, s * 0.4, 0, Math.PI * 2); g.fill(); break;
    case 'gear': g.beginPath(); g.arc(0, 0, s * 0.5, 0, Math.PI * 2); g.stroke(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; P([[Math.cos(a) * 0.55, Math.sin(a) * 0.55], [Math.cos(a) * 0.9, Math.sin(a) * 0.9]]); } break;
    case 'shield': P([[0, -0.9], [0.75, -0.55], [0.6, 0.35], [0, 0.9], [-0.6, 0.35], [-0.75, -0.55], [0, -0.9]]); break;
    case 'route': P([[-0.9, 0.6], [-0.3, -0.2], [0.3, 0.3], [0.9, -0.6]]); for (const [a, b] of [[-0.9, 0.6], [0.9, -0.6]]) { g.beginPath(); g.arc(a * s, b * s, s * 0.18, 0, Math.PI * 2); g.fill(); } break;
    default: g.beginPath(); g.arc(0, 0, s * 0.4, 0, Math.PI * 2); g.fill();
  }
}
