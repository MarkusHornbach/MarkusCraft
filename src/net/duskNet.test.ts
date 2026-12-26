// Story 3 A2: the door that opens in the dark in a room: the host far away, guests in the hall, late poses.
import { describe, expect, it } from 'vitest';
import { CampPlanner, campPlanner } from '../creatures/camps';
import { CreatureSim } from '../creatures/CreatureSim';
import { DEATH_OVERLAY_MS, HEALTH_MAX, SPRINT_SPEED } from '../game/config';
import { playerIntersectsBlock } from '../player/physics';
import { KIT_DUSK } from '../story/testStories';
import { DAY, NIGHT, TORCHES, duskCell, lightHall } from '../testing/duskSite';
import { Rig, type RigGuest, type RigOptions } from '../testing/netRig';
import type { Cell } from '../testing/toolsSite';
import { Block } from '../world/blocks';

const DOOR = duskCell('door');
const SHUTS = 'Stone moves. The door is shut again.';
const HALF = 500;
/** What the light may take to be lit again in the side world, one chunk a creature tick. */
const LIT = 1500;

interface Room {
  rig: Rig;
  gs: RigGuest[];
  /** What a guest does with a cell of the hall; the answer's result. */
  place: (g: RigGuest, name: string) => Promise<boolean>;
  open: () => boolean;
  /** The clock goes on; the Murklings of the hall bite, but nobody dies of it. */
  run: (ms: number) => Promise<void>;
}

/** A room whose host stands 200 blocks away (or, `near`, has the hall loaded and lit itself). */
async function room(guests: number, o: RigOptions & { near?: boolean } = {}): Promise<Room> {
  const { near, ...options } = o;
  const { seed, id, base } = KIT_DUSK;
  const natural = campPlanner(seed, { version: 5, story: id, base });
  const [x, y, z] = duskCell('start');
  const far = { x: x - 200, y: 60, z, yaw: 0, pitch: 0 };
  const rig = new Rig({
    story: KIT_DUSK,
    mode: 'gathering',
    creatures: new CreatureSim(new CampPlanner(natural.terrain, natural.spawn, undefined, false)),
    timeouts: false,
    frozen: true,
    time: DAY,
    hostChunks: near ? 5 : 0,
    hostCenter: near ? [1, 0] : [Math.floor(far.x / 16), 0],
    ...options,
  });
  if (near) lightHall(rig.world);
  rig.hostPose = near ? { ...far, x: x + 0.5, y, z: z + 0.5 } : far;
  await rig.open();
  const gs: RigGuest[] = [];
  for (let i = 0; i < guests; i++) {
    const g = rig.guest();
    expect(await rig.join(g, 2000)).toBeNull();
    gs.push(g);
    const door = rig.host.guestRecordDoor(g.client.selfId ?? 0);
    door?.replaceRecord({ ...door.record, slots: door.record.slots.map(() => TORCHES) });
  }
  const run = async (ms: number): Promise<void> => {
    for (let left = ms; left > 0; left -= 200) {
      for (const g of gs) {
        const door = rig.host.guestRecordDoor(g.client.selfId ?? 0);
        if (door) door.replaceRecord({ ...door.record, health: HEALTH_MAX });
      }
      await rig.run(Math.min(left, 200));
    }
  };
  const at = ([dx, dy, dz]: Cell): number => {
    const [cx, cz] = [Math.floor(dx / 16), Math.floor(dz / 16)];
    const edit = rig.world.edits
      .get(`${cx},${cz}`)
      ?.get(dx - cx * 16 + (dz - cz * 16) * 16 + dy * 256);
    return edit ?? Block.WARDSTONE_BRICKS;
  };
  return {
    rig,
    gs,
    run,
    open: () => at(DOOR) === Block.AIR && at([DOOR[0], DOOR[1] + 1, DOOR[2]]) === Block.AIR,
    async place(g, name) {
      const [cx, cy, cz] = duskCell(name);
      const before = g.answers.length;
      g.client.submit({ kind: 'place', x: cx, y: cy, z: cz, slot: 0 });
      await rig.run(200);
      return g.answers[before]?.result.ok ?? false;
    },
  };
}

/** Puts a guest into the middle of a marker's lowest cell. */
function goTo(r: Room, g: RigGuest, name: string, dx = 0, tp = true): void {
  const [x, y, z] = duskCell(name);
  g.client.setPose({ x: x + 0.5 + dx, y, z: z + 0.5, yaw: 0, pitch: 0 }, r.rig.net.nowMs, tp);
}

