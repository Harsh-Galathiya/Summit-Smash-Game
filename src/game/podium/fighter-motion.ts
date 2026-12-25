import type { HeroId } from "./catalog";
import { aims, blows, clamp, dodges, drops, ease, greetings, guards, landings, misses, mix, secondJokes, stances, tiredness } from "./fighter-moves";

export type BattlePhase = "intro" | "aim" | "enemy" | "windup" | "flight" | "impact" | "ended";
export type HitZone = "head" | "body" | "legs";

type MotionInput = {
  phase: BattlePhase;
  isTurn: boolean;
  /** This fighter won / lost the match (known from the deciding hit onward). */
  won: boolean;
  lost: boolean;
  /** 0..1 slingshot pull, or the computer's equivalent draw. */
  pull: number;
  aimAngle: number;
  windup: number;
  flightAge: number;
  /** Seconds since this fighter was hit, and where. */
  hitAge: number;
  hitZone: HitZone;
  /** Seconds since this fighter's own throw missed / the opponent's throw missed. */
  missAge: number;
  dodgedAge: number;
  /** 0..1 as the enemy projectile closes in. */
  incoming: number;
  hp: number;
  /** Knockback speed along the ground, px/s. */
  speed: number;
  lift: number;
  time: number;
  /** Everybody moves in their own way. */
  hero: HeroId;
  /** Seconds since this fighter began dropping in from the sky; negative while still waiting above. */
  enterAge?: number;
  /** Walks onto the menu stage instead of dropping in. */
  strolls?: boolean;
  /** 0..1 loudness of what this fighter is saying right now. */
  voice?: number;
};

/**
 * Body channels in the fighter's own space. Angles are degrees; positive lean and head tilt
 * forward. Arm directions are polar around the shoulder: 0 forward, 90 up, 180 behind.
 */
export type Motion = {
  lean: number;
  twist: number;
  head: number;
  crouch: number;
  hop: number;
  fall: number;
  walk: number;
  throwWeight: number;
  throwTheta: number;
  throwReach: number;
  /** 1 places the hand exactly on the projectile's launch point. */
  grip: number;
  offWeight: number;
  offTheta: number;
  offReach: number;
  /** Whole-body turn in degrees; full circles are the same as 0. */
  spin: number;
  /** Cartoon stretch: 0.2 is 20% taller and thinner, negative is squashed. */
  squash: number;
  /** Lifted knees, 0..1. */
  legL: number;
  legR: number;
  /** Extra head size after a bonk. */
  headSwell: number;
  /** Playing with the held object: turns in degrees, height above the hand in pixels. */
  propSpin: number;
  propToss: number;
  /** 1 while a waiting fighter has their object with them. */
  carry: number;
  /** The face: 0..1 open mouth, -1..1 brows down or up, 0..1 smile, 0..1 closed eyes. */
  mouth: number;
  brow: number;
  smile: number;
  blink: number;
  /** 0..1 both palms together in front of the heart: Namaste. */
  namaste: number;
};

export const restMotion: Motion = {
  lean: 0, twist: 0, head: 0, crouch: 0, hop: 0, fall: 0, walk: 0,
  throwWeight: 0, throwTheta: -80, throwReach: 0.9, grip: 0,
  offWeight: 0, offTheta: -80, offReach: 0.9,
  spin: 0, squash: 0, legL: 0, legR: 0, headSwell: 0, propSpin: 0, propToss: 0,
  carry: 0, mouth: 0, brow: 0, smile: 0.55, blink: 0, namaste: 0,
};

/** Fighters stand turned this far from the side view toward the camera, in radians, so faces can be read. */
export const towardCamera = 0.52;

const hitReactionTime = 1.15;
const missReactionTime = 1.1;
const releaseTheta = 58;

/** Fighters fall this long before they land, and are steady again at `enterTime`. */
export const dropTime = 0.45;
export const enterTime = 1;
const dropHeight = 900;
const jokeEvery = 6, jokeTime = 2.4;
/** A squash that wobbles out. */
const wobble = (age: number, size: number) => (age < 0 ? 0 : -size * Math.exp(-age * 6) * Math.cos(age * 20));

/** Quick blinks at uneven moments, sometimes two in a row. */
function blinkAt(time: number) {
  const beat = Math.floor(time / 3.1), at = time - beat * 3.1 - (0.4 + ((beat * 0.618) % 1) * 1.9);
  const lid = (u: number) => (u > 0 && u < 0.17 ? Math.sin((u / 0.17) * Math.PI) : 0);
  return Math.max(lid(at), beat % 3 === 1 ? lid(at - 0.26) : 0);
}

