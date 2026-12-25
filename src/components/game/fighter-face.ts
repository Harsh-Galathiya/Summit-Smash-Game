import * as THREE from "three";
import type { Motion } from "@/game/podium/fighter-motion";

type Shape = { mesh: THREE.Mesh; influences: number[]; at: number; feel: (m: Motion) => number };

const clamp = (v: number) => Math.max(0, Math.min(1, v));
/** Blend shapes of the supplied models, and of the eyelids added in hero-polish.ts. */
const shapes: Record<string, (m: Motion) => number> = {
  MouthOpen: (m) => clamp(m.mouth),
  Smile: (m) => clamp(m.smile),
  Blink: (m) => clamp(m.blink),
  BrowRaise: (m) => clamp(0.15 + m.brow),
};

/**
 * One face for every fighter. Supplied models move by blend shapes; the ones built in code
 * have small bones for the mouth, the brows and the eyelids.
 */
export class FighterFace {
  private shapes: Shape[] = [];
  private bones: Partial<Record<"mouth" | "brows" | "lids", THREE.Object3D>> = {};
  private browHeight = 0;

  constructor(root: THREE.Object3D) {
    root.traverse((child) => {
      if (child instanceof THREE.Mesh && child.morphTargetDictionary && child.morphTargetInfluences)
        for (const [name, at] of Object.entries(child.morphTargetDictionary))
          if (shapes[name]) this.shapes.push({ mesh: child, influences: child.morphTargetInfluences, at, feel: shapes[name] });
      if (child instanceof THREE.Bone && (child.name === "mouth" || child.name === "brows" || child.name === "lids")) this.bones[child.name] = child;
    });
    this.browHeight = this.bones.brows?.position.y ?? 0;
  }

  show(m: Motion) {
    for (const { mesh, influences, at, feel } of this.shapes) {
      influences[at] = feel(m);
      // Rolled-up lids need not be drawn.
      if (mesh.userData.foldsAway) mesh.visible = influences[at] > 0.02;
    }
    const { mouth, brows, lids } = this.bones;
    mouth?.scale.set(0.9 + m.smile * 0.14 - m.mouth * 0.08, 0.42 + m.smile * 0.38 + m.mouth * 0.62, 1);
    if (brows) brows.position.y = this.browHeight + m.brow * 0.016;
    // Open lids fold away to nothing above the eye.
    const shut = clamp(m.blink);
    lids?.scale.set(shut > 0.03 ? 1 : 0.0001, Math.max(0.0001, shut), shut > 0.03 ? 1 : 0.0001);
  }
}
