import type { ArenaId, HeroId } from "./catalog";
import { cupPosition } from "./fighter-rig";
import { actorPoseTarget, type ActorPoseState, type PoseTarget } from "./actor-pose";
import { model, physics, terrainRules, type AimSearch, type Hit, type RigPose, type Shot } from "./rules";

const impactHold = 0.8;
const computerAimHold = 0.36;
const computerSearchGrace = 0.52;
const computerWindup = 0.24;
export const impactFeedbackDuration = 2;

export class Battle {
  terrain;
  bodies = [new model.ImpactBody(520), new model.ImpactBody(3080)];
  /** Joint spring rigs: limbs follow the animated pose with momentum and react to knockback. */
  rigs = [new model.JointRig(), new model.JointRig()];
  /** Animation clock for breathing, waving and other looping pose targets. */
  animTime = 0;
  aimPull = { active: false, valid: false, strength: 0 };
  windupStart: PoseTarget | null = null;
  camera = new model.FollowCamera(3600, 1000);
  hp = [100, 100];
  turn = 0;
  turnNumber = 1;
  phase: "intro" | "aim" | "enemy" | "windup" | "flight" | "impact" | "ended" =
    "intro";
  angle = 44;
  power = 72;
  wind = 0;
  clock = 0.65;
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
  private accumulator = 0;
  private bodyAccumulator = 0;
  private aimSearch: AimSearch | null = null;
  readonly heroes: [HeroId, HeroId];
  constructor(_arena: ArenaId, hero: HeroId = "chai") {
    this.heroes = [hero, hero === "chai" ? "rival" : "chai"];
    // Elevated terrain profile matches the 3D terrain ridge between both fighters.
    this.terrain = terrainRules.create("global");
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
  guide() {
    return physics.guide(this.origin(0), 1, this.angle, this.power, this.wind, this.terrain.height, this.target(1));
  }
  markResultSaved() {
    this.resultSaved = true;
  }
  feet(side: number) {
    return this.terrain.height(this.bodies[side].x) - this.bodies[side].lift;
  }
  origin(side: number) {
    const hero = this.heroes[side];
    if (hero === "scout") return [this.bodies[side].x + (side ? -85 : 85), this.feet(side) - 220];
    return cupPosition(hero, this.releasePose(side), side, this.bodies[side].x, this.feet(side), this.bodies[side].angle);
  }
  private releasePose(side: number) {
    const angle = this.phase === "windup" && this.turn === side ? this.shotAngle : side ? this.enemyAimAngle : this.angle;
    return actorPoseTarget({ ...this.poseState(), phase: "flight", turn: side, flightAge: 0, shotAngle: angle, winner: null, lastHitSide: null }, { lift: 0 }, side);
  }
  holdingCup(side: number) {
    return this.turn === side && this.winner === null && (this.phase === "aim" || this.phase === "enemy" || this.phase === "windup");
  }
  target(side: number) {
    return {
      x: this.bodies[side].x,
      y: this.feet(side) - 168,
      rx: 72,
      ry: 163,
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
  poseState(): ActorPoseState {
    return {
      phase: this.phase,
      turn: this.turn,
      clock: this.clock,
      windupDuration: this.windupDuration,
      flightAge: this.flightAge,
      aimAngle: this.angle,
      aimPower: this.power,
      shotAngle: this.shotAngle,
      shotPower: this.shotPower,
      enemyAimAngle: this.enemyAimAngle,
      enemyAimPower: this.enemyAimPower,
      winner: this.winner,
      lastHitSide: this.lastHitSide,
      lastHitAge: this.lastHitAge,
      time: this.animTime,
      pullActive: this.aimPull.active,
      pullValid: this.aimPull.valid,
      pullStrength: this.aimPull.strength,
      windupStart: this.windupStart,
    };
  }
  /** Current spring-driven joint angles for one fighter. */
  pose(side: number): RigPose {
    return this.rigs[side].pose();
  }
  canAim() {
    return !this.paused && this.phase === "aim" && this.turn === 0;
  }
  aim(angle: number, power: number) {
    if (!Number.isFinite(angle) || !Number.isFinite(power)) return;
    this.angle = Math.round(Math.max(18, Math.min(78, angle)));
    this.power = Math.round(Math.max(20, Math.min(100, power)));
  }
  forecast() {
    return physics.forecast(
      this.origin(0),
      1,
      this.angle,
      this.power,
      this.wind,
      this.terrain.height,
      this.target(1),
    );
  }
  fire(angle = this.angle, power = this.power) {
    if (
      !Number.isFinite(angle) || !Number.isFinite(power) ||
      this.paused ||
      (this.turn === 0 ? !this.canAim() : this.phase !== "enemy")
    )
      return false;
    if (this.turn === 0) {
      this.aim(angle, power);
      this.shotAngle = this.angle;
      this.shotPower = this.power;
    } else {
      this.shotAngle = Math.max(18, Math.min(78, angle));
      this.shotPower = Math.max(20, Math.min(100, power));
    }
    this.windupStart = this.pose(this.turn);
    this.setAimPull(false);
    this.phase = "windup";
    this.windupDuration = this.turn === 0 ? 0.38 : computerWindup;
    this.clock = this.windupDuration;
    this.flightAge = 0;
    this.feedback = "";
    this.trail = [];
    this.impact = null;
    if (this.turn === 0) this.shots++;
    return true;
  }
  private collide(hit: Hit, shot: Shot) {
    const side = 1 - this.turn;
    let damage = hit.type === "fighter" ? 26 : 0;
    if (hit.type === "ground") {
      const distance = Math.hypot(
        hit.x - this.bodies[side].x,
        hit.y - (this.feet(side) - 60),
      );
      if (distance < 155) damage = Math.round(20 * (1 - distance / 200));
    }
    damage = Math.min(damage, this.hp[side]);
    this.hp[side] -= damage;
    this.impact = hit;
    this.impactVersion++;
    this.shot = null;
    this.phase = "impact";
    this.clock = impactHold;
    this.feedbackTime = impactFeedbackDuration;
    if (damage) {
      this.bodies[side].impulse(shot.vx, damage);
      this.rigs[side].hit(damage);
      this.lastHitSide = side;
      this.lastHitAge = 0;
      this.feedback = `${hit.type === "fighter" ? "DIRECT HIT!" : "SPLASH HIT!"}  −${damage}`;
      if (this.turn === 0) {
        this.hits++;
        this.damage += damage;
      }
      if (this.hp[side] <= 0) {
        this.winner = this.turn;
        this.clock = 2.3;
      }
    } else
      this.feedback =
        hit.type === "ground" && hit.x > 1100 && hit.x < 2400
          ? "Ridge hit · aim higher"
          : hit.type === "miss" ||
              (this.turn === 0
                ? hit.x > this.bodies[side].x
                : hit.x < this.bodies[side].x)
            ? "Too far · pull less"
            : "Short · pull further";
  }
  // Bodies and joint springs share the projectile's fixed 120 Hz step, so knockback and
  // limb motion look the same on 60 Hz and 120 Hz displays.
  private stepBodies(dt: number) {
    const state = this.poseState();
    const targets = this.bodies.map((b, side) => actorPoseTarget(state, b, side));
    this.rigs.forEach((rig, side) => {
      if (!rig.primed) rig.snap(targets[side], this.bodies[side]);
    });
    this.bodyAccumulator += dt;
    while (this.bodyAccumulator >= physics.step - 1e-9) {
      this.bodyAccumulator -= physics.step;
      this.bodies.forEach((b, side) => {
        b.step(physics.step, 3600, this.terrain.height);
        this.rigs[side].step(physics.step, targets[side], b, side ? -1 : 1);
      });
    }
  }
  step(dt: number, aspect: number, freezeCamera = false) {
    if (this.paused || this.phase === "ended")
      return this.camera.snapshot(aspect);
    dt = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.05)) : 0;
    this.feedbackTime = Math.max(0, this.feedbackTime - dt);
    this.lastHitAge += dt;
    this.animTime += dt;
    this.stepBodies(dt);
    this.clock -= dt;
    if (this.phase === "intro" && this.clock <= 1e-9) this.phase = "aim";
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
        this.fire(solution.angle + (Math.random() - 0.5) * 4, solution.power + (Math.random() - 0.5) * 7);
      }
    } else if (this.phase === "windup" && this.clock <= 1e-9) {
      // Commit the release pose before handing the cup to ballistic physics.
      // Forecast, visible grip and projectile now share the exact same origin.
      this.rigs[this.turn].snap(this.releasePose(this.turn), this.bodies[this.turn]);
      this.shot = physics.launch(
        this.origin(this.turn),
        this.turn ? -1 : 1,
        this.shotAngle,
        this.shotPower,
      );
      this.phase = "flight";
      this.accumulator = 0;
    } else if (this.phase === "flight" && this.shot) {
      this.accumulator += dt;
      while (this.accumulator >= physics.step - 1e-9 && this.shot) {
        this.accumulator -= physics.step;
        const hit = physics.advance(
          this.shot,
          physics.step,
          this.wind,
          this.terrain.height,
          this.target(1 - this.turn),
        );
        if (hit) this.collide(hit, this.shot);
      }
      if (this.shot) {
        this.flightAge = this.shot.age;
        this.trail.push([this.shot.x, this.shot.y]);
        if (this.trail.length > 18) this.trail.shift();
      }
    } else if (this.phase === "impact") {
      this.flightAge += dt;
      if (this.clock <= 1e-9) {
        if (this.winner !== null) this.phase = "ended";
        else {
          this.turn = 1 - this.turn;
          this.turnNumber++;
          this.phase = this.turn ? "enemy" : "aim";
          this.aimSearch = null;
          this.enemyAimAngle = 42;
          this.enemyAimPower = 76;
          this.clock = this.turn ? computerAimHold : 0;
          this.wind = Math.max(
            -3,
            Math.min(3, this.wind + Math.round(Math.random() * 2 - 1)),
          );
        }
      }
    }
    const focus =
      this.shot?.x ??
      (this.phase === "impact" ? this.impact?.x : undefined) ??
      this.bodies[this.turn].x;
    return freezeCamera
      ? this.camera.snapshot(aspect)
      : this.camera.step(dt, {
          aspect,
          focus,
          direction: this.turn ? -1 : 1,
          shotY: this.shot?.y ?? 500,
          shotVY: this.shot?.vy ?? 0,
          groundY: this.terrain.height(focus),
          phase: this.shot
            ? "flight"
            : this.phase === "impact"
              ? "impact"
              : "aim",
          intro: false,
        });
  }
}