/** Now and then a waiting fighter does something silly. */
function idleJoke(m: Motion, hero: HeroId, time: number) {
  const u = (time % jokeEvery) / jokeTime;
  if (u >= 1) return;
  const on = ease(u / 0.15) * (1 - ease((u - 0.85) / 0.15));
  const beat = u * jokeTime;
  // The two jokes take turns.
  if (hero !== "modi" && Math.floor(time / jokeEvery) % 2) secondJokes[hero](m, beat, on, u);
  else if (hero === "chai") {
    // Flips the full cup, catches it on the palm, and has not spilled a drop.
    const flip = clamp((u - 0.2) / 0.36, 0, 1), proud = ease((u - 0.6) / 0.1) * on;
    m.throwTheta = mix(m.throwTheta, -14, on); m.throwReach = mix(m.throwReach, 0.8, on);
    m.propToss = 4 * flip * (1 - flip) * 130; m.propSpin = 360 * flip;
    m.crouch += (flip === 0 ? 12 * ease(u / 0.18) : 10 * ease((flip - 0.85) / 0.15) * (1 - proud)) * on;
    m.head += (-16 * 4 * flip * (1 - flip) + Math.sin(beat * 9) * 6 * proud) * on;
    m.legL = Math.max(0, Math.sin(beat * 13)) * 0.22 * proud;
    m.brow = 0.7 * on; m.smile = mix(m.smile, 1, proud); m.mouth = 0.5 * (1 - proud) * on;
  } else if (hero === "rival") {
    // Smooths the hair and admires it.
    m.offWeight = mix(m.offWeight, 1, on); m.offTheta = mix(m.offTheta, 74 + Math.sin(beat * 9) * 9, on); m.offReach = mix(m.offReach, 0.55, on);
    m.head += (-10 + Math.sin(beat * 4.5) * 6) * on;
    m.lean -= 5 * on;
    m.brow = 0.85 * on; m.smile = mix(m.smile, 1, on); m.blink = 0.35 * on;
  } else if (hero === "scout") {
    // Smells the flowers… one petal too close. Ah… ah… choo!
    const smell = ease(u / 0.2) * (1 - ease((u - 0.44) / 0.08)), breath = ease((u - 0.46) / 0.12) * (1 - ease((u - 0.62) / 0.04)), choo = ease((u - 0.63) / 0.04) * (1 - ease((u - 0.76) / 0.16));
    m.throwTheta = mix(m.throwTheta, -26, smell); m.throwReach = mix(m.throwReach, 0.6, smell);
    m.head += 20 * smell - 24 * breath + 32 * choo; m.lean += 5 * smell - 12 * breath + 24 * choo;
    m.crouch += 16 * choo; m.hop = 14 * Math.sin(Math.PI * clamp((u - 0.63) / 0.1, 0, 1)); m.propSpin = Math.sin(beat * 40) * 9 * choo;
    m.blink = Math.max(m.blink, 0.7 * smell, breath, choo); m.mouth = Math.max(0.5 * breath, choo); m.brow = 0.8 * breath; m.smile = mix(m.smile, 1, smell);
  } else if (hero === "rahul") {
    // Hand on the heart and a warm nod, then a wave to the crowd.
    const wave = ease((u - 0.42) / 0.14);
    m.offWeight = mix(m.offWeight, 1, on);
    m.offTheta = mix(m.offTheta, mix(-32, 72 + Math.sin(beat * 13) * 15, wave), on);
    m.offReach = mix(m.offReach, mix(0.42, 0.88, wave), on);
    m.head += (1 - wave) * Math.max(0, Math.sin(beat * 6)) * 13 * on - 5 * wave * on;
    m.lean += (4 * (1 - wave) - 3 * wave) * on;
    m.brow = 0.55 * on; m.smile = mix(m.smile, 1, on); m.blink = 0.3 * (1 - wave) * on;
  } else if (hero === "modi") {
    if (Math.floor(time / jokeEvery) % 2) {
      // The snack smells too good: up to the mouth, a guilty nibble, and quickly away again.
      const near = ease((u - 0.12) / 0.2) * (1 - ease((u - 0.62) / 0.12)), caught = ease((u - 0.66) / 0.08) * on;
      m.throwWeight = mix(m.throwWeight, 1, on); m.throwTheta = mix(m.throwTheta, mix(-40, 20, near), on); m.throwReach = mix(m.throwReach, mix(0.72, 0.46, near), on);
      m.head += (10 * near + Math.sin(beat * 22) * 8 * caught * (1 - ease((u - 0.8) / 0.1))) * on;
      m.mouth = near * (0.35 + 0.35 * Math.sin(beat * 15)); m.blink = 0.7 * near * on; m.brow = (0.3 * near + 0.9 * caught) * on; m.smile = mix(m.smile, 1, caught);
    } else {
      // Tugs the jacket straight, twice, and looks very pleased with it.
      const tug = Math.max(0, Math.sin(beat * 7)) * (1 - ease((u - 0.55) / 0.1)), proud = ease((u - 0.55) / 0.12) * on;
      m.offWeight = mix(m.offWeight, 1, on); m.offTheta = mix(m.offTheta, mix(-50 - tug * 14, -12, proud), on); m.offReach = mix(m.offReach, mix(0.5 + tug * 0.14, 0.8, proud), on);
      m.crouch += tug * 5 * on; m.head += (tug * 8 - 9 * proud) * on; m.lean -= 6 * proud;
      m.brow = 0.6 * proud; m.smile = mix(m.smile, 1, on);
    }
  } else {
    // A belly laugh that shakes everything.
    const shake = Math.sin(beat * 26);
    m.offWeight = mix(m.offWeight, 1, on); m.offTheta = mix(m.offTheta, -48, on); m.offReach = mix(m.offReach, 0.55, on);
    m.lean -= 11 * on;
    m.head -= 9 * on;
    m.crouch += (3 + shake * 3) * on;
    m.squash = shake * 0.035 * on;
    m.mouth = (0.6 + shake * 0.35) * on; m.smile = mix(m.smile, 1, on); m.blink = 0.55 * on; m.brow = 0.5 * on;
  }
}

