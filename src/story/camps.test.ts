// Story camps (Kit 1b AC2.8): which camps hold, their deterministic ids, the sim placing and
// dropping them, and checkStory's rules for them.
import { describe, expect, it } from 'vitest';
import { STORY_CAMP_BASE, creatureIdOf } from '../creatures/camps';
import { CREATURE_DT, type CreatureSim } from '../creatures/CreatureSim';
import { SpeciesId } from '../creatures/species';
import { flatSim } from '../testing/creatureWorlds';
import { mapContext } from '../testing/mapContext';
import { layoutOf } from './baseLayout';
import { type StoryCamp, storyCampsHolding, storyCampId } from './camps';
import { checkStory } from './check';
import type { Story } from './story';
import { KIT_ZONES } from './testStories';

const G = 40;

function run(sim: CreatureSim, n: number): void {
  const { view } = world;
  for (let i = 0; i < n; i++)
    sim.step(sim.nowMs + CREATURE_DT * 1000, [{ x: 4, y: G, z: 4 }], view);
}

let world = flatSim(G, 3);

describe('which story camps hold (AC2.8)', () => {
  const layout = layoutOf(KIT_ZONES);
  const camps = KIT_ZONES.camps ?? [];

  it('places a camp while its condition holds and gives ids from the camp index', () => {
    const before = storyCampsHolding(camps, layout, mapContext({}));
    expect(before.map((c) => c.id)).toEqual([storyCampId(0), storyCampId(1)]);
    expect(before[0]).toMatchObject({ id: STORY_CAMP_BASE, x: -12, z: 10, count: 3, tier: 1 });
    const after = storyCampsHolding(
      camps,
      layout,
      mapContext({ flags: new Set(['yard.entered']) }),
    );
    expect(after.map((c) => c.id)).toEqual([storyCampId(1)]);
  });

  it('resolves a marker to its lowest cell', () => {
    const marked: StoryCamp[] = [
      { id: 'gate', species: SpeciesId.TUFTHOP, count: 1, at: 'yard.gate' },
    ];
    const gate = layout.markers.get('yard.gate');
    const [placed] = storyCampsHolding(marked, layout, mapContext({}));
    expect(placed).toMatchObject({ x: gate?.from[0], z: gate?.from[2] });
  });
});

describe('the sim and story camps (AC2.8)', () => {
  const camp = (id: number, count = 3) => ({
    id,
    species: SpeciesId.TUFTHOP,
    x: 4,
    z: 4,
    count,
    tier: 1,
  });

  it('fills a placed camp, drops it with its creatures, and a returning camp is full', () => {
    world = flatSim(G, 3);
    const { sim } = world;
    const id = storyCampId(0);
    sim.setStoryCamps([camp(id)]);
    run(sim, 10);
    expect(sim.count).toBe(3);
    // Kill one: its respawn timer starts.
    expect(sim.remove(creatureIdOf(id, 0), 'killed')).toBe(true);
    expect(sim.count).toBe(2);
    // Placing the same list again keeps the camp as it is.
    sim.setStoryCamps([camp(id)]);
    run(sim, 2);
    expect(sim.count).toBe(2);
    sim.setStoryCamps([]);
    run(sim, 2);
    expect(sim.count).toBe(0);
    expect(sim.camps().some((c) => c.id === id)).toBe(false);
    sim.setStoryCamps([camp(id)]);
    run(sim, 10);
    expect(sim.count).toBe(3);
    for (let i = 0; i < sim.count; i++) {
      expect(Math.floor(sim.creatures[i].id / 8)).toBe(id);
    }
  });

  it('keeps story camps through a test camp clear', () => {
    world = flatSim(G, 3);
    const { sim } = world;
    sim.setStoryCamps([camp(storyCampId(2), 2)]);
    sim.spawnCamp(SpeciesId.TUFTHOP, -4, -4, 2);
    run(sim, 10);
    expect(sim.count).toBe(4);
    sim.clearTestCamps();
    run(sim, 2);
    expect(sim.count).toBe(2);
  });
});

describe('checkStory and story camps', () => {
  const withCamps = (camps: StoryCamp[]): Story => ({ ...KIT_ZONES, camps });

  it('accepts the test story and refuses bad camps', () => {
    expect(checkStory(KIT_ZONES).errors).toEqual([]);
    const bad = checkStory(
      withCamps([
        { id: 'a', species: 99, count: 1, at: [0, 54, 0] },
        { id: 'a', species: SpeciesId.TUFTHOP, count: 9, at: 'yard.nowhere' },
        { id: 'Bad', species: SpeciesId.TUFTHOP, count: 1, at: [0, 54, 0], while: { flag: 'x.y' } },
        {
          id: 'b',
          species: SpeciesId.TUFTHOP,
          count: 1,
          at: [0, 54, 0],
          while: { time: [0, 0.5] },
        },
      ]),
    ).errors;
    expect(bad).toEqual([
      'camp "a": unknown species 99',
      'camp "a" is listed twice',
      'camp "a": count must be 1–8',
      'camp "a": unknown marker "yard.nowhere"',
      'bad camp id "Bad"',
      'camp "Bad": unknown flag "x.y" (never set)',
      'camp "b": time and inArea are not watched',
    ]);
  });
});
