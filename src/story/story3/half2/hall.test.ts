// Story 3, second half, B5a: the Quiet Hall as built: dark steps, walls between all rooms, the ground kept for it (AC5a.1), and the same with other rows (AC5a.8).
import { describe, expect, it } from 'vitest';
import { safeLight } from '../../../enemies/safeLight';
import { type BuiltHall, OTHER_HALLS, builtHall, rowOf, rowed } from '../../../testing/hallSite';
import type { Cell } from '../../../testing/plainHall';
import { BLOCK_SOLID, Block } from '../../../world/blocks';
import { inBox } from '../../areas';
import { checkStory } from '../../check';
import { RESERVED } from '../reserved';
import { DUSK_SLIDE } from './duskDoor';
import { fullStory } from './full';
import { HALL_ROWS, STRETCH_ROOMS, hallPlacements, rowRooms } from './hall';
import { HALF2, type Half2Values } from './values';

const PARTS = [1, 2] as const;

function cellsIn({ from, to }: { from: Cell; to: Cell }): Cell[] {
  const out: Cell[] = [];
  for (let x = from[0]; x <= to[0]; x++)
    for (let z = from[2]; z <= to[2]; z++)
      for (let y = from[1]; y <= to[1]; y++) out.push([x, y, z]);
  return out;
}
const solid = ({ world }: BuiltHall, [x, y, z]: Cell): boolean =>
  BLOCK_SOLID[world.getBlock(x, y, z)] === 1;
const safe = ({ world }: BuiltHall, [x, y, z]: Cell): boolean =>
  safeLight(world.getLight(x, y, z) ?? 0, true);
/** Torches in a row's cups, `act`, and out again. */
function withFire(s: BuiltHall, cells: readonly Cell[], act: () => void): void {
  for (const c of cells) s.world.setBlock(...c, Block.TORCH);
  act();
  for (const c of cells) s.world.setBlock(...c, Block.AIR);
}
const roomsOf = (values: Half2Values): string[] => [
  ...PARTS.flatMap((part) => HALL_ROWS.flatMap((name) => rowRooms(values, part, name))),
  ...STRETCH_ROOMS,
  // Behind the Dusk Door (B5b): `barRoom.test.ts`.
  'hall-2.behind',
  ...['hall-1.start', 'hall-1.run', 'hall-rest.room', 'hall-rest.stair', 'hall-rest.run'],
  'hall-stair.stair',
  ...[1, 2].flatMap((part) => HALL_ROWS.map((name) => `hall-rest.way-${part}-${name}`)),
];