/** One round of the Garba, in seconds. */
const garbaTime = 2.6;

/** Every winner has a dance. The held object is thrown up and caught again. */
function victoryDance(m: Motion, hero: HeroId, time: number) {
  const beat = time * 6.2, sway = Math.sin(beat), jump = Math.max(0, sway);
  m.head = -8;
  m.smile = 1; m.brow = 0.55; m.mouth = 0.45 + Math.max(0, Math.sin(time * 9)) * 0.35;
  m.carry = 1;
  m.throwWeight = m.offWeight = 1;
  m.throwReach = m.offReach = 0.97;
  m.propToss = Math.abs(Math.sin(beat / 2)) * 70;
  m.propSpin = time * 540;
  if (hero === "chai") {
    // Bhangra: arms high, knees up in turn, then a twirl.
    m.hop = Math.abs(sway) * 20;
    m.legL = jump * 0.85; m.legR = Math.max(0, -sway) * 0.85;
    m.throwTheta = 84 + sway * 20; m.offTheta = 84 + sway * 20;
    m.spin = 360 * ease((((beat / (Math.PI * 2)) % 4) - 3));
    m.squash = -0.06 * (1 - Math.abs(sway));
  } else if (hero === "rival") {
    // Pumps the briefcase and a fist in turn while the hips sway.
    m.throwTheta = -14 + sway * 30; m.offTheta = -14 - sway * 30;
    m.throwReach = 0.6 + sway * 0.12; m.offReach = 0.6 - sway * 0.12;
    m.lean = Math.sin(beat / 2) * 9;
    m.twist = sway * 24;
    m.crouch = 12 + Math.abs(sway) * 12;
    m.legL = jump * 0.2; m.legR = Math.max(0, -sway) * 0.2;
    m.propToss = 0; m.propSpin = 0;
  } else if (hero === "scout") {
    // Goal celebration: runs on the spot, then spins with the arms out.
    const run = beat * 1.7;
    m.legL = Math.max(0, Math.sin(run)); m.legR = Math.max(0, -Math.sin(run));
    m.hop = Math.abs(Math.sin(run)) * 14;
    m.lean = 6;
    m.throwTheta = 96; m.offTheta = 66 + Math.sin(run) * 14;
    m.spin = 720 * ease(((beat / (Math.PI * 2)) % 4 - 2.6) / 1.4);
  } else if (hero === "rahul") {
    // Marches on the spot, punches the air and waves to the whole stadium, left and right.
    m.legL = jump * 0.5; m.legR = Math.max(0, -sway) * 0.5; m.crouch = 0;
    m.hop = Math.abs(sway) * 9;
    m.throwTheta = 86 + Math.sin(beat * 2) * 9; m.throwReach = 0.74 + Math.abs(sway) * 0.23;
    m.offTheta = 74 + Math.sin(beat * 2) * 20; m.offReach = 0.92;
    m.twist = Math.sin(beat / 4) * 20;
    m.lean = 2 + sway * 3;
  } else if (hero === "modi") {
    // Garba: steps to the side with a clap, one big twirl, and a Namaste for the crowd at the end of every round.
    const round = ((time + 0.001) % garbaTime) / garbaTime, thanks = ease((round - 0.66) / 0.08) * (1 - ease((round - 0.95) / 0.05)), dance = 1 - thanks;
    const clap = Math.max(0, Math.cos(beat));
    m.hop = Math.abs(sway) * 15 * dance;
    m.legL = jump * 0.6 * dance; m.legR = Math.max(0, -sway) * 0.6 * dance; m.crouch = Math.abs(Math.cos(beat)) * 7 * dance;
    m.throwTheta = 58 + clap * 34; m.offTheta = 58 + clap * 34 + sway * 10; m.throwReach = m.offReach = 0.97 - clap * 0.18;
    m.lean = sway * 7 * dance + 9 * thanks; m.head = mix(-8, 14, thanks); m.twist = sway * 16 * dance;
    m.spin = 360 * ease((round - 0.36) / 0.28);
    m.namaste = thanks; m.carry = 1 - ease(thanks * 3);
    m.mouth *= dance; m.blink = 0.5 * thanks; m.propToss *= dance;
  } else {
    // Big jumps with a turn in the air and a wobbly landing.
    m.hop = jump * (hero === "santa" ? 62 : 34);
    m.crouch = Math.max(0, -sway) * 22;
    m.lean = -4;
    m.throwTheta = 82 + Math.sin(beat * 0.5) * 16; m.offTheta = 82 - Math.sin(beat * 0.5) * 16;
    if (hero === "santa") {
      const turn = beat / (Math.PI * 2);
      if (Math.floor(turn) % 2) m.spin = 360 * ease((turn % 1) * 2);
      m.squash = sway > 0 ? jump * 0.09 : sway * 0.14;
      m.legL = m.legR = jump * 0.4;
    }
  }
}

