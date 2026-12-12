// Kit 1a AC1.6: generator 5 with the empty overlay is its base; the start is the spawn; no camps.
import { describe, expect, it } from 'vitest';
import { campsIn, type Camp } from '../../creatures/camps';
import { layoutOf } from '../../story/baseLayout';
import { STORIES } from '../../story/story';
import { KIT_FLAGS } from '../../story/testStories';
import { TERRAIN_CHECKSUMS_KIT } from '../../testing/terrainChecksum';
import { findSpawn } from './spawn';
import { generateChunk, getTerrain, terrainChecksumAt } from './terrain';
import {
  type WorldGen,
  describeWorldGen,
  isKnownGeneratorVersion,
  sameWorldGen,
  worldGenKey,
} from './worldOptions';

const gen5 = (story = KIT_FLAGS): WorldGen => ({ version: 5, story: story.id, base: story.base });

describe('generator 5', () => {
  it('Kit 1a AC1.6 the empty overlay gives exactly the base blocks near the start', () => {
    const [sx, , sz] = layoutOf(KIT_FLAGS).start;
    const cx0 = Math.floor(sx / 16);
    const cz0 = Math.floor(sz / 16);
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const a = generateChunk(KIT_FLAGS.seed, cx0 + dx, cz0 + dz, gen5());
        const b = generateChunk(KIT_FLAGS.seed, cx0 + dx, cz0 + dz, KIT_FLAGS.base);
        expect(Buffer.from(a).equals(Buffer.from(b)), `chunk ${dx},${dz}`).toBe(true);
      }
    }
  });

  it('Kit 1a AC1.6 the start cell is the spawn', () => {
    for (const story of STORIES) {
      const spawn = findSpawn(getTerrain(story.seed, gen5(story)));
      expect([spawn.x, spawn.y, spawn.z]).toEqual([...layoutOf(story).start]);
    }
  });

  it('Kit 1a AC1.6 without natural camps no camp exists within 256 of the start', () => {
    const [x, , z] = layoutOf(KIT_FLAGS).start;
    const spawn = findSpawn(getTerrain(KIT_FLAGS.seed, gen5()));
    const out: Camp[] = [];
    campsIn(KIT_FLAGS.seed, gen5(), spawn, x - 256, z - 256, x + 256, z + 256, out);
    expect(out).toEqual([]);
    // The base world has camps there: the switch is what removes them.
    const base: Camp[] = [];
    const baseSpawn = findSpawn(getTerrain(KIT_FLAGS.seed, KIT_FLAGS.base));
    campsIn(KIT_FLAGS.seed, KIT_FLAGS.base, baseSpawn, x - 256, z - 256, x + 256, z + 256, base);
    expect(base.length).toBeGreaterThan(0);
  });

  it('Kit 1a TERRAIN_CHECKSUMS_KIT pins the test stories', () => {
    for (const story of STORIES) {
      const [x, , z] = layoutOf(story).start;
      const sum = terrainChecksumAt(
        story.seed,
        gen5(story),
        Math.floor(x / 16),
        Math.floor(z / 16),
      );
      expect(sum, story.id).toBe(TERRAIN_CHECKSUMS_KIT[story.id]);
    }
  });

  it('Kit 1a generator 5 keys, labels and equality', () => {
    expect(isKnownGeneratorVersion(5)).toBe(true);
    expect(isKnownGeneratorVersion(6)).toBe(false);
    expect(worldGenKey(gen5())).toBe('5:kit-flags:2:flat:few');
    expect(describeWorldGen(gen5())).toBe(describeWorldGen(KIT_FLAGS.base));
    expect(sameWorldGen(gen5(), gen5())).toBe(true);
    expect(sameWorldGen(gen5(), KIT_FLAGS.base)).toBe(false);
    expect(() =>
      getTerrain(1, { version: 5, story: 'no-such-story', base: KIT_FLAGS.base }),
    ).toThrow();
  });
});
