import type { HeroId } from "./catalog";
import type { HitZone, Motion } from "./fighter-motion";

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };

/** Moves an arm toward a direction and reach. The throwing arm carries the object, the free arm does not. */
function throwArm(m: Motion, theta: number, reach: number, on = 1) {
  m.throwWeight = Math.max(m.throwWeight, on); m.throwTheta = mix(m.throwTheta, theta, on); m.throwReach = mix(m.throwReach, reach, on);
}
function freeArm(m: Motion, theta: number, reach: number, on = 1) {
  m.offWeight = Math.max(m.offWeight, on); m.offTheta = mix(m.offTheta, theta, on); m.offReach = mix(m.offReach, reach, on);
}
function bothArms(m: Motion, theta: number, reach: number, on = 1) { throwArm(m, theta, reach, on); freeArm(m, theta, reach, on); }
const up = (wave: number) => Math.max(0, wave);

/*
 * One entry for every fighter in every table: a new fighter cannot be added without moves of their own.
 * The tables only pose the body. Timing, damage and the release of a throw are the same for everybody.
 */

/** How each fighter stands around. */
export const stances: Record<HeroId, (m: Motion, time: number) => void> = {
  // An old man's slow sway.
  chai: (m, t) => { m.lean += 3 + Math.sin(t * 1.3) * 2.5; m.head += Math.sin(t * 1.3 + 1) * 3; },
  // Chest out, chin up.
  rival: (m, t) => { m.lean -= 5; m.head -= 5 + Math.sin(t * 0.9) * 3; m.twist += Math.sin(t * 0.9) * 6; m.smile = 0.75; },
  // One impatient foot.
  scout: (m, t) => { m.legL = up(Math.sin(t * 7)) * 0.1; m.twist += Math.sin(t * 1.8) * 4; m.head += 2; m.brow -= 0.15; },
  // Breathes with the whole belly.
  santa: (m, t) => { m.squash = Math.sin(t * 2) * 0.022; m.lean -= 4 + Math.sin(t * 2) * 1.5; m.twist += Math.sin(t) * 5; m.smile = 0.85; },
  // Light on the toes, ready to run.
  rahul: (m, t) => { m.hop = Math.abs(Math.sin(t * 4.2)) * 4; m.lean += 2; m.twist += Math.sin(t * 2.1) * 3; },
  // Straight and calm, with one deep breath after another.
  modi: (m, t) => { m.lean *= 0.3; m.crouch = 1; m.squash = Math.sin(t * 1.4) * 0.014; m.head += Math.sin(t * 0.7) * 3; m.smile = 0.7; },
};

/** Low health, `on` 0..1. */
export const tiredness: Record<HeroId, (m: Motion, time: number, on: number) => void> = {
  // Bent like a question mark.
  chai: (m, t, on) => { m.lean += 9 * on; m.crouch += (5 + Math.sin(t * 2) * 2) * on; },
  // Fans himself: this was not in the deal.
  rival: (m, t, on) => { freeArm(m, 42 + Math.sin(t * 15) * 11, 0.52, on); m.lean -= 9 * on; m.head -= 9 * on; },
  // Hands on the knees.
  scout: (m, t, on) => { freeArm(m, -62, 0.72, on); m.lean += 12 * on; m.crouch += 9 * on; m.head -= 8 * on; },
  // Puffs like a steam engine.
  santa: (m, t, on) => { m.squash += Math.sin(t * 7) * 0.035 * on; m.mouth = (0.5 + Math.sin(t * 7) * 0.4) * on; m.lean -= 8 * on; },
  // Wipes the forehead.
  rahul: (m, t, on) => { freeArm(m, 64 + Math.sin(t * 3) * 9, 0.5, on); m.twist += Math.sin(t * 1.7) * 9 * on; },
  // Breathes it all away.
  modi: (m, t, on) => { freeArm(m, -14 + Math.sin(t * 1.6) * 24, 0.66, on); m.lean -= 7 * on; m.blink = Math.max(m.blink, 0.6 * on); },
};