/** Every fighter winds up in a personal way. It fades out before the release, so the throw itself is the same. */
function personalWindup(m: Motion, hero: HeroId, u: number) {
  const arc = 4 * u * (1 - u);
  if (hero === "chai") {
    // Whirls the cup once and lifts a knee, like a bowler who trusts his own style.
    m.propSpin = (360 * ease(u)) % 360;
    m.legL = 0.6 * arc; m.head += 6 * arc; m.brow = mix(m.brow, 0.8, arc);
  } else if (hero === "rival") {
    // Leans far back and points at the target for everyone to see.
    m.lean -= 13 * arc; m.twist += 12 * arc; m.head -= 9 * arc;
    m.offReach = mix(m.offReach, 1, arc); m.brow = mix(m.brow, 1, arc); m.smile = mix(m.smile, 1, arc);
  } else if (hero === "scout") {
    // A run-up on the spot with a big kick, as if it were a penalty.
    m.legR = 0.95 * arc; m.hop = 16 * arc; m.lean -= 5 * arc; m.offTheta += 40 * arc;
  } else if (hero === "rahul") {
    // Rolls up onto the toes with a long step and one finger on the horizon.
    m.legL = 0.75 * arc; m.hop = 9 * arc; m.lean -= 8 * arc; m.twist += 9 * arc;
    m.offTheta = mix(m.offTheta, 48, arc); m.offReach = mix(m.offReach, 1, arc);
    m.brow = mix(m.brow, -0.2, arc); m.mouth = mix(m.mouth, 0.3, arc);
  } else if (hero === "modi") {
    // The yoga tree: one knee up, one arm to the sky, perfectly calm. Then the throw.
    m.legR = 0.95 * arc; m.crouch *= 1 - arc; m.lean = mix(m.lean, -6, arc);
    m.offTheta = mix(m.offTheta, 96, arc); m.offReach = mix(m.offReach, 1, arc);
    m.blink = Math.max(m.blink, 0.8 * arc); m.smile = mix(m.smile, 0.9, arc); m.brow = mix(m.brow, 0.4, arc);
  } else {
    // The whole belly goes into it.
    m.squash = 0 - 0.13 * arc; m.crouch += 14 * arc; m.lean -= 9 * arc;
    m.offTheta = mix(m.offTheta, 140, arc); m.mouth = mix(m.mouth, 0.9, arc);
  }
}

/** And everyone follows through differently. */
function personalFollow(m: Motion, hero: HeroId, age: number) {
  const u = clamp(age / 0.75, 0, 1), arc = 4 * u * (1 - u);
  if (hero === "chai") { m.spin = (360 * ease(u)) % 360; m.legR = 0.4 * arc; }
  else if (hero === "rival") { m.offWeight = Math.max(m.offWeight, arc); m.offTheta = mix(m.offTheta, 60 + Math.sin(age * 24) * 16, arc); m.offReach = 0.7; m.twist += 14 * arc; }
  else if (hero === "scout") { m.legR = 0.9 * Math.max(0, 1 - age * 2.4); m.hop = 22 * arc; }
  else if (hero === "rahul") {
    // Hops after the throw to see where it lands, a hand above the eyes.
    m.hop = Math.abs(Math.sin(u * Math.PI * 2)) * 15; m.legR = 0.3 * arc;
    m.offWeight = Math.max(m.offWeight, arc); m.offTheta = mix(m.offTheta, 74, arc); m.offReach = mix(m.offReach, 0.56, arc);
  } else if (hero === "modi") {
    // Opens the free arm wide and leans back: see how it flies!
    m.offWeight = Math.max(m.offWeight, arc); m.offTheta = mix(m.offTheta, 24 + Math.sin(age * 10) * 10, arc); m.offReach = mix(m.offReach, 1, arc);
    m.lean -= 20 * arc; m.head -= 8 * arc; m.legL = 0.25 * arc; m.smile = mix(m.smile, 1, arc);
  } else { m.hop = 16 * arc; m.squash = Math.sin(age * 22) * 0.07 * arc; }
}

