// Synthesised sound, no files: a sonar ping, a sail whoosh, the flare rumble, a relay chime and a
// low solar-wind drone. Starts on the first key or click (browsers block audio before that).

let ctx = null;
let master = null;

export function initAudio() {
  if (ctx) return;
  try {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
    drone();
  } catch {
    ctx = null;
  }
}

function tone(freq, dur, type = 'sine', vol = 0.3, slide = 0) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), ctx.currentTime + dur);
  g.gain.setValueAtTime(vol, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  o.connect(g).connect(master);
  o.start();
  o.stop(ctx.currentTime + dur);
}

function noise(dur, vol, lowpass) {
  if (!ctx) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = lowpass;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start();
}

function drone() {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'triangle';
  o.frequency.value = 55;
  g.gain.value = 0.04;
  const lfo = ctx.createOscillator();
  const lg = ctx.createGain();
  lfo.frequency.value = 0.07;
  lg.gain.value = 6;
  lfo.connect(lg).connect(o.frequency);
  o.connect(g).connect(master);
  o.start(); lfo.start();
}

export const sfx = {
  ping: () => { tone(1320, 0.5, 'sine', 0.25, -400); setTimeout(() => tone(990, 0.6, 'sine', 0.15, -300), 160); },
  spore: () => { tone(660, 0.7, 'triangle', 0.2, 330); tone(880, 0.9, 'sine', 0.1, 440); },
  whoosh: () => noise(0.9, 0.5, 900),
  rumble: () => { noise(1.6, 0.9, 220); tone(48, 1.4, 'sawtooth', 0.2, -20); },
  shelter: () => tone(220, 0.8, 'sine', 0.2, -60),
  chime: () => { tone(784, 0.5, 'sine', 0.2); setTimeout(() => tone(1175, 0.7, 'sine', 0.18), 120); },
  clunk: () => { tone(140, 0.25, 'square', 0.15, -60); noise(0.2, 0.3, 600); },
  deny: () => tone(180, 0.2, 'square', 0.12, -40),
};