/** Falling from the sky at the start: `time` runs, the fighter has not landed. */
export const drops: Record<HeroId, (m: Motion, time: number) => void> = {
  // Floats down with both arms up, as if he held an umbrella.
  chai: (m, t) => { bothArms(m, 90, 0.98); m.lean = Math.sin(t * 7) * 9; m.legL = m.legR = 0.12; m.mouth = 0.3; m.smile = 0.8; },
  // Total panic.
  rival: (m, t) => { throwArm(m, 105 + Math.sin(t * 30) * 40, 0.95); freeArm(m, 70 - Math.sin(t * 30) * 40, 0.95); m.legL = 0.5 + Math.sin(t * 24) * 0.45; m.legR = 0.5 - Math.sin(t * 24) * 0.45; m.mouth = 1; m.brow = 1; },
  // Holds the sari down and runs through the air.
  scout: (m, t) => { bothArms(m, -62, 0.75); m.legL = up(Math.sin(t * 22)) * 0.8; m.legR = up(-Math.sin(t * 22)) * 0.8; m.lean = 10; m.brow = -0.6; m.mouth = 0.6; },
  // Cannonball!
  santa: (m) => { bothArms(m, -30, 0.55); m.legL = m.legR = 1; m.squash = -0.1; m.lean = 14; m.mouth = 1; m.smile = 1; m.blink = 0.5; },
  // One fist first, like a superhero.
  rahul: (m) => { throwArm(m, 78, 1); freeArm(m, -95, 0.9); m.lean = 24; m.legR = 0.55; m.brow = -0.3; m.smile = 1; },
  // Floats down in the lotus seat, eyes closed.
  modi: (m, t) => { m.namaste = 1; m.legL = m.legR = 0.95; m.squash = Math.sin(t * 5) * 0.03; m.blink = 1; m.smile = 0.9; m.lean = 0; },
};

/** The first half second on the ground. `left` goes 1..0 and `boing` is a squash that wobbles out. */
export const landings: Record<HeroId, (m: Motion, age: number, left: number, boing: number) => void> = {
  // Twirls once on the spot.
  chai: (m, age, left, boing) => { m.squash = boing * 0.6; m.crouch = 16 * left; m.spin = 360 * ease(age / 0.5); freeArm(m, 30, 0.95, left); },
  // Nearly tips over, then acts as if nothing happened.
  rival: (m, age, left, boing) => { m.squash = boing * 0.8; m.lean = Math.sin(age * 16) * 20 * left; throwArm(m, 60 + Math.sin(age * 28) * 60, 0.95, left); freeArm(m, 60 - Math.sin(age * 28) * 60, 0.95, left); m.crouch = 12 * left; },
  // Slams down in a wide squat.
  scout: (m, age, left, boing) => { m.squash = boing * 0.8; m.crouch = 46 * left; m.lean = 12 * left; bothArms(m, -12, 0.95, left); m.brow = -0.8 * left; },
  // Bounces like a rubber ball.
  santa: (m, age, left, boing) => { m.squash = boing; m.hop = Math.abs(Math.sin(age * 11)) * 52 * left * ease(age / 0.1); m.crouch = 10 * left; bothArms(m, 60, 0.9, left); m.mouth = 0.8 * left; },
  // On one knee with a fist to the ground.
  rahul: (m, age, left, boing) => { m.squash = boing * 0.5; m.crouch = 40 * left; m.legL = 0.6 * left; m.lean = 26 * left; throwArm(m, -66, 1, left); freeArm(m, 168, 0.95, left); m.head = -14 * left; },
  // Balances on one foot, arms open like wings.
  modi: (m, age, left, boing) => { m.squash = boing * 0.4; m.legR = 0.85 * left; m.lean = Math.sin(age * 12) * 7 * left; throwArm(m, 16, 1, left); freeArm(m, 164, 1, left); m.smile = 1; },
};

