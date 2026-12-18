// Held lights on screen (Polish 4a): up to HELD_LIGHTS_MAX lights as shader uniforms, shared by
// the chunk, creature and figure materials. Render only: nothing here reaches the world.
import * as THREE from 'three';
import { HELD_LIGHTS_MAX, LIGHT_GAMMA, LIGHT_MAX, TORCH_TINT } from '../game/config';

/** One held light: where it is (world coordinates) and its level, 1–15. */
export interface HeldLight {
  x: number;
  y: number;
  z: number;
  level: number;
}

export interface HeldUniforms {
  [name: string]: THREE.IUniform;
  uHeld: THREE.IUniform<THREE.Vector4[]>;
  uHeldCount: THREE.IUniform<number>;
}

export function createHeldUniforms(): HeldUniforms {
  return {
    uHeld: { value: Array.from({ length: HELD_LIGHTS_MAX }, () => new THREE.Vector4()) },
    uHeldCount: { value: 0 },
  };
}

/** Sets the lights (at most `HELD_LIGHTS_MAX`; the rest are ignored). */
export function setHeldLights(uniforms: HeldUniforms, lights: readonly HeldLight[]): void {
  const count = Math.min(lights.length, HELD_LIGHTS_MAX);
  for (let i = 0; i < count; i++) {
    const l = lights[i];
    uniforms.uHeld.value[i].set(l.x, l.y, l.z, l.level);
  }
  uniforms.uHeldCount.value = count;
}

/**
 * GLSL for a fragment shader: `heldLight(world)` is the linear light factor of the held
 * lights at a fragment, to be combined as `max(vLight, heldLight(world))` (the curve is
 * monotone, so this equals taking the brighter light before it). The level falls by one per
 * block of distance, as a placed torch's does; a surface counts only when it turns towards
 * the light. The normal comes from the screen derivatives of the position (flat faces).
 */
export const HELD_LIGHT_GLSL = /* glsl */ `
  uniform vec4 uHeld[${HELD_LIGHTS_MAX}];
  uniform int uHeldCount;
  vec3 heldLight(vec3 world) {
    vec3 n = normalize(cross(dFdx(world), dFdy(world)));
    float best = 0.0;
    for (int i = 0; i < ${HELD_LIGHTS_MAX}; i++) {
      if (i >= uHeldCount) break;
      vec3 d = uHeld[i].xyz - world;
      float reach = max(0.0, uHeld[i].w - length(d));
      best = max(best, dot(n, d) > 0.0 ? reach : 0.0);
    }
    vec3 tint = vec3(${TORCH_TINT.map((v) => v.toFixed(4)).join(', ')});
    return pow(pow(best / ${LIGHT_MAX.toFixed(1)}, ${LIGHT_GAMMA.toFixed(4)}) * tint, vec3(2.2));
  }
`;
