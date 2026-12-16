// Kit 1b AC2.6, AC2.7: generator 5 stamps templates: borders, hillside, light, checksums, the radar.
import { describe, expect, it } from 'vitest';
import { CHUNK_SIZE } from '../game/config';
import { VeinIndex } from '../radar/veins';
import { radarAgreement } from '../testing/radarAgreement';
import { TERRAIN_CHECKSUMS_KIT } from '../testing/terrainChecksum';
import { Block } from '../world/blocks';
import { blockIndex } from '../world/chunk';
import { type Place, getTerrain, terrainChecksumAt } from '../world/generation/terrain';
import { TerrainV4 } from '../world/generation/terrainV4';
import { TerrainV5 } from '../world/generation/terrainV5';
import type { WorldGen } from '../world/generation/worldOptions';
import { World } from '../world/World';
import { layoutOf } from './baseLayout';
import { compare } from './templates/capture';
import type { Story } from './story';
import { STORIES } from './story';
import { KIT_TEMPLATES, KIT_ZONES } from './testStories';
import { STORY_1 } from './story1/story1';
import { STORY_2 } from './story2/story2';
import { TEST_YARD } from './templates/testTemplates';

const gen5 = (story: Story): WorldGen => ({ version: 5, story: story.id, base: story.base });

/** Reads blocks of a terrain's chunks, generated on demand in the given order. */
function chunkReader(generate: (cx: number, cz: number) => Uint8Array) {
  const chunks = new Map<string, Uint8Array>();
  const chunk = (cx: number, cz: number): Uint8Array => {
    const key = `${cx},${cz}`;
    let data = chunks.get(key);
    if (!data) chunks.set(key, (data = generate(cx, cz)));
    return data;
  };
  return {
    chunk,
    getBlock(x: number, y: number, z: number): number {
      const cx = Math.floor(x / CHUNK_SIZE);
      const cz = Math.floor(z / CHUNK_SIZE);
      return chunk(cx, cz)[blockIndex(x - cx * CHUNK_SIZE, y, z - cz * CHUNK_SIZE)];
    },
  };
}