/** Hello before the match. */
export const greetings: Record<HeroId, (m: Motion, time: number) => void> = {
  // Raises the cup to everybody: cheers!
  chai: (m, t) => { m.carry = 1; throwArm(m, 44 + Math.sin(t * 5) * 12, 0.95); m.lean += 11; m.head += 8 + Math.sin(t * 5) * 5; },
  // Points at the opponent, then at himself: you, me, no contest.
  rival: (m, t) => { const me = ease(Math.sin(t * 4.5) * 2 + 0.5); throwArm(m, mix(4, -28, me), mix(1, 0.44, me)); m.lean -= 6; m.head = -8 - 6 * me; m.brow = 0.9 * me; },
  // Waves with both arms, jumping.
  scout: (m, t) => { throwArm(m, 98 + Math.sin(t * 11) * 22, 0.95); freeArm(m, 98 - Math.sin(t * 11) * 22, 0.95); m.hop = Math.abs(Math.sin(t * 6)) * 16; },
  // One hand on the belly, one slow big wave.
  santa: (m, t) => { throwArm(m, 104 + Math.sin(t * 5.5) * 26, 0.97); freeArm(m, -48, 0.55); m.lean = -8; m.squash = Math.sin(t * 11) * 0.03; m.mouth = 0.5; },
  // Jogs on the spot and waves to the stands.
  rahul: (m, t) => { throwArm(m, 84 + Math.sin(t * 13) * 18, 0.88); m.legL = up(Math.sin(t * 10)) * 0.45; m.legR = up(-Math.sin(t * 10)) * 0.45; m.twist += Math.sin(t * 2.5) * 22; },
  modi: (m) => { m.namaste = 1; m.lean = 8; m.head = 10; },
};

/** Aiming, `p` 0..1 pull. The throwing hand belongs to the player's finger, so it is left alone. */
export const aims: Record<HeroId, (m: Motion, p: number, angle: number, time: number) => void> = {
  // Peers under a flat hand, creaking at the knees.
  chai: (m, p, _, t) => { freeArm(m, 62, 0.5, p); m.crouch += (6 + Math.sin(t * 9) * 2) * p; m.lean += 5 * p; m.blink = Math.max(m.blink, 0.45 * p); },
  // Points at the victim with a straight arm.
  rival: (m, p, angle) => { freeArm(m, angle * 0.5, 1); m.lean -= 7 * p; m.head -= 9 * p; m.twist += 9 * p; m.smile = mix(m.smile, 1, p); m.brow = mix(m.brow, 0.9, p); },
  // Hand on the hip and a stamping foot.
  scout: (m, p, _, t) => { freeArm(m, -58, 0.52); m.legL = up(Math.sin(t * 12)) * 0.28 * p; m.lean += 7 * p; m.brow = mix(m.brow, -1, p); m.smile = mix(m.smile, 0.1, p); },
  // Leans back with one arm out for balance, until it looks dangerous.
  santa: (m, p, _, t) => { freeArm(m, 150 + Math.sin(t * 5) * 9, 0.95); m.lean -= 8 * p; m.squash += (-0.05 + Math.sin(t * 10) * 0.012) * p; m.mouth = Math.max(m.mouth, 0.45 * p); m.smile = mix(m.smile, 1, p); },
  // Down in a lunge, measuring with the thumb.
  rahul: (m, p, angle) => { freeArm(m, angle, 0.98); m.crouch += 14 * p; m.legL = 0.3 * p; m.lean += 9 * p; m.hop = 0; },
  // Up on one leg, the free palm open to the sky.
  modi: (m, p) => { freeArm(m, mix(-20, 128, p), mix(0.7, 0.95, p)); m.crouch *= 1 - p; m.legR = 0.55 * p; m.lean += 6 * p; m.blink = Math.max(m.blink, 0.5 * p); m.smile = 0.8; },
};

