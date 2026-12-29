// Story 3, second half, B5b: the Dusk Door as built, played alone: what lights it (AC5b.1), that it does not flicker (AC5b.2), its answers, its task.
import { describe, expect, it } from 'vitest';
import { isDay } from '../../../enemies/safeLight';
import { SIM_HZ } from '../../../game/config';
import { DAY, LAST_CUP_AT, NIGHT, duskDoorRig } from '../../../testing/duskDoorSite';
import { lightHall } from '../../../testing/hallSite';
import { landWorld } from '../../../testing/landSite';
import { Block } from '../../../world/blocks';
import { tellOf } from '../../tells';
import { DUSK_PASSED, EYE_SHUT, doorRow } from './duskDoor';
import { fullStory } from './full';
import { hallWay } from './hall';
import { HALF2, type Half2Values } from './values';
import { DOOR_ANSWERS, DOOR_NOTICES } from './voicesDoor';

const HALF = SIM_HZ / 2;
const withCup = (lastCup: number): Half2Values => ({ ...HALF2, door: { lastCup } });
type Rig = ReturnType<typeof duskDoorRig>;

/** The slide shut and no torch: nothing but the player is missing. */
function darkRig(o: Parameters<typeof duskDoorRig>[0] = {}): Rig {
  const r = duskDoorRig(o);
  expect(r.pull()).toBe('ok');
  r.steps();
  return r;
}

describe('what lights the door (AC5b.1)', () => {
  // [case, time of day, slide shut, a torch in, does it open]
  const cases: [string, number, boolean, string | null, boolean][] = [
    ['a torch in the last cup by night', NIGHT, true, LAST_CUP_AT, false],
    ['a torch in the last cup by day', DAY, true, LAST_CUP_AT, false],
    ['the slide open by day', DAY, false, null, false],
    ['the slide open by night', NIGHT, false, null, true],
    ['the slide shut by day, a torch only in the hand', DAY, true, null, true],
    ['a torch in the cup before the last, middle', DAY, true, 'hall-2.cup-middle-1', true],
    ['a torch in the cup before the last, aisle', DAY, true, 'hall-2.cup-aisle-2', true],
    ['another torch at the head of the stair behind it', DAY, true, 'bar-way.landing', true],
  ];
  it.each(cases)('%s', (_, time, shut, torch, opens) => {
    const r = duskDoorRig({ time });
    if (shut) expect(r.pull()).toBe('ok');
    if (torch) r.put(torch, Block.TORCH);
    expect(r.torches()).toBeGreaterThan(0);
    r.goTo('hall-2.light');
    r.steps(HALF);
    expect(r.open()).toBe(opens);
    // Open, nothing behind it shuts it again.
    r.steps(5 * SIM_HZ);
    expect(r.open()).toBe(opens);
    expect(r.rig.said.filter((s) => s === DOOR_NOTICES.opens.en)).toHaveLength(opens ? 1 : 0);
    expect(r.world.verifyLight()).toBe(0);
  });

  it('by day at every hour the shaft alone keeps it shut; by night it does nothing', () => {
    const r = duskDoorRig({ at: 'hall-2.light', time: DAY });
    let days = 0;
    for (let k = 0; k < 48; k++) {
      r.now.time = k / 48;
      r.steps(2);
      expect(r.open(), `${k / 2} h`).toBe(!isDay(r.now.time));
      if (isDay(r.now.time)) days++;
    }
    expect(days).toBeGreaterThan(20);
    expect(days).toBeLessThan(28);
    // Straight down through both panes: the whole sky.
    expect((r.world.getLight(...r.cell('hall-2.light')) ?? 0) >> 4).toBe(15);
  });

  it.each([9, 10, 11, 12])('with the last cup %i steps before it: the same', (lastCup) => {
    const values = withCup(lastCup);
    const { cells } = hallWay(values, 2, 'middle');
    const [cx, , cz] = cells[cells.length - 1];
    const r = duskDoorRig({ values, time: DAY });
    const [x, , z] = r.cell('hall-2.light');
    expect(cx - (x + 1) + (cz - z)).toBe(lastCup);
    expect(z).toBe(doorRow(values.door) + 1);
    r.goTo('hall-2.light');
    r.steps(HALF);
    expect(r.open()).toBe(false);
    r.pull();
    r.put(LAST_CUP_AT, Block.TORCH);
    r.steps(HALF);
    expect(r.open()).toBe(false);
    r.put(LAST_CUP_AT, Block.AIR);
    r.steps(HALF);
    expect(r.open()).toBe(true);
  });

  it('a door nearer or farther is refused', () => {
    for (const lastCup of [8, 13])
      expect(() => fullStory(withCup(lastCup))).toThrow('no room in the Hall');
  });
});

