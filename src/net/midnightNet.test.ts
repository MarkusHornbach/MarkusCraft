// Story 3 H4: midnight in a room: everybody wakes, wherever they rest, and any log lights the bowl.
import { describe, expect, it } from 'vitest';
import { createPlayerRecord } from '../actions/playerRecord';
import { MIDNIGHT_TIME, REST_MORNING_TIME } from '../game/config';
import { KIT_HOME } from '../story/testStories';
import { homeMarker } from '../testing/homeSite';
import { Rig } from '../testing/netRig';
import { Block } from '../world/blocks';

const BOWL = homeMarker('bowl').from;
const LOG = homeMarker('log').from;
type Fire = readonly [number, number, number];

const beside = (f: Fire) => ({ x: f[0] + 1.5, y: f[1], z: f[2] + 0.5, yaw: 0, pitch: 0 });
const restAt = (f: Fire) => ({ kind: 'rest', x: f[0], y: f[1], z: f[2] }) as const;

/** Both have a log; `hostHome`: the host rests at home and the guest elsewhere, or the reverse. */
async function room(hostHome: boolean) {
  const rig = new Rig({
    story: KIT_HOME,
    mode: 'gathering',
    time: 0.6,
    frozen: true,
    timeouts: false,
    hostCenter: [Math.floor(BOWL[0] / 16), Math.floor(BOWL[2] / 16)],
    hostChunks: 4,
    storyState: { flags: new Set(['home.haunted']), last: [] },
  });
  const x = BOWL[0] + 15;
  const away: Fire = [x, rig.world.surfaceY(x, BOWL[2]) + 1, BOWL[2]];
  rig.world.setBlock(...away, Block.CAMPFIRE);
  await rig.open();
  const g = rig.guest();
  expect(await rig.join(g, 5000)).toBeNull();
  g.world?.generate(Math.floor(BOWL[0] / 16), Math.floor(BOWL[2] / 16));
  const door = rig.host.guestRecordDoor(g.client.selfId ?? 0);
  if (!door) throw new Error('no guest');
  const slots = createPlayerRecord('gathering').slots.slice();
  slots[0] = { item: Block.LOG, count: 2 };
  rig.host.replaceHostRecord({ ...rig.hostRecord, slots, health: 4 });
  door.replaceRecord({ ...door.record, slots, health: 4 });
  const [hostFire, guestFire] = hostHome ? [BOWL, away] : [away, BOWL];
  rig.hostPose = beside(hostFire);
  g.client.setPose(beside(guestFire), rig.net.nowMs, true);
  await rig.run(100);
  rig.host.local.submit(restAt(hostFire));
  g.client.submit(restAt(guestFire));
  await rig.run(200);
  const fires = (): (number | undefined)[] => [
    rig.world.getBlock(...BOWL),
    g.world?.getBlock(...BOWL),
  ];
  const time = (): number => g.client.timeOfDay(rig.net.nowMs);
  return { rig, g, fires, time };
}

const COLD = [Block.AIR, Block.AIR];
const WARM = [Block.CAMPFIRE, Block.CAMPFIRE];

describe('AC4.3: midnight in a room', () => {
  for (const hostHome of [true, false])
    for (const hostFeeds of [true, false])
      it(`the ${hostHome ? 'host' : 'guest'} rests at home, the ${hostFeeds ? 'host' : 'guest'} has the log`, async () => {
        const { rig, g, fires, time } = await room(hostHome);
        expect(time()).toBeCloseTo(MIDNIGHT_TIME, 5);
        expect(rig.host.timeOfDay()).toBeCloseTo(MIDNIGHT_TIME, 5);
        expect([rig.hostTells.flat(), g.tells.flat()]).toEqual([
          ['sleep.midnight'],
          ['sleep.midnight'],
        ]);
        expect([rig.hostRecord.health, g.client.record.health]).toEqual([14, 14]);
        const skipped = { kind: 'rest', skipped: true, time: MIDNIGHT_TIME };
        expect(g.peers.at(-1)).toMatchObject(skipped);
        expect(rig.hostPeers.at(-1)).toMatchObject(skipped);
        expect(fires()).toEqual(COLD);
        rig.hostPose = beside(BOWL);
        g.client.setPose(beside(BOWL), rig.net.nowMs, true);
        await rig.run(200);
        // Nobody rests before it burns.
        const log = { kind: 'place', x: LOG[0], y: LOG[1], z: LOG[2], slot: 0 } as const;
        if (hostFeeds) rig.host.local.submit(log);
        else g.client.submit(log);
        await rig.run(200);
        expect(fires()).toEqual(WARM);
        expect(g.world?.getBlock(...LOG)).toBe(Block.AIR);
        const logs = [rig.hostRecord, g.client.record].map((r) => r.slots[0]?.count);
        expect(logs).toEqual(hostFeeds ? [1, 2] : [2, 1]);
        rig.host.local.submit(restAt(BOWL));
        g.client.submit(restAt(BOWL));
        await rig.run(200);
        expect(time()).toBeCloseTo(REST_MORNING_TIME, 5);
        expect(g.client.flags.has('home.held')).toBe(true);
        expect(g.answers.filter((a) => !a.result.ok)).toEqual([]);
      });

  for (const who of ['host', 'guest'] as const)
    it(`the ${who} dies in the cold: the bowl burns for both, and it wakes there`, async () => {
      const { rig, g, fires } = await room(who === 'host');
      expect(fires()).toEqual(COLD);
      const dead = { cause: 'creature', amount: 100 } as const;
      if (who === 'host') rig.host.damage(rig.host.selfId, dead);
      else rig.host.damage(g.client.selfId ?? 0, dead);
      await rig.run(200);
      expect(fires()).toEqual(WARM);
      expect((who === 'host' ? rig.hostTells : g.tells).flat()).toContain('woke.fire');
      expect(g.client.flags.has('midnight.cold')).toBe(false);
    });

  it('a guest is told why no fire at home gives a rest', async () => {
    const { rig, g } = await room(false);
    const own: Fire = [BOWL[0] + 2, BOWL[1], BOWL[2] + 2];
    rig.world.setBlock(own[0], own[1] - 1, own[2], Block.STONE);
    rig.world.setBlock(...own, Block.CAMPFIRE);
    g.client.submit(restAt(own));
    await rig.run(200);
    const answer = g.answers.at(-1)?.result;
    expect(answer?.ok && answer.rest).toBe('cold');
    expect(g.tells.flat()).toEqual(['sleep.midnight', 'sleep.cold']);
  });
});
