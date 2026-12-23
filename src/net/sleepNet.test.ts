// Story 3 H3: what a night by the fire gives: half, or all at home; alone and for everyone in a room.
import { describe, expect, it } from 'vitest';
import type { ActionResult } from '../actions/apply';
import { type PlayerRecord, createPlayerRecord } from '../actions/playerRecord';
import { LocalSession } from '../actions/Session';
import { sessionStoryOf } from '../actions/storyRunner';
import { CampPlanner, campPlanner } from '../creatures/camps';
import { CreatureSim } from '../creatures/CreatureSim';
import { REST_MORNING_TIME } from '../game/config';
import { maxHealthOf } from '../health/maxHealth';
import { SLEEP_PART_FLAG } from '../story/flags';
import { KIT_HOME } from '../story/testStories';
import { homeBlocks, homeMarker, homeSite } from '../testing/homeSite';
import { Rig } from '../testing/netRig';
import { Block } from '../world/blocks';
import { World } from '../world/World';

const NIGHT = 0.6;
const BOWL = homeMarker('bowl').from;
/** A campfire of one's own, two steps outside the home. */
const AWAY = [BOWL[0] + 15, 0, BOWL[2]] as [number, number, number];
const setCampAway = (world: World): void => {
  AWAY[1] = world.surfaceY(AWAY[0], AWAY[2]) + 1;
  world.setBlock(...AWAY, Block.CAMPFIRE);
};
const beside = (fire: readonly [number, number, number]) => ({
  x: fire[0] + 1.5,
  y: fire[1],
  z: fire[2] + 0.5,
  yaw: 0,
  pitch: 0,
});
const restAt = (f: readonly [number, number, number]) =>
  ({ kind: 'rest', x: f[0], y: f[1], z: f[2] }) as const;
const FULL = maxHealthOf(createPlayerRecord('gathering'), KIT_HOME.rules);

/** Health before; what a night gives with half of full health, and with all of it. */
const HEALTHS = [
  [5, 5 + FULL / 2],
  [FULL / 2, FULL],
  [FULL, FULL],
] as const;

describe('AC3.3: a night alone', () => {
  function alone(finished: boolean, health: number) {
    const { world } = homeSite();
    setCampAway(world);
    if (finished) for (const b of homeBlocks()) world.setBlock(b.x, b.y, b.z, b.id);
    let pose = beside(BOWL);
    const tells: string[] = [];
    const answers: ActionResult[] = [];
    const session = new LocalSession(
      { world, mode: 'gathering', pose: () => pose, nowMs: () => 0 },
      { ...createPlayerRecord('gathering'), health },
      {
        onBlocks: () => {},
        onPlayer: () => {},
        onResult: (_a, r) => answers.push(r),
        onTell: (codes) => tells.push(...codes),
      },
      undefined,
      undefined,
      sessionStoryOf(KIT_HOME),
    );
    const night = (fire: readonly [number, number, number], time = NIGHT): void => {
      pose = beside(fire);
      session.noteStory({ feet: pose, time });
      const { record } = session;
      session.replaceRecord({ ...record, health });
      session.submit(restAt(fire));
    };
    return { session, tells, night, answers };
  }

  for (const finished of [false, true]) {
    for (const [health, half] of HEALTHS) {
      it(`${finished ? 'finished' : 'unfinished'} home, health ${health}`, () => {
        const { session, tells, night } = alone(finished, health);
        night(BOWL);
        expect(session.record.health).toBe(finished ? FULL : half);
        expect(session.flags.has('home.slept')).toBe(finished);
        night(AWAY);
        expect(session.record.health).toBe(half);
        // The half is explained once in a world, the whole each time.
        expect(tells).toEqual(finished ? ['sleep.full', 'sleep.part'] : ['sleep.part']);
        expect(session.flags.has(SLEEP_PART_FLAG)).toBe(true);
        night(BOWL);
        expect(tells.slice(-1)).toEqual([finished ? 'sleep.full' : 'sleep.part']);
        expect(session.conditionContext().time).toBeCloseTo(REST_MORNING_TIME, 5);
      });
    }
  }

  it('by day a fire gives nothing; a night asks for the home anew', () => {
    const { session, tells, night } = alone(true, 5);
    night(BOWL, 0.2);
    expect([session.record.health, tells]).toEqual([5, []]);
    night(BOWL);
    expect(session.record.health).toBe(FULL);
    // The furnace is taken away, through the session like any block.
    const [furnace] = homeBlocks().filter((b) => b.id === Block.FURNACE);
    (session as unknown as { setBlocks(c: object[]): void }).setBlocks([
      { ...furnace, id: Block.AIR },
    ]);
    night(BOWL);
    expect(session.record.health).toBe(5 + FULL / 2);
  });
});

