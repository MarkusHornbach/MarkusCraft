// Creatures on screen (Phase 9A1): one InstancedMesh per species, limbs turned in the vertex
// shader, lit like the chunks by the light of each creature's feet cell. One draw call per
// species with creatures, none without.
import * as THREE from 'three';
import {
  CREATURE_DRAW_DISTANCE,
  FACE_SHADE_BOTTOM,
  FACE_SHADE_EAST_WEST,
  FACE_SHADE_NORTH_SOUTH,
  FACE_SHADE_TOP,
  LIGHT_GAMMA,
  LIGHT_MAX,
  TORCH_TINT,
} from '../game/config';
import {
  BOX_FACES,
  type BoxFace,
  CREATURE_ATLAS_H,
  CREATURE_ATLAS_W,
  CREATURE_MODELS,
  CREATURE_TEXELS_PER_BLOCK,
  type CreatureModel,
  Role,
  boxFaceCorners,
  boxFaceRect,
  tierAtlasRows,
} from '../creatures/creatureModel';
import { type CreatureMotion, advanceMotion, createMotion } from '../creatures/creatureMotion';
import { type Gait, SpeciesId, speciesById } from '../creatures/species';
import { toTier } from '../enemies/tiers';
import { fightStats } from '../guards/stats';
import { HELD_LIGHT_GLSL } from './heldLight';
import type { ChunkUniforms } from './materials';
import { paintCreatureAtlas } from './textures/creatureTexture';

const FACE_SHADES: Record<BoxFace, number> = {
  front: FACE_SHADE_NORTH_SOUTH,
  back: FACE_SHADE_NORTH_SOUTH,
  left: FACE_SHADE_EAST_WEST,
  right: FACE_SHADE_EAST_WEST,
  top: FACE_SHADE_TOP,
  bottom: FACE_SHADE_BOTTOM,
};

/** One creature as the screen draws it, at its interpolated pose. */
export interface CreatureDraw {
  id: number;
  species: number;
  gait: Gait;
  x: number;
  y: number;
  z: number;
  yaw: number;
  headYaw: number;
  /** Light levels (0–15) of the feet cell; null where nothing is lit (open sky). */
  sky: number | null;
  block: number;
  /** Hit just now: drawn with the red tint (Phase 9 part C). */
  hurt: boolean;
  /** How far it has fallen over while dying, 0..1. */
  fall: number;
  /** Phase 9 part D: the tier (its atlas rows and size; animals 1). */
  tier: number;
  /** Wind-up and slam weights of a hostile creature, 0..1 (`poseOf`); 0 for animals. */
  windup: number;
  slam: number;
  /** Phase 9 part E1: the lunge's telegraph, dash and dazed weights (`lungePoseOf`). */
  telegraph: number;
  dash: number;
  dazed: number;
}

