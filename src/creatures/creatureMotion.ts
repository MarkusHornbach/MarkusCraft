// Gait of a drawn creature: distance moved and time → gait phase and amplitude (no allocation).
import {
  CREATURE_GAIT_SMOOTH_MS,
  CREATURE_HOP_STRIDE,
  CREATURE_SNAP_DISTANCE,
  CREATURE_STAND_SPEED,
  CREATURE_WALK_STRIDE,
} from '../game/config';
import type { Gait } from './species';

/** The gait of one creature as drawn; kept by the renderer per creature. */
export interface CreatureMotion {
  /** Radians; one cycle per stride. */
  phase: number;
  /** 0 (standing) … 1 (moving). */
  amp: number;
  lastX: number;
  lastZ: number;
  started: boolean;
}

export function createMotion(): CreatureMotion {
  return { phase: 0, amp: 0, lastX: 0, lastZ: 0, started: false };
}

/**
 * Advances the gait to the drawn position (x, z) after `frameMs`. A move of more than
 * `CREATURE_SNAP_DISTANCE` in one frame (a teleport, a respawn) starts the gait again.
 */
export function advanceMotion(
  m: CreatureMotion,
  x: number,
  z: number,
  gait: Gait,
  frameMs: number,
): void {
  const dx = x - m.lastX;
  const dz = z - m.lastZ;
  const d = Math.sqrt(dx * dx + dz * dz);
  m.lastX = x;
  m.lastZ = z;
  if (!m.started || d > CREATURE_SNAP_DISTANCE) {
    m.started = true;
    m.phase = 0;
    m.amp = 0;
    return;
  }
  const stride = gait === 'hop' ? CREATURE_HOP_STRIDE : CREATURE_WALK_STRIDE;
  m.phase = (m.phase + (d / stride) * Math.PI * 2) % (Math.PI * 2);
  const speed = frameMs > 0 ? (d * 1000) / frameMs : 0;
  const target = speed > CREATURE_STAND_SPEED ? 1 : 0;
  const k = frameMs <= 0 ? 0 : 1 - Math.exp(-frameMs / CREATURE_GAIT_SMOOTH_MS);
  m.amp += (target - m.amp) * k;
}
