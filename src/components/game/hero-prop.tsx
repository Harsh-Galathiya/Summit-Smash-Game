/* eslint-disable react/no-unknown-property */
import { useEffect } from "react";
import type * as THREE from "three";
import type { Prop } from "./fighter-model";

/** How much of a waiting fighter's object is in view, 0..1: it grows into the hand. */
export const carried = (carry: number) => (carry > 0.05 ? Math.min(1, carry) : 0);

/** What a fighter throws. Its shape and picture stay in memory; only the copy on the graphics chip is freed. */
export function PropMesh({ prop: { geometry, material } }: { prop: Prop }) {
  useEffect(() => () => {
    geometry.dispose();
    (material as THREE.MeshLambertMaterial).map?.dispose();
  }, [geometry, material]);
  return <mesh geometry={geometry} material={material} dispose={null} />;
}
