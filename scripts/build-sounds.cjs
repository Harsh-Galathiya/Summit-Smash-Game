// Every sound and tune in the game is synthesised here, so nothing is borrowed from anywhere.
// Usage: npm run build:sounds   (needs ffmpeg for the two music files)
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { execFileSync } = require('node:child_process');
const out = path.join(__dirname, '..', 'assets', 'sounds');
fs.mkdirSync(out, { recursive: true });
let SR = 22050, seed = 7;
const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const noise = () => random() * 2 - 1;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
const shapes = {
  sin: (p) => Math.sin(p * TAU),
  tri: (p) => 4 * Math.abs((p % 1) - 0.5) - 1,
  saw: (p) => { let v = 0; for (let k = 1; k < 7; k++) v += Math.sin(p * TAU * k) / k; return v * 0.55; },
  reed: (p) => { let v = 0; for (let k = 1; k < 8; k += 2) v += Math.sin(p * TAU * k) / k; return v * 0.8; },
};
/** Piecewise-linear curve through [time, value] points. */
const curve = (...points) => (t) => {
  for (let i = 1; i < points.length; i++) if (t < points[i][0]) {
    const [a, x] = points[i - 1], [b, y] = points[i];
    return mix(x, y, clamp((t - a) / (b - a), 0, 1));
  }
  return points.at(-1)[1];
};
const pluck = (attack, decay) => (t) => Math.min(1, t / attack) * Math.exp(-Math.max(0, t - attack) / decay);
const buffer = (seconds) => new Float32Array(Math.ceil(seconds * SR));
/** Adds into the buffer; music wraps around its end so the loop has no seam. */
const put = (b, i, v, loop) => { if (loop) b[i % b.length] += v; else if (i < b.length) b[i] += v; };
function tone(b, at, dur, freq, amp, shape = 'sin', loop = false) {
  const f = typeof freq === 'function' ? freq : () => freq, a = typeof amp === 'function' ? amp : () => amp, wave = shapes[shape];
  let phase = 0;
  const start = Math.round(at * SR), n = Math.round(dur * SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    phase += f(t) / SR;
    put(b, start + i, wave(phase) * a(t) * Math.min(1, (n - i) / (SR * 0.006)), loop);
  }
}
/** Resonant filter; returns the band-passed value. */
function resonator(q) {
  let low = 0, band = 0;
  return (x, fc) => {
    const f = 2 * Math.sin(Math.PI * Math.min(fc, SR * 0.16) / SR);
    low += f * band; band += f * (x - low - q * band);
    return band;
  };
}
function hiss(b, at, dur, fc, amp, q = 0.7, loop = false) {
  const f = typeof fc === 'function' ? fc : () => fc, filter = resonator(q);
  const start = Math.round(at * SR), n = Math.round(dur * SR);
  for (let i = 0; i < n; i++) put(b, start + i, filter(noise(), f(i / SR)) * amp(i / SR) * Math.min(1, (n - i) / (SR * 0.006)), loop);
}
const vowels = { a: [800, 1200, 2500], e: [480, 1800, 2500], i: [300, 2200, 2900], o: [480, 850, 2400], u: [320, 760, 2300] };
/** A cartoon syllable: a buzzing throat behind three mouth resonances. Gibberish on purpose. */
function say(b, at, dur, pitch, from, to, { breath = 0.05, puff = 0, gain = 1, rough = 0 } = {}) {
  const f0 = typeof pitch === 'function' ? pitch : () => pitch, filters = [0.09, 0.08, 0.09].map(resonator);
  let phase = 0;
  const start = Math.round(at * SR), n = Math.round(dur * SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR, u = i / n;
    phase += f0(t) * (1 + 0.012 * Math.sin(t * 34) + rough * noise()) / SR;
    const throat = (1 - (phase % 1) * 2) * 0.5 + noise() * (breath + puff * Math.exp(-t * 34));
    const m = Math.min(1, u * 1.6);
    let v = 0;
    filters.forEach((filter, k) => { v += filter(throat, mix(vowels[from][k], vowels[to][k], m)) * [1, 0.7, 0.35][k]; });
    put(b, start + i, v * gain * Math.min(1, t / 0.02) * Math.min(1, (n - i) / (SR * 0.05)));
  }
}
const midi = (n) => 440 * 2 ** ((n - 69) / 12);