async function pull(r: Room, g: RigGuest): Promise<void> {
  goTo(r, g, 'cup-3');
  await r.run(400);
  const [x, y, z] = duskCell('lever');
  const before = g.answers.length;
  g.client.submit({ kind: 'pull', x, y, z });
  await r.run(600);
  expect(g.answers[before]?.result.ok).toBe(true);
}

/** Times the door changed on a guest's screen. */
const moves = (g: RigGuest): number =>
  g.blocks.filter((list) => list.some((c) => c.x === DOOR[0] && c.y === DOOR[1] && c.z === DOOR[2]))
    .length;

describe('what lights the door for a guest (A2 AC2.4)', () => {
  // [case, time of day, slide shut, cup lit, does it open]
  const cases: [string, number, boolean, string | null, boolean][] = [
    ['a torch in the last cup', NIGHT, true, 'cup-3', false],
    ['the slide open by day', DAY, false, null, false],
    ['the slide open by night', NIGHT, false, null, true],
    ['the slide shut, a torch only in the hand', DAY, true, null, true],
    ['a torch in the second cup', DAY, true, 'cup-2', true],
    ['another torch in the room behind', DAY, true, 'room', true],
  ];
  for (const near of [false, true])
    it.each(cases)(
      `${near ? 'host near' : 'host far away'}: %s`,
      async (_, time, shut, cup, opens) => {
        const r = await room(1, { time, near });
        const [g] = r.gs;
        if (shut) await pull(r, g);
        if (cup === 'room') {
          // No player can set one there: the host's test tool does, for everybody.
          const [x, y, z] = duskCell('room');
          const torch = { x, y, z, id: Block.TORCH };
          r.rig.world.setBlock(x, y, z, Block.TORCH);
          r.rig.host.broadcastBlocks([torch]);
        } else if (cup) {
          goTo(r, g, cup);
          await r.run(100);
          expect(await r.place(g, cup)).toBe(true);
        }
        goTo(r, g, 'light');
        // A room that nobody was in has its hall lit first: until then nothing opens.
        await r.run(LIT);
        expect(r.open()).toBe(opens);
        const before = moves(g);
        await r.run(5000);
        expect([r.open(), moves(g)]).toEqual([opens, before]);
        expect(r.rig.host.creatures?.side.world.verifyLight()).toBe(0);
      },
    );

  it('dark and somebody there: open in half a second; the torch back: shut in half a second', async () => {
    const r = await room(2);
    const [a, b] = r.gs;
    await pull(r, a);
    goTo(r, a, 'cup-3');
    goTo(r, b, 'cup-3', -1);
    await r.run(LIT);
    expect(r.open()).toBe(false);
    goTo(r, b, 'light');
    await r.run(HALF);
    expect(r.open()).toBe(true);
    const [x, y, z] = duskCell('cup-3');
    a.client.submit({ kind: 'place', x, y, z, slot: 0 });
    await r.run(HALF);
    expect(r.open()).toBe(false);
    for (const g of r.gs) expect(g.flagReports.at(-1)?.said).toEqual([SHUTS]);
  });

  it('never says open while the hall is not lit yet, and unlit light shuts nothing', async () => {
    const r = await room(1, { time: NIGHT });
    const [g] = r.gs;
    goTo(r, g, 'light');
    await r.run(60);
    const side = r.rig.host.creatures?.side;
    expect(side?.getLight(...duskCell('light'))).toBeNull();
    expect(r.open()).toBe(false);
    await r.run(LIT);
    expect(r.open()).toBe(true);
  });

  it('a host without frames: evening opens the door before a guest who stands still', async () => {
    const r = await room(1, { frozen: true });
    const [g] = r.gs;
    goTo(r, g, 'light');
    await r.run(LIT);
    expect(r.open()).toBe(false);
    r.rig.host.setTime(NIGHT);
    await r.run(HALF);
    expect(r.open()).toBe(true);
  });
});