describe.each(Object.entries({ 'as the values say': HALF2, ...OTHER_HALLS }))(
  'the Hall %s (AC5a.1, AC5a.8)',
  (_, values) => {
    const s = builtHall(values);

    it('passes the check of the stories', () => {
      expect(checkStory(fullStory(values))).toEqual({ ok: true, errors: [], warnings: [] });
    });

    it.each(PARTS.flatMap((part) => HALL_ROWS.map((name) => [part, name] as const)))(
      'half %i, %s: so many dark steps, every light safe, whole floor',
      (part, name) => {
        const { cells, lights } = s.row(part, name);
        const { runs, steps } = values.hall[`half${part}`][name];
        for (const [x, y, z] of cells) {
          expect(solid(s, [x, y - 1, z]), String([x, z])).toBe(true);
          for (const up of [0, 1, 2]) expect(solid(s, [x, y + up, z])).toBe(false);
        }
        const cups = lights.filter((l) => l.cup).map((l) => l.cell);
        expect(cups).toHaveLength(part === 1 && values.hall.half1.lit ? 0 : runs);
        withFire(s, cups, () => {
          const dark = lights
            .slice(1)
            .map(
              ({ at }, k) => cells.slice(lights[k].at, at).filter((cell) => !safe(s, cell)).length,
            );
          expect(dark).toEqual(Array.from({ length: runs }, () => steps));
          for (const { at } of lights) expect(safe(s, cells[at])).toBe(true);
        });
        expect(s.world.verifyLight()).toBe(0);
      },
    );

    it('between a shorter row and the rest room it is light before any cup burns', () => {
      const [doorway] = s.marker('hall-rest.way-1-middle').from;
      for (const part of PARTS)
        for (const name of HALL_ROWS) {
          const { cells } = s.row(part, name);
          const [x, y, z] = part === 1 ? cells[cells.length - 1] : cells[0];
          if (x + 1 === doorway) continue;
          for (let at = x + 1; at <= doorway; at++) expect(safe(s, [at, y, z]), `${at}`).toBe(true);
        }
    });

    it('no cell belongs to two rooms, and nothing opens but into a room of the Hall', () => {
      const rooms = roomsOf(values).map((name) => ({ name, cells: cellsIn(s.marker(name)) }));
      const known = new Map<string, string>();
      for (const { name, cells } of rooms)
        for (const c of cells) {
          expect(known.get(String(c)), `${name} ${String(c)}`).toBeUndefined();
          known.set(String(c), name);
        }
      // The mouth, what the two doors of the side stair and the slide fill, the passage in the next template.
      const ways = [
        'fire-room.mouth',
        'fire-room.stair-door',
        'hall-rest.stair-door',
        DUSK_SLIDE,
        'bar-way.north',
      ];
      for (const name of ways) for (const c of cellsIn(s.marker(name))) known.set(String(c), name);
      for (const c of cellsIn(s.marker('fire-room.stair-door')))
        known.set(String([c[0], c[1], c[2] + 1]), 'behind the door');
      for (const { cells } of rooms)
        for (const c of cells) {
          if (solid(s, c)) continue;
          for (const [axis, d] of [
            ...[[0, 1] as const, [0, -1] as const, [1, 1] as const],
            ...[[1, -1] as const, [2, 1] as const, [2, -1] as const],
          ]) {
            const next = c.map((v, i) => v + (i === axis ? d : 0)) as unknown as Cell;
            if (!known.has(String(next))) expect(solid(s, next), String(next)).toBe(true);
          }
        }
    });

    it('a row and the next touch only where they begin, end, or at the last cup', () => {
      for (const part of PARTS) {
        const [middle, aisle] = HALL_ROWS.map((name) =>
          rowRooms(values, part, name).map((marker) => ({ marker, box: s.marker(marker) })),
        );
        const met = middle.flatMap((a) =>
          aisle.flatMap((b) => {
            const apart = [0, 2].map((i) =>
              Math.max(b.box.from[i] - a.box.to[i], a.box.from[i] - b.box.to[i]),
            );
            // Side by side: no block of wall between them.
            return Math.max(...apart) === 1 && Math.min(...apart) < 1 ? [[a.marker, b.marker]] : [];
          }),
        );
        expect(met).toEqual(part === 1 ? [] : [['hall-2.middle', 'hall-2.aisle-leg']]);
      }
    });

    it('all of it lies in the ground kept for it, with five blocks of ground over it', () => {
      const [kept] = RESERVED['under-tor'];
      for (const { at, template } of hallPlacements(values)) {
        if (typeof at === 'string' || !('length' in at) || at.length !== 3) throw new Error('at');
        // Turned by a quarter: the drawing's depth runs along x.
        const size = [
          template.layers[0].length,
          template.layers.length,
          template.layers[0][0].length,
        ];
        at.forEach((v, i) => {
          expect(v, `${i}`).toBeGreaterThanOrEqual(kept.from[i]);
          expect(v + size[i] - 1, `${i}`).toBeLessThanOrEqual(kept.to[i]);
        });
      }
      const above = [
        'bar-room.room',
        'bar-room.outside',
        'bar-room.chamber',
        'bar-room.way-in',
        // The way to the crown (B6a).
        'crown-way.lane',
        'crown-foot.mouth',
      ].map(s.marker);
      const under = (x: number, z: number): boolean =>
        above.some((box) => inBox(box, x, box.from[1], z));
      for (const name of roomsOf(values)) {
        const { from, to } = s.marker(name);
        for (let x = from[0]; x <= to[0]; x++)
          for (let z = from[2]; z <= to[2]; z++) {
            let y = to[1];
            // The shaft before the Dusk Door goes up to the slope (B5b).
            if (inBox(s.marker(DUSK_SLIDE), x, y + 1, z)) continue;
            while (!solid(s, [x, y + 1, z])) y++;
            // Under the Bar Room (B5b) and the crown's lane (B6a) their own floor lies over the roof.
            const least = under(x, z) ? 3 : 5;
            for (let up = 1; up <= least; up++)
              expect(solid(s, [x, y + up, z]), `${name} ${x},${y + up},${z}`).toBe(true);
          }
      }
    });
  },
);

it('rows that do not fit the drawing are refused', () => {
  for (const [middle, aisle] of [
    [rowOf(2, 10), rowOf(3, 7)],
    [rowOf(2, 9), rowOf(4, 4)],
    [rowOf(2, 9), rowOf(2, 11)],
  ])
    expect(() => fullStory(rowed(middle, aisle))).toThrow('no room in the Hall');
});
