// Story 3, second half, B5a: the Quiet Hall in use: where fire stands, the one flame (AC5a.5), the lever and the side stair (AC5a.6), the task, the map.
import { describe, expect, it } from 'vitest';
import { walkTo } from '../../../bot/walk';
import { safeLight } from '../../../enemies/safeLight';
import { campfireStand } from '../../../health/respawn';
import { COURT_FLAGS, FULL_STORES } from '../../../testing/courtRun';
import { builtHall, lightHall } from '../../../testing/hallSite';
import { type Cell, landWorld, shoreRig } from '../../../testing/landSite';
import { mapContext } from '../../../testing/mapContext';
import { Block, isSolid } from '../../../world/blocks';
import type { World } from '../../../world/World';
import { layoutOf } from '../../baseLayout';
import { storyMap } from '../../mapItems';
import { TASK_2 } from './book';
import { STORY_3_FULL } from './full';
import { HALL_ROWS, SIDE_STAIR, hallCups, rowRooms } from './hall';
import { HALF2 } from './values';
import { GATE_OPEN } from './voicesTor';

const s = builtHall();
const { story } = s;
const from = (name: string): Cell => s.marker(name).from;
const FLAGS = [...COURT_FLAGS, GATE_OPEN];
const LEVER = from('hall-rest.lever');
const PAST_GATE = { ...FULL_STORES, done: [...FULL_STORES.done, TASK_2.gate] };
const TORCHES = [{ item: Block.TORCH, count: 64 }];

function cellsIn({ from: a, to: b }: { from: Cell; to: Cell }): Cell[] {
  const out: Cell[] = [];
  for (let x = a[0]; x <= b[0]; x++)
    for (let z = a[2]; z <= b[2]; z++) for (let y = a[1]; y <= b[1]; y++) out.push([x, y, z]);
  return out;
}
/** Somebody with torches in the Hall, in a world of their own or in the given one. */
function inHall(world: World = builtHall().world, flags: readonly string[] = FLAGS) {
  const rig = shoreRig({ world, story, flags, items: TORCHES, progress: PAST_GATE });
  const reach = ([x, y, z]: Cell): void => {
    Object.assign(rig.pose, { x: x + 0.5, y, z: z + 0.5 });
    rig.at(0.25);
  };
  /** From two steps beside the cup, on its lane. */
  const light = (cup: Cell): string => {
    reach([cup[0] + 1, cup[1], cup[2]]);
    return rig.place(cup);
  };
  const burning = (cups: readonly string[]): string[] =>
    cups.filter((name) => rig.world.getBlock(...from(name)) === Block.TORCH);
  const pull = (): string => {
    const [x, y, z] = LEVER;
    reach([x, y - 1, z - 1]);
    const answer = rig.submit({ kind: 'pull', x, y, z });
    rig.at(0.25);
    return answer;
  };
  return { rig, reach, light, burning, pull };
}
const safe = (world: World, [x, y, z]: Cell): boolean =>
  safeLight(world.getLight(x, y, z) ?? 0, true);
const [FIRST, SECOND] = [hallCups(HALF2, 1), hallCups(HALF2, 2)];

const { from: a, to: b } = s.marker('fire-room.room');
const fire = { x: a[0], y: a[1], z: b[2] };
const LAND = { minX: 280, maxX: 345, minZ: -70, maxZ: -8 };
const rest = s.marker('hall-rest.room');
const atRest = (x: number, y: number, z: number): boolean =>
  y === rest.from[1] && [x, z].every((v, i) => v >= rest.from[2 * i] && v <= rest.to[2 * i]);
/** The way from the fire to the rest room over lit cells alone. */
const litWay = (world: World, start: { x: number; y: number; z: number } = fire) =>
  walkTo({ block: (x, y, z) => world.getBlock(x, y, z) }, start, atRest, {
    ...LAND,
    maxDrop: 1,
    allowed: (x, y, z) => safe(world, [x, y, z]),
  });

describe('where fire stands', () => {
  it('in the cups of the rows and nowhere else, not in the rest room either; nobody digs', () => {
    const { rig, reach, light } = inHall();
    const cups = new Set([...FIRST, ...SECOND].map((name) => String(from(name))));
    // Two and three in the first half; in the second one and two, and the last, which they share.
    expect([FIRST.length, SECOND.length]).toEqual([5, 4]);
    const rooms = [
      ...[1, 2].flatMap((part) =>
        HALL_ROWS.flatMap((row) => rowRooms(HALF2, part === 1 ? 1 : 2, row)),
      ),
      ...['hall-1.start', 'hall-2.stretch', 'hall-2.before-door', 'hall-rest.room'],
    ];
    for (const c of rooms.map(s.marker).flatMap(cellsIn)) {
      expect(rig.session.protectedAt(...c)).toBe(true);
      if (c[1] !== LEVER[1] - 1 || cups.has(String(c)) || (c[0] + c[2]) % 3 !== 0) continue;
      reach([c[0], c[1], c[2] + 1]);
      expect(rig.place(c), String(c)).toBe('protected');
    }
    for (const name of FIRST) expect(light(from(name)), name).toBe('ok');
  });
});

