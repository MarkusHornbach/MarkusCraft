// The drawn pose of the lunge: crouch, dash, daze (Phase 9 part E1, 6.3).
import { describe, expect, it } from 'vitest';
import { CRAG_POSE_CROUCH_MS, CRAG_POSE_DAZE_MS } from '../game/config';
import { Creature, CreatureState } from '../creatures/brain';
import { SPECIES, SpeciesId } from '../creatures/species';
import { type LungePose, lungePoseOf } from './lungePose';
import { fightStats } from './stats';

function creature(species: number): Creature {
  const c = new Creature();
  const def = SPECIES.find((s) => s.id === species);
  if (!def) throw new Error('no species');
  c.species = def;
  c.fight = fightStats(species, 1);
  return c;
}

describe('lungePoseOf', () => {
  it('crouches over the telegraph, dashes whole, slumps in the daze', () => {
    const c = creature(SpeciesId.CRAGKEEPER);
    const out: LungePose = { telegraph: 0, dash: 0, dazed: 0 };
    c.state = CreatureState.TELEGRAPH;
    c.telegraphStartMs = 1000;
    expect(lungePoseOf(c, 1000, out)).toEqual({ telegraph: 0, dash: 0, dazed: 0 });
    expect(lungePoseOf(c, 1000 + CRAG_POSE_CROUCH_MS / 2, out).telegraph).toBeCloseTo(0.5);
    expect(lungePoseOf(c, 1900, out)).toEqual({ telegraph: 1, dash: 0, dazed: 0 });
    c.state = CreatureState.LUNGE;
    expect(lungePoseOf(c, 2000, out)).toEqual({ telegraph: 0, dash: 1, dazed: 0 });
    c.state = CreatureState.DAZED;
    c.dashEndMs = 2200;
    expect(lungePoseOf(c, 2200 + CRAG_POSE_DAZE_MS / 2, out).dazed).toBeCloseTo(0.5);
    expect(lungePoseOf(c, 3000, out)).toEqual({ telegraph: 0, dash: 0, dazed: 1 });
    c.state = CreatureState.CHASE;
    expect(lungePoseOf(c, 3000, out)).toEqual({ telegraph: 0, dash: 0, dazed: 0 });
  });

  it('is all 0 for a creature without a lunge', () => {
    const c = creature(SpeciesId.SNARLSTUMP);
    c.state = CreatureState.TELEGRAPH;
    expect(lungePoseOf(c, 5000, { telegraph: 1, dash: 1, dazed: 1 })).toEqual({
      telegraph: 0,
      dash: 0,
      dazed: 0,
    });
  });
});