/** The geometry of one species: its boxes, each vertex with its role, pivot, shade and uv. */
function createGeometry(model: CreatureModel): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const shades: number[] = [];
  const roles: number[] = [];
  const pivots: number[] = [];
  const indices: number[] = [];
  const s = 1 / CREATURE_TEXELS_PER_BLOCK;
  for (const b of model.boxes) {
    for (const face of BOX_FACES) {
      const r = boxFaceRect(b, face);
      const base = positions.length / 3;
      const tex: [number, number][] = [
        [r.u, r.v],
        [r.u + r.w, r.v],
        [r.u + r.w, r.v + r.h],
        [r.u, r.v + r.h],
      ];
      boxFaceCorners(b, face).forEach((c, k) => {
        positions.push(c[0] * s, c[1] * s, c[2] * s);
        // Row 0 of the atlas is its top: v runs downwards, the texture is not flipped.
        uvs.push(tex[k][0] / CREATURE_ATLAS_W, tex[k][1] / CREATURE_ATLAS_H);
        shades.push(FACE_SHADES[face]);
        roles.push(b.role);
        pivots.push(b.pivot[0] * s, b.pivot[1] * s, b.pivot[2] * s);
      });
      indices.push(base, base + 3, base + 2, base, base + 2, base + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('aShade', new THREE.Float32BufferAttribute(shades, 1));
  geometry.setAttribute('aRole', new THREE.Float32BufferAttribute(roles, 1));
  geometry.setAttribute('aPivot', new THREE.Float32BufferAttribute(pivots, 3));
  geometry.setIndex(indices);
  return geometry;
}

const VERTEX_SHADER = /* glsl */ `
  attribute float aShade;
  attribute float aRole;
  attribute vec3 aPivot;
  attribute vec2 aGait;
  attribute float aHeadYaw;
  attribute vec2 aLevel;
  attribute vec2 aFx;
  attribute vec3 aPose;
  attribute vec3 aLunge;
  uniform float uDaylight;
  uniform float uMinLight;
  uniform vec3 uHeadPivot;
  uniform float uHop;
  uniform vec3 uHip;
  varying vec2 vUv;
  varying float vShade;
  varying vec3 vLight;
  varying float vFogDepth;
  varying float vHurt;
  varying float vFall;
  varying vec3 vLunge;
  varying vec3 vWorld;
  mat3 rotZ(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0);
  }
  mat3 rotX(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c);
  }
  mat3 rotY(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
  }
  void main() {
    vec3 p = position;
    float wave = sin(aGait.x) * aGait.y;
    float lift = abs(wave);
    // Roles: 0 body, 1 head, 2–5 legs (FL, FR, BL, BR), 6 ear, 7 antler, 8 tail, 9 neck.
    if (aRole > 1.5 && aRole < 5.5) {
      float a;
      if (uHop > 0.5) {
        // Hop: hind legs kick back, front paws reach forward.
        a = aRole < 3.5 ? 0.6 * lift : -0.9 * lift;
      } else {
        bool first = aRole < 2.5 || aRole > 4.5;
        a = (first ? 0.55 : -0.55) * wave;
      }
      p = aPivot + rotX(a) * (p - aPivot);
    } else if (aRole > 5.5 && aRole < 6.5) {
      // Ears trail backwards while hopping and flick a little.
      p = aPivot + rotX(-0.5 * aGait.y - 0.3 * lift) * (p - aPivot);
    } else if (aRole > 7.5 && aRole < 8.5) {
      p = aPivot + rotX(0.3 * wave) * (p - aPivot);
    } else if (aRole > 9.5 && aRole < 11.5) {
      // Root-arms (Phase 9 part D): swing against the legs while walking, rise over the
      // crown in the wind-up (aPose.y) and swing forward and down in the slam (aPose.z).
      float swing = (aRole < 10.5 ? -0.35 : 0.35) * wave;
      // The lunge (Phase 9 part E1): the arms swing back in the telegraph's crouch and
      // further in the dash; dazed they hang.
      float back = 0.9 * aLunge.x + 1.2 * aLunge.y;
      p = aPivot + rotX(swing * (1.0 - aPose.y) - 2.7 * aPose.y - 1.3 * aPose.z + back) * (p - aPivot);
    }
    bool headPart = (aRole > 0.5 && aRole < 1.5) || (aRole > 5.5 && aRole < 7.5);
    if (headPart) {
      float bob = uHop > 0.5 ? 0.0 : 0.08 * sin(2.0 * aGait.x) * aGait.y;
      // Dazed, the head droops.
      p = uHeadPivot + rotY(aHeadYaw) * (rotX(bob + 0.35 * aLunge.z) * (p - uHeadPivot));
    }
    // The upper body leans back in the wind-up and forward in the slam, about the hips.
    bool legPart = aRole > 1.5 && aRole < 5.5;
    // The lunge: the trunk forward in the crouch, low and further forward in the dash,
    // slumped while dazed; it sinks a little onto the legs.
    float lean = -0.44 * aPose.y + 0.35 * aPose.z + 0.35 * aLunge.x + 0.6 * aLunge.y + 0.3 * aLunge.z;
    if (!legPart) {
      p = uHip + rotX(lean) * (p - uHip);
      p.y -= 0.12 * aLunge.x + 0.16 * aLunge.y + 0.08 * aLunge.z;
    }
    if (uHop > 0.5) {
      // The whole body tips forward at take-off and back at landing.
      vec3 c = vec3(0.0, 0.25, 0.0);
      p = c + rotX(0.18 * cos(aGait.x) * aGait.y) * (p - c);
    }
    // Dying: a roll about the walking axis, about the feet (Phase 9 part C).
    p = rotZ(1.5708 * aFx.y) * p;
    vHurt = aFx.x;
    vFall = aFx.y;
    vLunge = aLunge;
    // The tier's faces lie the species' tier rows lower in the atlas.
    vUv = vec2(uv.x, uv.y + aPose.x);
    vShade = aShade;
    // The chunks' light rule (materials.ts), from the feet cell's levels.
    float sky = pow(aLevel.x, LIGHT_GAMMA) * uDaylight;
    vec3 lit = max(vec3(sky), pow(aLevel.y, LIGHT_GAMMA) * TORCH_TINT);
    vLight = pow(max(lit, vec3(uMinLight)), vec3(2.2));
    vWorld = (modelMatrix * instanceMatrix * vec4(p, 1.0)).xyz;
    vec4 viewPosition = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
    vFogDepth = length(viewPosition.xyz);
    gl_Position = projectionMatrix * viewPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  uniform float uSeam;
  uniform float uEyes;
  varying vec2 vUv;
  varying float vShade;
  varying vec3 vLight;
  varying float vFogDepth;
  varying float vHurt;
  varying float vFall;
  varying vec3 vLunge;
  varying vec3 vWorld;
  ${HELD_LIGHT_GLSL}
  void main() {
    vec3 light = vLight;
    if (uHeldCount > 0) light = max(light, heldLight(vWorld));
    vec4 texel = texture2D(uMap, vUv);
    vec3 color = texel.rgb * (pow(vShade, 2.2) * light);
    // The Cragkeeper's seam (amber or red: much more red than blue) flares in the telegraph
    // and dims while dazed. It lights nothing around it.
    float seam = uSeam * step(0.45, texel.r - texel.b);
    color *= 1.0 + seam * (2.5 * vLunge.x + 1.5 * vLunge.y - 0.6 * vLunge.z);
    // The Murkling's eyes (its only light texels) shine in the dark and go out as it falls.
    float eye = uEyes * step(0.3, texel.r) * (1.0 - vFall);
    color = max(color, texel.rgb * (0.85 * eye));
    // The hurt flash: towards red, keeping some of the texture.
    color = mix(color, vec3(0.75, 0.04, 0.02) * max(light.r, 0.3), 0.55 * vHurt);
    float fog = clamp((vFogDepth - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
    gl_FragColor = vec4(mix(color, uFogColor, fog), 1.0);
    #include <colorspace_fragment>
  }
`;

/** The point the upper body leans about: the body's pivot (texels), else the feet. */
function hipOf(model: CreatureModel): THREE.Vector3 {
  const body = model.boxes.find((b) => b.role === Role.BODY);
  return body ? new THREE.Vector3(...body.pivot) : new THREE.Vector3();
}

function createAtlasTexture(): THREE.DataTexture {
  const atlas = paintCreatureAtlas();
  const texture = new THREE.DataTexture(
    new Uint8Array(atlas.pixels),
    atlas.width,
    atlas.height,
    THREE.RGBAFormat,
  );
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

interface SpeciesMesh {
  species: number;
  mesh: THREE.InstancedMesh;
  gait: Float32Array;
  head: Float32Array;
  level: Float32Array;
  fx: Float32Array;
  fxAttr: THREE.InstancedBufferAttribute;
  pose: Float32Array;
  poseAttr: THREE.InstancedBufferAttribute;
  lunge: Float32Array;
  lungeAttr: THREE.InstancedBufferAttribute;
  gaitAttr: THREE.InstancedBufferAttribute;
  headAttr: THREE.InstancedBufferAttribute;
  levelAttr: THREE.InstancedBufferAttribute;
}

/** Every creature of the world on screen: at most one draw call per species. */
export class Creatures {
  private readonly meshes: SpeciesMesh[] = [];
  private readonly texture: THREE.DataTexture;
  private readonly matrix = new THREE.Matrix4();
  private readonly scale = new THREE.Vector3();
  /** The gait of each drawn creature, by id (made when it first shows). */
  private readonly motions = new Map<number, CreatureMotion>();
  private readonly seen = new Set<number>();
  /** Creatures drawn in the last update. */
  drawn = 0;
  /** Draw calls of the last draw: one per species with creatures in it (the bench's cap). */
  drawCalls = 0;

  constructor(scene: THREE.Scene, uniforms: ChunkUniforms, capacity: number) {
    this.texture = createAtlasTexture();
    for (const model of CREATURE_MODELS) {
      const s = 1 / CREATURE_TEXELS_PER_BLOCK;
      const material = new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: this.texture },
          uDaylight: uniforms.uDaylight,
          uMinLight: uniforms.uMinLight,
          uFogColor: uniforms.uFogColor,
          uFogNear: uniforms.uFogNear,
          uFogFar: uniforms.uFogFar,
          uHeld: uniforms.uHeld,
          uHeldCount: uniforms.uHeldCount,
          uHeadPivot: {
            value: new THREE.Vector3(
              model.headPivot[0] * s,
              model.headPivot[1] * s,
              model.headPivot[2] * s,
            ),
          },
          uHop: { value: speciesById(model.species)?.gait === 'hop' ? 1 : 0 },
          uHip: { value: hipOf(model).multiplyScalar(s) },
          uSeam: { value: model.species === SpeciesId.CRAGKEEPER ? 1 : 0 },
          uEyes: { value: model.species === SpeciesId.MURKLING ? 1 : 0 },
        },
        defines: {
          LIGHT_GAMMA: LIGHT_GAMMA.toFixed(4),
          TORCH_TINT: `vec3(${TORCH_TINT.map((v) => v.toFixed(4)).join(', ')})`,
        },
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
      });
      const geometry = createGeometry(model);
      const gait = new Float32Array(capacity * 2);
      const head = new Float32Array(capacity);
      const level = new Float32Array(capacity * 2);
      const gaitAttr = new THREE.InstancedBufferAttribute(gait, 2);
      const headAttr = new THREE.InstancedBufferAttribute(head, 1);
      const levelAttr = new THREE.InstancedBufferAttribute(level, 2);
      const fx = new Float32Array(capacity * 2);
      const fxAttr = new THREE.InstancedBufferAttribute(fx, 2);
      const pose = new Float32Array(capacity * 3);
      const poseAttr = new THREE.InstancedBufferAttribute(pose, 3);
      const lunge = new Float32Array(capacity * 3);
      const lungeAttr = new THREE.InstancedBufferAttribute(lunge, 3);
      for (const a of [gaitAttr, headAttr, levelAttr, fxAttr, poseAttr, lungeAttr]) {
        a.setUsage(THREE.DynamicDrawUsage);
      }
      geometry.setAttribute('aGait', gaitAttr);
      geometry.setAttribute('aHeadYaw', headAttr);
      geometry.setAttribute('aLevel', levelAttr);
      geometry.setAttribute('aFx', fxAttr);
      geometry.setAttribute('aPose', poseAttr);
      geometry.setAttribute('aLunge', lungeAttr);
      const mesh = new THREE.InstancedMesh(geometry, material, capacity);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.visible = false;
      scene.add(mesh);
      this.meshes.push({
        species: model.species,
        mesh,
        gait,
        head,
        level,
        fx,
        fxAttr,
        pose,
        poseAttr,
        lunge,
        lungeAttr,
        gaitAttr,
        headAttr,
        levelAttr,
      });
    }
  }

  /**
   * Writes the creatures of this frame into the instance buffers. Creatures beyond
   * `CREATURE_DRAW_DISTANCE` from the camera are left out; a species without creatures
   * is hidden (no draw call).
   */
  update(
    creatures: readonly CreatureDraw[],
    camera: { x: number; z: number },
    frameMs: number,
  ): void {
    for (const m of this.meshes) m.mesh.count = 0;
    this.seen.clear();
    let drawn = 0;
    for (const c of creatures) {
      const m = this.meshes.find((s) => s.species === c.species);
      if (!m) continue;
      this.seen.add(c.id);
      let motion = this.motions.get(c.id);
      if (!motion) {
        motion = createMotion();
        this.motions.set(c.id, motion);
      }
      advanceMotion(motion, c.x, c.z, c.gait, frameMs);
      const dx = c.x - camera.x;
      const dz = c.z - camera.z;
      if (dx * dx + dz * dz > CREATURE_DRAW_DISTANCE * CREATURE_DRAW_DISTANCE) continue;
      const i = m.mesh.count;
      if (i >= m.mesh.instanceMatrix.count) continue;
      const scale = fightStats(c.species, toTier(c.tier)).scale;
      this.matrix
        .makeRotationY(c.yaw)
        .scale(this.scale.set(scale, scale, scale))
        .setPosition(c.x, c.y, c.z);
      m.mesh.setMatrixAt(i, this.matrix);
      m.gait[i * 2] = motion.phase;
      m.gait[i * 2 + 1] = motion.amp;
      m.head[i] = c.headYaw;
      m.level[i * 2] = (c.sky ?? LIGHT_MAX) / LIGHT_MAX;
      m.level[i * 2 + 1] = c.block / LIGHT_MAX;
      m.fx[i * 2] = c.hurt ? 1 : 0;
      m.fx[i * 2 + 1] = c.fall;
      m.pose[i * 3] = c.tier === 2 ? tierAtlasRows(c.species) / CREATURE_ATLAS_H : 0;
      m.pose[i * 3 + 1] = c.windup;
      m.pose[i * 3 + 2] = c.slam;
      m.lunge[i * 3] = c.telegraph;
      m.lunge[i * 3 + 1] = c.dash;
      m.lunge[i * 3 + 2] = c.dazed;
      m.mesh.count = i + 1;
      drawn++;
    }
    for (const id of this.motions.keys()) if (!this.seen.has(id)) this.motions.delete(id);
    this.drawCalls = 0;
    for (const m of this.meshes) {
      m.mesh.visible = m.mesh.count > 0;
      if (!m.mesh.visible) continue;
      this.drawCalls++;
      m.mesh.instanceMatrix.needsUpdate = true;
      m.gaitAttr.needsUpdate = true;
      m.headAttr.needsUpdate = true;
      m.levelAttr.needsUpdate = true;
      m.fxAttr.needsUpdate = true;
      m.poseAttr.needsUpdate = true;
      m.lungeAttr.needsUpdate = true;
    }
    this.drawn = drawn;
  }

  /** Hides every creature (no sim, another world). */
  clear(): void {
    for (const m of this.meshes) {
      m.mesh.count = 0;
      m.mesh.visible = false;
    }
    this.motions.clear();
    this.drawn = 0;
    this.drawCalls = 0;
  }
}
