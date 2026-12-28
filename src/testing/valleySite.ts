// Test helper: the Hall and the Bar Room after one of the two levers, and what a slate says then (Story 3, second half, B6a, B6b).
import { expect } from 'vitest';
import { walkTo } from '../bot/walk';
import { layoutOf } from '../story/baseLayout';
import { evalCondition } from '../story/conditions';
import { SignIndex, type SignView } from '../story/signs';
import { type Side, leverOf } from '../story/story3/half2/choice';
import { STORY_3_FULL } from '../story/story3/half2/full';
import { duskDoorRig } from './duskDoorSite';
import { BAR_FLAGS } from './endingSite';
import { type BuiltHall, builtHall } from './hallSite';
import type { Cell } from './landSite';
import { mapContext } from './mapContext';

export const cellsOf = ({ from: a, to: b }: { from: Cell; to: Cell }): Cell[] => {
  const out: Cell[] = [];
  for (let y = a[1]; y <= b[1]; y++)
    for (let z = a[2]; z <= b[2]; z++) for (let x = a[0]; x <= b[0]; x++) out.push([x, y, z]);
  return out;
};

export interface AfterLever {
  readonly s: BuiltHall;
  readonly r: ReturnType<typeof duskDoorRig>;
  /** The blocks of a marker's cells. */
  blocks(name: string): number[];
  /** A marker's lowest cell, moved. */
  beside(name: string, dx: number, dz: number): Cell;
  /** Whether one can walk there under the Tor. */
  walks(from: Cell, to: Cell): boolean;
}

/** Somebody stood in the Bar Room and pulled this lever. */
export function afterLever(side: Side): AfterLever {
  const s = builtHall();
  const r = duskDoorRig({ built: s, flags: BAR_FLAGS });
  r.goTo('bar-room.words');
  r.steps();
  const [x, y, z] = r.cell(leverOf(side));
  expect(r.rig.submit({ kind: 'pull', x, y, z })).toBe('ok');
  r.steps(3);
  return {
    s,
    r,
    blocks: (name) => cellsOf(s.marker(name)).map((c) => s.world.getBlock(...c)),
    beside: (name, dx, dz) => {
      const [mx, my, mz] = s.marker(name).from;
      return [mx + dx, my, mz + dz];
    },
    walks: (from, to) =>
      walkTo(
        { block: (bx, by, bz) => s.world.getBlock(bx, by, bz) },
        { x: from[0], y: from[1], z: from[2] },
        (cx, cy, cz) => cx === to[0] && cy === to[1] && cz === to[2],
        { minX: 280, maxX: 345, minZ: -75, maxZ: -10, maxDrop: 3 },
      ) !== null,
  };
}

/** What a sign of the full story shows with these flags: its own words and the newest. */
export function pageOf(marker: string, flags: readonly string[]): SignView {
  const layout = layoutOf(STORY_3_FULL);
  const signs = new SignIndex(STORY_3_FULL.signs ?? [], layout, STORY_3_FULL.newest);
  const at = layout.markers.get(marker)?.from ?? expect.fail(marker);
  const sign = signs.signAt(...at) ?? expect.fail(marker);
  const own = { id: sign.id, title: sign.title ?? null, lines: sign.texts[0].lines };
  const ctx = mapContext({ flags: new Set(flags), gen: 5 });
  return signs.withNewest(
    own,
    signs.newestIndex(sign, (rule) => evalCondition(rule, ctx)),
  );
}
