// Story 3 H7 AC7.7: the story bot from the cold bowl to the Brow, alone and as the host of a room for two.
import { describe, expect, it } from 'vitest';
import { createPlayerRecord } from '../actions/playerRecord';
import { Item } from '../items/items';
import { levelOf } from '../progress/progress';
import { layoutOf } from '../story/baseLayout';
import { HALF1_BOOK, TASK } from '../story/story3/book';
import { STORY_3 } from '../story/story3/story3';
import { landMarker } from '../testing/landSite';
import { hostingBot } from '../testing/roomBot';
import { mulberry32 } from '../util/rng';
import { Block } from '../world/blocks';
import { StoryBot } from './story';

/** How far a player wanders before the first log, and how long it looks around (ms). */
const WANDER = 24;
const LOOK_MS = 60_000;

/** The story's world is fixed: a seed changes where the player goes first, when, and in which order it plays. */
class ShorePlayer extends StoryBot {
  playSeed(seed: number, chestStands = false): void {
    const rng = mulberry32(seed);
    const { bot, tables } = this;
    bot.pass(rng() * LOOK_MS);
    const [sx, , sz] = layoutOf(STORY_3).start;
    const turn = rng() * 2 * Math.PI;
    const x = sx + Math.cos(turn) * WANDER;
    const z = sz + Math.sin(turn) * WANDER;
    // Where water is in the way it goes nowhere and begins at the bowl.
    bot.walkOn((a, _y, c) => Math.hypot(a - x, c - z) < 4);
    const ids: number[] = [TASK.brow, TASK.place];
    if (rng() < 0.5) ids.reverse();
    // Beside a guest's chest only the bench is missing.
    if (chestStands) this.putInto('home', Block.WORKBENCH);
    for (const id of [TASK.bowl, ...ids]) {
      const task = tables.tasks.find((t) => t.id === id);
      if (task) this.playTask(task, []);
    }
    this.getItem(Item.STONE_SWORD);
  }

  /** Points, level, and what must hold after the Brow. */
  check(points = 75): void {
    const { bot, tables } = this;
    const { record, progress, flags } = bot.session;
    expect(progress.done).toEqual(expect.arrayContaining([TASK.bowl, TASK.brow, TASK.place]));
    expect(['bowl.fed', 'home.stage-1', 'brow.seen'].filter((f) => !flags.has(f))).toEqual([]);
    expect(record.xp).toBeGreaterThanOrEqual(points);
    expect(levelOf(record.xp, tables)).toBe(2);
    expect(bot.count(Item.STONE_SWORD)).toBe(1);
    expect(bot.block([...landMarker('shore.fire').from])).toBe(Block.CAMPFIRE);
    expect(bot.health.died).toBeNull();
    expect(bot.zoneVisitCount).toBe(0);
    expect(bot.world.verifyLight()).toBe(0);
  }
}

/** The simple bot, task by task, for the first half alone: the second needs players that know the dark (`TorPlayer`). */
class FirstHalfBot extends StoryBot {
  playToNight(): void {
    this.bot.pass(0);
    this.bot.noteOpenTasks();
    for (const _task of HALF1_BOOK.tasks) this.playNext();
  }
}

describe('AC7.7: from the cold bowl to the Brow', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])('alone, seed %i', (seed) => {
    const player = new ShorePlayer(STORY_3);
    player.playSeed(seed);
    player.check();
  });

  it('alone, the book of the first half: to the morning after the night at home', () => {
    const player = new FirstHalfBot(STORY_3);
    player.playToNight();
    expect(player.bot.session.progress.done).toEqual([
      TASK.bowl,
      TASK.brow,
      TASK.place,
      TASK.yardDoor,
      TASK.cleft,
      TASK.lamp,
      TASK.house,
      TASK.vault,
      TASK.key,
      TASK.night,
    ]);
    // A log at first and one at midnight; bench and chest, then furnace and lamp.
    expect(player.solved).toMatchObject({
      feed: 2,
      blockIn: 4,
      covered: 1,
      campBeaten: 1,
      slept: 1,
    });
  });

  it.each([
    [1, false],
    [2, false],
    [3, false],
    [4, true],
  ])(
    'for two, seed %i: the guest feeds the bowl (and sets the chest: %s), the host does the rest',
    async (seed, chest) => {
      const { runner, rig } = await hostingBot(
        STORY_3,
        { hostCenter: [-1, 0] },
        (story, room) => new ShorePlayer(story, room),
      );
      const { bot } = runner;
      const g = rig.guest();
      expect(await rig.join(g, 2000)).toBeNull();
      bot.clockMs = rig.net.nowMs;
      const door = rig.host.guestRecordDoor(g.client.selfId ?? 0);
      if (!door) throw new Error('no guest');
      const slots = createPlayerRecord('gathering').slots.slice();
      slots[0] = { item: Block.LOG, count: 1 };
      if (chest) slots[1] = { item: Block.CHEST, count: 1 };
      door.replaceRecord({ ...door.record, slots });
      const [x, y, z] = landMarker('shore.fire').from;
      g.client.setPose({ x: x + 0.5, y, z: z + 3.5, yaw: 0, pitch: 0 }, rig.net.nowMs, true);
      await rig.run(200);
      g.client.submit({ kind: 'place', x, y, z, slot: 0 });
      if (chest) g.client.submit({ kind: 'place', x: x + 1, y, z: z + 2, slot: 1 });
      await rig.run(500);
      bot.clockMs = rig.net.nowMs;
      expect(rig.host.progress.done).toEqual([TASK.bowl]);
      expect(g.client.record.slots[0]).toBeNull();
      expect(g.client.record.slots[1]).toBeNull();
      runner.playSeed(seed, chest);
      await rig.run(1000);
      // Who makes the chest has its 5 points.
      runner.check(chest ? 70 : 75);
      // Its bench was enough beside the guest's chest.
      expect(runner.solved).toMatchObject({ feed: 0, blockIn: chest ? 1 : 2 });
      // The guest's screen holds the same book, flags and world, and its points for the tasks.
      expect(g.ends).toEqual([]);
      expect(g.progress.done).toEqual(rig.host.progress.done);
      expect([...g.client.flags].sort()).toEqual([...rig.host.flags].sort());
      expect(rig.guestHash(g)).toBe(rig.hostHash());
      expect(g.client.record.xp).toBeGreaterThanOrEqual(45);
    },
    120_000,
  );
});
