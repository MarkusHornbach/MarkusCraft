// The host's look back in time for a guest's hit (Phase 9C2 AC9.1).
import { describe, expect, it } from 'vitest';
import { HIT_REWIND_MS, HIT_REWIND_SLACK } from '../game/config';
import { flatSim } from '../testing/creatureWorlds';
import { type Creature, CreatureState, type PlayerPoint } from '../creatures/brain';
import { CREATURE_TICK_MS } from '../creatures/CreatureSim';
import { SpeciesId } from '../creatures/species';
import { HIT_REACH } from './attack';
import { HIT_REWIND_TICKS, PositionHistory } from './history';

const G = 40;

/** A sim with one Tufthop near (0, 0), its history, and a player far enough not to scare it. */
function setup() {
  const s = flatSim(G, 4, 1);
  s.sim.spawnCamp(SpeciesId.TUFTHOP, 0, 0, 1);
  const far: PlayerPoint[] = [{ x: 40, y: G, z: 0.5 }];
  const history = new PositionHistory(s.sim);
  const tick = (n: number, move?: (c: Creature) => void) => {
    for (let i = 0; i < n; i++) {
      s.sim.tick(far, s.view);
      if (move && s.sim.count > 0) move(s.sim.creatures[0]);
      history.record();
    }
  };
  tick(2);
  expect(s.sim.count).toBe(1);
  return { ...s, history, tick, c: s.sim.creatures[0] };
}

/** Holds the creature in place at x (idle), as if it had walked there. */
function holdAt(x: number) {
  return (c: Creature) => {
    c.x = c.px = x + 0.5;
    c.z = c.pz = 0.5;
    c.y = c.py = G;
    c.vx = c.vy = c.vz = 0;
    c.onGround = true;
    c.state = CreatureState.IDLE;
    c.timer = 100;
  };
}

describe('PositionHistory (Phase 9C2 AC9.1)', () => {
  it('Phase 9C2 AC9.1: accepts a hit against a position up to HIT_REWIND_MS old and refuses one older', () => {
    const { tick, history, c } = setup();
    expect(HIT_REWIND_TICKS * CREATURE_TICK_MS).toBe(HIT_REWIND_MS);
    // The eye stands where the creature was; then the creature moves 20 blocks away.
    tick(3, holdAt(0));
    const eye = { x: 0.5 - 0.3 - HIT_REACH - HIT_REWIND_SLACK + 0.05, y: G + 0.3, z: 0.5 };
    expect(history.within(c.id, eye, HIT_REACH)).toBe(true);
    // The position at x 0 is now exactly HIT_REWIND_TICKS ticks old: still accepted.
    tick(HIT_REWIND_TICKS, holdAt(20));
    expect(history.within(c.id, eye, HIT_REACH)).toBe(true);
    // One tick older: refused.
    tick(1, holdAt(20));
    expect(history.within(c.id, eye, HIT_REACH)).toBe(false);
    // The current position always counts.
    const near = { x: 20.5 - 0.3 - HIT_REACH, y: G + 0.3, z: 0.5 };
    expect(history.within(c.id, near, HIT_REACH)).toBe(true);
  });

  it('Phase 9C2 AC9.1: the slack is the only extra reach; an unknown creature is never within', () => {
    const { tick, history, c } = setup();
    tick(3, holdAt(0));
    tick(2, holdAt(20));
    const edge = 0.5 - 0.3 - HIT_REACH - HIT_REWIND_SLACK;
    expect(history.within(c.id, { x: edge + 0.01, y: G + 0.3, z: 0.5 }, HIT_REACH)).toBe(true);
    expect(history.within(c.id, { x: edge - 0.01, y: G + 0.3, z: 0.5 }, HIT_REACH)).toBe(false);
    expect(history.within(c.id + 1, { x: 0.5, y: G + 0.3, z: 0.5 }, HIT_REACH)).toBe(false);
    // The reader passes the creature through and checks by the history.
    const reader = history.reader();
    expect(reader.get(c.id)?.species).toBe(SpeciesId.TUFTHOP);
    expect(reader.within?.(c.id, { x: edge + 0.01, y: G + 0.3, z: 0.5 }, HIT_REACH)).toBe(true);
  });

  it('Phase 9C2 AC9.1: positions of an earlier life do not count after a respawn', () => {
    const { sim, tick, history, c } = setup();
    tick(3, holdAt(0));
    const id = c.id;
    sim.remove(id, 'killed');
    expect(sim.get(id)).toBeNull();
    expect(history.within(id, { x: 0.5, y: G + 0.3, z: 0.5 }, HIT_REACH)).toBe(false);
  });

  it('Phase 9C2 AC9.1: the history allocates nothing per tick', () => {
    const { tick, history, c } = setup();
    tick(HIT_REWIND_TICKS + 1, holdAt(0));
    const eye = { x: 30, y: G, z: 0.5 };
    // Warm up until the code is compiled (an interpreted double write allocates), then
    // the best of three rounds: the heap must not grow by what an allocation per call costs.
    const round = () => {
      const before = process.memoryUsage().heapUsed;
      for (let i = 0; i < 50_000; i++) {
        history.record();
        history.within(c.id, eye, HIT_REACH);
      }
      return process.memoryUsage().heapUsed - before;
    };
    round();
    const grown = Math.min(round(), round(), round());
    // 50 000 rounds with even one small object each would be over 1.5 MB.
    expect(grown).toBeLessThan(200_000);
  });
});
