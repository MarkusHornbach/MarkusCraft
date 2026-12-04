// The drawn pose of a Snarlstump: wind-up, slam, rest (Phase 9D1 6.3).
import { describe, expect, it } from 'vitest';
import { SNARL_POSE_RAISE_MS, SNARL_POSE_REST_MS, SNARL_POSE_SLAM_MS } from '../game/config';
import { Creature, CreatureState } from '../creatures/brain';
import { SPECIES, SpeciesId } from '../creatures/species';
import { type Pose, poseOf } from './pose';

function creature(species: number): Creature {
  const c = new Creature();
  const def = SPECIES.find((s) => s.id === species);
  if (!def) throw new Error('no species');
  c.species = def;
  return c;
}

describe('poseOf', () => {
  it('raises the arms over the wind-up start, swings at the slam, then rests', () => {
    const c = creature(SpeciesId.SNARLSTUMP);
    const out: Pose = { windup: 0, slam: 0 };
    c.state = CreatureState.WINDUP;
    c.windupStartMs = 1000;
    expect(poseOf(c, 1000, out)).toEqual({ windup: 0, slam: 0 });
    expect(poseOf(c, 1000 + SNARL_POSE_RAISE_MS / 2, out).windup).toBeCloseTo(0.5);
    expect(poseOf(c, 1700, out)).toEqual({ windup: 1, slam: 0 });
    c.state = CreatureState.RECOVER;
    c.windupStartMs = -1;
    c.slamMs = 1800;
    expect(poseOf(c, 1790, out)).toEqual({ windup: 1, slam: 0 });
    const mid = poseOf(c, 1800 + SNARL_POSE_SLAM_MS / 2, out);
    expect(mid.windup).toBeCloseTo(0.5);
    expect(mid.slam).toBeCloseTo(0.5);
    expect(poseOf(c, 1800 + SNARL_POSE_SLAM_MS, out)).toEqual({ windup: 0, slam: 1 });
    expect(poseOf(c, 1800 + SNARL_POSE_SLAM_MS + SNARL_POSE_REST_MS, out)).toEqual({
      windup: 0,
      slam: 0,
    });
    // Dying and animals: the plain gait.
    c.state = CreatureState.DYING;
    expect(poseOf(c, 1850, out)).toEqual({ windup: 0, slam: 0 });
    const hop = creature(SpeciesId.TUFTHOP);
    hop.slamMs = 1800;
    expect(poseOf(hop, 1850, out)).toEqual({ windup: 0, slam: 0 });
  });
});