/** Covering up while something flies in, `g` 0..1. */
export const guards: Record<HeroId, (m: Motion, g: number, time: number) => void> = {
  // Shrinks behind crossed arms.
  chai: (m, g, t) => { throwArm(m, 52, 0.6, g); freeArm(m, 38, 0.62, g); m.crouch += 26 * g; m.lean += 10 * g; m.legL = up(Math.sin(t * 24)) * 0.12 * g; },
  // Anything but the hair! Turns away with both hands on it.
  rival: (m, g) => { bothArms(m, 84, 0.52, g); m.twist += 38 * g; m.lean -= 8 * g; m.head += 14 * g; m.crouch += 10 * g; },
  // Goalkeeper: low, wide, hands out.
  scout: (m, g, t) => { throwArm(m, 22 + Math.sin(t * 14) * 8, 1, g); freeArm(m, 40 - Math.sin(t * 14) * 8, 1, g); m.crouch += 34 * g; m.lean += 14 * g; m.twist += Math.sin(t * 14) * 9 * g; m.brow = mix(m.brow, -0.9, g); m.mouth = 0.1 * g; },
  // Hugs the belly, shuts the eyes and trembles.
  santa: (m, g, t) => { bothArms(m, -40, 0.52, g); m.squash += (-0.1 + Math.sin(t * 34) * 0.015) * g; m.head += 18 * g; m.lean -= 4 * g; m.blink = Math.max(m.blink, g); },
  // Leans away on one leg with a hand up: stop!
  rahul: (m, g) => { freeArm(m, 8, 1, g); throwArm(m, 48, 0.46, g); m.lean -= 20 * g; m.legR = 0.7 * g; m.hop *= 1 - g; m.twist -= 14 * g; },
  // Rolls up small with the hands over the ears.
  modi: (m, g) => { bothArms(m, 66, 0.44, g); m.crouch += 42 * g; m.lean += 24 * g; m.head += 20 * g; m.blink = Math.max(m.blink, 0.8 * g); },
};

/** The own throw missed. `h` fades the reaction in and out. */
export const misses: Record<HeroId, (m: Motion, h: number, age: number) => void> = {
  // Slaps the forehead and shakes it slowly.
  chai: (m, h, age) => { throwArm(m, 72, 0.5, h); m.head += (18 + Math.sin(age * 11) * 5) * h; m.lean += 10 * h; m.crouch += 7 * h; m.blink = Math.max(m.blink, 0.5 * h); },
  // Arms wide: the wind did it!
  rival: (m, h, age) => { throwArm(m, 6 + Math.sin(age * 15) * 9, 0.92, h); freeArm(m, 172, 0.92, h); m.twist += Math.sin(age * 8) * 20 * h; m.lean -= 10 * h; m.head -= 8 * h; m.mouth = 0.6 * h; },
  // Stamps with both feet, fists down.
  scout: (m, h, age) => { bothArms(m, -78 + Math.abs(Math.sin(age * 13)) * 40, 0.72, h); m.legL = up(Math.sin(age * 13)) * 0.7 * h; m.legR = up(-Math.sin(age * 13)) * 0.7 * h; m.head += 10 * h; m.brow = mix(m.brow, -1, h); m.mouth = 0.7 * h; },
  // Sinks into himself like a cold souffle, hands over the eyes.
  santa: (m, h) => { bothArms(m, 56, 0.44, h); m.squash = -0.2 * h; m.head += 22 * h; m.crouch += 10 * h; m.blink = Math.max(m.blink, h); },
  // Scratches the back of the head and looks around for the potato.
  rahul: (m, h, age) => { freeArm(m, 112 + Math.sin(age * 24) * 8, 0.52, h); m.twist += Math.sin(age * 6) * 34 * h; m.head -= 6 * h; m.brow = mix(m.brow, 1, h); m.mouth = 0.2 * h; },
  // Strokes the beard, then one finger goes up: next time.
  modi: (m, h, age) => { const idea = ease((age - 0.5) / 0.15); freeArm(m, mix(34 - Math.abs(Math.sin(age * 9)) * 18, 84, idea), mix(0.46, 0.95, idea), h); m.lean -= 5 * h; m.head += mix(12, -8, idea) * h; m.brow = mix(m.brow, mix(-0.3, 1, idea), h); m.smile = mix(m.smile, idea, h); },
};

