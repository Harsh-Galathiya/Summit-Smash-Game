// Sounds: every file is present and healthy, and each moment of a match is heard once.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), Module = require('node:module'), ts = require('typescript');
const root = path.resolve(__dirname, '..');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText, filename);
for (const type of ['.webp', '.png', '.jpg', '.wav', '.m4a']) require.extensions[type] = (module, file) => { module.exports = file; };
const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) { return resolve.call(this, request.startsWith('@/') ? path.join(root, 'src', request.slice(2)) : request, ...rest); };
const { soundLevels } = require('../src/game/podium/sound-names.ts');
const { watchSounds, animalSound } = require('../src/game/podium/sound-cues.ts');
const { Battle } = require('../src/game/podium/battle.ts');
const { physics } = require('../src/game/podium/rules.ts');
const { ranks, rankFor } = require('../src/game/podium/ranks.ts');

const { voiceFiles } = require('../src/game/podium/voice-files.ts');
const { lines, banter } = require('../src/game/podium/banter.ts');

const folder = path.join(root, 'assets/sounds'), names = Object.keys(soundLevels);
assert.deepEqual(fs.readdirSync(folder).filter((f) => f.endsWith('.wav')).sort(), names.map((n) => n + '.wav').sort(), 'One file for each sound');
for (const name of names) {
  const data = fs.readFileSync(path.join(folder, name + '.wav')), samples = new Int16Array(data.buffer.slice(data.byteOffset + 44, data.byteOffset + data.length));
  let peak = 0, sum = 0;
  for (const v of samples) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
  assert.ok(peak > 15000 && peak < 32000, `${name}: loud enough and not clipped (${peak})`);
  assert.ok(Math.sqrt(sum / samples.length) > 900, `${name}: not nearly silent`);
  assert.ok(samples.length / data.readUInt32LE(24) < 2.5, `${name}: short`);
  assert.ok(Math.abs(samples[samples.length - 1]) < 1500, `${name}: ends without a click`);
}
for (const tune of ['lobby', 'battle']) assert.ok(fs.statSync(path.join(folder, `music-${tune}.m4a`)).size > 100_000);
for (const [hero, events] of Object.entries(lines)) for (const [event, texts] of Object.entries(events)) texts.forEach((text, i) => {
  assert.deepEqual(banter(hero, event, i), { text, voice: `${hero}-${event}-${i}` });
  assert.ok(voiceFiles[`${hero}-${event}-${i}`], `"${text}" has been recorded`);
});
for (const file of Object.values(voiceFiles)) assert.ok(fs.statSync(file).size > 1500, file);
assert.equal(fs.readdirSync(path.join(folder, 'voices')).length, Object.keys(voiceFiles).length, 'No unused recordings');
console.log(`PASS ${Object.keys(voiceFiles).length} English lines are recorded`);
console.log(`PASS ${names.length} sounds and 2 tunes are present, loud enough and unclipped`);

const random = Math.random;
Math.random = () => 0.5;
try {
  const play = (hero, arena, setup = () => {}) => {
    const g = new Battle(arena, hero, 'normal', 'rival'), hear = watchSounds(g), heard = [];
    const until = (done) => { for (let i = 0; i < 2000 && !done(); i++) { g.step(1 / 60, 2); const { cues, line } = hear(); if (line) { assert.ok(line in voiceFiles, line); heard.push(line); } for (const cue of cues) { assert.ok(cue.sound in soundLevels, cue.sound); heard.push(cue.sound); } } assert.ok(done()); };
    until(() => g.canAim());
    setup(g);
    return { g, heard, until, hear };
  };
  const count = (list, name) => list.filter((n) => n === name).length;
  const intro = play('santa', 'palace');
  assert.deepEqual([count(intro.heard, 'fall'), count(intro.heard, 'land'), intro.heard.filter((n) => n.startsWith('santa-hello')).length, intro.heard.filter((n) => n.startsWith('rival-hello')).length], [2, 2, 1, 1]);

  const match = play('santa', 'palace');
  while (match.g.winner === null) {
    match.until(() => match.g.canAim());
    const aim = physics.solve(match.g.origin(0), 1, match.g.wind, match.g.terrain.height, match.g.target(1));
    match.g.fire(aim.angle, aim.power);
    match.until(() => match.g.canAim() || match.g.phase === 'ended');
    if (match.g.phase === 'ended') break;
  }
  const jingle = match.g.winner === 0 ? 'win' : 'lose';
  assert.equal(count(match.heard, 'win') + count(match.heard, 'lose'), 1, 'One result jingle');
  assert.equal(count(match.heard, jingle), 1);
  assert.ok(count(match.heard, 'boing') >= 1 && count(match.heard, 'whoosh') >= match.g.shots);
  if (match.g.bestCombo >= 2) assert.ok(count(match.heard, 'combo') >= 1);

  for (const [arena, sound] of [...Object.entries(animalSound), ['great-wall', 'panda-bamboo']]) {
    const near = play('chai', arena);
    near.g.phase = 'flight';
    near.g.shot = { x: 1865, y: near.g.terrain.height(1870) - 20, vx: 300, vy: 600, age: 1 };
    near.until(() => near.g.phase === 'impact');
    assert.equal(count(near.heard, sound), 1, `${arena}: the startled animal is heard`);
  }
  // A paused game is silent.
  const quiet = play('chai', 'palace');
  quiet.hear(); quiet.g.setPaused(true); quiet.g.step(1 / 60, 2);
  assert.deepEqual(quiet.hear(), { cues: [], line: null });
  console.log('PASS entrances, voices, throws, hits, animals and one result jingle');
} finally { Math.random = random; }