/** The first thing each fighter thinks of when hit: glasses, suit, sari or belly. */
function personalHit(m: Motion, hero: HeroId, age: number, hold: number) {
  const late = ease((age - 0.25) / 0.2) * hold;
  if (hero === "chai") {
    // Knees like jelly.
    m.lean += Math.sin(age * 17) * 8 * hold; m.twist += Math.sin(age * 13) * 14 * hold;
    m.legL = Math.max(m.legL, Math.max(0, Math.sin(age * 17)) * 0.25 * hold);
  } else if (hero === "rival") {
    // Not the suit! Brushes the jacket and holds the hair.
    m.offWeight = Math.max(m.offWeight, late); m.offTheta = mix(m.offTheta, -58 + Math.sin(age * 26) * 14, late); m.offReach = mix(m.offReach, 0.46, late);
    m.throwWeight = Math.max(m.throwWeight, late); m.throwTheta = mix(m.throwTheta, 82, late); m.throwReach = mix(m.throwReach, 0.52, late);
    m.head += 12 * late;
  } else if (hero === "scout") {
    // Holds the sari down with both hands and stamps a foot.
    m.throwWeight = Math.max(m.throwWeight, late); m.offWeight = Math.max(m.offWeight, late);
    m.throwTheta = mix(m.throwTheta, -66, late); m.offTheta = mix(m.offTheta, -72, late);
    m.throwReach = mix(m.throwReach, 0.8, late); m.offReach = mix(m.offReach, 0.8, late);
    m.legL = Math.max(m.legL, Math.abs(Math.sin(age * 15)) * 0.4 * late); m.head += Math.sin(age * 20) * 7 * late;
  } else if (hero === "rahul") {
    // Windmills both arms to stay up, then checks that the beard is still there.
    const save = hold * (1 - ease((age - 0.4) / 0.2)), check = ease((age - 0.5) / 0.18) * hold;
    m.throwWeight = Math.max(m.throwWeight, save, check); m.offWeight = Math.max(m.offWeight, save);
    m.throwTheta = mix(mix(m.throwTheta, 60 + Math.sin(age * 24) * 70, save), 50, check); m.throwReach = mix(mix(m.throwReach, 0.95, save), 0.44, check);
    m.offTheta = mix(m.offTheta, 60 - Math.sin(age * 24) * 70, save); m.offReach = mix(m.offReach, 0.95, save);
    m.legR = Math.max(m.legR, 0.45 * save); m.head += Math.sin(age * 18) * 9 * check; m.brow = mix(m.brow, 1, check);
  } else if (hero === "modi") {
    // Arre! Both hands fly to the cheeks while the knees wobble, then the crumbs are patted off the jacket.
    const shock = ease((age - 0.12) / 0.12) * (1 - ease((age - 0.62) / 0.12)) * hold, pat = ease((age - 0.66) / 0.12) * hold;
    m.throwWeight = Math.max(m.throwWeight, shock, pat); m.offWeight = Math.max(m.offWeight, shock, pat);
    m.throwTheta = mix(mix(m.throwTheta, 56, shock), -44 + Math.sin(age * 34) * 12, pat); m.offTheta = mix(mix(m.offTheta, 56, shock), -44 - Math.sin(age * 34) * 12, pat);
    m.throwReach = mix(mix(m.throwReach, 0.5, shock), 0.56, pat); m.offReach = mix(mix(m.offReach, 0.5, shock), 0.56, pat);
    m.head += Math.sin(age * 21) * 12 * shock + 9 * pat; m.twist += Math.sin(age * 21) * 12 * shock;
    m.legL = Math.max(m.legL, Math.max(0, Math.sin(age * 19)) * 0.3 * shock); m.brow = mix(m.brow, 1, shock); m.mouth = mix(m.mouth, 1, shock);
  } else m.squash = clamp(m.squash + Math.sin(age * 25) * 0.1 * hold, -0.36, 0.36);
}

/** Nobody goes down like anybody else, but everybody lands at the same moment. */
function personalFall(m: Motion, hero: HeroId, age: number, t: number) {
  const down = age - 0.95;
  if (hero === "chai") {
    // Spins like a dropped coin on the way down.
    m.spin = 360 * ease(t);
    m.throwTheta = mix(m.throwTheta, 170, t);
  } else if (hero === "rival") {
    // Falls stiff as a board, saving the hair to the end.
    m.crouch = 0; m.lean *= 0.3; m.offTheta = mix(60, 78, t); m.offReach = 0.55; m.legR = 0;
    if (down > 0.5) m.throwTheta = 118 + Math.sin(down * 9) * 22 * Math.exp(-(down - 0.5) * 1.6);
  } else if (hero === "scout") {
    // Both feet fly up, and kick once more in protest.
    m.legL = m.legR = Math.sin(Math.PI * clamp((age - 0.45) / 0.9, 0, 1)) * 0.95;
    if (down > 0.6 && down < 1.6) { m.legL = Math.max(0, Math.sin((down - 0.6) * 12)) * 0.6; m.legR = Math.max(0, -Math.sin((down - 0.6) * 12)) * 0.6; }
  } else if (hero === "rahul") {
    // Paddles backward through the air, and later one hand comes up: all fine, just resting.
    m.throwTheta = mix(m.throwTheta, 118 + Math.sin(age * 22) * 50, 1 - t); m.offTheta = mix(m.offTheta, 62 - Math.sin(age * 22) * 50, 1 - t);
    if (down > 0.8) {
      const up = ease((down - 0.8) / 0.35);
      m.offTheta = mix(m.offTheta, 24 + Math.sin(down * 8) * 15 * Math.exp(-(down - 0.8) * 0.7), up); m.offReach = 0.95;
      m.smile = 0.7 * up;
    }
  } else if (hero === "modi") {
    // Flaps all the way down. Then he remembers his yoga: a deep breath, and a Namaste from the floor.
    m.throwTheta = mix(m.throwTheta, 96 + Math.sin(age * 26) * 40, 1 - t); m.offTheta = mix(m.offTheta, 80 - Math.sin(age * 26) * 40, 1 - t);
    // The slippers bounce once.
    if (down > 0 && down < 0.6) m.legL = m.legR = Math.sin((down / 0.6) * Math.PI) * 0.7;
    if (down > 0.7) {
      const calm = ease((down - 0.7) / 0.45);
      m.namaste = calm; m.smile = 0.8 * calm; m.mouth *= 1 - calm; m.blink = 1;
      m.squash = Math.sin(down * 2.6) * 0.03 * calm; m.legR *= 1 - calm;
    }
  } else if (down > 0) {
    // Bounces on all that padding.
    const boing = Math.exp(-down * 3.2);
    m.hop = Math.abs(Math.sin(down * 7)) * 60 * boing; m.squash = Math.cos(down * 14) * 0.13 * boing;
    m.legL = m.legR = Math.abs(Math.sin(down * 7)) * 0.5 * boing;
  }
}