/** The opponent's throw missed. */
export const dodges: Record<HeroId, (m: Motion, h: number, age: number) => void> = {
  // A fist pump and a cheeky twirl.
  chai: (m, h, age) => { freeArm(m, 74 + Math.sin(age * 20) * 13, 0.82, h); m.spin = 360 * ease((age - 0.15) / 0.6); m.head -= 6 * h; },
  // Dusts off a shoulder. Too easy.
  rival: (m, h, age) => { throwArm(m, 32 + Math.sin(age * 24) * 12, 0.44, h); m.head -= 12 * h; m.lean -= 9 * h; m.twist -= 16 * h; m.blink = Math.max(m.blink, 0.5 * h); },
  // Shakes the hips with both arms up: missed me, missed me!
  scout: (m, h, age) => { bothArms(m, 92, 0.9, h); m.twist += Math.sin(age * 17) * 30 * h; m.crouch += Math.abs(Math.sin(age * 17)) * 12 * h; m.mouth = 0.6 * h; },
  // Laughs until everything shakes.
  santa: (m, h, age) => { bothArms(m, -46, 0.55, h); m.squash = Math.sin(age * 27) * 0.06 * h; m.lean -= 15 * h; m.head -= 10 * h; m.mouth = (0.6 + Math.sin(age * 27) * 0.35) * h; m.blink = Math.max(m.blink, 0.6 * h); },
  // Hops twice and salutes the thrower.
  rahul: (m, h, age) => { throwArm(m, mix(66, 28, ease((age - 0.5) / 0.15)), mix(0.5, 0.95, ease((age - 0.5) / 0.15)), h); m.hop = Math.abs(Math.sin(age * 8)) * 24 * h; m.legL = 0.3 * h; },
  // Thanks the sky with a small bow.
  modi: (m, h) => { m.namaste = h; m.lean += 10 * h; m.head += 12 * h; m.blink = Math.max(m.blink, 0.8 * h); },
};

/** The shape of the blow itself. `snap` dies away at once, `hold` near the end; personal gestures follow on top. */
export const blows: Record<HeroId, (m: Motion, zone: HitZone, age: number, snap: number, hold: number) => void> = {
  chai: (m, zone, age, snap, hold) => {
    if (zone === "head") m.spin = 720 * (1 - (1 - clamp(age / 0.95, 0, 1)) ** 3); // Spins like a top.
    else if (zone === "legs") { m.legR = 0.9 * hold; m.hop = Math.abs(Math.sin(age * 11)) * 26 * hold; m.crouch = 10 * hold; throwArm(m, -48, 0.8, hold); } // Hops, holding the foot.
  },
  rival: (m, zone, age, snap, hold) => {
    if (zone === "head") { m.twist = Math.sin(age * 19) * 46 * hold; m.lean = -30 * snap; } // The head swings like a shop sign.
    else if (zone === "body") { m.lean = mix(-26, 4, 1 - snap) * hold; m.crouch = 6 * hold; m.legL = 0.5 * snap; } // Too proud to bend.
    else { const slip = age * 34; m.legL = up(Math.sin(slip)) * 0.8 * hold; m.legR = up(-Math.sin(slip)) * 0.8 * hold; m.lean = -16 * hold; m.crouch = 12 * hold; } // Feet run on ice.
  },
  scout: (m, zone, age, snap, hold) => {
    if (zone === "head") { m.spin = 0 - 360 * ease(age / 0.55); m.crouch = 22 * hold; } // Whirls once, the other way, and digs in.
    else if (zone === "body") { m.hop = 34 * Math.sin(Math.PI * clamp(age / 0.4, 0, 1)); m.legL = m.legR = 0.6 * snap; } // Jumps with the shock.
    else { m.legL = up(Math.sin(age * 18)) * 0.85 * hold; m.legR = up(-Math.sin(age * 18)) * 0.85 * hold; m.crouch = 8 * hold; m.lean = 16 * hold; } // Stamps the pain away.
  },
  santa: (m, zone, age, snap, hold) => {
    const boing = Math.cos(age * 20) * Math.exp(-age * 4.5);
    if (zone === "head") { m.squash = -0.3 * boing; m.crouch = 4 * hold; m.lean = -10 * snap; } // Goes in and out like a concertina.
    else if (zone === "body") { m.squash = -0.24 * boing; m.lean = -18 * hold * Math.abs(boing) + 6 * hold; m.crouch = 6 * hold; m.hop = 30 * Math.abs(Math.sin(age * 9)) * snap; } // The belly throws it back.
    else { m.crouch = 54 * hold; m.legL = m.legR = 0.25 * hold; m.squash = -0.12 * boing; m.lean = -8 * hold; } // Sits down on the padding.
  },
  rahul: (m, zone, age, snap, hold) => {
    if (zone === "head") { m.lean = Math.cos(age * 11) * -30 * hold; m.hop = Math.abs(Math.sin(age * 11)) * 12 * hold; } // Rocks like a boxing doll.
    else if (zone === "body") { m.lean = 40 * hold * ease(age / 0.09); m.hop = 18 * snap; m.legR = 0.5 * hold; } // Folds in the middle.
    else { const side = Math.sin(age * 10); m.legL = up(side) * 0.9 * hold; m.legR = up(-side) * 0.9 * hold; m.hop = Math.abs(side) * 24 * hold; m.crouch = 4 * hold; } // Hot floor: from foot to foot.
  },
  modi: (m, zone, age, snap, hold) => {
    if (zone === "head") { m.head = -40 * snap + Math.sin(age * 26) * 20 * hold; m.lean = -14 * snap; m.crouch = (18 + Math.sin(age * 26) * 8) * hold; } // A nodding doll with soft knees.
    else if (zone === "body") { m.spin = 360 * ease(age / 0.6); m.lean = 14 * hold; m.crouch = 10 * hold; } // Turns with the blow.
    else { m.legR = 0.8 * hold; m.lean = Math.sin(age * 12) * 20 * hold; m.crouch = 0; throwArm(m, 6 + Math.sin(age * 12) * 22, 1, hold); freeArm(m, 174 + Math.sin(age * 12) * 22, 1, hold); } // Walks an invisible rope.
  },
};

