// Story 3, second half, B5b: the Dusk Door in a room: the table of lights for a guest whose host is far away or near (AC5b.1), one in the stretch and one in the Bar Room (AC5b.2).
import { describe, expect, it } from 'vitest';
import { CampPlanner, campPlanner } from '../creatures/camps';
import { CreatureSim } from '../creatures/CreatureSim';
import { HEALTH_MAX } from '../game/config';
import { campBeatenFlag } from '../story/flags';
import { GATE_COURT } from '../story/story3/half2/court';
import { DUSK_DOOR, DUSK_PASSED } from '../story/story3/half2/duskDoor';
import { STORY_3_FULL } from '../story/story3/half2/full';
import { hallCups } from '../story/story3/half2/hall';
import { HALF2 } from '../story/story3/half2/values';
import { GATE_OPEN } from '../story/story3/half2/voicesTor';
import { COURT_FLAGS } from '../testing/courtRun';
import { DAY, EYE, LAST_CUP_AT, NIGHT } from '../testing/duskDoorSite';
import { type Cell, landMarker } from '../testing/landSite';
import { Rig, type RigGuest } from '../testing/netRig';
import { Block } from '../world/blocks';

const at = (name: string): Cell => landMarker(name, STORY_3_FULL).from;
const LOWFIRE = at('shore.start');
const CUP = at(LAST_CUP_AT);
const BESIDE_CUP = at('hall-2.end');
const EARLIER_CUP = at(hallCups(HALF2, 2)[0]);
const DOOR = at(DUSK_DOOR);
const BEFORE_DOOR: Cell = [DOOR[0] + 1, DOOR[1], DOOR[2] + 1];
/** At the head of the stair behind the door. */
const BEHIND = at('bar-way.landing');
const BAR_ROOM = at('bar-room.room');
/** What the side world may take to light the end of the Hall anew. */
const LIT = 2500;

const poseAt = ([x, y, z]: Cell) => ({ x: x + 0.5, y, z: z + 0.5, yaw: 0, pitch: 0 });

async function room(o: { time: number; near?: boolean; flags?: readonly string[] }) {
  const { seed, id, base } = STORY_3_FULL;
  const natural = campPlanner(seed, { version: 5, story: id, base });
  const sim = new CreatureSim(new CampPlanner(natural.terrain, natural.spawn));
  const host = o.near ? BESIDE_CUP : LOWFIRE;
  const chunks = o.near ? 4 : 0;
  const [cx, cz] = [Math.floor(host[0] / 16), Math.floor(host[2] / 16)];
  const rig = new Rig({
    ...{ story: STORY_3_FULL, mode: 'gathering', creatures: sim, timeouts: false, frozen: true },
    ...{ time: o.time, hostChunks: chunks, hostCenter: [cx, cz] },
    storyState: {
      flags: new Set([
        ...COURT_FLAGS,
        campBeatenFlag(GATE_COURT),
        GATE_OPEN,
        'hall.crossed',
        ...(o.flags ?? []),
      ]),
      last: [],
    },
  });
  rig.hostPose = poseAt(host);
  for (let dz = 1 - chunks; dz < chunks; dz++)
    for (let dx = 1 - chunks; dx < chunks; dx++) rig.world.light(cx + dx, cz + dz);
  await rig.open();
  const guest = rig.guest();
  expect(await rig.join(guest, 2000)).toBeNull();
  const door = rig.host.guestRecordDoor(guest.client.selfId ?? 0) ?? expect.fail('no guest');
  const keep = (): void => {
    const slots = door.record.slots.map((s, i) => (i === 0 ? { item: Block.TORCH, count: 9 } : s));
    door.replaceRecord({ ...door.record, slots, health: HEALTH_MAX });
  };
  /** The clock goes on; what lives in the stretch bites, but nobody dies of it. */
  const run = async (ms: number): Promise<void> => {
    for (let left = ms; left > 0; left -= 200) {
      keep();
      await rig.run(Math.min(left, 200));
    }
  };
  const stand = (cell: Cell): void => guest.client.setPose(poseAt(cell), rig.net.nowMs, true);
  return { rig, guest, run, stand };
}

type Room = Awaited<ReturnType<typeof room>>;

