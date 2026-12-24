// Story 3 H10, AC10.4: the far yard, the vault and the cellar as built: no way in round the doors, a way out of each.
import { describe, expect, it } from 'vitest';
import { isStanding, type WalkWorld } from '../../bot/walk';
import { FALL_FREE_BLOCKS, HEALTH_CAP } from '../../game/config';
import { FAR_BOX, farWorld } from '../../testing/farSite';
import { type Cell, landMarker, landWorld } from '../../testing/landSite';
import { jumpRange, reached } from '../../testing/worksSite';
import { Block } from '../../world/blocks';
import type { World } from '../../world/World';
import { appearingCells } from '../appearing';
import { inBox } from '../areas';
import { layoutOf } from '../baseLayout';
import { STORY_3 } from './story3';

const layout = layoutOf(STORY_3);
const box = {
  from: [FAR_BOX.x0 + 4, 0, FAR_BOX.z0 + 4] as Cell,
  to: [FAR_BOX.x1 - 4, 0, FAR_BOX.z1 - 4] as Cell,
};
const at = ([x, y, z]: Cell) => ({ x, y, z });

/** The land with the way to the bunkhouse and the small door open, and what else is said. */
function land(more: readonly string[] = [], dug = false): World {
  const world = farWorld(landWorld(), FAR_BOX);
  for (const id of ['yard-door', 'span-1', 'span-2', 'small-door', ...more]) {
    const entry = STORY_3.appearing?.find((e) => e.id === id);
    if (!entry) throw new Error(`no appearing entry ${id}`);
    for (const [x, y, z] of appearingCells(entry, layout) ?? [])
      world.setBlock(x, y, z, entry.block);
  }
  if (!dug) return world;
  for (const m of ['stones.eighth', 'stones.slab']) {
    const { from, to } = landMarker(m);
    for (let x = from[0]; x <= to[0]; x++)
      for (let y = from[1]; y <= to[1]; y++) world.setBlock(x, y, from[2], Block.AIR);
  }
  return world;
}

const VAULT = ['vault-door', 'back-door'] as const;
const start = at(landMarker('gate.start').from);
/** The yard's open ground behind the cleft, both templates' part of it. */
const yard = {
  from: landMarker('works.far-yard').from,
  to: [landMarker('far.all').to[0] - 1, 60, landMarker('works.far-yard').to[2] - 1] as Cell,
};
const has = (cells: readonly Cell[], b: { from: Cell; to: Cell }): boolean =>
  cells.some((c) => inBox(b, ...c));

describe('ways on foot (AC10.4)', () => {
  it('with both doors shut nobody gets into the yard, the vault or the cellar, from the Works or the land', () => {
    const cells = reached(land(), start, box);
    // The bunkhouse, the land behind it and the ring are reached …
    expect(has(cells, landMarker('works.bunkhouse'))).toBe(true);
    expect(has(cells, landMarker('stones.ring'))).toBe(true);
    expect(has(cells, landMarker('works.cleft'))).toBe(true);
    // … and nothing behind the doors.
    expect(has(cells, yard)).toBe(false);
    expect(has(cells, landMarker('far.vault'))).toBe(false);
    expect(has(cells, landMarker('stones.cellar'))).toBe(false);
  });

  it('the inner door opens the yard and not the vault; from the yard, the cleft too, one gets out', () => {
    const world = land(['inner-door']);
    const cells = reached(world, start, box);
    expect(has(cells, yard)).toBe(true);
    expect(has(cells, landMarker('far.vault'))).toBe(false);
    expect(has(cells, landMarker('stones.cellar'))).toBe(false);
    // Before each work, at the levers and at the asking lever.
    expect(has(cells, landMarker('far.levers'))).toBe(true);
    const [ax, , az] = landMarker('works.asking').from;
    expect(cells.some(([x, , z]) => Math.hypot(x - ax, z - az) < 2)).toBe(true);
    const home = `${start.x},${start.y},${start.z}`;
    for (const from of [landMarker('works.asking').from, landMarker('works.cleft-floor').from]) {
      const stand: Cell = from[1] > 50 ? [from[0] + 1, from[1] - 1, from[2] + 1] : from;
      expect(reached(world, at(stand), box).some((c) => String(c) === home)).toBe(true);
    }
  });

  it('the vault opened: the path outside; the eighth stone gone: the cellar, and up again', () => {
    const cells = reached(land(['inner-door', ...VAULT]), start, box);
    expect(has(cells, landMarker('far.vault'))).toBe(true);
    expect(has(cells, landMarker('stones.door'))).toBe(true);
    expect(has(cells, landMarker('stones.cellar'))).toBe(false);
    const dug = land([...VAULT], true);
    // Through the back door from outside, and down under the stone.
    const inside = reached(dug, at(landMarker('stones.entry').from), box);
    expect(has(inside, landMarker('far.vault'))).toBe(true);
    expect(has(inside, landMarker('stones.cellar'))).toBe(true);
    const [x, y, z] = landMarker('stones.key-chest').from;
    const up = reached(dug, at([x + 1, y, z]), box);
    expect(has(up, landMarker('stones.door'))).toBe(true);
  });
});

describe('the walls against jumps (AC10.4)', () => {
  it("no jump from the land gets onto the far yard's walls, and nobody builds near them", () => {
    const world = land();
    const walk: WalkWorld = { block: (x, y, z) => world.getBlock(x, y, z) };
    const longest = HEALTH_CAP - 1 + FALL_FREE_BLOCKS;
    const ranges = Array.from({ length: longest + 1 }, (_, d) => jumpRange(d));
    const range = Math.max(...ranges);
    const far = landMarker('far.all');
    const works = landMarker('works.all');
    const zone = layout.areas.find((a) => a.id === 'yard-zone') ?? expect.fail('no zone');
    const over: string[] = [];
    const near: string[] = [];
    for (let z = far.from[2] - 14; z <= far.to[2] + 14; z++)
      for (let x = far.from[0]; x <= far.to[0] + 14; x++) {
        const beside = Math.max(0, far.from[2] - z - 1, z - far.to[2] - 1);
        const behind = Math.max(0, x - far.to[0] - 1);
        if (x <= far.to[0] && z >= far.from[2] && z <= far.to[2]) continue;
        const gap = Math.hypot(beside, behind);
        if (gap > range) continue;
        if (!zone.boxes.some((b) => inBox(b, x, 60, z))) near.push(`${x},${z}`);
        // The bunkhouse's roof side is the Works' own wall.
        const wx = Math.min(Math.max(x, far.from[0]), far.to[0]);
        const wz = Math.min(Math.max(z, far.from[2]), far.to[2]);
        let top = far.to[1];
        while (world.getBlock(wx, top, wz) === Block.AIR) top--;
        for (let y = 48; y < 80; y++) {
          const leaves =
            world.getBlock(x, y - 1, z) === Block.LEAVES && world.getBlock(x, y, z) === Block.AIR;
          if (!leaves && !isStanding(walk, x, y, z)) continue;
          // From there to the wall's top: up a block, level, or so far down.
          if (top + 1 - y < 2 && gap <= ranges[Math.min(longest, Math.max(0, y - top - 1))])
            over.push(`${x},${y},${z}: wall to ${top}`);
        }
      }
    expect(near).toEqual([]);
    expect(over).toEqual([]);
    expect(works.to[0]).toBe(far.from[0] - 1);
  });
});
