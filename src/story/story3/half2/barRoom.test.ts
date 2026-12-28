// Story 3, second half, B5b: the Bar Room as built: lit, whole, no way in from the land (AC5b.3), what the window shows, the size of the chamber, the task and the map.
import { describe, expect, it } from 'vitest';
import { walkTo } from '../../../bot/walk';
import { WORLD_HEIGHT } from '../../../game/config';
import { duskDoorRig } from '../../../testing/duskDoorSite';
import { builtHall } from '../../../testing/hallSite';
import { type Cell, blockedAt } from '../../../testing/landSite';
import { mapContext } from '../../../testing/mapContext';
import { BLOCK_SOLID, Block } from '../../../world/blocks';
import { layoutOf } from '../../baseLayout';
import { storyMap } from '../../mapItems';
import { inBox } from '../../areas';
import { RESERVED } from '../reserved';
import { BAR_AREA, barPlacements } from './barRoom';
import { TASK_2 } from './book';
import { shaftPlacement } from './duskDoor';
import { HALF2 } from './values';
import { BAR_SEEN } from './voicesDoor';

const s = builtHall();
const { world, story } = s;
const cellsIn = ({ from: a, to: b }: { from: Cell; to: Cell }): Cell[] => {
  const out: Cell[] = [];
  for (let x = a[0]; x <= b[0]; x++)
    for (let z = a[2]; z <= b[2]; z++) for (let y = a[1]; y <= b[1]; y++) out.push([x, y, z]);
  return out;
};
const solid = ([x, y, z]: Cell): boolean => BLOCK_SOLID[world.getBlock(x, y, z)] === 1;
const from = (name: string): Cell => s.marker(name).from;

/** The rooms behind the door, down to the chamber. */
const WAY = [
  'hall-2.behind',
  ...['north', 'passage', 'stair', 'landing', 'doorway'].map((n) => `bar-way.${n}`),
];
const ROOMS = [...WAY, 'bar-room.way-in', 'bar-room.room', 'bar-room.outside'];
const CLOSED = [...ROOMS, 'bar-room.chamber', 'dusk-shaft.inside'];

