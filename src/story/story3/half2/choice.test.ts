// Story 3, second half, B6a: the last choice: one lever counts, for everybody and for good, also of two pulled in one tick, after each other and after a reload (AC6a.3).
import { describe, expect, it } from 'vitest';
import { LEVER_REST_MS, SIM_HZ } from '../../../game/config';
import { NO_INPUT, playerIntersectsBlock, stepPlayer } from '../../../player/physics';
import { createPlayer } from '../../../player/player';
import { duskDoorRig } from '../../../testing/duskDoorSite';
import { BOTH_LEVERS, type BuiltHall, builtHall } from '../../../testing/hallSite';
import type { Cell } from '../../../testing/landSite';
import { barRoomOf } from '../../../testing/endingSite';
import type { Rig, RigGuest } from '../../../testing/netRig';
import { Block } from '../../../world/blocks';
import { type Side, leverOf } from './choice';
import { STORY_3_FULL } from './full';
import { HALF2 } from './values';
import { BARS_LIFT, CHOSEN, END_OPEN, END_SEALED } from './voicesEnd';

const SIDES = ['right', 'left'] as const;
const other = (side: Side): Side => (side === 'right' ? 'left' : 'right');
const pull = ([x, y, z]: Cell) => ({ kind: 'pull', x, y, z }) as const;
/** Steps until a lever can be pulled again. */
const REST = Math.ceil((LEVER_REST_MS / 1000) * SIM_HZ) + 1;
const both = (): BuiltHall => builtHall(HALF2, BOTH_LEVERS);

/** Somebody between the two levers, both in reach. */
function chooser(built: BuiltHall, flags?: readonly string[]) {
  const r = duskDoorRig({ built, ...(flags ? { flags } : {}) });
  const stand = r.cell('bar-room.words');
  Object.assign(r.rig.pose, { x: stand[0] - 0.2, y: stand[1], z: stand[2] + 0.5 });
  const lever = (side: Side): Cell => r.cell(leverOf(side));
  const at = (side: Side): number => built.world.getBlock(...lever(side));
  const ends = (): boolean[] => [END_OPEN, END_SEALED, CHOSEN].map((f) => r.rig.has(f));
  return { ...r, lever, at, ends, pull: (side: Side) => r.rig.submit(pull(lever(side))) };
}

describe('one who chooses', () => {
  it.each(SIDES)('the %s lever first: its ending, the other lever is stone at once', (side) => {
    const r = chooser(both());
    r.steps();
    expect(r.ends()).toEqual([false, false, false]);
    expect(r.pull(side)).toBe('ok');
    const ends = [side === 'right', side === 'left', true];
    expect(r.ends()).toEqual(ends);
    // In the same tick, before any step.
    expect(r.pull(other(side))).not.toBe('ok');
    r.steps(3);
    expect(r.ends()).toEqual(ends);
    expect([r.at(side), r.at(other(side))]).toEqual([Block.LEVER_UP, Block.WARDSTONE]);
    // Pushed back and pulled again it changes nothing more.
    for (let i = 0; i < 2; i++) {
      r.steps(REST);
      expect(r.pull(side)).toBe('ok');
    }
    r.steps(3);
    expect(r.ends()).toEqual(ends);
    expect(r.world.verifyLight()).toBe(0);
  });

  it.each(SIDES)('the %s lever, pushed back, saved and loaded: the same ending', (side) => {
    const built = both();
    const r = chooser(built);
    r.steps();
    r.pull(side);
    r.steps(REST);
    r.pull(side);
    r.steps();
    const flags = [...r.rig.session.flags];
    const again = chooser(built, flags);
    again.steps(3);
    expect(again.ends()).toEqual(r.ends());
    expect([again.at(side), again.at(other(side))]).toEqual([Block.LEVER_DOWN, Block.WARDSTONE]);
  });

  it('as the story is now: the right one lifts the bars and says so, the left one does not move', () => {
    const r = chooser(builtHall());
    r.steps();
    r.pull('left');
    r.steps(REST);
    expect(r.at('left')).toBe(Block.LEVER_DOWN);
    expect(r.rig.said).not.toContain(BARS_LIFT.en);
    expect(r.pull('right')).toBe('ok');
    r.steps(3);
    expect(r.ends()).toEqual([true, false, true]);
    expect(r.rig.said.filter((line) => line === BARS_LIFT.en)).toHaveLength(1);
    expect(r.at('left')).toBe(Block.WARDSTONE);
  });
});