describe('generator 5 stamping (Kit 1b AC2.6)', () => {
  it('Kit 1b AC2.6: every placement compares with 0 mismatches; borders agree in any order', () => {
    const layout = layoutOf(KIT_TEMPLATES);
    expect(layout.placed.length).toBe(25);
    const fresh = (): TerrainV5 =>
      new TerrainV5(getTerrain(KIT_TEMPLATES.seed, KIT_TEMPLATES.base), KIT_TEMPLATES.id);
    const a = chunkReader((cx, cz) => fresh().generateChunk(cx, cz));
    for (const p of layout.placed) expect(compare(a, p).count, p.id).toBe(0);
    // The same chunks generated in the opposite order by another terrain are the same.
    const keys: [number, number][] = [];
    for (let cz = -1; cz <= 3; cz++) for (let cx = -4; cx <= 3; cx++) keys.push([cx, cz]);
    const t = fresh();
    const backwards = new Map(
      keys.reverse().map(([cx, cz]) => [`${cx},${cz}`, t.generateChunk(cx, cz)]),
    );
    for (const [cx, cz] of keys) {
      const left = Buffer.from(a.chunk(cx, cz));
      expect(left.equals(Buffer.from(backwards.get(`${cx},${cz}`) ?? [])), `${cx},${cz}`).toBe(
        true,
      );
    }
  });

  it('Kit 1b AC2.6: foundation and clearAbove on the hillside placement', () => {
    const layout = layoutOf(KIT_TEMPLATES);
    const hill = layout.placed.find((p) => p.id === 'hill');
    if (!hill) throw new Error('no hill placement');
    const base = getTerrain(KIT_TEMPLATES.seed, KIT_TEMPLATES.base);
    const world = chunkReader((cx, cz) =>
      getTerrain(KIT_TEMPLATES.seed, gen5(KIT_TEMPLATES)).generateChunk(cx, cz),
    );
    let filled = 0;
    let cleared = 0;
    for (let z = hill.box.from[2]; z <= hill.box.to[2]; z++) {
      for (let x = hill.box.from[0]; x <= hill.box.to[0]; x++) {
        const h = base.heightAt(x, z);
        // Below the floor down to the base surface: the foundation (stone), never air.
        for (let y = h + 1; y < hill.box.from[1]; y++) {
          expect(world.getBlock(x, y, z), `foundation ${x},${y},${z}`).toBe(TEST_YARD.foundation);
          filled++;
        }
        // Above the box: nothing of the hill is left.
        for (let y = hill.box.to[1] + 1; y <= Math.max(h, hill.box.to[1] + 3); y++) {
          expect(world.getBlock(x, y, z), `cleared ${x},${y},${z}`).toBe(Block.AIR);
          if (y <= h) cleared++;
        }
      }
    }
    // It is a hillside: both happened.
    expect(filled).toBeGreaterThan(10);
    expect(cleared).toBeGreaterThan(10);
  });

  it('Kit 1b AC2.6: the light invariant holds over stamped chunks', () => {
    const world = new World(KIT_ZONES.seed, gen5(KIT_ZONES));
    for (let cz = -2; cz <= 2; cz++) for (let cx = -2; cx <= 3; cx++) world.generate(cx, cz);
    for (let cz = -1; cz <= 1; cz++) for (let cx = -1; cx <= 2; cx++) world.light(cx, cz);
    expect(world.getBlock(8, 56, -4)).toBe(Block.GLOWING_WARDSTONE);
    expect(world.verifyLight()).toBe(0);
  });

  it('Story 1b AC2.3: the light invariant holds over every chunk of story-1', () => {
    const story = STORY_1;
    const boxes = layoutOf(story).placed.map((p) => p.box);
    const cx0 = Math.floor(Math.min(...boxes.map((b) => b.from[0])) / 16);
    const cx1 = Math.floor(Math.max(...boxes.map((b) => b.to[0])) / 16);
    const cz0 = Math.floor(Math.min(...boxes.map((b) => b.from[2])) / 16);
    const cz1 = Math.floor(Math.max(...boxes.map((b) => b.to[2])) / 16);
    const world = new World(story.seed, gen5(story));
    for (let cz = cz0 - 1; cz <= cz1 + 1; cz++)
      for (let cx = cx0 - 1; cx <= cx1 + 1; cx++) world.generate(cx, cz);
    for (let cz = cz0; cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) world.light(cx, cz);
    expect(world.verifyLight()).toBe(0);
  });

  it('Story 2b AC2.1: every placement of story-2 round-trips; light 0 around each', () => {
    const story = STORY_2;
    const terrain = getTerrain(story.seed, gen5(story));
    const reader = chunkReader((cx, cz) => terrain.generateChunk(cx, cz));
    const layout = layoutOf(story);
    expect(layout.placed.length).toBe(12);
    for (const p of layout.placed) expect(compare(reader, p).count, p.id).toBe(0);
    for (const p of layout.placed) {
      const cx0 = Math.floor(p.box.from[0] / 16);
      const cx1 = Math.floor(p.box.to[0] / 16);
      const cz0 = Math.floor(p.box.from[2] / 16);
      const cz1 = Math.floor(p.box.to[2] / 16);
      const world = new World(story.seed, gen5(story));
      for (let cz = cz0 - 1; cz <= cz1 + 1; cz++)
        for (let cx = cx0 - 1; cx <= cx1 + 1; cx++) world.generate(cx, cz);
      for (let cz = cz0; cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) world.light(cx, cz);
      expect(world.verifyLight(), p.id).toBe(0);
    }
  });

  it('Kit 1b AC2.6: TERRAIN_CHECKSUMS_KIT pins the 1b test stories', () => {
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
});

describe('the radar on generator 5 (Kit 1b AC2.7)', () => {
  it('Kit 1b AC2.7: the radar predicts exactly the ores of the template story', () => {
    const gen = gen5(KIT_TEMPLATES);
    const index = new VeinIndex(KIT_TEMPLATES.seed, gen);
    let compared = 0;
    for (const [scx, scz] of [
      [0, 0],
      [-2, 1],
      [1, 2],
      [-3, 2],
    ] as const) {
      for (const result of radarAgreement(KIT_TEMPLATES.seed, gen, index, scx, scz)) {
        expect(result.extra, `${result.kind} ${scx},${scz}`).toEqual([]);
        expect(result.missing, `${result.kind} ${scx},${scz}`).toEqual([]);
        compared += result.compared;
      }
    }
    expect(compared).toBeGreaterThan(500);
    // The overlay covers ore host cells there (the radar had to leave them out).
    const terrain = getTerrain(KIT_TEMPLATES.seed, gen) as TerrainV5;
    const hill = terrain.layout.placed[0];
    let covered = 0;
    for (let z = hill.box.from[2]; z <= hill.box.to[2]; z++) {
      for (let x = hill.box.from[0]; x <= hill.box.to[0]; x++) {
        for (let y = 0; y < 128; y++) {
          if (terrain.base.oreHost(x, y, z) && !terrain.oreHost(x, y, z)) covered++;
        }
      }
    }
    expect(hill.id).toBe('hill');
    expect(covered).toBeGreaterThan(0);
  });

  it('Kit 1b AC2.7: no place inside a placement box is listed', () => {
    // A variant on generator 4 with a yard over the spawn shaft's chest.
    const base4 = new TerrainV4(1337, { terrain: 'balanced', trees: 'few' });
    const listed: Place[] = [];
    base4.placesIn?.(-256, -256, 256, 256, listed);
    const chest = listed.find((p) => p.kind === 'chest');
    if (!chest) throw new Error('no chest near the origin');
    const variant: Story = {
      ...KIT_ZONES,
      base: { version: 4, options: { terrain: 'balanced', trees: 'few' } },
      placements: [
        {
          id: 'yard',
          template: TEST_YARD,
          at: [chest.x - 4, chest.y - 1, chest.z - 4],
          rotation: 0,
        },
      ],
    };
    const v5 = new TerrainV5(base4, KIT_ZONES.id, variant);
    const out: Place[] = [];
    v5.placesIn?.(-256, -256, 256, 256, out);
    expect(out.length).toBe(listed.length - 1);
    expect(out).not.toContainEqual(chest);
  });
});