describe('no way in from the land above (AC5b.3)', () => {
  const [kept] = RESERVED['under-tor'];

  it('all of it lies in the ground kept for it, five blocks and more under the slope', () => {
    for (const { at, template } of [...barPlacements(), shaftPlacement(HALF2.door)]) {
      if (typeof at === 'string' || !('length' in at) || at.length !== 3) throw new Error('at');
      const size = [
        template.layers[0].length,
        template.layers.length,
        template.layers[0][0].length,
      ];
      at.forEach((v, i) => {
        expect(v, `${template.id} ${i}`).toBeGreaterThanOrEqual(kept.from[i]);
        expect(v + size[i] - 1, `${template.id} ${i}`).toBeLessThanOrEqual(kept.to[i]);
      });
    }
    for (const name of [...ROOMS, 'bar-room.chamber'])
      for (const [x, y, z] of cellsIn(s.marker(name))) {
        if (solid([x, y, z]) || !solid([x, y + 1, z])) continue;
        // A lamp in the roof or a window's lintel is roof too.
        for (let up = 1; up <= 5; up++) {
          const c: Cell = [x, y + up, z];
          expect(solid(c), `${name} ${String(c)}`).toBe(true);
        }
      }
  });

  it('whoever digs everything that can be dug, from the sky down, comes into none of the rooms', () => {
    const { rig } = duskDoorRig({ built: s });
    const X = [kept.from[0] - 4, kept.to[0]] as const;
    const Z = [-79, -36] as const;
    const wide = X[1] - X[0] + 1;
    const deep = Z[1] - Z[0] + 1;
    const seen = new Uint8Array(wide * deep * WORLD_HEIGHT);
    const goes = (x: number, y: number, z: number): boolean =>
      !solid([x, y, z]) || !rig.session.protectedAt(x, y, z);
    // From the air over the slope; every cell once.
    const queue: number[] = [];
    const visit = (x: number, y: number, z: number): void => {
      if (x < X[0] || x > X[1] || z < Z[0] || z > Z[1] || y < 1 || y >= WORLD_HEIGHT) return;
      const k = (y * deep + (z - Z[0])) * wide + (x - X[0]);
      if (seen[k] || !goes(x, y, z)) return;
      seen[k] = 1;
      queue.push(x, y, z);
    };
    for (let x = X[0]; x <= X[1]; x++)
      for (let z = Z[0]; z <= Z[1]; z++) visit(x, WORLD_HEIGHT - 1, z);
    for (let i = 0; i < queue.length; i += 3) {
      const [x, y, z] = [queue[i], queue[i + 1], queue[i + 2]];
      visit(x + 1, y, z);
      visit(x - 1, y, z);
      visit(x, y + 1, z);
      visit(x, y - 1, z);
      visit(x, y, z + 1);
      visit(x, y, z - 1);
    }
    const reached = (c: Cell): boolean =>
      seen[(c[1] * deep + (c[2] - Z[0])) * wide + (c[0] - X[0])] === 1;
    // It did dig: right down to the box, on every side of it, and stands on the upper pane.
    expect(reached([kept.from[0] - 1, 39, -57])).toBe(true);
    expect(reached([312, kept.to[1] + 1, -59])).toBe(true);
    const [px, py, pz] = from('dusk-shaft.top');
    expect(reached([px, py + 1, pz])).toBe(true);
    for (const name of [...CLOSED, 'hall-2.before-door', 'hall-2.stretch'])
      for (const c of cellsIn(s.marker(name)))
        expect(reached(c), `${name} ${String(c)}`).toBe(false);
  });

  it('nothing of it breaks, and nothing stands on the pane or in the rooms', () => {
    const { rig } = duskDoorRig({ built: s });
    for (const name of [...CLOSED, 'hall-2.door', 'dusk-shaft.top', 'bar-room.window'])
      for (const c of cellsIn(s.marker(name))) expect(rig.session.protectedAt(...c)).toBe(true);
    const [x, y, z] = from('dusk-shaft.top');
    Object.assign(rig.pose, { x: x + 0.5, y: y + 1, z: z + 2.5 });
    expect(rig.place([x, y + 1, z])).toBe('protected');
  });

  it('the door is the only way: shut nobody walks through, open one walks to the last door', () => {
    const start = {
      x: from('hall-2.light')[0],
      y: from('hall-2.light')[1],
      z: from('hall-2.light')[2],
    };
    const land = { minX: 280, maxX: 345, minZ: -75, maxZ: -40, maxDrop: 1 };
    const [gx, gy, gz] = from('bar-room.last-door');
    const goal = (x: number, y: number, z: number): boolean => x === gx && y === gy && z === gz + 1;
    const read = { block: (x: number, y: number, z: number) => world.getBlock(x, y, z) };
    expect(walkTo(read, start, goal, land)).toBeNull();
    const door = cellsIn(s.marker('hall-2.door'));
    for (const c of door) world.setBlock(...c, Block.AIR);
    expect(walkTo(read, start, goal, land)).not.toBeNull();
    for (const c of door) world.setBlock(...c, Block.WARDSTONE);
    expect(world.verifyLight()).toBe(0);
  });
});