const sounds = {
  tap: () => { const b = buffer(0.09); tone(b, 0, 0.08, curve([0, 520], [0.05, 980]), pluck(0.003, 0.022)); return b; },
  swap: () => { const b = buffer(0.2); tone(b, 0, 0.09, curve([0, 420], [0.08, 760]), pluck(0.004, 0.04), 'tri'); tone(b, 0.07, 0.12, curve([0, 640], [0.09, 1150]), pluck(0.004, 0.04), 'tri'); return b; },
  coin: () => { const b = buffer(0.5); for (const [t, n] of [[0, 83], [0.07, 88]]) { tone(b, t, 0.42, midi(n), pluck(0.002, 0.11)); tone(b, t, 0.2, midi(n) * 2.76, (x) => 0.3 * pluck(0.002, 0.04)(x)); } return b; },
  star: () => { const b = buffer(0.55); [0, 4, 7, 12].forEach((n, i) => tone(b, i * 0.045, 0.4, midi(79 + n), (t) => 0.6 * pluck(0.002, 0.12)(t))); return b; },
  gift: () => { const b = buffer(0.9); [0, 4, 7, 12, 16].forEach((n, i) => { tone(b, i * 0.075, 0.55, midi(72 + n), pluck(0.003, 0.15), 'tri'); }); hiss(b, 0.35, 0.5, 5200, (t) => 0.5 * pluck(0.01, 0.16)(t), 0.3); return b; },
  combo: () => { const b = buffer(0.42); [0, 5, 9, 12].forEach((n, i) => tone(b, i * 0.05, 0.22, midi(74 + n), (t) => 0.7 * pluck(0.003, 0.07)(t), 'reed')); return b; },
  stretch: () => { const b = buffer(0.13); tone(b, 0, 0.12, (t) => 210 + 900 * t + 26 * Math.sin(t * 420), (t) => pluck(0.01, 0.05)(t), 'saw'); return b; },
  whoosh: () => { const b = buffer(0.42); hiss(b, 0, 0.42, curve([0, 500], [0.14, 2300], [0.42, 700]), (t) => Math.sin(Math.PI * clamp(t / 0.42, 0, 1)) ** 2, 0.45); return b; },
  // A slide whistle, falling from the sky.
  fall: () => { const b = buffer(0.5); tone(b, 0, 0.46, (t) => 1750 * Math.exp(-t * 2.9) + 14 * Math.sin(t * 60), (t) => Math.min(1, t / 0.03) * 0.8); hiss(b, 0, 0.46, 2600, (t) => 0.1 * Math.min(1, t / 0.03), 0.4); return b; },
  land: () => { const b = buffer(0.5); tone(b, 0, 0.3, curve([0, 170], [0.12, 55]), pluck(0.002, 0.09)); hiss(b, 0, 0.2, 700, (t) => 0.8 * pluck(0.002, 0.04)(t)); tone(b, 0.07, 0.4, (t) => 210 + 90 * Math.sin(t * 62) * Math.exp(-t * 6), (t) => 0.55 * pluck(0.01, 0.11)(t), 'tri'); return b; },
  // Two coconut shells and a wobbling pan.
  bonk: () => { const b = buffer(0.6); tone(b, 0, 0.2, curve([0, 980], [0.03, 610], [0.2, 560]), pluck(0.001, 0.045)); tone(b, 0, 0.12, 1540, (t) => 0.5 * pluck(0.001, 0.02)(t)); hiss(b, 0, 0.05, 2200, (t) => 1.2 * pluck(0.001, 0.008)(t)); tone(b, 0.02, 0.55, (t) => 410 + 22 * Math.sin(t * 70), (t) => 0.4 * pluck(0.004, 0.16)(t), 'tri'); return b; },
  boing: () => { const b = buffer(0.75); tone(b, 0, 0.72, (t) => 150 + 210 * Math.exp(-t * 4) + 95 * Math.sin(t * 74) * Math.exp(-t * 3.2), pluck(0.003, 0.2), 'saw'); return b; },
  hit: () => { const b = buffer(0.32); tone(b, 0, 0.2, curve([0, 260], [0.08, 85]), pluck(0.001, 0.06)); hiss(b, 0, 0.16, curve([0, 1900], [0.1, 500]), (t) => 1.2 * pluck(0.001, 0.035)(t)); return b; },
  splat: () => { const b = buffer(0.42); hiss(b, 0, 0.3, curve([0, 1300], [0.12, 320], [0.3, 700]), (t) => pluck(0.004, 0.07)(t), 0.3); tone(b, 0.02, 0.18, curve([0, 420], [0.07, 130], [0.16, 300]), pluck(0.004, 0.06)); return b; },
  thud: () => { const b = buffer(0.35); tone(b, 0, 0.28, curve([0, 120], [0.1, 48]), pluck(0.002, 0.08)); hiss(b, 0, 0.16, 420, (t) => 0.9 * pluck(0.002, 0.04)(t)); return b; },
  bounce: () => { const b = buffer(0.24); tone(b, 0, 0.22, curve([0, 240], [0.06, 640], [0.22, 520]), pluck(0.003, 0.07), 'tri'); return b; },
  tweet: () => { const b = buffer(1.1); for (const at of [0, 0.13, 0.38, 0.5, 0.78, 0.9]) tone(b, at, 0.1, (t) => 2700 + 900 * Math.sin(t * 58) + at * 260, (t) => 0.7 * Math.sin(Math.PI * clamp(t / 0.1, 0, 1))); return b; },
  // Two sorry little trumpet notes.
  miss: () => { const b = buffer(0.62); tone(b, 0, 0.2, (t) => midi(65) * (1 - t * 0.12), (t) => 0.8 * Math.min(1, t / 0.02), 'reed'); tone(b, 0.22, 0.38, (t) => midi(61) * (1 - t * 0.22) * (1 + 0.014 * Math.sin(t * 40)), (t) => 0.8 * Math.min(1, t / 0.02) * (1 - t / 0.4), 'reed'); return b; },
  win: () => {
    const b = buffer(2.3);
    for (const [t, n, d] of [[0, 67, 0.13], [0.14, 67, 0.13], [0.28, 67, 0.13], [0.42, 72, 0.34], [0.78, 69, 0.16], [0.95, 72, 0.16], [1.12, 76, 1.1]])
      for (const [k, g] of [[0, 1], [-5, 0.5], [-8, 0.45]]) tone(b, t, d, (x) => midi(n + k) * (1 + (d > 1 ? 0.006 * Math.sin(x * 36) : 0)), (x) => 0.5 * g * Math.min(1, x / 0.012) * (1 - 0.75 * x / d), 'reed');
    for (const t of [0, 0.42, 1.12]) { tone(b, t, 0.3, curve([0, 150], [0.12, 60]), pluck(0.002, 0.1)); hiss(b, t, 0.6, 5200, (x) => 0.5 * pluck(0.002, 0.18)(x), 0.4); }
    return b;
  },
  // The saddest tuba in town.
  lose: () => {
    const b = buffer(2.2);
    [[0, 58, 0.36], [0.4, 57, 0.36], [0.8, 56, 0.36], [1.2, 55, 0.95]].forEach(([t, n, d], i) =>
      tone(b, t, d, (x) => midi(n) * (1 + (i === 3 ? 0.035 * Math.sin(x * 30) - x * 0.06 : 0)), (x) => 0.9 * Math.min(1, x / 0.03) * (1 - 0.7 * x / d), 'reed'));
    return b;
  },
  moo: () => { const b = buffer(1.15); say(b, 0, 1.1, curve([0, 125], [0.3, 175], [0.8, 165], [1.1, 105]), 'u', 'o', { gain: 1.2 }); return b; },
  honk: () => { const b = buffer(0.95); say(b, 0, 0.36, curve([0, 520], [0.18, 860], [0.36, 700]), 'e', 'a'); say(b, 0.42, 0.5, curve([0, 640], [0.16, 960], [0.5, 480]), 'e', 'o'); return b; },
  squawk: () => { const b = buffer(0.8); for (const [t, d] of [[0, 0.16], [0.2, 0.16], [0.4, 0.38]]) say(b, t, d, curve([0, 700], [d * 0.3, 1050], [d, 620]), 'a', 'e', { rough: 0.22, breath: 0.3 }); return b; },
  meow: () => { const b = buffer(0.8); say(b, 0, 0.75, curve([0, 430], [0.22, 760], [0.75, 380]), 'i', 'o', { gain: 1.1 }); return b; },
  woof: () => { const b = buffer(0.6); for (const t of [0, 0.27]) say(b, t, 0.2, curve([0, 330], [0.05, 420], [0.2, 170]), 'u', 'a', { puff: 0.9, rough: 0.12 }); return b; },
  // A magic wind-up for a weapon power.
  power: () => { const b = buffer(0.8); tone(b, 0, 0.5, curve([0, 180], [0.45, 900]), (t) => 0.5 * Math.min(1, t / 0.05), 'saw'); [0, 4, 7, 12].forEach((n, i) => tone(b, 0.4 + i * 0.04, 0.34, midi(76 + n), (t) => 0.6 * pluck(0.002, 0.1)(t), 'tri')); hiss(b, 0.38, 0.4, 5200, (t) => 0.4 * pluck(0.01, 0.12)(t), 0.4); return b; },
  // Ice creeps up, then tinkles.
  freeze: () => { const b = buffer(0.9); hiss(b, 0, 0.45, curve([0, 1500], [0.4, 3400]), (t) => 0.8 * Math.min(1, t / 0.1) * Math.exp(-t * 4), 0.25); [95, 91, 98, 93, 100].forEach((n, i) => { tone(b, 0.12 + i * 0.08, 0.4, midi(n), (t) => 0.6 * pluck(0.001, 0.09)(t)); }); return b; },
  // A potato on a hot pan.
  sizzle: () => { const b = buffer(0.7); hiss(b, 0, 0.68, curve([0, 2300], [0.7, 3300]), (t) => (0.7 + 0.5 * Math.sin(t * 130) * Math.sin(t * 47)) * Math.min(1, t / 0.02) * Math.exp(-t * 4.5), 0.5); tone(b, 0, 0.14, curve([0, 420], [0.12, 160]), pluck(0.002, 0.04)); return b; },
};

