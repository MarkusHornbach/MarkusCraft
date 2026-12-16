// Kit 1b AC2.6: a generator 5 chunk with templates costs at most 1.2 × its base chunk (`npm run test:perf`).
import { describe, it } from 'vitest';
import { expectFasterThan } from '../testing/timing';
import { TerrainV2 } from '../world/generation/terrainV2';
import { TerrainV5 } from '../world/generation/terrainV5';
import { KIT_TEMPLATES } from './testStories';
import { TerrainV4 } from '../world/generation/terrainV4';
import { layoutOf } from './baseLayout';
import { STORY_2 } from './story2/story2';

describe('generator 5 speed', () => {
  it('Kit 1b AC2.6: the template story chunks take at most 1.2 × the base chunks', () => {
    // Fresh terrains each round (no warm cache); the 8 × 5 chunks of the gallery and the
    // hillside yard, where nearly every chunk is stamped; the two sides in turn.
    const run = (make: () => { generateChunk(cx: number, cz: number): Uint8Array }): number => {
      const terrain = make();
      const start = performance.now();
      for (let cz = -1; cz <= 3; cz++) {
        for (let cx = -4; cx <= 3; cx++) terrain.generateChunk(cx, cz);
      }
      return (performance.now() - start) / 40;
    };
    const { seed, base } = KIT_TEMPLATES;
    const plain = (): TerrainV2 => new TerrainV2(seed, base.options);
    const story = (): TerrainV5 =>
      new TerrainV5(new TerrainV2(seed, base.options), KIT_TEMPLATES.id);
    for (let round = 0; round < 10; round++) {
      run(plain);
      run(story);
    }
    let one = Infinity;
    let five = Infinity;
    for (let round = 0; round < 40; round++) {
      one = Math.min(one, run(plain));
      five = Math.min(five, run(story));
    }
    expectFasterThan(five, one * 1.2, 'gen.v5-vs-base');
  });
});

describe('generator 5 speed of story-2', () => {
  it('Story 2b AC2.1: the chunks of story-2 places take at most 1.2 × the base chunks', () => {
    // Every chunk a placement touches (the stamped ones), fresh terrains each round.
    const { seed, base } = STORY_2;
    const chunks: [number, number][] = [];
    for (const p of layoutOf(STORY_2).placed)
      for (let cz = Math.floor(p.box.from[2] / 16); cz <= Math.floor(p.box.to[2] / 16); cz++)
        for (let cx = Math.floor(p.box.from[0] / 16); cx <= Math.floor(p.box.to[0] / 16); cx++)
          chunks.push([cx, cz]);
    const run = (make: () => { generateChunk(cx: number, cz: number): Uint8Array }): number => {
      const terrain = make();
      const start = performance.now();
      for (const [cx, cz] of chunks) terrain.generateChunk(cx, cz);
      return (performance.now() - start) / chunks.length;
    };
    const plain = (): TerrainV4 => new TerrainV4(seed, base.options);
    const story = (): TerrainV5 => new TerrainV5(new TerrainV4(seed, base.options), STORY_2.id);
    for (let round = 0; round < 5; round++) {
      run(plain);
      run(story);
    }
    let one = Infinity;
    let five = Infinity;
    for (let round = 0; round < 20; round++) {
      one = Math.min(one, run(plain));
      five = Math.min(five, run(story));
    }
    expectFasterThan(five, one * 1.2, 'gen.v5-story2-vs-base');
  });
});