/** On the guest's own screen, as the messages of the room left it. */
const moves = (g: RigGuest): number =>
  g.blocks.filter((list) => list.some((c) => c.x === DOOR[0] && c.y === DOOR[1] && c.z === DOOR[2]))
    .length;

function isOpen({ rig }: Room): boolean {
  const { world } = rig;
  const [cx, cz] = [Math.floor(DOOR[0] / 16), Math.floor(DOOR[2] / 16)];
  const [dx, dz] = [DOOR[0] - cx * 16, DOOR[2] - cz * 16];
  const cells = [0, 1, 2].map((k) => dx + k + dz * 16 + DOOR[1] * 256);
  const edits = world.edits.get(`${cx},${cz}`);
  return cells.every((c) => edits?.get(c) === Block.AIR);
}

async function does(r: Room, action: Parameters<RigGuest['client']['submit']>[0]): Promise<void> {
  const before = r.guest.answers.length;
  r.guest.client.submit(action);
  await r.run(600);
  expect(r.guest.answers[before]?.result.ok, JSON.stringify(action)).toBe(true);
}

async function pull(r: Room): Promise<void> {
  r.stand(BESIDE_CUP);
  await r.run(400);
  const [x, y, z] = at(EYE);
  await does(r, { kind: 'pull', x, y, z });
}

async function light(r: Room, [x, y, z]: Cell): Promise<void> {
  r.stand([x, y, z - 1]);
  await r.run(400);
  await does(r, { kind: 'place', x, y, z, slot: 0 });
}

describe('what lights the door for a guest (AC5b.1)', () => {
  // [case, time of day, slide shut, cup lit, does it open]
  const cases: [string, number, boolean, Cell | null, boolean][] = [
    ['by day a torch in the last cup, the slide shut', DAY, true, CUP, false],
    ['by night a torch in the last cup', NIGHT, false, CUP, false],
    ['the slide open by day', DAY, false, null, false],
    ['the slide open by night', NIGHT, false, null, true],
    ['the slide shut by day, no torch in the cup', DAY, true, null, true],
    ['by day a torch in an earlier cup', DAY, true, EARLIER_CUP, true],
    ['by day another torch behind the door', DAY, true, BEHIND, true],
  ];
  for (const near of [false, true])
    it.each(cases)(
      `${near ? 'host near' : 'host at Lowfire'}: %s`,
      async (_, time, shut, cup, opens) => {
        const r = await room({ time, near });
        if (shut) await pull(r);
        if (cup === BEHIND) {
          // No player gets there before the door is open: the host's test tool sets it, for everybody.
          const [x, y, z] = BEHIND;
          r.rig.world.setBlock(x, y, z, Block.TORCH);
          r.rig.host.broadcastBlocks([{ x, y, z, id: Block.TORCH }]);
        } else if (cup) await light(r, cup);
        r.stand(BEFORE_DOOR);
        await r.run(LIT);
        expect(isOpen(r)).toBe(opens);
        const before = moves(r.guest);
        await r.run(3000);
        expect([isOpen(r), moves(r.guest)]).toEqual([opens, before]);
        expect(r.rig.host.creatures?.side.world.verifyLight()).toBe(0);
      },
    );
});

describe('one in the stretch, one in the Bar Room (AC5b.2)', () => {
  it.each([
    ['who went through opened it for good', [DUSK_PASSED]],
    ['the room behind known to nobody yet', []],
  ])('%s: at most one change in ten seconds', async (_, flags) => {
    const r = await room({ time: NIGHT, near: true, flags });
    // The host has gone ahead into the Bar Room, however it came there.
    r.rig.hostPose = poseAt(BAR_ROOM);
    r.stand(BEFORE_DOOR);
    await r.run(LIT);
    expect(isOpen(r)).toBe(true);
    const before = moves(r.guest);
    for (let t = 0; t < 10_000; t += 100) {
      // To and fro between the door and the corner before the cup, never out of the stretch.
      const k = Math.floor(t / 100) % 14;
      const back = Math.min(k, 14 - k);
      r.guest.client.setPose(
        poseAt([BEFORE_DOOR[0], BEFORE_DOOR[1], BEFORE_DOOR[2] + back]),
        r.rig.net.nowMs,
        false,
      );
      await r.run(100);
    }
    expect(isOpen(r)).toBe(true);
    expect(moves(r.guest) - before).toBeLessThanOrEqual(1);
  });
});