describe('the room before the choice', () => {
  it('has light everywhere, more than nothing at the first steps after the corner', () => {
    const light = (c: Cell): number => (world.getLight(...c) ?? 0) & 15;
    const room = cellsIn(s.marker('bar-room.room')).filter((c) => !solid(c));
    expect(Math.min(...room.map(light))).toBeGreaterThanOrEqual(3);
    const corner = cellsIn(s.marker('bar-way.passage')).filter(([x]) => x > 290);
    expect(Math.min(...corner.map(light))).toBeGreaterThanOrEqual(1);
  });

  it('the chamber: at most 250 cells, all of them in one box of at most 256, shut off', () => {
    const cells = cellsIn(s.marker('bar-room.chamber'));
    expect(cells.length).toBeLessThanOrEqual(256);
    const air = cells.filter((c) => !solid(c));
    expect(air.length).toBeLessThanOrEqual(250);
    expect(air.length).toBeGreaterThan(120);
    // No room of ours opens into it, and it opens nowhere.
    const inside = s.marker('bar-room.chamber');
    for (const [x, y, z] of air)
      for (const [dx, dy, dz] of [
        ...([
          [1, 0, 0],
          [-1, 0, 0],
          [0, 1, 0],
        ] as const),
        ...([
          [0, -1, 0],
          [0, 0, 1],
          [0, 0, -1],
        ] as const),
      ]) {
        const next: Cell = [x + dx, y + dy, z + dz];
        if (!inBox(inside, ...next)) expect(solid(next), String(next)).toBe(true);
      }
  });

  it('the chamber: dimmer than the room before it, and black round the corner', () => {
    const light = (c: Cell): number => (world.getLight(...c) ?? 0) & 15;
    const air = cellsIn(s.marker('bar-room.chamber')).filter((c) => !solid(c));
    // Nothing burns in there: only what the lamps over the window let in, enough to know the pack.
    expect(Math.max(...air.map(light))).toBeLessThanOrEqual(10);
    const [px, py, pz] = from('bar-room.pack');
    expect(light([px, py + 1, pz])).toBeGreaterThanOrEqual(3);
    const arm = air.filter(([, , z]) => z <= -63);
    expect(arm.length).toBeGreaterThan(20);
    expect(Math.max(...arm.map(light))).toBeLessThanOrEqual(1);
  });

  it('through the window one sees the bars, the pack, the bed and the ring, and no end of the chamber', () => {
    const read = (x: number, y: number, z: number): number => {
      const id = world.getBlock(x, y, z);
      return id === Block.GLASS ? Block.AIR : id;
    };
    const [wx, wy, wz] = from('bar-room.words');
    const eyes = [-3, -2, -1, 0, 1, 2, 3].flatMap((dz) =>
      [1, 2, 3].map((dx) => [wx + 0.5 - dx, wy + 1.62, wz + 0.5 + dz] as const),
    );
    const sees = ([x, y, z]: Cell): boolean =>
      eyes.some((eye) => blockedAt(read, eye, [x + 0.5, y + 0.5, z + 0.5]) === null);
    const { chamber } = { chamber: s.marker('bar-room.chamber') };
    expect(sees(from('bar-room.pack'))).toBe(true);
    const bars = cellsIn(s.marker('bar-room.bars')).filter((c) => solid(c));
    expect(bars).toHaveLength(6);
    expect(bars.filter(sees).length).toBeGreaterThanOrEqual(4);
    const tuft = cellsIn(chamber).filter((c) => world.getBlock(...c) === Block.TUFT_BLOCK);
    expect(tuft.some(sees)).toBe(true);
    // Its corner goes on where no eye at the window comes.
    const end: Cell = [chamber.from[0] + 1, chamber.from[1], chamber.from[2]];
    expect(solid(end)).toBe(false);
    expect(sees(end)).toBe(false);
  });

  it('the two levers do not move yet', () => {
    const r = duskDoorRig({ built: s });
    for (const side of ['left', 'right']) {
      const [x, y, z] = from(`bar-room.${side}-lever`);
      Object.assign(r.rig.pose, { x: x - 1.5, y: y - 1, z: z + 0.5 });
      r.rig.submit({ kind: 'pull', x, y, z });
      r.steps(5);
      expect(world.getBlock(x, y, z)).toBe(Block.LEVER_DOWN);
    }
  });

  it('the bowl binds: one wakes there; it is no stop of the road', () => {
    const r = duskDoorRig({ built: s });
    const [x, y, z] = from('bar-room.fire');
    Object.assign(r.rig.pose, { x: x + 0.5, y, z: z + 2.5 });
    expect(r.rig.submit({ kind: 'rest', x, y, z, bind: true })).toBe('ok');
    expect(r.rig.session.record.respawn).toEqual([x, y, z]);
    expect(story.fireRoad?.stops.map((stop) => stop.at)).not.toContain('bar-room.fire');
  });

  it('the task is done in the room, not before', () => {
    const r = duskDoorRig({ built: s });
    r.goTo('bar-way.landing');
    r.steps();
    expect(r.rig.has(BAR_SEEN)).toBe(false);
    r.goTo('bar-room.room', -3);
    r.steps();
    expect(r.rig.has(BAR_SEEN)).toBe(true);
    const task = story.book.tasks.find((t) => t.id === TASK_2.door);
    expect([task?.xp, task?.flag]).toEqual([40, BAR_SEEN]);
  });

  it('the map shows its outline alone, and not the chamber', () => {
    const { bare, marks, zones } = storyMap(story, layoutOf(story), {
      ...mapContext({ gen: 5 }),
      areas: { has: () => true, contains: (id) => id === BAR_AREA },
    });
    expect([bare, marks]).toEqual([true, []]);
    const shows = (c: Cell): boolean => zones.some((box) => inBox(box, ...c));
    expect([shows(from('bar-room.room')), shows(from('bar-room.chamber'))]).toEqual([true, false]);
  });
});