/** Oom-pah band: tuba, plucked chords, a tune on kazoo or marimba, and kitchen percussion. */
function song({ bpm, key, chords, tune, lead, swing = 0 }) {
  SR = 44100;
  const beat = 60 / bpm, bars = chords.length, b = buffer(bars * 4 * beat);
  const at = (bar, x) => (bar * 4 + x + (x % 1 === 0.5 ? swing : 0)) * beat;
  const shape = { M: [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 10] };
  chords.forEach(([root, kind], bar) => {
    const notes = shape[kind], low = key + root - 24;
    for (const [x, n] of [[0, 0], [2, 7]]) tone(b, at(bar, x), beat * 0.8, (t) => midi(low + n - (root > 6 ? 12 : 0)) * (1 + 0.05 * Math.exp(-t * 40)), (t) => 0.5 * pluck(0.012, 0.2)(t), 'reed', true);
    for (const x of [1, 3]) for (const n of notes) tone(b, at(bar, x), 0.3, midi(key + root + n - (root > 6 ? 12 : 0)), (t) => 0.13 * pluck(0.003, 0.09)(t), 'tri', true);
    // Bass drum, wood block and shaker.
    for (const x of [0, 2]) tone(b, at(bar, x), 0.2, curve([0, 130], [0.1, 50]), (t) => 0.55 * pluck(0.002, 0.07)(t), 'sin', true);
    for (const x of [1, 3]) hiss(b, at(bar, x), 0.14, 1900, (t) => 0.4 * pluck(0.001, 0.04)(t), 0.6, true);
    for (let x = 0; x < 4; x += 0.5) hiss(b, at(bar, x), 0.05, 7000, (t) => (x % 1 ? 0.2 : 0.1) * pluck(0.002, 0.014)(t), 0.5, true);
    if (bar % 4 === 3) for (const [x, f] of [[3, 700], [3.25, 880], [3.5, 1100]]) tone(b, at(bar, x), 0.12, f, (t) => 0.25 * pluck(0.001, 0.03)(t), 'sin', true);
  });
  // The tune: per bar, "scale-degree:beats", with "-" for a rest.
  const scale = [0, 2, 4, 5, 7, 9, 11];
  tune.forEach((bar, i) => {
    let x = 0;
    for (const item of bar.split(' ')) {
      const [name, beats = '1'] = item.split(':'), length = Number(beats);
      if (name !== '-') {
        const flat = name.endsWith('b') ? -1 : 0, degree = parseInt(name, 10) - 1;
        const f = midi(key + 12 + scale[((degree % 7) + 7) % 7] + 12 * Math.floor(degree / 7) + flat), d = length * beat * 0.9;
        const kazoo = lead === 'kazoo' ? i % 8 < 4 : i % 8 >= 6;
        if (kazoo) tone(b, at(i, x), d, (t) => f * (1 + 0.009 * Math.sin(t * 38) - 0.05 * Math.exp(-t * 45)), (t) => 0.17 * Math.min(1, t / 0.015) * (1 - 0.4 * t / d), 'saw', true);
        else { tone(b, at(i, x), 0.5, f, (t) => 0.3 * pluck(0.002, 0.13)(t), 'sin', true); tone(b, at(i, x), 0.12, f * 3.93, (t) => 0.1 * pluck(0.001, 0.025)(t), 'sin', true); }
      }
      x += length;
    }
    if (Math.abs(x - 4) > 1e-6) throw new Error(`Bar ${i + 1} has ${x} beats`);
  });
  return b;
}
const music = {
  // Sunny and bouncy, for the menus.
  lobby: () => song({
    bpm: 116, key: 60, lead: 'marimba', swing: 0.1,
    chords: [[0, 'M'], [0, 'M'], [5, 'M'], [7, 7], [0, 'M'], [9, 'm'], [2, 'm'], [7, 7], [5, 'M'], [0, 'M'], [7, 7], [0, 'M'], [5, 'M'], [0, 'M'], [7, 7], [0, 'M']],
    tune: ['5:.5 6:.5 5 3 1', '3:.5 4:.5 5 8 -', '6 4:.5 6:.5 8 6', '5 4 2 -', '5:.5 6:.5 5 3 1', '3 6:.5 7:.5 8 6', '9 8:.5 7:.5 6 4', '5:.5 5:.5 7 9 -',
      '8 6:.5 8:.5 10 8', '9:.5 8:.5 5 3 -', '4:.5 4:.5 7 6 5', '3 5 8 -', '8:.5 8:.5 6 4 6', '5:.5 6:.5 5 3 1', '2:.5 3:.5 4 5 7', '8 - 8:.5 5:.5 8'],
  }),
  // A sneaky chase in a minor key, for the match.
  battle: () => song({
    bpm: 144, key: 57, lead: 'kazoo',
    chords: [[0, 'm'], [0, 'm'], [5, 'm'], [7, 7], [0, 'm'], [0, 'm'], [7, 7], [0, 'm'], [3, 'M'], [10, 'M'], [8, 'M'], [7, 7], [0, 'm'], [5, 'm'], [7, 7], [0, 'm']],
    tune: ['1:.5 1:.5 5 3b 1', '1:.5 2:.5 3b 5 -', '6b:.5 5:.5 4 6b 4', '5:.5 4:.5 2 5 -', '1:.5 1:.5 5 3b 1', '3b:.5 4:.5 5 8 -', '7:.5 8:.5 9 7 5', '8 5 1 -',
      '10b 8:.5 10b:.5 9 7b', '9 7b:.5 9:.5 8 5', '8 6b:.5 8:.5 5 3b', '4:.5 5:.5 4 2 -', '8:.5 8:.5 7 8 5', '6b:.5 5:.5 4 6b 8', '7 5:.5 7:.5 9 7', '8:.5 8:.5 8 - -'],
  }),
};