describe('several people at the door (A2 AC2.4)', () => {
  it('one in the stretch and one elsewhere: it stays open without flickering', async () => {
    const r = await room(2);
    const [a, b] = r.gs;
    await pull(r, a);
    goTo(r, a, 'light');
    goTo(r, b, 'cup-1');
    await r.run(LIT);
    expect(r.open()).toBe(true);
    const before = moves(a);
    for (let t = 0; t < 10_000; t += 50) {
      goTo(r, a, 'light', -((t / 50) % 40) / 10, false);
      goTo(r, b, 'cup-1', ((t / 50) % 60) / 10, false);
      await r.run(50);
    }
    expect(r.open()).toBe(true);
    expect(moves(a) - before).toBe(0);
  });

  it('nobody but the dead before it: it shuts, and opens for the one who comes back', async () => {
    const r = await room(1);
    const [g] = r.gs;
    await pull(r, g);
    goTo(r, g, 'light');
    await r.run(LIT);
    expect(r.open()).toBe(true);
    const door = r.rig.host.guestRecordDoor(g.client.selfId ?? 0);
    door?.replaceRecord({ ...door.record, health: 1 });
    g.client.submit({ kind: 'hurt', cause: 'drown' });
    await r.rig.run(HALF);
    expect(g.records.at(-1)?.health).toBeGreaterThan(1);
    expect(r.open()).toBe(false);
    // It lies there until it wakes elsewhere, however long its screen takes.
    await r.rig.run(DEATH_OVERLAY_MS + 1000);
    expect(r.open()).toBe(false);
    goTo(r, g, 'light');
    await r.rig.run(HALF);
    expect(r.open()).toBe(true);
  });

  it('waits for a guest in the doorway; nobody ends inside it, late poses or not', async () => {
    let gaveWay = 0;
    for (const delay of [10, 80, 200]) {
      const r = await room(2, { minDelayMs: delay, maxDelayMs: delay + 20 });
      const [a, b] = r.gs;
      await pull(r, a);
      goTo(r, b, 'light');
      await r.run(LIT + 4 * delay);
      expect(r.open()).toBe(true);
      const [x, y, z] = duskCell('cup-3');
      // Stop at every place around the sill: on its near side, in it, on its far edge.
      for (const stop of [0.3, 0.6, 1, 1.4]) {
        goTo(r, b, 'light');
        a.client.submit({ kind: 'startBreak', x, y, z });
        await r.run(1000 + 4 * delay);
        a.client.submit({ kind: 'break', x, y, z });
        await r.run(1000 + 4 * delay);
        expect(r.open()).toBe(true);
        a.client.submit({ kind: 'place', x, y, z, slot: 0 });
        const before = moves(b);
        // The runner starts while the torch is on its way to the host.
        await r.run(delay);
        for (let dx = 0; dx < stop; dx += SPRINT_SPEED / 60) {
          goTo(r, b, 'light', dx, false);
          await r.run(10);
        }
        // The screen tells its pose in every frame, the last one too.
        for (let t = 0; t < 4 * delay + HALF; t += 20) {
          goTo(r, b, 'light', stop, false);
          await r.run(20);
        }
        const pose = { x: DOOR[0] - 0.5 + stop, y: DOOR[1], z: DOOR[2] + 0.5 };
        const caught = !r.open() && playerIntersectsBlock(pose, ...DOOR);
        expect(caught, `delay ${delay}, stop ${stop}`).toBe(false);
        gaveWay += moves(b) - before - (r.open() ? 0 : 1);
      }
    }
    // Some of them were in the doorway when the door shut, unseen yet: it gave way at once.
    expect(gaveWay).toBeGreaterThan(0);
  }, 60_000);
});

describe('the answer of the door in a room (A2)', () => {
  it('goes to the guest who used it and to nobody else', async () => {
    const r = await room(2);
    const [a, b] = r.gs;
    goTo(r, a, 'light');
    await r.run(LIT);
    a.client.submit({ kind: 'use', x: DOOR[0], y: DOOR[1], z: DOOR[2] });
    await r.run(200);
    expect(a.tells).toEqual([['lock.door.0']]);
    expect([b.tells, r.rig.hostTells]).toEqual([[], []]);
  });
});

describe('the one flame in a room (A2 AC2.5)', () => {
  it('goes out for everybody in the same message, and the light follows on the side', async () => {
    const r = await room(2);
    const [a, b] = r.gs;
    goTo(r, a, 'cup-1');
    await r.run(LIT);
    expect(await r.place(a, 'cup-1')).toBe(true);
    goTo(r, a, 'cup-2');
    await r.run(100);
    const before = b.blocks.length;
    expect(await r.place(a, 'cup-2')).toBe(true);
    const [one, two] = [duskCell('cup-1'), duskCell('cup-2')];
    expect(b.blocks.slice(before)).toEqual([
      [
        { x: two[0], y: two[1], z: two[2], id: Block.TORCH },
        { x: one[0], y: one[1], z: one[2], id: Block.AIR },
      ],
    ]);
    await r.run(LIT);
    const side = r.rig.host.creatures?.side.world;
    expect([side?.getBlock(...one), side?.getBlock(...two)]).toEqual([Block.AIR, Block.TORCH]);
    expect(side?.verifyLight()).toBe(0);
    for (const g of r.gs) expect(r.rig.guestHash(g)).toBe(r.rig.hostHash());
  });
});
