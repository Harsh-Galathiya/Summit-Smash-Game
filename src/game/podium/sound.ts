import { requireOptionalNativeModule } from "expo";
import type { AudioPlayer } from "expo-audio";
import { AppState, Platform } from "react-native";
import type { Cue } from "./sound-cues";
import { soundLevels, type SoundName } from "./sound-names";
import { voiceFiles, type VoiceName } from "./voice-files";

/** Written by scripts/build-sounds.cjs. */
const files: Record<SoundName, number> = {
  "tap": require("../../../assets/sounds/tap.wav"),
  "swap": require("../../../assets/sounds/swap.wav"),
  "coin": require("../../../assets/sounds/coin.wav"),
  "star": require("../../../assets/sounds/star.wav"),
  "gift": require("../../../assets/sounds/gift.wav"),
  "combo": require("../../../assets/sounds/combo.wav"),
  "stretch": require("../../../assets/sounds/stretch.wav"),
  "whoosh": require("../../../assets/sounds/whoosh.wav"),
  "fall": require("../../../assets/sounds/fall.wav"),
  "land": require("../../../assets/sounds/land.wav"),
  "bonk": require("../../../assets/sounds/bonk.wav"),
  "boing": require("../../../assets/sounds/boing.wav"),
  "hit": require("../../../assets/sounds/hit.wav"),
  "splat": require("../../../assets/sounds/splat.wav"),
  "thud": require("../../../assets/sounds/thud.wav"),
  "bounce": require("../../../assets/sounds/bounce.wav"),
  "tweet": require("../../../assets/sounds/tweet.wav"),
  "miss": require("../../../assets/sounds/miss.wav"),
  "win": require("../../../assets/sounds/win.wav"),
  "lose": require("../../../assets/sounds/lose.wav"),
  "moo": require("../../../assets/sounds/moo.wav"),
  "honk": require("../../../assets/sounds/honk.wav"),
  "squawk": require("../../../assets/sounds/squawk.wav"),
  "meow": require("../../../assets/sounds/meow.wav"),
  "woof": require("../../../assets/sounds/woof.wav"),
  "power": require("../../../assets/sounds/power.wav"),
  "freeze": require("../../../assets/sounds/freeze.wav"),
  "sizzle": require("../../../assets/sounds/sizzle.wav"),
};
const tunes = {
  lobby: require("../../../assets/sounds/music-lobby.m4a"),
  battle: require("../../../assets/sounds/music-battle.m4a"),
};
type Tune = keyof typeof tunes;

const musicLevel = 0.2;
const voiceLevel = 1;
/** Each player holds a native decoder, so only the most recently used sounds stay loaded. */
const maxPlayers = 16;
const inBattle: SoundName[] = ["fall", "land", "stretch", "whoosh", "bonk", "hit", "boing", "splat", "thud"];

type AudioApi = typeof import("expo-audio");
let api: AudioApi | null | undefined;
const players = new Map<SoundName, AudioPlayer>();
/**
 * One player for each tune and one for all voices, kept for the life of the app.
 * They live on the global object because a code reload would otherwise leave the old music
 * playing with nothing able to stop it.
 */
type Stage = { band: Partial<Record<Tune, AudioPlayer>>; voice: AudioPlayer | null };
const shared = globalThis as { summitSmashStage?: Stage };
const stage = (shared.summitSmashStage ??= { band: {}, voice: null });
let wanted: Tune | null = null;
let soundOn = true;
let musicOn = true;
let foreground = true;
/** Browsers stay silent until the first touch or key. */
let unlocked = Platform.OS !== "web";

/** Null on a build made before sound was added: the game then simply stays quiet. */
function audio() {
  if (api !== undefined) return api;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    api = Platform.OS === "web" || requireOptionalNativeModule("ExpoAudio") ? (require("expo-audio") as AudioApi) : null;
    // Respect the silent switch, and let the player's own music carry on underneath.
    void api?.setAudioModeAsync({ playsInSilentMode: false, interruptionMode: "mixWithOthers", shouldPlayInBackground: false }).catch(() => {});
  } catch {
    api = null;
  }
  return api;
}

