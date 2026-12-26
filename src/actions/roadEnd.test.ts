// Story 3 A3: the end of the fire road: each bowl is an ordinary fire again, and the first use of one says so, once in a world.
import { describe, expect, it } from 'vitest';
import { ROAD_ENDED_FLAG } from '../story/flags';
import { ROAD_ENDED, tellOf } from '../story/tells';
import { KIT_ROAD } from '../story/testStories';
import { roadCell, roadRig } from '../testing/roadSite';
import { Block } from '../world/blocks';
import type { Action } from './actions';

const ENDED = ['larder.full', 'road.far', 'road.yard', 'road-end.pulled'];
const [x, y, z] = roadCell('yard.fire');
const use: Action = { kind: 'rest', x, y, z };

function atBowl(flags: readonly string[], items?: Parameters<typeof roadRig>[0]) {
  const rig = roadRig({ flags, ...items });
  rig.goTo('yard.fire', 2);
  return rig;
}

describe('the end of the fire road', () => {
  it('is said at the first use of a bowl after it, once in a world, in both languages', () => {
    const rig = atBowl(ENDED);
    expect(rig.submit({ kind: 'travel', x, y, z, to: 'far' })).toEqual({
      ok: false,
      reason: 'noRoad',
    });
    expect(rig.told).toEqual([]);
    expect(rig.submit(use).ok).toBe(true);
    expect(rig.told).toEqual([ROAD_ENDED]);
    const tell = tellOf(ROAD_ENDED);
    expect(tell.place).toBe('notice');
    expect(tell.text(KIT_ROAD.rules, KIT_ROAD.locks, KIT_ROAD.fireRoad)).toEqual(
      KIT_ROAD.fireRoad?.ended?.say,
    );
    expect(tell.text(KIT_ROAD.rules)).toBeUndefined();
    // It binds like any fire, and says no more, nor in a world loaded again.
    expect(rig.session.record.respawn).toEqual([x, y, z]);
    rig.submit(use);
    expect(rig.told).toEqual([ROAD_ENDED]);
    expect(rig.has(ROAD_ENDED_FLAG)).toBe(true);
    const later = atBowl([...ENDED, ROAD_ENDED_FLAG]);
    later.submit(use);
    expect(later.told).toEqual([]);
  });

  it('is said too by a use that only binds', () => {
    const rig = atBowl(ENDED);
    rig.submit({ ...use, bind: true });
    expect(rig.told).toEqual([ROAD_ENDED]);
  });

  it.each([
    ['while the road leads on', ['larder.full', 'road.far']],
    ['where it never did', ['road.yard', 'road-end.pulled']],
    ['before it opens', []],
  ])('is not said %s', (_, flags) => {
    const rig = atBowl(flags);
    expect(rig.submit(use).ok).toBe(true);
    expect(rig.told).toEqual([]);
    expect(rig.has(ROAD_ENDED_FLAG)).toBe(false);
  });

  it("is not said by one's own campfire", () => {
    const rig = atBowl(ENDED, { items: [{ item: Block.CAMPFIRE, count: 1 }] });
    const own = { x: x + 1, y, z: z + 1 };
    expect(rig.submit({ kind: 'place', ...own, slot: 0 }).ok).toBe(true);
    expect(rig.submit({ kind: 'rest', ...own }).ok).toBe(true);
    expect(rig.told).toEqual([]);
  });

  it('comes with the lever', () => {
    const rig = roadRig({ flags: ['larder.full', 'road.far', 'hall.open'] });
    rig.goTo('yard.lever', -2);
    rig.pose.y--;
    const [lx, ly, lz] = roadCell('yard.lever');
    expect(rig.session.fireRoad()?.state).toBe('open');
    expect(rig.submit({ kind: 'pull', x: lx, y: ly, z: lz }).ok).toBe(true);
    rig.steps(2);
    expect(rig.session.fireRoad()?.state).toBe('ended');
  });
});
