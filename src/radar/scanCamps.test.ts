// Map 1b AC9.1: the animal camp layers list CampPlanner's natural camps within the radius,
// are revealed from chapter 6, give the "New on the map" line and follow a hunt's focus.
import { describe, expect, it } from 'vitest';
import { RADAR_PLACE_FAR_RADIUS } from '../game/config';
import { type Camp, campPlanner } from '../creatures/camps';
import { SpeciesId } from '../creatures/species';
import { doneBefore, mapContext, task } from '../testing/mapContext';
import type { WorldGen } from '../world/generation/worldOptions';
import { CAMP_LAYERS, layerByKey } from './layers/catalogue';
import { focusOf, layerStates, progressMapLine, viewLayers } from './layers/states';
import { scanRadar } from './scan';
import { VeinIndex } from './veins';

const GENS: WorldGen[] = [
  { version: 1 },
  { version: 2, options: { terrain: 'balanced', trees: 'few' } },
  { version: 3, options: { terrain: 'balanced', trees: 'few' } },
  { version: 4, options: { terrain: 'hilly', trees: 'normal' } },
];

describe('animal camp layers', () => {
  it('Map 1b AC9.1 lists the planner natural camps within the radius (seed 1337, generators 1–4)', () => {
    expect(CAMP_LAYERS.map((l) => [l.key, l.label.en, l.species])).toEqual([
      ['animal1', 'Tufthop camp', SpeciesId.TUFTHOP],
      ['animal2', 'Bramblebuck camp', SpeciesId.BRAMBLEBUCK],
    ]);
    let total = 0;
    for (const gen of GENS) {
      const planner = campPlanner(1337, gen);
      for (const [ox, oz] of [
        [0, 0],
        [150, -90],
      ]) {
        const x = planner.spawn.x + ox;
        const z = planner.spawn.z + oz;
        const y = 70;
        const radius = 192;
        const scan = scanRadar({
          index: new VeinIndex(1337, gen),
          x,
          y,
          z,
          probe: () => null,
          kinds: CAMP_LAYERS,
          perKind: 8,
          radius: 96,
          farRadius: 96,
          placeRadius: radius,
          placeFarRadius: RADAR_PLACE_FAR_RADIUS,
          camps: planner,
          campsPerKind: 1000,
        });
        const all: Camp[] = [];
        planner.animalCampsIn(x - radius, z - radius, x + radius, z + radius, all);
        for (const layer of CAMP_LAYERS) {
          const want = all
            .filter((c) => c.species === layer.species)
            .filter((c) => (c.x - x) ** 2 + (c.z - z) ** 2 <= radius * radius)
            .map((c) => `${c.x - x},${c.z - z}`)
            .sort();
          const got = scan.entries
            .filter((e) => e.kind === layer.key)
            .map((e) => `${e.dx},${e.dz}`)
            .sort();
          expect(got, `${gen.version} ${layer.key}`).toEqual(want);
          total += got.length;
          // One above the centre's surface, nearest first.
          for (const e of scan.entries.filter((en) => en.kind === layer.key)) {
            expect(e.dy).toBe(planner.terrain.heightAt(x + e.dx, z + e.dz) + 1 - y);
          }
        }
      }
    }
    expect(total).toBeGreaterThan(20);
  });

  it('Map 1b AC9.1 is hidden before chapter 6 and revealed from it', () => {
    const before = layerStates(mapContext({ done: doneBefore(20) }), {});
    const after = layerStates(mapContext({ done: doneBefore(22) }), {});
    for (const key of ['animal1', 'animal2']) {
      expect(before.find((s) => s.key === key)?.state).toBe('hidden');
      expect(after.find((s) => s.key === key)?.state).toBe('revealed');
    }
    // Every generator has animal camps.
    const gen1 = layerStates(mapContext({ done: doneBefore(22), gen: 1 }), {});
    expect(gen1.find((s) => s.key === 'animal2')?.state).toBe('revealed');
  });

  it('Map 1b AC9.1 a step that opens chapter 6 says "New on the map"', () => {
    const outcomes = [
      { kind: 'taskDone', task: 20, actor: 'local' },
      { kind: 'chapterDone', chapter: 5 },
    ] as const;
    const line = progressMapLine(
      outcomes,
      mapContext({ done: doneBefore(20) }),
      mapContext({ done: doneBefore(20, true) }),
    );
    expect(line).toBe('New on the map: Tufthop camp, Bramblebuck camp');
  });

  it('Map 1b AC9.1 a tracked task 22 narrows the circle to Tufthop camps', () => {
    expect(focusOf(task(22))).toBe('animal1');
    expect(focusOf(task(23))).toBe('animal2');
    // A hunt of a hostile species narrows nothing.
    expect(focusOf(task(27))).toBeNull();
    const states = layerStates(mapContext({ done: doneBefore(22), tracked: task(22) }), {});
    const circle = viewLayers(states, 'circle', 'animal1').map((l) => l.key);
    expect(circle).toContain('animal1');
    expect(circle).not.toContain('animal2');
    // The ores are not narrowed by a hunt, and the map ignores the focus.
    expect(circle).toContain('coal');
    expect(viewLayers(states, 'map', 'animal1').map((l) => l.key)).toContain('animal2');
    expect(layerByKey('animal1')?.focus).toBe('huntSpecies');
  });
});