/** Where each fighter keeps the object until it is time to throw: arm direction and reach. */
const carryArm: Record<HeroId, [number, number]> = { chai: [-36, 0.68], rival: [-82, 0.93], scout: [-52, 0.74], santa: [-44, 0.74], rahul: [-58, 0.72], modi: [-58, 0.72] };
function carryObject(m: Motion, hero: HeroId, amount: number) {
  const [theta, reach] = carryArm[hero];
  m.carry = amount;
  m.throwWeight = Math.max(m.throwWeight, amount); m.throwTheta = mix(m.throwTheta, theta, amount); m.throwReach = mix(m.throwReach, reach, amount);
}

/** Walking in takes this long, and the whole welcome this long. */
const arriveTime = 0.95;
export const strollTime = 4;
/** How far from the middle of the stage a strolling fighter still is, 1..0. */
export const strollGap = (age: number) => 1 - ease(age / arriveTime);
/** Long proud steps, a tug at the jacket, and a Namaste with a bow. */
function strollIn(m: Motion, age: number) {
  const walking = 1 - ease((age - arriveTime + 0.15) / 0.2), pace = age * 13;
  const jacket = ease((age - 1.05) / 0.2) * (1 - ease((age - 1.75) / 0.2)), tug = Math.max(0, Math.sin((age - 1.05) * 17));
  const greet = ease((age - 1.9) / 0.3) * (1 - ease((age - 3.4) / 0.4)), bow = ease((age - 2.25) / 0.25) * (1 - ease((age - 2.9) / 0.3));
  m.legL = Math.max(0, Math.sin(pace)) * 0.55 * walking; m.legR = Math.max(0, -Math.sin(pace)) * 0.55 * walking;
  m.hop = Math.abs(Math.sin(pace)) * 6 * walking;
  m.lean += 4 * walking + 12 * bow; m.head += 15 * bow - 4 * jacket;
  m.throwWeight = m.offWeight = Math.max(walking, jacket);
  m.throwTheta = mix(-90 + Math.sin(pace) * 34, -50 - tug * 13, jacket); m.offTheta = mix(-90 - Math.sin(pace) * 34, -50 - tug * 13, jacket);
  m.throwReach = m.offReach = mix(0.94, 0.5 + tug * 0.13, jacket);
  m.crouch += tug * 5 * jacket;
  m.namaste = greet;
  m.smile = 1; m.brow = 0.35; m.blink = 0.75 * bow;
}