describe('the door does not flicker (AC5b.2)', () => {
  it('no light of the rooms behind reaches it through the open door', () => {
    const r = darkRig({ at: 'hall-2.light' });
    r.steps(HALF);
    expect(r.open()).toBe(true);
    const { from, to } = r.s.marker('hall-2.light');
    const behind = r.s.marker('hall-2.behind');
    for (const m of [{ from, to }, behind])
      for (let x = m.from[0]; x <= m.to[0]; x++)
        for (let z = m.from[2]; z <= m.to[2]; z++)
          for (let y = m.from[1]; y <= m.to[1]; y++) {
            const light = r.world.getLight(x, y, z) ?? NaN;
            // Behind it, the first dark is as long as the way round the corner.
            if (m !== behind || z > behind.from[2] + 1) expect(light, `${x},${y},${z}`).toBe(0);
          }
    let changes = 0;
    let was = r.open();
    for (let i = 0; i < 10 * SIM_HZ; i++) {
      r.goTo('hall-2.light', 0, (i % 60) / 20);
      r.steps();
      if (r.open() !== was) changes++;
      was = r.open();
    }
    expect(changes).toBe(0);
  });

  it('opens only for somebody near, says so; the torch back shuts it; behind nobody it shuts unheard', () => {
    const r = darkRig();
    r.steps(SIM_HZ);
    expect(r.open()).toBe(false);
    r.goTo('hall-2.stretch');
    r.steps(HALF);
    expect([r.open(), r.rig.said.at(-1)]).toEqual([true, DOOR_NOTICES.opens.en]);
    r.put(LAST_CUP_AT, Block.TORCH);
    r.steps(HALF);
    expect([r.open(), r.rig.said.at(-1)]).toEqual([false, DOOR_NOTICES.shuts.en]);
    r.put(LAST_CUP_AT, Block.AIR);
    r.steps(HALF);
    expect(r.open()).toBe(true);
    const heard = r.rig.said.length;
    r.goTo('hall-2.end', 3);
    r.steps(HALF);
    expect([r.open(), r.rig.said.length]).toEqual([false, heard]);
  });

  it('once somebody has gone through it is open for good, in any light and after a load', () => {
    const r = darkRig({ at: 'hall-2.light' });
    r.steps(HALF);
    r.goTo('hall-2.door', 0, -1);
    r.steps();
    expect(r.rig.has(DUSK_PASSED)).toBe(true);
    r.pull();
    r.put(LAST_CUP_AT, Block.TORCH);
    r.goTo('hall-2.end', 3);
    r.steps(SIM_HZ);
    expect([r.rig.has(EYE_SHUT), r.open()]).toEqual([false, true]);
    r.now.ms += 2000;
    expect(r.pull()).toBe('ok');
    r.steps(SIM_HZ);
    expect([r.rig.has(EYE_SHUT), r.open()]).toEqual([true, true]);
    const world = landWorld(r.world, r.s.story);
    lightHall(world);
    const again = duskDoorRig({ built: r.s, world, flags: [...r.rig.session.flags] });
    again.steps(SIM_HZ);
    expect(again.open()).toBe(true);
    expect(again.world.verifyLight()).toBe(0);
  });
});

describe('what the door says', () => {
  const words = (r: Rig): string[] =>
    r.rig.tells.map((code) => {
      const { text } = tellOf(code as Parameters<typeof tellOf>[0]);
      const said = text(r.s.story.rules, r.s.story.locks);
      return typeof said === 'string' ? said : (said?.en ?? '');
    });

  it('in any light that there still is light, and nothing once it is open', () => {
    const r = duskDoorRig({ at: 'hall-2.light' });
    expect(r.use()).toBe('ok');
    r.pull();
    r.put(LAST_CUP_AT, Block.TORCH);
    r.steps();
    expect(r.use()).toBe('ok');
    expect(words(r)).toEqual([DOOR_ANSWERS.light.en, DOOR_ANSWERS.light.en]);
    r.put(LAST_CUP_AT, Block.AIR);
    r.steps(HALF);
    expect(r.use()).toBe('gone');
  });

  it('the slide says whether it shuts or opens', () => {
    const r = duskDoorRig();
    expect(r.rig.said).not.toContain(DOOR_NOTICES.eyeShuts.en);
    r.pull();
    r.steps(HALF);
    r.now.ms += 2000;
    r.pull();
    r.steps(HALF);
    const slides: string[] = [DOOR_NOTICES.eyeShuts.en, DOOR_NOTICES.eyeOpens.en];
    expect(r.rig.said.filter((s) => slides.includes(s))).toEqual(slides);
    expect(r.world.getBlock(...r.cell('hall-2.slide'))).toBe(Block.AIR);
  });

  it('played by hand: the last torch comes out of the cup and back into the bag, and goes back in', () => {
    const r = darkRig();
    const [x, y, z] = r.cell(LAST_CUP_AT);
    expect(r.rig.place([x, y, z])).toBe('ok');
    r.rig.submit({ kind: 'startBreak', x, y, z });
    r.now.ms += 2000;
    expect(r.rig.submit({ kind: 'break', x, y, z })).toBe('ok');
    expect(r.torches()).toBe(9);
    r.goTo('hall-2.light');
    r.steps(HALF);
    expect(r.open()).toBe(true);
    r.goTo('hall-2.end');
    expect(r.rig.place([x, y, z])).toBe('ok');
    r.steps();
    expect(r.open()).toBe(false);
  });
});