describe('the one flame (AC5a.5)', () => {
  it('the next cup lit puts the last out, along both rows; the first half’s cups stay', () => {
    const { rig, light, burning } = inHall();
    for (const name of FIRST) expect(light(from(name))).toBe('ok');
    for (const name of [...SECOND, ...SECOND]) {
      if (burning([name]).length > 0) continue;
      expect(light(from(name)), name).toBe('ok');
      expect(burning(SECOND)).toEqual([name]);
    }
    expect(burning(FIRST)).toEqual(FIRST);
    expect(rig.world.verifyLight()).toBe(0);
  });

  it('also after a reload', () => {
    const before = inHall();
    before.light(from(FIRST[0]));
    before.light(from(SECOND[0]));
    const world = landWorld(before.rig.world, STORY_3_FULL);
    lightHall(world);
    const { rig, light, burning } = inHall(world);
    expect(burning([...FIRST, ...SECOND])).toEqual([FIRST[0], SECOND[0]]);
    expect(light(from(SECOND[1]))).toBe('ok');
    expect(burning([...FIRST, ...SECOND])).toEqual([FIRST[0], SECOND[1]]);
    expect(rig.world.verifyLight()).toBe(0);
  });
});

describe('the rest room and the side stair (AC5a.6)', () => {
  it('the rest room is lit wherever one stands, and has no fire', () => {
    const cells = cellsIn(rest);
    const floor = cells.filter((c) => c[1] === rest.from[1]);
    expect(floor.filter((c) => !safe(s.world, c))).toEqual([]);
    expect(cells.filter((c) => s.world.getBlock(...c) !== Block.AIR)).toEqual([]);
  });

  it('shut until the lever is pulled; then lit from end to end, up and down, for good', () => {
    const { rig, pull } = inHall();
    const doors = ['hall-rest.stair-door', 'fire-room.stair-door'].map(s.marker).flatMap(cellsIn);
    for (const c of doors) expect(isSolid(rig.world.getBlock(...c))).toBe(true);
    expect(litWay(rig.world)).toBeNull();
    expect(pull()).toBe('ok');
    expect(rig.has(SIDE_STAIR)).toBe(true);
    for (const c of doors) expect(rig.world.getBlock(...c)).toBe(Block.AIR);
    expect(litWay(rig.world)).not.toBeNull();
    const stairs = ['hall-rest.stair', 'hall-rest.run', 'hall-1.run', 'hall-stair.stair'];
    const steps = stairs
      .map(s.marker)
      .flatMap(cellsIn)
      .filter(
        ([x, y, z]) =>
          rig.world.getBlock(x, y, z) === Block.AIR && isSolid(rig.world.getBlock(x, y - 1, z)),
      );
    expect(steps.length).toBeGreaterThan(100);
    expect(steps.filter((c) => !safe(rig.world, c))).toEqual([]);
    const back = walkTo(
      { block: (x, y, z) => rig.world.getBlock(x, y, z) },
      { x: rest.to[0], y: rest.from[1], z: rest.from[2] },
      (x, y, z) => x === fire.x && y === fire.y && z === fire.z,
      { ...LAND, maxDrop: 1, allowed: (x, y, z) => safe(rig.world, [x, y, z]) },
    );
    expect(back).not.toBeNull();
    // Down again: the stair stays.
    expect(pull()).not.toBe('none');
    for (const c of doors) expect(rig.world.getBlock(...c)).toBe(Block.AIR);
    expect(rig.world.verifyLight()).toBe(0);
    const later = landWorld(rig.world, STORY_3_FULL);
    lightHall(later);
    const again = inHall(later, [...rig.session.flags]);
    expect(litWay(again.rig.world)).not.toBeNull();
  });
});

describe('a death in the second half (AC5a.6)', () => {
  it('one wakes at the bowl and is in the rest room again by the side stair, without one dark step', () => {
    const { rig, reach, light, pull } = inHall();
    const { session, world } = rig;
    const [x, y, z] = from('fire-room.fire');
    reach([x, y, z + 2]);
    expect(rig.submit({ kind: 'rest', x, y, z, bind: true })).toBe('ok');
    expect(pull()).toBe('ok');
    expect(light(from(SECOND[0]))).toBe('ok');
    // On into the dark behind that cup.
    const [cx, cy, cz] = from(SECOND[0]);
    reach([cx - 9, cy, cz + 1]);
    expect(safe(world, [cx - 9, cy, cz + 1])).toBe(false);
    const full = session.record.health;
    expect(session.damage({ cause: 'creature', amount: full })).toBe(true);
    // The record is that of the waking already.
    expect(session.record.health).toBeGreaterThan(0);
    expect(session.record.health).toBeLessThan(full);
    const stand = campfireStand(session.record.respawn, world);
    if (!stand) throw new Error('nowhere to wake');
    const wake = { x: Math.floor(stand.x), y: stand.y, z: Math.floor(stand.z) };
    expect(cellsIn(s.marker('fire-room.room'))).toContainEqual([wake.x, wake.y, wake.z]);
    expect(rig.has(SIDE_STAIR)).toBe(true);
    expect(litWay(world, wake)).not.toBeNull();
    expect(world.verifyLight()).toBe(0);
  });
});

describe('the task and the map', () => {
  it('done at the last cup, once', () => {
    const { rig, reach } = inHall();
    reach(from('hall-2.stretch'));
    expect(rig.session.progress.done).not.toContain(TASK_2.hall);
    reach(from('hall-2.end'));
    rig.at(0.25);
    expect(rig.session.progress.done).toContain(TASK_2.hall);
  });

  it('inside, nothing but the outline; the side stair shows its own alone', () => {
    const map = (area: string) =>
      storyMap(story, layoutOf(story), {
        ...mapContext({ gen: 5 }),
        areas: { has: () => true, contains: (id) => id === area },
      });
    const [hall, stair] = [map('hall'), map('hall-stair')];
    for (const { bare, marks } of [hall, stair]) expect([bare, marks]).toEqual([true, []]);
    const [x, y, z] = from('hall-1.run');
    const holds = (zones: typeof hall.zones): boolean =>
      zones.some((box) => [x, y, z].every((v, i) => v >= box.from[i] && v <= box.to[i]));
    expect([holds(hall.zones), holds(stair.zones)]).toEqual([false, true]);
  });
});
