// Story 3 H10 AC10.6: the story bot from the open inner door to the Tor key, alone and for two, with wrong answers on the way.
import { describe, expect, it } from 'vitest';
import { createPlayerRecord, type PlayerRecord } from '../actions/playerRecord';
import { Item } from '../items/items';
import { EMPTY_PROGRESS } from '../progress/progress';
import { TASK } from '../story/story3/book';
import { KEY_FOUND } from '../story/story3/eightStones';
import { HOME_STAGE_2, LAMP_FOUND } from '../story/story3/keeperHouse';
import { STORY_3 } from '../story/story3/story3';
import { Keeper, POINTS_AT_DOOR } from '../testing/keeper';
import { landMarker } from '../testing/landSite';
import { hostingBot } from '../testing/roomBot';
import { TASKS_TO_CLEFT } from '../testing/wanderer';

/** As `house.slow.test.ts` leaves the world and the player: the flags of the ways, the book, the points, the tools. */
const FLAGS = [
  ...['bowl.fed', 'bowl.morning', 'brow.seen', 'torch.seen', 'yard.open', 'camp.count-yard.beaten'],
  ...['walk.span-1', 'walk.span-2', 'cleft.crossed', 'small-door.open', 'home.stage-1'],
  ...[LAMP_FOUND, HOME_STAGE_2],
];
const PROGRESS = { ...EMPTY_PROGRESS, done: [...TASKS_TO_CLEFT, TASK.lamp, TASK.house] };

function record(): PlayerRecord {
  const base = createPlayerRecord('gathering');
  const slots = base.slots.slice();
  [Item.STONE_PICKAXE, Item.STONE_AXE, Item.STONE_SWORD].forEach(
    (item, i) => (slots[i] = { item, count: 1 }),
  );
  return { ...base, slots, xp: POINTS_AT_DOOR };
}

/** In the bunkhouse, before the inner door, beside the beds. */
const STAND = landMarker('works.inner-front').to.map((v, i) => (i === 1 ? v - 2 : v));

function toDoor(player: Keeper): void {
  const [x, y, z] = STAND;
  Object.assign(player.bot.pose, { x: x + 0.5, y, z: z + 0.5 });
  player.bot.loadAround(x, z);
  player.bot.pass(0);
}

describe('AC10.6: from the inner door to the key', () => {
  it.each(Array.from({ length: 10 }, (_, i) => i + 1))('alone, seed %i', (seed) => {
    const player = new Keeper(STORY_3);
    const { session } = player.bot;
    session.replaceRecord(record());
    session.replaceProgress(PROGRESS);
    toDoor(player);
    session.changeFlags(FLAGS, []);
    player.bot.pass(0);
    player.playToKey(seed);
    player.checkKey();
  });

  it.each([1, 2, 3])('for two, seed %i: both have the points of both tasks', async (seed) => {
    const [x, y, z] = STAND;
    const { runner, rig } = await hostingBot(
      STORY_3,
      {
        hostCenter: [Math.floor(x / 16), Math.floor(z / 16)],
        hostRecord: record(),
        progress: PROGRESS,
        storyState: { flags: new Set(FLAGS), last: STORY_3.triggers.map(() => false) },
      },
      (story, room) => new Keeper(story, room),
    );
    const { bot } = runner;
    toDoor(runner);
    const g = rig.guest();
    expect(await rig.join(g, 2000)).toBeNull();
    bot.clockMs = rig.net.nowMs;
    g.client.setPose({ x: x + 0.5, y, z: z + 1.5, yaw: 0, pitch: 0 }, rig.net.nowMs, true);
    await rig.run(500);
    bot.clockMs = rig.net.nowMs;
    runner.playToKey(seed);
    await rig.run(1000);
    runner.checkKey();
    expect(g.ends).toEqual([]);
    expect(g.client.flags.has(KEY_FOUND)).toBe(true);
    expect(g.progress.done).toEqual(rig.host.progress.done);
    expect(rig.guestHash(g)).toBe(rig.hostHash());
    expect(g.client.record.xp).toBeGreaterThanOrEqual(80);
  });
});
