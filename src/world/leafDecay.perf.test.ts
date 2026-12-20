// The break of a canopy's last log (rule, apply and `setBlock` with light) is quick (Camp 1a AC1.6); `npm run test:perf`.
import { describe, it } from 'vitest';
import { type ActionContext, applyAction } from '../actions/apply';
import { createPlayerRecord } from '../actions/playerRecord';
import { EMPTY_PROGRESS } from '../progress/progress';
import { litWorld, trees } from '../testing/leafWorlds';
import { expectFasterThan } from '../testing/timing';
import { Block } from './blocks';
import { isEditedCell } from './leafDecay';

/** Three times the measured median (see `docs/camp-1a-report.md`), at most 8 ms in Node. */
export const LEAF_DECAY_MS_LIMIT = 4.5;

describe('leaf decay speed', () => {
  it('breaks the last log of a full canopy, with light, under the limit (Camp 1a AC1.6)', () => {
    const samples: number[] = [];
    for (const seed of [1, 1337, 4242]) {
      const world = litWorld(seed, { version: 4, options: { terrain: 'balanced', trees: 'many' } });
      for (const logs of trees(world).slice(0, 12)) {
        const sorted = logs.slice().sort((p, q) => p[1] - q[1]);
        const [bx, by, bz] = sorted[0];
        const pose = { x: bx + 1.5, y: by, z: bz + 0.5 };
        const ctx: ActionContext = {
          world,
          mode: 'creative',
          pose,
          record: createPlayerRecord('creative'),
          players: [pose],
          progress: EMPTY_PROGRESS,
          keepLeaf: (x, y, z) => isEditedCell(world.edits, x, y, z),
        };
        // All but the last log first (their decay is not what is measured here).
        for (const [x, y, z] of sorted.slice(0, -1)) {
          const r = applyAction(ctx, { kind: 'break', x, y, z }, 0);
          if (r.ok) for (const c of r.blocks) world.setBlock(c.x, c.y, c.z, c.id);
        }
        const [x, y, z] = sorted[sorted.length - 1];
        if (world.getBlock(x, y, z) !== Block.LOG) continue;
        const start = performance.now();
        const result = applyAction(ctx, { kind: 'break', x, y, z }, 0);
        if (result.ok) for (const c of result.blocks) world.setBlock(c.x, c.y, c.z, c.id);
        const ms = performance.now() - start;
        if (result.ok && result.blocks.length > 20) samples.push(ms);
      }
    }
    samples.sort((a, b) => a - b);
    const median = samples[Math.floor(samples.length / 2)];
    expectFasterThan(median, LEAF_DECAY_MS_LIMIT, 'leafdecay.last-log');
  });
});
