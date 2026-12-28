// Story 3, second half, B5a: who is awake in the Quiet Hall: both rows of the half one enters, whichever way one came (AC5a.2).
import { describe, expect, it } from 'vitest';
import { NO_TARGET, type PlayerPoint } from '../../../creatures/brain';
import { CampPlanner, DARK_CAMP_BASE, campPlanner } from '../../../creatures/camps';
import { CREATURE_TICK_MS, CreatureSim } from '../../../creatures/CreatureSim';
import { HOSTILE_CAP, SLEEP_DARK_STEPS } from '../../../game/config';
import { COURT_FLAGS } from '../../../testing/courtRun';
import { builtHall } from '../../../testing/hallSite';
import { type Cell, shoreRig } from '../../../testing/landSite';
import { Block } from '../../../world/blocks';
import { inBox } from '../../areas';
import { campBeatenFlag } from '../../flags';
import { darkAreasOf } from '../../dark';
import { GATE_COURT } from './court';
import { HALL_IN } from './hall';
import { HALF2 } from './values';
import { GATE_OPEN } from './voicesTor';

const s = builtHall();
const { story, world, view } = s;
const from = (name: string): Cell => s.marker(name).from;
const middleOf = (name: string): Cell => {
  const { from: a, to: b } = s.marker(name);
  return [Math.floor((a[0] + b[0]) / 2), a[1], Math.floor((a[2] + b[2]) / 2)];
};
const ROWS = ['hall-1-middle', 'hall-1-aisle', 'hall-2-middle', 'hall-2-aisle', 'hall-door'];
const { hallRow: SIX, hallDoor: FOUR } = HALF2.packs;

const NIGHT = 0.75;
const DAY = 0.25;
/** A player alone behind the open gate, with all creatures of the land; `go` stands somewhere for a while. By day the shaft lights the last stretch. */
function behindGate(time = NIGHT) {
  const rig = shoreRig({
    ...{ world, story },
    flags: [...COURT_FLAGS, campBeatenFlag(GATE_COURT), GATE_OPEN],
  });
  const natural = campPlanner(story.seed, world.gen);
  const sim = new CreatureSim(new CampPlanner(natural.terrain, natural.spawn));
  sim.setTime(time);
  let most = 0;
  const awake = (): number[] => {
    const all = sim.creatures.slice(0, sim.count);
    return ROWS.map((id) => {
      const index = DARK_CAMP_BASE + (story.dark ?? []).findIndex((d) => d.id === id);
      return all.filter((c) => c.campId === index).length;
    });
  };
  const go = ([x, y, z]: Cell, seconds: number): number[] => {
    Object.assign(rig.pose, { x: x + 0.5, y, z: z + 0.5 });
    const p: PlayerPoint = { ...rig.pose, id: 0, target: true };
    for (let ms = 0; ms < seconds * 1000; ms += CREATURE_TICK_MS) {
      rig.at(time);
      const { session } = rig;
      sim.setDarkAreas(darkAreasOf(story, session.conditionContext()));
      sim.tick([p], view);
      const hostile = sim.creatures.slice(0, sim.count).filter((c) => c.species.hostile);
      most = Math.max(most, hostile.length);
    }
    return awake();
  };
  return { rig, sim, go, most: () => most };
}

describe('both rows of the half one enters are full (AC5a.2)', () => {
  const FIRST = [SIX, SIX, 0, 0, FOUR];
  const SECOND = [0, 0, SIX, SIX, FOUR];
  const REST = from('hall-rest.stair-door');

  it('from the gate’s stair on the first half, within three seconds', () => {
    const { rig, go, most } = behindGate();
    expect(go(from('fire-room.top'), 3)).toEqual(FIRST);
    expect([rig.has(HALL_IN[1]), rig.has(HALL_IN[2])]).toEqual([true, false]);
    expect(go(middleOf('fire-room.room'), 5)).toEqual(FIRST);
    expect(most()).toBeLessThanOrEqual(HOSTILE_CAP);
  });

  it('nobody comes to the bowl, and by night one may sleep there', () => {
    const { sim, go } = behindGate();
    const [x, y, z] = from('fire-room.fire');
    expect(go([x, y, z + 2], 20)).toEqual(FIRST);
    for (const c of sim.creatures.slice(0, sim.count)) {
      expect(c.targetId).toBe(NO_TARGET);
      expect(inBox(s.marker('fire-room.inside'), Math.floor(c.x), c.y, Math.floor(c.z))).toBe(
        false,
      );
    }
    expect(sim.darkPlaceNear(x, y, z, SLEEP_DARK_STEPS)).toBe(false);
  });

  it.each([
    ['by the middle row', middleOf('hall-1.middle'), middleOf('hall-rest.way-1-middle')],
    ['by the aisle', middleOf('hall-1.aisle'), middleOf('hall-rest.way-1-aisle')],
    ['by the side stair', middleOf('hall-1.run'), [REST[0], REST[1], REST[2] - 1] as const],
  ])('%s into the rest room: the second within three; back again: the first', (_, way, rest) => {
    const { rig, go, most } = behindGate();
    go(middleOf('fire-room.room'), 3);
    go(way, 3);
    expect(go(rest, 3)).toEqual(SECOND);
    expect([rig.has(HALL_IN[1]), rig.has(HALL_IN[2])]).toEqual([false, true]);
    expect(go(middleOf('hall-1.middle'), 3)).toEqual(FIRST);
    expect(most()).toBeLessThanOrEqual(HOSTILE_CAP);
  });

  it('by day the last stretch is empty until its shaft is shut, then full within three seconds', () => {
    const { rig, go } = behindGate(DAY);
    const CUP = from('hall-2.end');
    expect(go(CUP, 3)).toEqual([0, 0, SIX, SIX, 0]);
    const slide = s.marker('hall-2.slide');
    const [x, y, z] = from('hall-2.eye-lever');
    try {
      expect(rig.submit({ kind: 'pull', x, y, z })).toBe('ok');
      expect(go(CUP, 3)).toEqual(SECOND);
      expect(world.getBlock(...slide.from)).toBe(Block.WARDSTONE_BRICKS);
    } finally {
      world.setBlock(x, y, z, Block.LEVER_DOWN);
      go(CUP, 1);
    }
    expect(world.getBlock(...slide.from)).toBe(Block.AIR);
    expect(world.verifyLight()).toBe(0);
  });

  it('nobody but those before the door for who stands in the side stair or before the gate', () => {
    const { go } = behindGate();
    go(middleOf('fire-room.room'), 3);
    expect(go(middleOf('hall-1.run'), 5)).toEqual([0, 0, 0, 0, FOUR]);
    expect(go([264, 49, -31], 5)).toEqual([0, 0, 0, 0, expect.any(Number)]);
  });
});
