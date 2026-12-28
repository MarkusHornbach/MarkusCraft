// Story 3, second half, B2 (AC2.4): the ore hall in a room where only a guest is there, dug down from above, the host 200 blocks away.
import { expect, it } from 'vitest';
import { CampPlanner, DARK_CAMP_BASE, campPlanner } from '../creatures/camps';
import { CreatureSim } from '../creatures/CreatureSim';
import { HALF2 } from '../story/story3/half2/values';
import { STORY_3_FULL } from '../story/story3/half2/full';
import { ORE_HALL_AREA } from '../story/story3/half2/oreHall';
import { landMarker } from '../testing/landSite';
import { Rig } from '../testing/netRig';
import { Block } from '../world/blocks';

it('six are awake within five seconds, bite the guest, and leave the cells its torches light', async () => {
  const { seed, id, base } = STORY_3_FULL;
  const natural = campPlanner(seed, { version: 5, story: id, base });
  const sim = new CreatureSim(new CampPlanner(natural.terrain, natural.spawn, undefined, false));
  const [x, y, z] = landMarker('ore-hall.camp', STORY_3_FULL).from;
  const far = { x: x - 200, y: 60, z, yaw: 0, pitch: 0 };
  const rig = new Rig({
    ...{ story: STORY_3_FULL, mode: 'gathering', creatures: sim, timeouts: false, frozen: true },
    ...{ time: 0.2, hostChunks: 0 },
    hostCenter: [Math.floor(far.x / 16), Math.floor(far.z / 16)],
  });
  rig.hostPose = { ...far };
  await rig.open();
  const guest = rig.guest();
  expect(await rig.join(guest, 2000)).toBeNull();
  const pack =
    DARK_CAMP_BASE + (STORY_3_FULL.dark ?? []).findIndex((d) => d.area === ORE_HALL_AREA);
  const awake = () => sim.creatures.slice(0, sim.count).filter((c) => c.campId === pack);
  const at = { x: x + 0.5, y, z: z + 0.5, yaw: 0, pitch: 0 };

  // On the grass above first: they are awake below before anybody falls in.
  guest.client.setPose({ ...at, y: 55 }, rig.net.nowMs, true);
  await rig.run(5000);
  expect(awake()).toHaveLength(HALF2.packs.oreHall);
  const full = guest.client.record.health;
  expect(rig.world.hasChunk(Math.floor(x / 16), Math.floor(z / 16))).toBe(false);
  guest.client.setPose(at, rig.net.nowMs, true);
  await rig.run(3000);
  expect(guest.client.record.health).toBeLessThan(full);

  const door = rig.host.guestRecordDoor(guest.client.selfId ?? 0) ?? expect.fail('no guest');
  const slots = door.record.slots.map((s, i) => (i === 0 ? { item: Block.TORCH, count: 9 } : s));
  door.replaceRecord({ ...door.record, slots });
  const before = guest.answers.length;
  guest.client.submit({ kind: 'place', x: x + 1, y, z, slot: 0 });
  await rig.run(2500);
  expect(guest.answers[before]?.result).toMatchObject({ ok: true });
  const { health } = guest.client.record;
  await rig.run(5000);
  expect(guest.client.record.health).toBeGreaterThanOrEqual(health);
  for (const c of awake()) expect(Math.hypot(c.x - x - 1.5, c.z - z - 0.5)).toBeGreaterThan(3);
  expect(rig.host.creatures?.side.world.verifyLight()).toBe(0);
});
