import { Canvas, useThree, type CanvasProps } from "@react-three/fiber";
import { useEffect, useLayoutEffect } from "react";
import { AppState, PixelRatio, Platform, StyleSheet, View } from "react-native";
import * as THREE from "three";

/**
 * Very sharp phone screens have far more pixels than these cartoon shapes need. The 3D picture is
 * drawn at two pixels per point and enlarged. Browsers do the same through `dpr`.
 */
export const canvasShrink = Platform.OS === "web" ? 1 : Math.min(1, 2 / PixelRatio.get());

/**
 * Frees what a closing 3D view has sent to the graphics chip. Shapes, colours and fighters are kept for the next
 * match, and each of them remembers every view that drew it until it is released: without this, each match would
 * leave its whole view behind in memory.
 */
function releaseScene(scene: THREE.Object3D) {
  scene.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.geometry.dispose();
    for (const material of (Array.isArray(child.material) ? child.material : [child.material]) as (THREE.Material & { map?: THREE.Texture | null })[]) {
      material.map?.dispose();
      material.dispose();
    }
    if (child instanceof THREE.SkinnedMesh) child.skeleton.dispose();
  });
}

/** Draws at most 60 pictures a second, and none at all while the game stands still. */
function Pace({ still }: { still: boolean }) {
  const advance = useThree((state) => state.advance);
  const size = useThree((state) => state.size);
  const scene = useThree((state) => state.scene);
  // This runs while everything is still in the scene.
  useLayoutEffect(() => () => releaseScene(scene), [scene]);
  useEffect(() => {
    if (still) {
      const draw = () => advance(performance.now() / 1000);
      // Android may drop the picture while the app is in the background, and a resize clears it.
      draw();
      const subscription = AppState.addEventListener("change", (state) => { if (state === "active") draw(); });
      return () => subscription.remove();
    }
    let next = 0;
    let request = requestAnimationFrame(function tick(now) {
      request = requestAnimationFrame(tick);
      if (now + 1 < next) return;
      next = Math.max(next + 1000 / 60, now + 1000 / 120);
      advance(now / 1000);
    });
    return () => cancelAnimationFrame(request);
  }, [still, advance, size]);
  return null;
}

/** The canvas of every 3D scene, with the settings that keep phones cool and smooth. */
export function GameCanvas({ still = false, children, gl, ...props }: Omit<CanvasProps, "frameloop" | "dpr" | "onCreated" | "style"> & { still?: boolean }) {
  return (
    <View style={s.frame}>
      <View style={s.scaled}>
        <Canvas {...props} style={s.fill} dpr={[1, 2]} frameloop="never" gl={gl} onCreated={({ gl: renderer }) => {
          renderer.toneMapping = THREE.NoToneMapping;
          // Asking the graphics chip for shader errors makes it stop and wait, so only do it while developing.
          renderer.debug.checkShaderErrors = __DEV__;
        }}>
          <Pace still={still} />
          {children}
        </Canvas>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  frame: { ...StyleSheet.absoluteFill, overflow: "hidden" },
  scaled: { width: `${canvasShrink * 100}%`, height: `${canvasShrink * 100}%`, transform: [{ scale: 1 / canvasShrink }], transformOrigin: "top left" },
  fill: { width: "100%", height: "100%" },
});
