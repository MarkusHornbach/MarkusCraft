// Story 3, second half, B5a: the Quiet Hall in a room: a guest alone there (AC5a.2), two in different halves (AC5a.4).
import { describe, expect, it } from 'vitest';
import { CampPlanner, DARK_CAMP_BASE, campPlanner } from '../creatures/camps';
import { CREATURE_TICK_MS, CreatureSim } from '../creatures/CreatureSim';
import { HOSTILE_CAP } from '../game/config';
import { campBeatenFlag } from '../story/flags';
import { GATE_COURT } from '../story/story3/half2/court';
import { STORY_3_FULL } from '../story/story3/half2/full';
import { HALL_IN, hallCups } from '../story/story3/half2/hall';
import { HALF2 } from '../story/story3/half2/values';
import { GATE_OPEN } from '../story/story3/half2/voicesTor';
import { COURT_FLAGS } from '../testing/courtRun';
import { type Cell, landMarker } from '../testing/landSite';
import { Rig } from '../testing/netRig';
import { Block } from '../world/blocks';

const ROWS = ['hall-1-middle', 'hall-1-aisle', 'hall-2-middle', 'hall-2-aisle', 'hall-door'];
const { hallRow: SIX, hallDoor: FOUR } = HALF2.packs;
const FIRST = [SIX, SIX, 0, 0, FOUR];
const SECOND = [0, 0, SIX, SIX, FOUR];
const FIRE_ROOM = landMarker('fire-room.room', STORY_3_FULL).to;
const REST = landMarker('hall-rest.stair-door', STORY_3_FULL).from;
const REST_ROOM: Cell = [REST[0], REST[1], REST[2] - 1];
const LOWFIRE = landMarker('shore.start', STORY_3_FULL).from;
const poseAt = ([x, y, z]: Cell) => ({ x: x + 0.5, y, z: z + 0.5, yaw: 0, pitch: 0 });

/** `chunks`: how far the host's own world is there. */
async function room(host: Cell, chunks: number) {
  const { seed, id, base } = STORY_3_FULL;
  const natural = campPlanner(seed, { version: 5, story: id, base });
  const sim = new CreatureSim(new CampPlanner(natural.terrain, natural.spawn));
  const rig = new Rig({
    ...{ story: STORY_3_FULL, mode: 'gathering', creatures: sim, timeouts: false, frozen: true },
    // By night: by day the shaft lights the last stretch (B5b).
    ...{ time: 0.75, hostChunks: chunks },
    hostCenter: [Math.floor(host[0] / 16), Math.floor(host[2] / 16)],
    storyState: {
      flags: new Set([...COURT_FLAGS, campBeatenFlag(GATE_COURT), GATE_OPEN]),
      last: [],
    },
  });
  rig.hostPose = poseAt(host);
  const [cx, cz] = [host[0], host[2]].map((v) => Math.floor(v / 16));
  for (let dz = 1 - chunks; dz < chunks; dz++)
    for (let dx = 1 - chunks; dx < chunks; dx++) rig.world.light(cx + dx, cz + dz);
  await rig.open();
  const guest = rig.guest();
  expect(await rig.join(guest, 2000)).toBeNull();
  const awake = (): number[] => {
    const all = sim.creatures.slice(0, sim.count);
    expect(all.filter((c) => c.species.hostile).length).toBeLessThanOrEqual(HOSTILE_CAP);
    return ROWS.map((row) => {
      const index = DARK_CAMP_BASE + (STORY_3_FULL.dark ?? []).findIndex((d) => d.id === row);
      return all.filter((c) => c.campId === index).length;
    });
  };
  /** The guest stands there from now on. */
  const stand = (at: Cell): void => guest.client.setPose(poseAt(at), rig.net.nowMs, true);
  return { rig, guest, awake, stand };
}

describe('the Hall in a room', () => {
  it('AC5a.2: a guest alone, the host at Lowfire: each half is full within six seconds, and the first again', async () => {
    const { rig, awake, stand } = await room(LOWFIRE, 0);
    for (const [at, full] of [
      [FIRE_ROOM, FIRST],
      [REST_ROOM, SECOND],
      [FIRE_ROOM, FIRST],
    ] as const) {
      stand(at);
      await rig.run(6000);
      expect(awake()).toEqual(full);
    }
  });

  it('AC5a.5: a guest lights the next cup: the last goes out in both worlds, the first half’s stays', async () => {
    const { rig, guest, stand } = await room(FIRE_ROOM, 4);
    const [first, one, two] = [hallCups(HALF2, 1)[0], ...hallCups(HALF2, 2)].map(
      (name) => landMarker(name, STORY_3_FULL).from,
    );
    const door = rig.host.guestRecordDoor(guest.client.selfId ?? 0) ?? expect.fail('no guest');
    const slots = door.record.slots.map((s, i) => (i === 0 ? { item: Block.TORCH, count: 9 } : s));
    door.replaceRecord({ ...door.record, slots });
    for (const [x, y, z] of [first, one, two]) {
      stand([x + 1, y, z]);
      await rig.run(300);
      guest.client.submit({ kind: 'place', x, y, z, slot: 0 });
      await rig.run(300);
      expect(guest.answers.at(-1)?.result.ok).toBe(true);
    }
    for (const world of [rig.world, guest.world ?? expect.fail('no world')]) {
      for (const [x, , z] of [first, one, two])
        world.generate(Math.floor(x / 16), Math.floor(z / 16));
      expect([first, one, two].map((c) => world.getBlock(...c))).toEqual([
        ...[Block.TORCH, Block.AIR, Block.TORCH],
      ]);
    }
    expect(rig.world.verifyLight()).toBe(0);
  });

  it('AC5a.4: one in each half: the second is full, the first empty, and nothing flickers while both stand', async () => {
    const { rig, guest, awake, stand } = await room(FIRE_ROOM, 4);
    stand(REST_ROOM);
    await rig.run(6000);
    expect(awake()).toEqual(SECOND);
    let changes = 0;
    let last = String(awake());
    for (let ms = 0; ms < 10_000; ms += CREATURE_TICK_MS) {
      await rig.run(CREATURE_TICK_MS);
      const now = String(awake());
      if (now !== last) changes++;
      last = now;
      for (const { flags } of [rig.host, guest.client])
        expect([flags.has(HALL_IN[1]), flags.has(HALL_IN[2])]).toEqual([true, true]);
    }
    expect(changes).toBeLessThanOrEqual(1);
    // The one behind comes after: nothing changes. The one ahead goes home: the first half is there.
    rig.hostPose = poseAt(REST_ROOM);
    await rig.run(3000);
    expect(awake()).toEqual(SECOND);
    rig.hostPose = poseAt(FIRE_ROOM);
    stand(LOWFIRE);
    await rig.run(6000);
    expect(awake()).toEqual(FIRST);
  });
});
