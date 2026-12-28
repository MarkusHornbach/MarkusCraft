// Story 3, second half, B0 (AC0.4): nowhere do more hostile creatures want to be awake than the cap allows, at any stage, by day and by night.
import { describe, expect, it } from 'vitest';
import { SpeciesId } from '../../../creatures/species';
import { HOSTILE_CAP } from '../../../game/config';
import { crowds, flagsThatPlace, unanswered } from '../../../testing/awakeCount';
import { flatSim } from '../../../testing/creatureWorlds';
import { mapContext } from '../../../testing/mapContext';
import { STORY3_LEFT_STANDING, STORY3_STAGES } from '../../../testing/storyStages';
import { layoutOf } from '../../baseLayout';
import { type StoryCamp, storyCampsHolding } from '../../camps';
import type { Story } from '../../story';
import { NIGHT_NOW } from '../story3';
import { STORY_3_FULL } from './full';

/** A made-up camp on open land near the Waygate, beside the yard's, the Undercroft's and the window's. */
const extra = (count: number, more: Partial<StoryCamp> = {}): StoryCamp => ({
  id: 'one-too-many',
  species: SpeciesId.SNARLSTUMP,
  count,
  at: [120, 0, 40],
  ...more,
});
const withCamps = (...camps: StoryCamp[]): Story => ({
  ...STORY_3_FULL,
  camps: [...(STORY_3_FULL.camps ?? []), ...camps],
});
/** The names of a stage and of all after it. */
const from = (name: string): string[] =>
  BEFORE.slice(BEFORE.findIndex((s) => s.name === name)).map((s) => s.name);
const count = (story: Story, stages = STORY3_STAGES) => crowds(story, stages, [NIGHT_NOW]);
/** Before the last choice: afterwards the nights are full to the cap, and one more of any place is too many. */
const BEFORE = STORY3_STAGES.slice(
  0,
  STORY3_STAGES.findIndex((s) => s.name === 'the open valley'),
);

describe('AC0.4: the count of who wants to be awake', () => {
  it('no place of the full story wants more than the cap, the first half included', () => {
    expect(count(STORY_3_FULL)).toEqual([]);
  });

  it('every flag that places a camp or a dark area belongs to a stage, or is left standing', () => {
    const set = STORY3_STAGES.flatMap((s) => s.sets);
    const known = [...set, ...STORY3_LEFT_STANDING, NIGHT_NOW];
    expect(flagsThatPlace(STORY_3_FULL).filter((f) => !known.includes(f))).toEqual([]);
  });

  it('every condition of a camp or a dark area is one the count can answer', () => {
    expect(unanswered(STORY_3_FULL)).toEqual([]);
    const odd = withCamps(extra(1, { while: { not: { taskDone: 1701 } } }));
    expect(unanswered(odd)).toEqual(['one-too-many: taskDone']);
  });

  it('one pack too many turns it red and is named, only while the yard stands', () => {
    // 2 in the yard, 6 and 3 below: 5 more fill the cap, 6 are too many.
    expect(count(withCamps(extra(5)), BEFORE)).toEqual([]);
    const found = count(withCamps(extra(6)), BEFORE);
    expect(new Set(found.map((c) => c.stage))).toEqual(new Set(['the shore']));
    expect(found.map((c) => c.night)).toEqual([false, true]);
    for (const { who, count } of found) {
      expect(count).toBe(HOSTILE_CAP + 1);
      expect([...who].sort()).toEqual(['count-yard', 'one-too-many', 'undercroft', 'window-ledge']);
    }
  });

  it('day and night, a condition and animals are looked at', () => {
    const night = count(withCamps(extra(6, { while: { flag: NIGHT_NOW } })), BEFORE);
    expect(night.map((c) => c.night)).toEqual([true]);
    const later = count(withCamps(extra(8, { while: { flag: 'home.slept' } })), BEFORE);
    expect(new Set(later.map((c) => c.stage))).toEqual(new Set(from('the morning')));
    expect(count(withCamps(extra(8, { species: SpeciesId.TUFTHOP })), BEFORE)).toEqual([]);
  });

  it('says what the simulation does: at the crowded point the camp that does not fit stays asleep', () => {
    // Three camps of six on a line; the outer two are 96 apart, so only a narrow strip sees them all.
    const camps = [-47, 0, 47].map((x, i) => extra(6, { id: `line-${i}`, at: [x, 0, 0] }));
    const story: Story = { ...STORY_3_FULL, camps, dark: [] };
    const found = crowds(story, [{ name: 'now', sets: [] }]);
    expect(found.map((c) => [c.night, c.count])).toEqual([
      [false, 18],
      [true, 18],
    ]);
    const awakeAt = (x: number, z: number, placed = camps): number => {
      const { sim, view } = flatSim(40, 5);
      const ctx = mapContext({ gen: 5 });
      sim.setStoryCamps(storyCampsHolding(placed, layoutOf(story), ctx));
      for (let i = 0; i < 40; i++) sim.tick([{ x, y: 40, z, id: 0 }], view);
      return sim.awakeCamps;
    };
    // All three are in reach there, and the third waits.
    const [x, z] = found[0]?.at ?? expect.fail('no crowd');
    expect(awakeAt(x + 0.5, z + 0.5)).toBe(2);
    // With one creature less in each they fit: 15.
    const fewer = camps.map((c) => ({ ...c, count: 5 }));
    expect(crowds({ ...story, camps: fewer }, [{ name: 'now', sets: [] }])).toEqual([]);
    expect(awakeAt(x + 0.5, z + 0.5, fewer)).toBe(3);
  });
});