assert.deepEqual([rankFor(0).level, rankFor(1).toNext, rankFor(2).level, rankFor(999).level, rankFor(999).progress], [1, 1, 2, ranks.length, 1]);
for (let wins = 0; wins < 60; wins++) { const r = rankFor(wins); assert.ok(r.progress >= 0 && r.progress <= 1 && r.title); }
console.log('PASS player ranks');

// Music, on a stand-in for a phone: there, remove() forgets a player but does not silence it.
{
  const all = [];
  class Player {
    constructor(source) { this.source = String(source); this.on = false; this.released = false; this.currentTime = 0; all.push(this); }
    use() { assert.ok(!this.released, 'A released player is never used'); }
    play() { this.use(); this.on = true; }
    pause() { this.use(); this.on = false; }
    remove() {}
    release() { this.released = true; this.on = false; }
    replace(source) { this.use(); this.source = String(source); }
    async seekTo() { this.use(); }
    setPlaybackRate() {}
  }
  let onApp;
  const fakes = {
    expo: { requireOptionalNativeModule: () => ({}) },
    'expo-audio': { createAudioPlayer: (source) => new Player(source), setAudioModeAsync: async () => {} },
    'react-native': { Platform: { OS: 'android' }, AppState: { addEventListener: (_, change) => { onApp = change; return { remove() {} }; } } },
  };
  const original = Module._load;
  Module._load = function (request, ...rest) { return fakes[request] ?? original.call(this, request, ...rest); };
  const file = require.resolve('../src/game/podium/sound.ts');
  let sound = require(file);
  const music = () => all.filter((p) => p.on && p.source.includes('music-')).map((p) => p.source.match(/music-(\w+)/)[1]);
  sound.startSound();
  sound.setSoundOptions({ sound: true, music: true });
  for (let i = 0; i < 6; i++) for (const tune of ['lobby', 'battle', 'battle', null, 'battle', 'lobby']) {
    sound.setMusic(tune);
    assert.deepEqual(music(), tune ? [tune] : [], 'Exactly the wanted tune plays');
  }
  onApp('background'); assert.deepEqual(music(), []);
  sound.setMusic('battle'); assert.deepEqual(music(), []);
  onApp('active'); assert.deepEqual(music(), ['battle']);
  sound.setSoundOptions({ sound: true, music: false }); assert.deepEqual(music(), []);
  sound.setSoundOptions({ sound: true, music: true }); assert.deepEqual(music(), ['battle']);
  // A code reload starts the module afresh while the old players live on.
  delete require.cache[file];
  sound = require(file);
  sound.setMusic('lobby');
  assert.deepEqual(music(), ['lobby'], 'No tune is left over from before a reload');
  for (let i = 0; i < 3; i++) for (const name of names) sound.playSound(name);
  assert.ok(all.filter((p) => !p.released).length <= 16 + 3, 'Old players are released');
  sound.speak('santa-hello-0'); sound.speak('chai-ouch-1');
  assert.deepEqual(all.filter((p) => p.on && p.source.includes('/voices/')).map((p) => path.basename(p.source)), ['chai-ouch-1.m4a'], 'One voice at a time');
  Module._load = original;
  console.log('PASS only one tune and one voice ever play, also after pausing, switching off and reloading');
}