describe('AC3.3: a night in a room', () => {
  async function room(finished: boolean, health: number, creatures?: CreatureSim) {
    const rig = new Rig({
      story: KIT_HOME,
      mode: 'gathering',
      time: NIGHT,
      frozen: true,
      timeouts: false,
      hostCenter: [Math.floor(BOWL[0] / 16), Math.floor(BOWL[2] / 16)],
      hostChunks: 4,
      creatures,
    });
    setCampAway(rig.world);
    if (finished) for (const b of homeBlocks()) rig.world.setBlock(b.x, b.y, b.z, b.id);
    await rig.open();
    const g = rig.guest();
    expect(await rig.join(g, 5000)).toBeNull();
    rig.host.local.noteStory({ feet: rig.hostPose, time: NIGHT });
    const door = rig.host.guestRecordDoor(g.client.selfId ?? 0);
    if (!door) throw new Error('no guest');
    const hurt = (r: PlayerRecord): PlayerRecord => ({ ...r, health });
    rig.host.replaceHostRecord(hurt(rig.hostRecord));
    door.replaceRecord(hurt(door.record));
    return { rig, g };
  }

  for (const finished of [false, true]) {
    for (const [health, half] of HEALTHS) {
      for (const hostHome of [true, false]) {
        it(`${finished ? 'finished' : 'unfinished'} home, health ${health}, ${hostHome ? 'host' : 'guest'} at home`, async () => {
          const { rig, g } = await room(finished, health);
          const [hostFire, guestFire] = hostHome ? [BOWL, AWAY] : [AWAY, BOWL];
          rig.hostPose = beside(hostFire);
          g.client.setPose(beside(guestFire), rig.net.nowMs, true);
          await rig.run(100);
          rig.host.local.submit(restAt(hostFire));
          await rig.run(100);
          // One asleep of two: nobody wakes, nobody is healed.
          expect(rig.hostRecord.health).toBe(health);
          g.client.submit(restAt(guestFire));
          await rig.run(200);
          const [home, away] = hostHome
            ? [rig.hostRecord.health, g.client.record.health]
            : [g.client.record.health, rig.hostRecord.health];
          expect([home, away]).toEqual([finished ? FULL : half, half]);
          const [homeTells, awayTells] = hostHome
            ? [rig.hostTells, g.tells]
            : [g.tells, rig.hostTells];
          expect(homeTells.flat()).toEqual([finished ? 'sleep.full' : 'sleep.part']);
          expect(awayTells.flat()).toEqual(['sleep.part']);
          expect(rig.hostFlagReports.flatMap((r) => r.flags)).toContain(SLEEP_PART_FLAG);
          expect(g.client.flags.has('home.slept')).toBe(finished);
          expect(g.client.flags.has(SLEEP_PART_FLAG)).toBe(true);
          expect(g.client.timeOfDay(rig.net.nowMs)).toBeCloseTo(REST_MORNING_TIME, 5);
        });
      }
    }
  }

  it('a rest broken off gives nothing', async () => {
    const { rig, g } = await room(true, 5);
    rig.hostPose = beside(BOWL);
    g.client.setPose(beside(BOWL), rig.net.nowMs, true);
    await rig.run(100);
    rig.host.local.submit(restAt(BOWL));
    await rig.run(100);
    rig.hostPose = { ...rig.hostPose, x: rig.hostPose.x + 1 };
    await rig.run(100);
    g.client.submit(restAt(BOWL));
    await rig.run(200);
    expect([rig.hostRecord.health, g.client.record.health]).toEqual([5, 5]);
  });

  it('small feet near the bowl: the guest is refused, told so and bound all the same', async () => {
    const world = new World(KIT_HOME.seed, { version: 5, story: KIT_HOME.id, base: KIT_HOME.base });
    const natural = campPlanner(world.seed, world.gen);
    const sim = new CreatureSim(new CampPlanner(natural.terrain, natural.spawn, undefined, false));
    const { rig, g } = await room(false, 12, sim);
    rig.hostPose = beside(BOWL);
    g.client.setPose(beside(BOWL), rig.net.nowMs, true);
    await rig.run(500);
    // No lamp taken: no Murkling, and a rest starts.
    expect(sim.darkPacks()).toEqual([]);
    g.client.submit(restAt(BOWL));
    await rig.run(200);
    expect(rig.host.restingIds()).toEqual([g.client.selfId]);
    const slots = [...rig.hostRecord.slots];
    slots[0] = { item: Block.KEEPERS_LAMP, count: 1 };
    rig.host.replaceHostRecord({ ...rig.hostRecord, slots });
    rig.host.local.noteStory({ feet: rig.hostPose, time: NIGHT });
    expect(sim.darkPacks()).toHaveLength(1);
    g.client.setPose({ ...beside(BOWL), x: BOWL[0] + 2.2 }, rig.net.nowMs);
    await rig.run(2000);
    g.client.submit(restAt(BOWL));
    await rig.run(200);
    const answer = g.answers.at(-1)?.result;
    expect(answer?.ok && answer.rest).toBe('dark');
    expect(g.tells).toEqual([['sleep.dark']]);
    expect(rig.host.restingIds()).toEqual([]);
    expect(g.client.record.respawn).toEqual([...BOWL]);
  });
});