/** Sound must never be able to break a match. */
function safely(action: () => void) {
  try { action(); } catch (error) { if (__DEV__) console.warn("Sound skipped", error); }
}

/** On phones `remove()` only forgets a player: it keeps sounding until it is paused and released. */
function discard(player: AudioPlayer) {
  player.pause();
  player.remove();
  player.release();
}

function load(name: SoundName) {
  let player = players.get(name);
  if (player) players.delete(name);
  else {
    player = audio()?.createAudioPlayer(files[name], { keepAudioSessionActive: true });
    if (!player) return null;
    player.shouldCorrectPitch = false;
    if (players.size >= maxPlayers) {
      const [oldest, idle] = players.entries().next().value!;
      players.delete(oldest);
      discard(idle);
    }
  }
  // Re-inserting keeps the map ordered by last use.
  players.set(name, player);
  return player;
}

export function playSound(name: SoundName, { volume = 1, rate = 1 }: Omit<Cue, "sound"> = {}) {
  if (!soundOn || !unlocked || !foreground) return;
  safely(() => {
    const player = load(name);
    if (!player) return;
    player.volume = Math.min(1, soundLevels[name] * volume);
    player.setPlaybackRate(rate);
    if (player.currentTime > 0) void player.seekTo(0).catch(() => {});
    player.play();
  });
}

/** Load what a match needs, so the first hit is not late. */
export function prepareBattleSounds() {
  if (soundOn && unlocked) safely(() => inBattle.forEach(load));
}

/** Makes the wanted tune the only one that is playing. */
function refreshMusic() {
  safely(() => {
    const tune = musicOn && unlocked && foreground ? wanted : null;
    for (const [name, player] of Object.entries(stage.band)) if (name !== tune) player.pause();
    if (!tune) return;
    let player = stage.band[tune];
    if (!player) {
      player = audio()?.createAudioPlayer(tunes[tune], { keepAudioSessionActive: true });
      if (!player) return;
      stage.band[tune] = player;
      player.loop = true;
    }
    player.volume = musicLevel;
    player.play();
  });
}

/** Choose the background tune; null is silence, for example while the result jingle plays. */
export function setMusic(tune: Tune | null) {
  if (tune === wanted) return;
  wanted = tune;
  const player = tune && stage.band[tune];
  if (player) safely(() => void player.seekTo(0).catch(() => {}));
  refreshMusic();
}

/** Say a line in English. There is one mouth, so a new line cuts off the last. */
export function speak(line: VoiceName) {
  if (!soundOn || !unlocked || !foreground) return;
  safely(() => {
    if (stage.voice) stage.voice.replace(voiceFiles[line]);
    else stage.voice = audio()?.createAudioPlayer(voiceFiles[line], { keepAudioSessionActive: true }) ?? null;
    if (!stage.voice) return;
    stage.voice.volume = voiceLevel;
    stage.voice.play();
  });
}

export function setSoundOptions(options: { sound: boolean; music: boolean }) {
  soundOn = options.sound;
  musicOn = options.music;
  if (!soundOn) safely(() => stage.voice?.pause());
  refreshMusic();
}

/** Pause with the app, and wait for the first touch in a browser. Returns the clean-up. */
export function startSound() {
  const subscription = AppState.addEventListener("change", (state) => {
    foreground = state === "active";
    if (!foreground) safely(() => stage.voice?.pause());
    refreshMusic();
  });
  const unlock = () => { unlocked = true; refreshMusic(); };
  const events = ["pointerdown", "keydown"] as const;
  if (Platform.OS === "web" && typeof document !== "undefined") events.forEach((event) => document.addEventListener(event, unlock, { once: true, capture: true }));
  return () => {
    subscription.remove();
    if (Platform.OS === "web" && typeof document !== "undefined") events.forEach((event) => document.removeEventListener(event, unlock, { capture: true }));
  };
}