describe('two in a room (AC6a.3)', () => {
  const room = () => barRoomOf(BOTH_LEVERS);
  const ends = (rig: Rig, g: RigGuest): boolean[][] => [
    [END_OPEN, END_SEALED].map((f) => rig.host.local.flags.has(f)),
    [END_OPEN, END_SEALED].map((f) => g.client.flags.has(f)),
  ];

  it.each(
    SIDES.flatMap((side) => (['together', 'after'] as const).map((when) => [side, when] as const)),
  )(
    'the host pulls the %s one, the guest the other, %s: one ending in both worlds',
    async (side, when) => {
      const { rig, g, cell } = await room();
      rig.host.local.submit(pull(cell(leverOf(side))));
      if (when === 'after') await rig.run(300);
      g.client.submit(pull(cell(leverOf(other(side)))));
      await rig.run(500);
      const want = [side === 'right', side === 'left'];
      expect(ends(rig, g)).toEqual([want, want]);
      expect(g.answers.at(-1)?.result.ok).toBe(false);
      const [x, , z] = cell(leverOf(side));
      g.world?.generate(Math.floor(x / 16), Math.floor(z / 16));
      for (const world of [rig.world, g.world])
        expect(SIDES.map((s) => world?.getBlock(...cell(leverOf(s))))).toEqual(
          SIDES.map((s) => (s === side ? Block.LEVER_UP : Block.WARDSTONE)),
        );
      expect(rig.guestHash(g)).toBe(rig.hostHash());
      const late = rig.guest();
      expect(await rig.join(late, 2000)).toBeNull();
      expect([END_OPEN, END_SEALED].map((f) => late.client.flags.has(f))).toEqual(want);
    },
  );

  it.each(SIDES)(
    'two guests in the same moment, the %s one sent first: whichever is heard first counts',
    async (side) => {
      const { rig, g, cell, join } = await room();
      const second = await join();
      g.client.submit(pull(cell(leverOf(side))));
      second.client.submit(pull(cell(leverOf(other(side)))));
      await rig.run(500);
      const [host, guest] = ends(rig, g);
      // Whichever message came first: exactly one, and the same for all three.
      expect(host.filter(Boolean)).toHaveLength(1);
      expect(guest).toEqual(host);
      expect(ends(rig, second)[1]).toEqual(host);
      expect([g, second].map((x) => x.answers.at(-1)?.result.ok).sort()).toEqual([false, true]);
      expect(rig.guestHash(second)).toBe(rig.hostHash());
    },
  );

  it('the cairn never appears in a player: each stone waits until who stands there has gone', async () => {
    const { rig, g, cell } = await barRoomOf(STORY_3_FULL);
    const parts = ['cairn-foot', 'cairn-middle', 'cairn-top', 'slate'].map((n) =>
      cell(`tor-crown.${n}`),
    );
    const [x, y, z] = cell('tor-crown.cairn-top');
    const pose = { x: x + 0.5, y: y - 2, z: z + 0.5, yaw: 0, pitch: 0 };
    g.client.setPose(pose, rig.net.nowMs, true);
    await rig.run(500);
    rig.host.local.submit(pull(cell(leverOf('right'))));
    await rig.run(1000);
    const there = (): number[] => parts.map((c) => rig.world.getBlock(...c));
    expect(rig.host.local.flags.has(END_OPEN)).toBe(true);
    expect(rig.world.getBlock(x, y - 2, z)).toBe(Block.AIR);
    expect(rig.world.getBlock(x, y - 1, z)).toBe(Block.AIR);
    g.client.setPose({ ...pose, x: x - 3.5 }, rig.net.nowMs, true);
    await rig.run(1000);
    const [foot, middle, top, slate] = there();
    expect([foot, middle, top, slate]).toEqual([
      ...[Block.STONE_BRICKS, Block.STONE_BRICKS, Block.STONE_BRICKS],
      Block.SLATE,
    ]);
    expect(rig.world.getBlock(x, y - 2, z)).toBe(Block.STONE_BRICKS);
    expect(rig.guestHash(g)).toBe(rig.hostHash());
  });

  // Who left the room there and comes back, or is seen late, can be inside the finished cairn.
  it('whoever is inside the cairn, whole or half built, can walk out of it', async () => {
    const { rig, cell } = await barRoomOf(STORY_3_FULL);
    rig.host.local.submit(pull(cell(leverOf('right'))));
    await rig.run(1000);
    const { world } = rig;
    const [x, y, z] = cell('tor-crown.cairn-top');
    const stones = [y, y - 1, y - 2].flatMap((cy) =>
      [x - 1, x, x + 1].map((cx) => [cx, cy] as const),
    );
    const built = stones.filter(([cx, cy]) => world.getBlock(cx, cy, z) === Block.STONE_BRICKS);
    expect(built).toHaveLength(7);
    const from = (px: number, pz: number, gone: (cx: number, cy: number) => boolean): number => {
      const isSolidAt = (cx: number, cy: number, cz: number): boolean =>
        world.isSolidAt(cx, cy, cz) && !(cz === z && gone(cx, cy));
      const ways = [0, 1, 2, 3].map((quarter) => {
        const p = createPlayer(px, y - 2, pz);
        p.yaw = (quarter * Math.PI) / 2;
        const move = { ...NO_INPUT, forward: 1 };
        for (let i = 0; i < SIM_HZ; i++)
          stepPlayer(p, move, { isSolidAt, isWaterAt: () => false }, 1 / SIM_HZ);
        const free = ![...stones, [x - 2, y - 2] as const].some(([cx, cy]) =>
          playerIntersectsBlock(p, cx, cy, z),
        );
        return free ? Math.hypot(p.x - px, p.z - pz) : 0;
      });
      return Math.max(...ways);
    };
    for (let px = x - 2.2; px <= x + 2.21; px += 0.2)
      for (const pz of [z - 0.2, z + 0.1, z + 0.5, z + 0.9, z + 1.2]) {
        const where = `${px.toFixed(1)}, ${pz.toFixed(1)}`;
        expect(
          from(px, pz, () => false),
          where,
        ).toBeGreaterThan(0.7);
        // Only what the body touched is gone: the top one is still over the head.
        expect(
          from(px, pz, (cx, cy) => cx === x && cy < y && cy > y - 3),
          where,
        ).toBeGreaterThan(0.7);
      }
  });
});