function wav(samples, peak) {
  let top = 0;
  for (const v of samples) top = Math.max(top, Math.abs(v));
  const data = Buffer.alloc(44 + samples.length * 2), gain = peak / top;
  data.write('RIFF', 0); data.writeUInt32LE(36 + samples.length * 2, 4); data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22); data.writeUInt32LE(SR, 24); data.writeUInt32LE(SR * 2, 28);
  data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34); data.write('data', 36); data.writeUInt32LE(samples.length * 2, 40);
  // Soft clipping rounds off peaks instead of crackling.
  samples.forEach((v, i) => data.writeInt16LE(Math.round(Math.tanh(v * gain * 1.15) / Math.tanh(1.15) * 32767 * 0.92), 44 + i * 2));
  return data;
}
for (const [name, make] of Object.entries(sounds)) { SR = 22050; seed = 7; fs.writeFileSync(path.join(out, name + '.wav'), wav(make(), 1)); }
for (const [name, make] of Object.entries(music)) {
  const temp = path.join(os.tmpdir(), `summit-${name}-${process.pid}.wav`);
  fs.writeFileSync(temp, wav(make(), 1));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', temp, '-c:a', 'aac', '-b:a', '80k', path.join(out, `music-${name}.m4a`)]);
  fs.unlinkSync(temp);
}
console.log(`Wrote ${Object.keys(sounds).length} sounds and ${Object.keys(music).length} tunes to assets/sounds`);