/** The body the fighter wants right now. `rate` is how quickly it follows (1/s). */
function bodyTarget(s: MotionInput): { motion: Motion; rate: number } {
  const m: Motion = { ...restMotion };
  let rate = 9;
  const breathe = Math.sin(s.time * 2.4);
  m.lean = breathe * 0.8;
  m.crouch = 2 + breathe * 1.5;

  stances[s.hero](m, s.time);
  const tired = clamp((35 - s.hp) / 15, 0, 1);
  if (tired > 0) {
    m.lean += tired * (10 + breathe * 3);
    m.head += tired * 12;
    m.crouch += tired * 9;
    m.smile *= 1 - tired; m.brow -= 0.4 * tired; m.blink = 0.3 * tired; m.mouth = tired * (0.25 + breathe * 0.12);
    tiredness[s.hero](m, s.time, tired);
  }

  if (s.lost) {
    // Reel from the deciding hit, then topple backward and stay down.
    const t = clamp((s.hitAge - 0.3) / 0.65, 0, 1);
    const drop = t * t;
    const bounce = s.hitAge > 0.95 ? Math.exp(-(s.hitAge - 0.95) * 7) * Math.abs(Math.sin((s.hitAge - 0.95) * 11)) * 0.09 : 0;
    m.fall = drop - bounce;
    m.lean = -16 * (1 - t);
    m.head = -18 * (1 - t * 0.6);
    m.crouch = 24 * (1 - t);
    m.throwWeight = 1; m.throwTheta = mix(60, 118, t); m.throwReach = 0.92;
    m.offWeight = 1; m.offTheta = mix(40, 62, t); m.offReach = 0.9;
    m.headSwell = 0.3 * Math.exp(-s.hitAge * 1.2);
    // One last twitch of the leg, twice.
    const twitch = s.hitAge - 1.35;
    if (twitch > 0 && twitch < 1.1) m.legR = Math.max(0, Math.sin((twitch / 0.55) * Math.PI)) * 0.8;
    m.smile = 0; m.brow = 0.9; m.mouth = mix(0.95, 0.35, ease((s.hitAge - 1) / 0.6)); m.blink = 0.85 * ease((s.hitAge - 0.95) / 0.3);
    personalFall(m, s.hero, s.hitAge, t);
    return { motion: m, rate: 30 };
  }

  if (s.won && (s.phase === "impact" || s.phase === "ended")) {
    victoryDance(m, s.hero, s.time);
    return { motion: m, rate: 20 };
  }

  if (s.hitAge < hitReactionTime) {
    const snap = Math.exp(-s.hitAge * 4.2);
    const hold = 1 - ease((s.hitAge - 0.7) / 0.45);
    m.squash = wobble(s.hitAge, 0.2);
    m.walk = clamp(s.speed / 130, 0, 1) * (s.lift < 4 ? 1 : 0);
    m.mouth = 0.95 * hold; m.brow = hold; m.smile = 0.1; m.blink = s.hitZone === "head" ? 0.75 * snap : s.hitZone === "body" ? 0.45 * hold : 0;
    if (s.hitZone === "head") {
      m.head = -44 * snap + Math.sin(s.hitAge * 13) * 9 * hold;
      m.lean = -24 * snap + Math.sin(s.hitAge * 9) * 4 * hold;
      m.crouch = 10 * hold;
      m.throwWeight = hold; m.throwTheta = mix(150, 78, ease(s.hitAge / 0.3)); m.throwReach = 0.5;
      m.offWeight = snap; m.offTheta = 30; m.offReach = 0.9;
      // The head swells and wobbles back.
      m.headSwell = 0.38 * Math.exp(-s.hitAge * 2.6) * (0.75 + 0.25 * Math.cos(s.hitAge * 22));
    } else if (s.hitZone === "body") {
      m.lean = 30 * hold * ease(s.hitAge / 0.09);
      m.head = 16 * hold;
      m.crouch = 24 * hold;
      m.throwWeight = hold; m.throwTheta = -52; m.throwReach = 0.56;
      m.offWeight = hold; m.offTheta = -60; m.offReach = 0.56;
    } else {
      m.lean = 20 * snap + 6 * hold;
      m.crouch = 42 * hold;
      m.legL = m.legR = 0;
      m.head = 8 * hold;
      m.throwWeight = hold; m.throwTheta = -20 + snap * 60; m.throwReach = 0.85;
      m.offWeight = hold; m.offTheta = 10 + snap * 60; m.offReach = 0.85;
    }
    blows[s.hero](m, s.hitZone, s.hitAge, snap, hold);
    personalHit(m, s.hero, s.hitAge, hold);
    // In the air the arms fly open.
    if (s.lift > 6) { m.throwTheta = 110; m.offTheta = 50; m.throwReach = m.offReach = 0.9; m.throwWeight = m.offWeight = 1; }
    return { motion: m, rate: 30 };
  }

  if (s.strolls && s.enterAge !== undefined && s.enterAge < strollTime) {
    strollIn(m, s.enterAge);
    return { motion: m, rate: 16 };
  }

  if (s.phase === "intro" && s.enterAge !== undefined && s.enterAge < enterTime) {
    // Drops in from the sky, lands flat, and springs up again.
    const fall = clamp(s.enterAge / dropTime, 0, 1), landed = s.enterAge - dropTime;
    m.hop = dropHeight * (1 - fall * fall);
    if (landed < 0) {
      m.squash = 0.16; m.brow = 0.4;
      drops[s.hero](m, s.time);
    } else {
      const settle = 1 - ease(landed / (enterTime - dropTime));
      landings[s.hero](m, landed, settle, wobble(landed, 0.34));
    }
    return { motion: m, rate: 60 };
  }

  if (s.phase === "intro") {
    m.smile = 1; m.brow = 0.4;
    greetings[s.hero](m, s.time);
    return { motion: m, rate: 14 };
  }

  if (s.isTurn && (s.phase === "aim" || s.phase === "enemy")) {
    const p = clamp(s.pull, 0, 1);
    m.lean = -4 - 13 * p + breathe * 0.6;
    m.twist = 10 + 20 * p;
    m.head = 2 - s.aimAngle * 0.1;
    m.crouch = 7 + 15 * p;
    m.throwWeight = 1; m.throwTheta = 208 - 36 * p; m.throwReach = 0.78 + 0.17 * p;
    m.offWeight = 0.55 + 0.45 * p; m.offTheta = s.aimAngle * 0.85 - 8 * (1 - p); m.offReach = 0.72 + 0.24 * p;
    // One eye on the target.
    m.brow -= 0.55 * p; m.blink = Math.max(m.blink, 0.3 * p); m.smile = mix(m.smile, 0.35, p);
    aims[s.hero](m, p, s.aimAngle, s.time);
    if (p === 0 && s.phase === "aim") idleJoke(m, s.hero, s.time);
    return { motion: m, rate: 14 };
  }

  if (s.isTurn && s.phase === "windup") {
    // The release is exact, so nothing of the stance may remain.
    m.legL = m.legR = m.hop = m.squash = 0;
    const load = ease(s.windup / 0.4);
    const go = clamp((s.windup - 0.4) / 0.6, 0, 1);
    const whip = go * go * (3 - 2 * go);
    m.lean = mix(-20 * load, 15, whip);
    m.twist = mix(32, -26, whip);
    m.head = mix(-4, 4, whip);
    m.crouch = mix(26 * load, 3, whip);
    m.throwWeight = 1; m.throwTheta = mix(170, releaseTheta, whip); m.throwReach = mix(0.95, 1, whip);
    m.grip = whip * whip;
    m.offWeight = 1; m.offTheta = mix(s.aimAngle * 0.85, -70, whip); m.offReach = mix(0.95, 0.75, whip);
    m.brow = mix(-0.7, 0.3, whip); m.mouth = 0.55 * whip; m.blink = 0.25 * (1 - whip); m.smile = 0.3;
    personalWindup(m, s.hero, s.windup);
    // The whip is already timed, so follow it without lag: the hand must arrive with the release.
    return { motion: m, rate: go > 0 ? 400 : 26 };
  }

  if (s.isTurn && s.phase === "flight" && s.flightAge < 0.85) {
    const follow = ease(s.flightAge / 0.32);
    const settle = ease((s.flightAge - 0.32) / 0.5);
    m.lean = mix(mix(15, 24, follow), m.lean, settle);
    m.twist = mix(-26, 0, settle);
    m.crouch = mix(mix(3, 14, follow), 2, settle);
    m.throwWeight = 1 - settle; m.throwTheta = mix(releaseTheta, -55, follow); m.throwReach = 0.97;
    m.offWeight = 1 - settle; m.offTheta = mix(-70, -110, follow); m.offReach = 0.8;
    m.brow = 0.6; m.mouth = 0.3 * (1 - settle);
    personalFollow(m, s.hero, s.flightAge);
    return { motion: m, rate: 26 };
  }

  if (s.missAge < missReactionTime) {
    const h = ease(s.missAge / 0.2) * (1 - ease((s.missAge - 0.8) / 0.3));
    m.smile = mix(m.smile, 0, h); m.brow = 0.8 * h; m.mouth = 0.4 * h;
    misses[s.hero](m, h, s.missAge);
    return { motion: m, rate: 14 };
  }

  if (s.dodgedAge < missReactionTime) {
    const h = ease(s.dodgedAge / 0.15) * (1 - ease((s.dodgedAge - 0.8) / 0.3));
    m.smile = 1; m.brow = 0.6 * h; m.mouth = 0.4 * h;
    dodges[s.hero](m, h, s.dodgedAge);
    return { motion: m, rate: 18 };
  }

  if (!s.isTurn && s.phase === "flight") {
    // Watch the sky, then cover up as the object arrives, each in their own way.
    const g = ease(s.incoming);
    m.head = mix(m.head - 12, 0, g);
    m.brow = mix(0.35, 1, g); m.mouth = 0.65 * g; m.smile = mix(m.smile, 0.1, g); m.blink = Math.max(m.blink, 0.35 * g);
    guards[s.hero](m, g, s.time);
    carryObject(m, s.hero, 1 - g);
    rate = 12;
  } else if (!s.isTurn && (s.phase === "aim" || s.phase === "enemy")) {
    carryObject(m, s.hero, 1);
    idleJoke(m, s.hero, s.time);
  }
  return { motion: m, rate };
}

