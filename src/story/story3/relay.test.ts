// Story 3 H13: what players who knew nothing stumbled over, and what was mended.
import { describe, expect, it } from 'vitest';
import { STORY3_ROOF_CELLS, STORY3_ROOF_HALF, STORY3_ROOF_NEARLY } from '../../game/config';
import { farRig } from '../../testing/farSite';
import { type Cell, landMarker, landReader, shoreRig } from '../../testing/landSite';
import { worksMarker, worksWorld } from '../../testing/worksSite';
import { Block, isSolid } from '../../world/blocks';
import { STORY_3 } from './story3';
import { STORY_3_TRIAL } from './trial';
import { VAULT_READ } from './leverHouse';
import { YARD_OPEN } from './works';

const signOf = (id: string) => STORY_3.signs?.find((s) => s.id === id);
const wordsOf = (id: string): string[] =>
  (signOf(id)?.texts ?? []).map((v) => v.lines.en.join(' '));

describe('the roof counts for the player', () => {
  it('says half, nearly and closed, each once, at the numbers of the config', () => {
    const rig = shoreRig({ items: [{ item: Block.PLANKS, count: 40 }] });
    const { from, to } = landMarker('shore.floor');
    const open: Cell[] = [];
    let closed = 0;
    for (let z = from[2]; z <= to[2]; z++)
      for (let x = from[0]; x <= to[0]; x++) {
        const cell: Cell = [x, from[1] + 3, z];
        if (rig.world.getBlock(...cell) === Block.AIR) open.push(cell);
        else closed++;
      }
    const at: Record<string, number> = {};
    for (const cell of open) {
      Object.assign(rig.pose, { x: from[0] + 2.5, y: from[1], z: from[2] + 2.5 });
      const before = rig.said.length;
      expect(rig.place(cell)).toBe('ok');
      closed++;
      rig.at(STORY_3.time);
      for (const text of rig.said.slice(before)) at[text] = closed;
    }
    expect(at).toEqual({
      'More than half of the old house has a roof now.': STORY3_ROOF_HALF,
      'The roof is nearly closed. 3 more blocks will do. Look for holes from above.':
        STORY3_ROOF_NEARLY,
      'The old house has a roof again.': STORY3_ROOF_CELLS,
    });
  });
});

describe('under the eighth stone', () => {
  it('who digs straight down meets words, and the slab beside them is the way', () => {
    const rig = farRig({ flags: [VAULT_READ] });
    const words = landMarker('stones.under-words').from;
    const eighth = landMarker('stones.eighth');
    const slab = landMarker('stones.slab');
    expect(words).toEqual([eighth.from[0], slab.from[1] - 1, eighth.from[2]]);
    expect(rig.session.protectedAt(...words)).toBe(true);
    expect(rig.read(words)).toBe('ok');
    expect(wordsOf('under-stone')[0]).toContain('under the slab beside this stone');
    // Beside them, under the slab: the open stair.
    expect(landReader()(words[0] - 1, words[1], words[2])).toBe(Block.AIR);
  });
});

describe('a solved riddle asks no more', () => {
  it('the two slates of the count change with the open door, in the full story only', () => {
    for (const id of ['gate-slate', 'yard-slate']) {
      expect(signOf(id)?.texts[0].if, id).toEqual({ flag: YARD_OPEN });
      const trial = STORY_3_TRIAL.signs?.find((s) => s.id === id);
      expect(
        trial?.texts.map((v) => v.lines),
        id,
      ).toEqual(
        signOf(id)
          ?.texts.slice(1)
          .map((v) => v.lines),
      );
    }
  });
});

describe('the tower stair shows its way out', () => {
  it('pale steps and a pale frame at the foot in the full story, none in the trial', () => {
    const [ax, foot, az] = worksMarker('works.stair-foot').from;
    const count = (read: (x: number, y: number, z: number) => number): number => {
      let n = 0;
      for (let x = ax - 3; x <= ax + 3; x++)
        for (let y = foot - 1; y <= foot + 16; y++)
          for (let z = az - 5; z <= az + 1; z++) if (read(x, y, z) === Block.WARDSTONE_BRICKS) n++;
      return n;
    };
    const trial = worksWorld({ on: ['yard-door'] });
    expect(landMarker('works.stair-foot').from).toEqual([ax, foot, az]);
    const pale = count(landReader());
    // One cell at the foot: the stair ends at the way out (+z), and nothing goes on beneath it.
    const read = landReader();
    expect(isSolid(read(ax, foot, az - 1)) && isSolid(read(ax, foot + 1, az - 1))).toBe(true);
    expect([read(ax, foot, az), read(ax, foot, az + 1)]).toEqual([Block.AIR, Block.AIR]);
    expect(pale).toBeGreaterThan(count((x, y, z) => trial.getBlock(x, y, z)) + 15);
  });
});

it('nobody is caught at the foot of the back wall, where building is closed (H13)', () => {
  const read = landReader();
  const ground = (x: number, z: number): number => {
    let y = 60;
    while (!isSolid(read(x, y, z)) || [Block.LEAVES, Block.LOG].some((b) => b === read(x, y, z)))
      y--;
    return y;
  };
  // A step up is one block: from every column before the wall such a way leads to the open slope.
  const free = (x: number, z: number): boolean => {
    const met = new Set([`${x},${z}`]);
    const way: (readonly [number, number])[] = [[x, z]];
    for (const [cx, cz] of way) {
      if (cx >= 206) return true;
      for (const [nx, nz] of [
        [cx + 1, cz],
        [cx - 1, cz],
        [cx, cz + 1],
        [cx, cz - 1],
      ]) {
        const key = `${nx},${nz}`;
        if (nx < 199 || met.has(key) || ground(nx, nz) > ground(cx, cz) + 1) continue;
        met.add(key);
        way.push([nx, nz]);
      }
    }
    return false;
  };
  for (let z = 38; z <= 60; z++)
    for (let x = 199; x <= 203; x++) {
      expect(free(x, z), `${x},${z}`).toBe(true);
      expect(ground(x, z), `${x},${z}`).toBeGreaterThanOrEqual(50);
    }
});
