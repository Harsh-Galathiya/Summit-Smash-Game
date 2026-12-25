// Measures how loud each spoken line is, 20 times a second, so mouths move with the real recordings.
// Run again after changing the voices: node scripts/build-voice-mouths.cjs (needs ffmpeg).
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..'), folder = path.join(root, 'assets/sounds/voices');
const rate = 8000, window = rate / 20;
const lines = fs.readdirSync(folder).filter((file) => file.endsWith('.m4a')).sort().map((file) => {
  const raw = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', path.join(folder, file), '-ac', '1', '-ar', String(rate), '-f', 's16le', '-'], { maxBuffer: 1e8 });
  const samples = new Int16Array(raw.buffer, raw.byteOffset, raw.length >> 1), loud = [];
  for (let i = 0; i < samples.length; i += window) {
    const part = samples.subarray(i, i + window);
    loud.push(Math.sqrt(part.reduce((sum, v) => sum + v * v, 0) / part.length));
  }
  const top = [...loud].sort((a, b) => a - b)[Math.floor(loud.length * 0.92)] || 1;
  return `  "${path.basename(file, '.m4a')}": "${loud.map((v) => Math.min(9, Math.round(Math.pow(v / top, 0.8) * 9))).join('')}",`;
});
fs.writeFileSync(path.join(root, 'src/game/podium/voice-mouths.ts'), `import type { VoiceName } from "./voice-files";

/** Written by scripts/build-voice-mouths.cjs: how wide the mouth is open, 0 to 9, twenty times a second. */
const mouths: Record<VoiceName, string> = {
${lines.join('\n')}
};

/** 0..1: the mouth of whoever is speaking, this many seconds into the line. */
export function mouthAt(voice: VoiceName | null, age: number) {
  if (!voice || age < 0) return 0;
  const shape = mouths[voice], at = age * 20, i = Math.floor(at);
  const from = Number(shape[i] ?? 0), to = Number(shape[i + 1] ?? 0);
  return (from + (to - from) * (at - i)) / 9;
}
`);
console.log(`Measured ${lines.length} spoken lines`);
