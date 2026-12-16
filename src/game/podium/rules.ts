/* eslint-disable @typescript-eslint/no-require-imports -- Original portable CommonJS game rules. */
// Portable v10 rules with bounded guide and incremental computer-aim helpers.
export interface Shot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
}
export interface Target {
  x: number;
  y: number;
  rx: number;
  ry: number;
}
export interface Hit {
  type: "fighter" | "ground" | "miss";
  x: number;
  y: number;
}
export interface Forecast extends Shot {
  pts: number[][];
  hit: Hit;
}
export interface AimSearch {
  done: boolean;
  result: { angle: number; power: number } | null;
  evaluated: number;
  step(maxCandidates?: number, budgetMs?: number): boolean;
}
export interface Terrain {
  points: number[][];
  start: number[];
  height(x: number): number;
}
export interface AimValue {
  valid: boolean;
  power: number;
  angle: number;
}
export interface Body {
  x: number;
  lift: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  reset(x: number): void;
  impulse(velocity: number, damage: number): void;
  step(dt: number, width: number, ground: (x: number) => number): void;
}
export type RigJoint = "torso" | "head" | "armL" | "armR" | "elbowL" | "elbowR" | "wristL" | "legL" | "legR" | "squatY";
export type RigPose = Record<RigJoint, number>;
export interface Rig {
  primed: boolean;
  snap(target: RigPose, body?: Body): void;
  kick(joint: RigJoint, velocity: number): void;
  hit(damage: number): void;
  step(dt: number, target: RigPose, body: Body, facing: number): void;
  pose(): RigPose;
}
export const physics = require("./battle-physics") as {
  guide(origin: number[], direction: number, angle: number, power: number, wind: number, ground: (x: number) => number, target: Target, maxPoints?: number): number[][];
  createSolver(origin: number[], direction: number, wind: number, ground: (x: number) => number, target: Target, preferred?: number): AimSearch;
  width: number;
  height: number;
  step: number;
  launch(
    origin: number[],
    direction: number,
    angle: number,
    power: number,
  ): Shot;
  advance(
    p: Shot,
    dt: number,
    wind: number,
    ground: (x: number) => number,
    target: Target,
  ): Hit | null;
  forecast(
    origin: number[],
    direction: number,
    angle: number,
    power: number,
    wind: number,
    ground: (x: number) => number,
    target: Target,
  ): Forecast;
  solve(
    origin: number[],
    direction: number,
    wind: number,
    ground: (x: number) => number,
    target: Target,
    preferred?: number,
  ): { angle: number; power: number } | null;
};
export const model = require("./duel-model") as {
  ImpactBody: new (x: number) => Body;
  JointRig: new () => Rig;
  RIG_JOINTS: Record<RigJoint, { f: number; z: number; min: number; max: number }>;
  FollowCamera: new (
    width: number,
    height: number,
  ) => {
    x: number;
    y: number;
    height: number;
    step(
      dt: number,
      options: {
        aspect: number;
        focus: number;
        direction: number;
        shotY: number;
        shotVY: number;
        groundY: number;
        phase: string;
        intro: boolean;
      },
    ): Camera;
    snapshot(aspect: number): Camera;
  };
};
export interface Camera {
  x: number;
  y: number;
  width: number;
  height: number;
}
export const terrainRules = require("./duel-terrain") as {
  create(id: string): Terrain;
  SlingAim: new () => {
    start: number[] | null;
    tip: number[] | null;
    value: AimValue;
    begin(x: number, y: number, height: number): AimValue;
    move(x: number, y: number): AimValue;
    release(x: number, y: number): AimValue;
    cancel(): void;
  };
};
