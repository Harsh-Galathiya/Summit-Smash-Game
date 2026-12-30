import * as THREE from "three";

/**
 * One look for every fighter, animal and thrown object: soft cartoon shading with a bright edge,
 * so painted models and shapes built in code belong together and stand out from the background.
 */
export function cartoon<T extends THREE.MeshLambertMaterial>(material: T, shine = 1): T {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
      float edge = 1.0 - saturate( dot( normal, geometryViewDir ) );
      outgoingLight += ( diffuseColor.rgb * 0.55 + 0.12 ) * edge * edge * edge * ( 0.45 + 0.55 * normal.y ) * ${shine.toFixed(2)};
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `cartoon-${shine}`;
  return material;
}

export const paintedMaterial = (side: THREE.Side = THREE.FrontSide) => cartoon(new THREE.MeshLambertMaterial({ vertexColors: true, side }));

/**
 * Shared by everything painted corner by corner: props, balloons and hair. A material that is used by single shapes,
 * batches and skeletons at once makes three.js look for its shader again on every draw, so each kind has its own copy.
 */
export const painted = paintedMaterial();
/** For batches drawn in one call: animals, birds and the things weapon powers throw around. */
export const paintedBatch = paintedMaterial();
/** For shapes that bend with a skeleton. */
export const paintedSkin = paintedMaterial();
