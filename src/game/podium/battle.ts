import type { ArenaId, HeroId } from "./catalog";
import { throwOrigin } from "./throw-grip";
import type { HitZone } from "./fighter-motion";
import { banter, impactWord, type BanterEvent } from "./banter";
import { bounceDamage, dizzyAim, dizzyDamage, giantDamage, maxBounces, type SpecialId, type ThrowId } from "./specials";
import { burnDamage, burnTurns, dealShare, freezeDamage, powerHits, powers, teaDamage, teaReach, wingForce } from "./powers";
import type { Challenge } from "./challenge";
import type { VoiceName } from "./voice-files";
import { spectatorCry, startledBy } from "./spectators";
import { model, physics, terrainRules, type AimSearch, type Hit, type Shot } from "./rules";

const impactHold = 0.8;
/** A landed hit holds longer so the whole stagger is visible before the turn changes. */
const hitHold = 1.25;
const victoryHold = 4.4;
export const introTime = 2.3;
export const introTurnaround = 1.2;
const headHeight = 262;
const legHeight = 95;
const headDamage = 34;
const bodyDamage = 26;
const comboDamage = 4;
const comboLimit = 3;
export type Difficulty = "easy" | "normal" | "hard";
/** Computer aim error: full spread of angle (degrees) and power (%), and how fast it learns. */
const aimError: Record<Difficulty, { angle: number; power: number; learn: number }> = {
  easy: { angle: 24, power: 46, learn: 0.97 },
  normal: { angle: 18, power: 34, learn: 0.93 },
  hard: { angle: 10, power: 18, learn: 0.88 },
};
const computerAimHold = 0.36;
const computerSearchGrace = 0.52;
const computerWindup = 0.24;
export const impactFeedbackDuration = 2;

/** What each player keeps from one throw to the next: aim, tricks and score. */
type Seat = Pick<Battle, "angle" | "power" | "lastPath" | "specials" | "special" | "shots" | "hits" | "damage" | "combo" | "bestCombo" | "headshots" | "trickHits" | "startles" | "misses">;
const newSeat = (): Seat => ({
  angle: 44, power: 72, lastPath: [], specials: { giant: true, bouncy: true, dizzy: true }, special: null,
  shots: 0, hits: 0, damage: 0, combo: 0, bestCombo: 0, headshots: 0, trickHits: 0, startles: 0, misses: { ridge: 0, short: 0, far: 0 },
});
/** Spread of a dizzy player's throw against a friend: angle (degrees) and power (%). */
const dizzyWobble = { angle: 16, power: 24 };

