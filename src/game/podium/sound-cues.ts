import type { Battle } from "./battle";
import { introTime, introTurnaround } from "./battle";
import type { ArenaId } from "./catalog";
import { dropTime } from "./fighter-motion";
import type { SoundName } from "./sound-names";
import type { VoiceName } from "./voice-files";

export type Cue = { sound: SoundName; rate?: number; volume?: number };
/** What to play, and the line to speak if a fighter has just started one. */
type Heard = { cues: Cue[]; line: VoiceName | null };

/** The panda is the only animal that talks. */
export const animalSound: Record<Exclude<ArenaId, "great-wall">, SoundName> = {
  palace: "moo", "taj-mahal": "honk", "liberty-harbor": "squawk", colosseum: "meow", "eiffel-tower": "woof",
};

/** Moments of the opening, as seconds left on its clock. */
const introCues: [number, SoundName][] = [
  [introTime, "fall"], [introTime - dropTime, "land"], [introTurnaround, "fall"], [introTurnaround - dropTime, "land"],
];
/** Moments after the deciding hit. */
const thudAt = 0.95, resultAt = 1.9;
const pullSteps = 5;

/** Watches a match and says what should be heard since the last look. Pure, so it can be tested. */
export function watchSounds(battle: Battle) {
  let phase = battle.phase, clock = Infinity, impact = battle.impactVersion, speech = battle.speech?.version ?? 0;
  let frozen = battle.frozen.some(Boolean), burnt = battle.burnVersion, ready = battle.powerReady(0);
  let bounces = 0, pull = 0, ending = 0;
  return (): Heard => {
    const cues: Cue[] = [];
    let line: VoiceName | null = null;
    if (battle.phase === "intro" && battle.started) {
      // A skipped opening jumps over several moments; only the last is worth hearing.
      const passed = introCues.filter(([at]) => battle.clock <= at && at < clock);
      if (passed.length) cues.push({ sound: passed[passed.length - 1][1] });
      clock = battle.clock;
    }
    if (battle.speech && battle.speech.version !== speech) {
      speech = battle.speech.version;
      line = battle.speech.voice;
    }
    // The band creaks a little higher with every notch of pull.
    const step = battle.aimPull.active && battle.aimPull.valid ? Math.ceil(battle.aimPull.strength * pullSteps) : 0;
    if (step > pull) cues.push({ sound: "stretch", rate: 0.8 + step * 0.12, volume: 0.5 });
    pull = step;
    if (battle.phase !== phase) {
      if (battle.phase === "windup" && battle.shotSpecial === "power") cues.push({ sound: "power" });
      if (battle.phase === "flight") {
        const special = battle.activeSpecial();
        cues.push({ sound: "whoosh", rate: !battle.playerThrows && battle.hp[1] <= 48 ? 0.85 : special === "giant" ? 0.7 : 1 });
      }
      phase = battle.phase;
    }
    // A full power rings once, for the people at the screen.
    const full = battle.powerReady(0) || (battle.versus && battle.powerReady(1));
    if (full && !ready) cues.push({ sound: "star", rate: 1.15 });
    ready = full;
    const ice = battle.frozen.some(Boolean);
    if (ice && !frozen) cues.push({ sound: "freeze" });
    frozen = ice;
    if (battle.burnVersion !== burnt) { burnt = battle.burnVersion; cues.push({ sound: "sizzle" }); }
    if (battle.bounces > bounces) cues.push({ sound: "bounce", rate: 1 + battle.bounces * 0.12 });
    bounces = battle.bounces;
    if (battle.impactVersion !== impact) {
      impact = battle.impactVersion;
      if (battle.lastHitAge < battle.lastMissAge) {
        const thrower = battle.heroes[battle.turn];
        if (battle.shotSpecial === "power" && thrower === "rival") cues.push({ sound: "coin" });
        if (battle.shotSpecial === "power" && thrower === "rahul") cues.push({ sound: "sizzle" });
        const soft = thrower === "santa" || thrower === "modi";
        cues.push({ sound: battle.lastHitZone === "head" ? "bonk" : battle.lastHitZone === "legs" ? "splat" : soft ? "boing" : "hit" });
        if (battle.lastHitZone === "head" || battle.dizzy[1 - battle.turn]) cues.push({ sound: "tweet", volume: 0.35 });
        if (battle.playerThrows && battle.combo >= 2) cues.push({ sound: "combo", rate: Math.min(1.4, 1 + (battle.combo - 2) * 0.12), volume: 0.6 });
      } else {
        cues.push({ sound: "thud", volume: 0.8 });
        if (battle.startled >= 0) {
          if (battle.arena === "great-wall") line = "panda-bamboo";
          else cues.push({ sound: animalSound[battle.arena] });
        }
        else if (battle.playerThrows) cues.push({ sound: "miss", volume: 0.55 });
      }
    }
    if (battle.winner !== null) {
      if (ending === 0 && battle.lastHitAge >= thudAt) { ending = 1; cues.push({ sound: "land" }); }
      if (ending === 1 && battle.lastHitAge >= resultAt) { ending = 2; cues.push({ sound: battle.winner === 0 || battle.versus ? "win" : "lose" }); }
    }
    return { cues, line };
  };
}