/** Everything the fighter wants right now: the body, and a face that blinks and speaks. */
export function motionTarget(s: MotionInput): { motion: Motion; rate: number } {
  const target = bodyTarget(s), m = target.motion;
  m.blink = clamp(Math.max(m.blink, s.lost ? 0 : blinkAt(s.time)), 0, 1);
  if (s.voice) m.mouth = Math.max(m.mouth * 0.4, s.voice);
  m.mouth = clamp(m.mouth, 0, 1); m.brow = clamp(m.brow, -1, 1);
  m.legL = clamp(m.legL, 0, 1); m.legR = clamp(m.legR, 0, 1);
  return target;
}

/** Lips and eyelids are quicker than arms and legs. */
const faceRate: Partial<Record<keyof Motion, number>> = { mouth: 34, blink: 45, brow: 16, smile: 12 };
const nearest = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180;

const channels = Object.keys(restMotion) as (keyof Motion)[];

/** Frame-rate independent chase. Falling is already timed, so it is copied directly. */
export function followMotion(current: Motion, target: Motion, rate: number, dt: number) {
  const chase = 1 - Math.exp(-rate * Math.max(0, dt));
  for (const key of channels) {
    const quick = faceRate[key], k = quick ? 1 - Math.exp(-quick * Math.max(0, dt)) : chase;
    const gap = target[key] - current[key];
    // Turns take the short way round, so finishing a full circle does not unwind it.
    current[key] += (key === "spin" || key === "propSpin" ? nearest(gap) : gap) * k;
  }
  current.fall = target.fall;
  if (target.grip === 0) current.grip = 0;
}