export class Battle {
  terrain;
  bodies = [new model.ImpactBody(520), new model.ImpactBody(3080)];
  aimPull = { active: false, valid: false, strength: 0 };
  camera = new model.FollowCamera(3600, 1000);
  hp = [100, 100];
  turn = 0;
  turnNumber = 1;
  phase: "intro" | "aim" | "enemy" | "windup" | "flight" | "impact" | "ended" =
    "intro";
  angle = 44;
  power = 72;
  wind = 0;
  clock = introTime;
  paused = false;
  shot: Shot | null = null;
  trail: number[][] = [];
  impact: Hit | null = null;
  feedback = "";
  feedbackTime = 0;
  shots = 0;
  hits = 0;
  damage = 0;
  winner: number | null = null;
  resultSaved = false;
  impactVersion = 0;
  shotAngle = 44;
  shotPower = 72;
  enemyAimAngle = 42;
  enemyAimPower = 76;
  windupDuration = 0.38;
  flightAge = 0;
  lastHitSide: number | null = null;
  lastHitAge = 99;
  lastHitZone: HitZone = "body";
  lastMissSide: number | null = null;
  lastMissAge = 99;
  impactVelocity = [0, 0];
  /** The player's previous throw, drawn faintly so the next one can be corrected. */
  lastPath: number[][] = [];
  /** Trick throws the player still has, and the one chosen for the next throw. */
  specials: Record<SpecialId, boolean> = { giant: true, bouncy: true, dizzy: true };
  special: ThrowId | null = null;
  /** The trick used by the throw now in the air (either side). */
  shotSpecial: ThrowId | null = null;
  /** Hits that fill each fighter's weapon power, 0..powerHits. */
  charge = [0, 0];
  /** What the powers have done to each side: turns left to burn, frozen for one turn, guarded against one hit. */
  burn = [0, 0];
  frozen = [false, false];
  shield = [false, false];
  /** Health a side just won back, for the coins that fly to it. */
  stolenAge = 99;
  /** Rises each time a burn hurts. */
  burnVersion = 0;
  bounces = 0;
  bounceAge = 99;
  /** Fighters who will aim badly on their next turn. */
  dizzy = [false, false];
  speech: { side: number; text: string; voice: VoiceName; version: number } | null = null;
  speechTime = 0;
  /** Comic word for the last landed hit. */
  comic: { text: string; damage: number; combo: number; x: number; y: number; version: number } | null = null;
  /** The player's hits in a row. Each one after the first hits a little harder. */
  combo = 0;
  bestCombo = 0;
  headshots = 0;
  trickHits = 0;
  startles = 0;
  misses = { ridge: 0, short: 0, far: 0 };
  /** Animal that the last throw landed next to, or -1. */
  startled = -1;
  private path: number[][] = [];
  /** False until the artwork has loaded and the first frame has run. */
  started = false;
  private enemyShots = 0;
  /** Strength of the computer, and the tricks it still has. */
  readonly challenge: Challenge;
  private cpuTricks: SpecialId[];
  private zoom = 0;
  private viewAspect = 16 / 9;
  private accumulator = 0;
  private bodyAccumulator = 0;
  private aimSearch: AimSearch | null = null;
  readonly heroes: [HeroId, HeroId];
  /** Two friends on one phone: a person also throws from the right side. */
  readonly versus: boolean;
  private readonly first: number;
  /** The things of the player who is waiting. Those of the thrower are the fields above. */
  private waiting = newSeat();
  constructor(readonly arena: ArenaId, hero: HeroId = "chai", readonly difficulty: Difficulty = "normal", opponent: HeroId = hero === "chai" ? "rival" : "chai", friend?: { first: number }, challenge?: Challenge) {
    this.challenge = challenge ?? { level: 0, aim: { ...aimError[difficulty], best: 0 }, tricks: difficulty === "easy" ? [] : ["giant"], power: false, gust: 1 };
    this.cpuTricks = [...this.challenge.tricks];
    this.heroes = [hero, opponent];
    this.versus = !!friend;
    this.first = friend?.first ?? 0;
    // Elevated terrain profile matches the 3D terrain ridge between both fighters.
    this.terrain = terrainRules.create("global");
  }
  /** True while a person, not the computer, has the throw. */
  get playerThrows() {
    return this.versus || this.turn === 0;
  }
  /** Side the person at the screen aims from. */
  private get aimSide() {
    return this.versus ? this.turn : 0;
  }
  private passTurn() {
    this.turn = 1 - this.turn;
    if (!this.versus) return;
    const { angle, power, lastPath, specials, special, shots, hits, damage, combo, bestCombo, headshots, trickHits, startles, misses } = this;
    const mine: Seat = { angle, power, lastPath, specials, special, shots, hits, damage, combo, bestCombo, headshots, trickHits, startles, misses };
    Object.assign(this, this.waiting);
    this.waiting = mine;
  }
  /** Score of one player in a match between friends. */
  scoreOf(side: number): Pick<Seat, "shots" | "hits" | "damage" | "headshots" | "bestCombo"> {
    return side === this.aimSide ? this : this.waiting;
  }
  aimOf(side: number) {
    if (this.versus) return side === this.turn ? { angle: this.angle, power: this.power } : this.waiting;
    return side ? { angle: this.enemyAimAngle, power: this.enemyAimPower } : { angle: this.angle, power: this.power };
  }
  private say(side: number, event: BanterEvent) {
    this.speech = { side, ...banter(this.heroes[side], event, this.turnNumber + side), version: (this.speech?.version ?? 0) + 1 };
    this.speechTime = event === "win" || event === "lose" ? 3 : 1.7;
  }
  /** Choose a trick for the next throw, or put it back by choosing it again. */
  pickSpecial(id: ThrowId) {
    if (!this.canAim() || !(id === "power" ? this.powerReady(this.turn) : this.specials[id])) return;
    this.special = this.special === id ? null : id;
  }
  powerReady(side: number) {
    return this.charge[side] >= powerHits;
  }
  private fill(side: number) {
    this.charge[side] = Math.min(powerHits, this.charge[side] + 1);
  }
  /** The trick that applies to the throw being aimed or flying. */
  activeSpecial() {
    return this.phase === "aim" ? this.special : this.phase === "enemy" ? null : this.shotSpecial;
  }
  setPaused(value: boolean) {
    this.paused = value;
  }
  prepareViewport(aspect: number) {
    if (this.phase !== "intro") return;
    this.camera.height = 900;
    this.camera.x = Math.max(0, this.bodies[0].x - aspect * 900 * .28);
    this.camera.y = this.feet(0) - 900 * .8;
  }
  /** Skip the opening look at the opponent. */
  skipIntro() {
    if (this.phase === "intro" && !this.paused) this.clock = Math.min(this.clock, 0.3);
  }
  opponentOffscreen() {
    const view = this.camera.snapshot(this.viewAspect);
    return this.aimSide ? this.bodies[0].x + 40 < view.x : this.bodies[1].x - 40 > view.x + view.width;
  }
  opponentDistance() {
    return Math.round(Math.abs(this.bodies[1].x - this.bodies[0].x) / 40);
  }
  guide() {
    const side = this.aimSide;
    return physics.guide(this.origin(side), side ? -1 : 1, this.angle, this.power, this.wind, this.terrain.height, this.target(1 - side));
  }
  markResultSaved() {
    this.resultSaved = true;
  }
  feet(side: number) {
    return this.terrain.height(this.bodies[side].x) - this.bodies[side].lift;
  }
  origin(side: number) {
    const angle = this.phase === "windup" && this.turn === side ? this.shotAngle : this.aimOf(side).angle;
    return throwOrigin(angle, side, this.bodies[side].x, this.feet(side), this.bodies[side].angle);
  }
  holdingCup(side: number) {
    return this.turn === side && this.winner === null && (this.phase === "aim" || this.phase === "enemy" || this.phase === "windup");
  }
  target(side: number) {
    // A giant object touches the body earlier, on every side.
    const extra = side !== this.turn && this.activeSpecial() === "giant" ? 34 : 0;
    return {
      x: this.bodies[side].x,
      y: this.feet(side) - 168,
      rx: 72 + extra,
      ry: 163 + extra,
    };
  }
  /** The live slingshot drag, so the thrower's pose follows the finger before release. */
  setAimPull(active: boolean, valid = false, strength = 0) {
    this.aimPull = {
      active,
      valid: active && valid,
      strength: active && Number.isFinite(strength) ? Math.max(0, Math.min(1, strength)) : 0,
    };
  }
  canAim() {
    return !this.paused && this.phase === "aim" && this.playerThrows;
  }
  aim(angle: number, power: number) {
    if (!Number.isFinite(angle) || !Number.isFinite(power)) return;
    this.angle = Math.round(Math.max(18, Math.min(78, angle)));
    this.power = Math.round(Math.max(20, Math.min(100, power)));
  }
  forecast() {
    const side = this.aimSide;
    return physics.forecast(
      this.origin(side),
      side ? -1 : 1,
      this.angle,
      this.power,
      this.wind,
      this.terrain.height,
      this.target(1 - side),
    );
  }
  fire(angle = this.angle, power = this.power) {
    if (
      !Number.isFinite(angle) || !Number.isFinite(power) ||
      this.paused ||
      (this.playerThrows ? !this.canAim() : this.phase !== "enemy")
    )
      return false;
    if (this.playerThrows) {
      this.aim(angle, power);
      this.shotAngle = this.angle;
      this.shotPower = this.power;
      if (this.dizzy[this.turn]) {
        this.dizzy[this.turn] = false;
        this.shotAngle = Math.max(18, Math.min(78, this.angle + (Math.random() - 0.5) * dizzyWobble.angle));
        this.shotPower = Math.max(20, Math.min(100, this.power + (Math.random() - 0.5) * dizzyWobble.power));
      }
    } else {
      this.shotAngle = Math.max(18, Math.min(78, angle));
      this.shotPower = Math.max(20, Math.min(100, power));
    }
    if (this.playerThrows) {
      this.shotSpecial = this.special;
      if (this.special && this.special !== "power") this.specials[this.special] = false;
      this.special = null;
    } else {
      this.shotSpecial = this.cpuTrick();
      this.cpuTricks = this.cpuTricks.filter((trick) => trick !== this.shotSpecial);
    }
    if (this.shotSpecial === "power") {
      this.charge[this.turn] = 0;
      // The flowers open with the throw, whether or not it lands.
      if (this.heroes[this.turn] === "scout") this.shield[this.turn] = true;
    }
    this.bounces = 0;
    this.setAimPull(false);
    this.phase = "windup";
    this.windupDuration = this.playerThrows ? 0.38 : computerWindup;
    this.clock = this.windupDuration;
    this.flightAge = 0;
    this.feedback = "";
    this.trail = [];
    this.impact = null;
    if (this.playerThrows) this.shots++;
    return true;
  }
  /** The computer saves its giant throw for when it is losing, and plays the others once it is warm. */
  private cpuTrick(): ThrowId | null {
    if (this.challenge.power && this.powerReady(1)) return "power";
    const wants: Record<SpecialId, boolean> = { giant: this.hp[1] <= 48, dizzy: this.enemyShots >= 2, bouncy: this.enemyShots >= 4 };
    return this.cpuTricks.find((trick) => wants[trick]) ?? null;
  }
  private collide(hit: Hit, shot: Shot) {
    const side = 1 - this.turn;
    const height = this.feet(side) - hit.y;
    const zone: HitZone = hit.type === "ground" ? "legs" : height > headHeight ? "head" : height < legHeight ? "legs" : "body";
    let damage = hit.type === "fighter" ? (zone === "head" ? headDamage : bodyDamage) : 0;
    if (hit.type === "ground") {
      const distance = Math.hypot(
        hit.x - this.bodies[side].x,
        hit.y - (this.feet(side) - 60),
      );
      if (distance < 155) damage = Math.round(20 * (1 - distance / 200));
    }
    const power = this.shotSpecial === "power" ? this.heroes[this.turn] : null;
    if (power === "chai" && hit.type === "ground") {
      const near = Math.hypot(hit.x - this.bodies[side].x, hit.y - (this.feet(side) - 60)) / teaReach;
      if (near < 1) damage = Math.max(damage, Math.round(teaDamage * (1 - near * 0.5)));
    }
    if (damage && this.shotSpecial === "giant") damage += giantDamage;
    if (damage && this.shotSpecial === "dizzy") damage = Math.min(damage, dizzyDamage);
    if (damage) damage += this.bounces * bounceDamage;
    if (this.playerThrows) {
      this.combo = damage ? this.combo + 1 : 0;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      if (damage) {
        damage += Math.min(comboLimit, this.combo - 1) * comboDamage;
        this.headshots += Number(zone === "head");
        this.trickHits += Number(this.shotSpecial !== null);
      }
    }
    if (damage && power === "santa") damage = Math.min(damage, freezeDamage);
    if (damage && this.shield[side]) {
      damage = Math.ceil(damage / 2);
      this.shield[side] = false;
    }
    // Any throw that comes down breaks the ice.
    this.frozen[side] = false;
    this.startled = damage || hit.type !== "ground" ? -1 : startledBy(hit.x);
    damage = Math.min(damage, this.hp[side]);
    this.hp[side] -= damage;
    if (damage) {
      this.fill(side);
      if (power !== null) this.powerLands(power, side, damage);
      else this.fill(this.turn);
    }
    this.impact = hit;
    this.impactVelocity = [shot.vx, shot.vy];
    this.impactVersion++;
    if (this.playerThrows) this.lastPath = [...this.path, [hit.x, hit.y]];
    this.shot = null;
    this.phase = "impact";
    this.clock = impactHold;
    this.feedbackTime = impactFeedbackDuration;
    if (damage) {
      this.bodies[side].impulse(shot.vx, damage);
      this.lastHitSide = side;
      this.lastHitAge = 0;
      this.lastHitZone = zone;
      this.clock = hitHold;
      const word = power ? powers[power].word : impactWord(this.heroes[this.turn], zone, this.turnNumber);
      this.comic = { text: word, damage, combo: this.playerThrows ? this.combo : 0, x: hit.x, y: hit.y, version: (this.comic?.version ?? 0) + 1 };
      this.dizzy[side] = this.shotSpecial === "dizzy";
      this.feedback = `${this.bounces ? "TRICK " : ""}${hit.type !== "fighter" ? "SPLASH HIT!" : zone === "head" ? "HEADSHOT!" : "DIRECT HIT!"}  −${damage}`;
      if (this.playerThrows) {
        this.hits++;
        this.damage += damage;
      }
      if (this.hp[side] <= 0) {
        this.winner = this.turn;
        this.clock = victoryHold;
      }
      if (this.winner !== null) this.say(side, "lose");
      else if (this.dizzy[side]) this.say(side, "dizzy");
      else if (zone === "head") this.say(side, "head");
      // Now and then the thrower celebrates instead.
      else if (this.turnNumber % 4 === 3) this.say(this.turn, "hit");
      else this.say(side, "ouch");
    } else {
      this.lastMissSide = this.turn;
      if (this.startled >= 0) {
        this.comic = { text: spectatorCry[this.arena], damage: 0, combo: 0, x: hit.x, y: hit.y - 120, version: (this.comic?.version ?? 0) + 1 };
        if (this.playerThrows) this.startles++;
      }
      this.lastMissAge = 0;
      // Take turns: the thrower makes an excuse, or the target gloats.
      if (this.turnNumber % 3 === 0) this.say(side, "phew");
      else this.say(this.turn, "oops");
      this.feedback = !this.playerThrows ? "CPU missed!" :
        hit.type === "ground" && hit.x > 1100 && hit.x < 2400
          ? "Ridge hit · aim higher"
          : hit.type === "miss" ||
              (this.turn === 0
                ? hit.x > this.bodies[side].x
                : hit.x < this.bodies[side].x)
            ? "Too far · pull less"
            : "Short · pull further";
      if (this.playerThrows) this.misses[this.feedback.startsWith("Ridge") ? "ridge" : this.feedback.startsWith("Too") ? "far" : "short"]++;
    }
  }
  private powerLands(power: HeroId, side: number, damage: number) {
    if (power === "rival") {
      this.hp[this.turn] = Math.min(100, this.hp[this.turn] + Math.round(damage * dealShare));
      this.stolenAge = 0;
    }
    if (this.hp[side] <= 0) return;
    if (power === "santa") this.frozen[side] = true;
    if (power === "rahul") this.burn[side] = burnTurns;
  }
  /** A burning fighter is hurt when the turn comes, but never knocked out by it. */
  private smoulder() {
    const side = this.turn;
    if (!this.burn[side]) return;
    this.burn[side]--;
    const damage = Math.min(burnDamage, this.hp[side] - 1);
    if (damage <= 0) return;
    this.hp[side] -= damage;
    this.burnVersion++;
    this.comic = { text: "SIZZLE!", damage, combo: 0, x: this.bodies[side].x, y: this.feet(side) - 260, version: (this.comic?.version ?? 0) + 1 };
  }
  /** The wings of the flying dhokla: on the way down it steers to the rival. */
  private steer(shot: Shot, dt: number) {
    if (this.shotSpecial !== "power" || this.heroes[this.turn] !== "modi" || shot.vy < 0) return;
    const target = this.target(1 - this.turn), drop = Math.max(0, target.y - shot.y);
    const time = Math.max(0.15, (Math.sqrt(shot.vy * shot.vy + 2 * physics.gravity * drop) - shot.vy) / physics.gravity);
    const wanted = (target.x - shot.x) / time - shot.vx;
    shot.vx += Math.max(-wingForce * dt, Math.min(wingForce * dt, wanted));
  }
  /** A bouncy throw springs off the ground, unless it has already reached the opponent. */
  private bounce(hit: Hit, shot: Shot) {
    const side = 1 - this.turn;
    if (hit.type !== "ground" || this.shotSpecial !== "bouncy" || this.bounces >= maxBounces) return false;
    if (Math.hypot(hit.x - this.bodies[side].x, hit.y - (this.feet(side) - 60)) < 155) return false;
    const slope = (this.terrain.height(hit.x + 6) - this.terrain.height(hit.x - 6)) / 12;
    const length = Math.hypot(slope, 1), nx = slope / length, ny = -1 / length;
    const into = shot.vx * nx + shot.vy * ny;
    if (into >= 0) return false;
    // Lively along the normal, and never so flat that it only slides.
    const push = Math.max(420, -into * 0.78);
    shot.vx += nx * (push - into);
    shot.vy += ny * (push - into);
    shot.y = this.terrain.height(shot.x) - 3;
    this.bounces++;
    this.bounceAge = 0;
    return true;
  }
  // Bodies share the projectile's fixed 120 Hz step, so knockback looks the same on 60 Hz and 120 Hz displays.
  private stepBodies(dt: number) {
    this.bodyAccumulator += dt;
    while (this.bodyAccumulator >= physics.step - 1e-9) {
      this.bodyAccumulator -= physics.step;
      for (const b of this.bodies) b.step(physics.step, 3600, this.terrain.height);
    }
  }
  step(dt: number, aspect: number, freezeCamera = false) {
    if (this.paused || this.phase === "ended")
      return this.camera.snapshot(aspect);
    dt = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.05)) : 0;
    this.feedbackTime = Math.max(0, this.feedbackTime - dt);
    this.lastHitAge += dt;
    this.lastMissAge += dt;
    this.bounceAge += dt;
    this.stolenAge += dt;
    this.speechTime = Math.max(0, this.speechTime - dt);
    this.viewAspect = aspect;
    this.started = true;
    this.stepBodies(dt);
    this.clock -= dt;
    if (this.phase === "intro" && this.clock <= 1e-9) {
      if (this.first) this.passTurn();
      this.phase = "aim";
    }
    else if (this.phase === "enemy") {
      this.aimSearch ??= physics.createSolver(
        this.origin(1),
        -1,
        this.wind,
        this.terrain.height,
        this.target(0),
        42,
      );
      this.aimSearch.step(36, 2);
      if (this.aimSearch.result) {
        this.enemyAimAngle = this.aimSearch.result.angle;
        this.enemyAimPower = this.aimSearch.result.power;
      }
      if (this.clock <= 1e-9 && (this.aimSearch.done || this.clock <= -computerSearchGrace)) {
        const solution = this.aimSearch.result || { angle: 42, power: 86 };
        this.aimSearch = null;
        const error = this.challenge.aim;
        const spread = Math.max(error.best, Math.pow(error.learn, this.enemyShots++)) * (this.dizzy[1] ? dizzyAim : 1);
        this.dizzy[1] = false;
        this.fire(
          solution.angle + (Math.random() - 0.5) * error.angle * spread,
          solution.power + (Math.random() - 0.5) * error.power * spread,
        );
      }
    } else if (this.phase === "windup" && this.clock <= 1e-9) {
      this.shot = physics.launch(
        this.origin(this.turn),
        this.turn ? -1 : 1,
        this.shotAngle,
        this.shotPower,
      );
      this.phase = "flight";
      this.accumulator = 0;
      this.path = [];
    } else if (this.phase === "flight" && this.shot) {
      this.accumulator += dt;
      while (this.accumulator >= physics.step - 1e-9 && this.shot) {
        this.accumulator -= physics.step;
        this.steer(this.shot, physics.step);
        const hit = physics.advance(
          this.shot,
          physics.step,
          this.wind,
          this.terrain.height,
          this.target(1 - this.turn),
        );
        if (hit && !this.bounce(hit, this.shot)) this.collide(hit, this.shot);
      }
      if (this.shot) {
        this.flightAge = this.shot.age;
        this.trail.push([this.shot.x, this.shot.y]);
        if (this.playerThrows) this.path.push([this.shot.x, this.shot.y]);
        if (this.trail.length > 30) this.trail.shift();
      }
    } else if (this.phase === "impact") {
      this.flightAge += dt;
      if (this.clock <= 1e-9) {
        if (this.winner !== null) this.phase = "ended";
        else {
          // A frozen rival cannot throw, so the same fighter goes again.
          if (!this.frozen[1 - this.turn]) {
            this.passTurn();
            this.smoulder();
          }
          this.turnNumber++;
          this.phase = this.playerThrows ? "aim" : "enemy";
          this.aimSearch = null;
          this.enemyAimAngle = 42;
          this.enemyAimPower = 76;
          this.clock = this.playerThrows ? 0 : computerAimHold;
          this.wind = Math.max(
            -3,
            Math.min(3, this.wind + Math.round((Math.random() * 2 - 1) * this.challenge.gust)),
          );
        }
      }
    }
    // Open on the opponent, then return to the player. After the last hit, cut from the fall to the winner.
    // Each fighter speaks after landing.
    if (this.phase === "intro" && !this.speech && this.clock < introTime - 0.5) this.say(1, "hello");
    if (this.phase === "intro" && this.speech?.side === 1 && this.clock < introTurnaround - 0.5) this.say(0, "hello");
    if (this.winner !== null && this.speech?.side !== this.winner && this.clock < victoryHold - 1.7) this.say(this.winner, "win");
    const lookingAtOpponent = this.phase === "intro" && this.clock > introTurnaround;
    const celebrating = this.phase === "impact" && this.winner !== null && this.clock < victoryHold - 1.7;
    const subject = celebrating ? this.winner! : lookingAtOpponent ? 1 : this.turn;
    const focus =
      this.shot?.x ??
      (this.phase === "impact" && !celebrating ? this.impact?.x : undefined) ??
      this.bodies[subject].x;
    // Pulling harder zooms out, so a strong throw shows its arc and the opponent.
    if (this.phase === "aim") this.zoom = this.aimPull.active && this.aimPull.valid ? this.aimPull.strength : 0;
    else if (this.phase !== "windup") this.zoom = 0;
    return freezeCamera
      ? this.camera.snapshot(aspect)
      : this.camera.step(dt, {
          aspect,
          focus,
          direction: subject ? -1 : 1,
          shotY: this.shot?.y ?? 500,
          shotVY: this.shot?.vy ?? 0,
          groundY: this.terrain.height(focus),
          phase: this.shot
            ? "flight"
            : this.phase === "impact" && !celebrating
              ? "impact"
              : "aim",
          intro: false,
          zoom: this.playerThrows ? this.zoom : 0,
          // Move in on a landed hit and on the winner's dance.
          close: celebrating ? 1 : this.phase === "impact" && this.impact?.type === "fighter" ? 0.6 : 0,
        });
  }
}