/** A second joke for the wait, in turn with the first. `beat` is in seconds, `u` 0..1. */
export const secondJokes: Record<Exclude<HeroId, "modi">, (m: Motion, beat: number, on: number, u: number) => void> = {
  // Nods off on his feet and wakes with a start.
  chai: (m, beat, on, u) => {
    const sleep = ease(u / 0.5) * (1 - ease((u - 0.68) / 0.03)), start = ease((u - 0.69) / 0.04) * (1 - ease((u - 0.85) / 0.12));
    m.head += (30 * sleep - 14 * start) * on; m.lean += 14 * sleep; m.blink = Math.max(sleep, m.blink); m.hop = 26 * Math.sin(Math.PI * clamp((u - 0.69) / 0.12, 0, 1)); m.brow = start; m.mouth = Math.max(0.35 * sleep * up(Math.sin(beat * 5)), 0.8 * start);
  },
  // Practises a victory shuffle.
  rival: (m, beat, on) => { throwArm(m, -14 + Math.sin(beat * 10) * 26, 0.58, on); freeArm(m, -14 - Math.sin(beat * 10) * 26, 0.58, on); m.twist += Math.sin(beat * 10) * 18 * on; m.crouch += Math.abs(Math.sin(beat * 10)) * 9 * on; m.smile = mix(m.smile, 1, on); m.blink = 0.4 * on; },
  // Scolds somebody in the crowd with one finger.
  scout: (m, beat, on) => { freeArm(m, 34 + Math.sin(beat * 15) * 15, 0.9, on); m.lean += 11 * on; m.twist -= 18 * on; m.head += Math.sin(beat * 7.5) * 6 * on; m.brow = mix(m.brow, -0.9, on); m.mouth = up(Math.sin(beat * 17)) * 0.7 * on; m.smile = mix(m.smile, 0.2, on); },
  // Shakes the present by the ear: what is in there?
  santa: (m, beat, on) => { throwArm(m, 52, 0.66, on); m.propSpin = Math.sin(beat * 30) * 14 * on; m.propToss = Math.abs(Math.sin(beat * 15)) * 7 * on; m.head += (12 + Math.sin(beat * 4) * 4) * on; m.twist += 10 * on; m.brow = 0.9 * on; m.blink = 0.3 * on; },
  // Knee bends, very serious ones.
  rahul: (m, beat, on) => { const down = (1 - Math.cos(beat * 7.8)) / 2; m.hop *= 1 - on; m.crouch += 40 * down * on; freeArm(m, 4, 0.98, on); m.brow = mix(m.brow, -0.5, on); m.mouth = 0.45 * down * on; m.propToss = up(Math.sin(beat * 7.8)) * 18 * on; },
};
