// Story 3 H8 AC8.5 and AC8.6: the story bot from the shore to the bunkhouse, in every order, alone and for two.
import { describe, expect, it } from 'vitest';
import { createPlayerRecord } from '../actions/playerRecord';
import { Item } from '../items/items';
import { levelOf } from '../progress/progress';
import { layoutOf } from '../story/baseLayout';
import { campBeatenFlag } from '../story/flags';
import { TASK } from '../story/story3/book';
import { STORY_3 } from '../story/story3/story3';
import { CLEFT_CROSSED } from '../story/story3/works';
import { landMarker } from '../testing/landSite';
import { hostingBot } from '../testing/roomBot';
import { mulberry32 } from '../util/rng';
import { Block } from '../world/blocks';
import { StoryBot } from './story';

/** SB section 3: brow, chest and yard in any order; the cleft only behind the yard door. */
const { brow, place, yardDoor, cleft } = TASK;
const ORDERS = [
  { name: 'in the book’s order', tasks: [brow, place, yardDoor, cleft] },
  { name: 'the chest before the Brow', tasks: [place, brow, yardDoor, cleft] },
  { name: 'the yard before the Brow', tasks: [yardDoor, brow, place, cleft] },
  { name: 'the chest last', tasks: [brow, yardDoor, cleft, place] },
  { name: 'the yard and the cleft first', tasks: [yardDoor, cleft, brow, place] },
];
const TASKS = [TASK.bowl, ...(ORDERS[0]?.tasks ?? [])];

/** The story's world is fixed: a seed changes where the player goes first, when, and in which order it plays. */
class Wanderer extends StoryBot {
  playSeed(seed: number, oak: boolean): void {
    const rng = mulberry32(seed);
    this.bot.pass(rng() * 60_000);
    const [sx, , sz] = layoutOf(STORY_3).start;
    const turn = rng() * 2 * Math.PI;
    const x = sx + Math.cos(turn) * 24;
    const z = sz + Math.sin(turn) * 24;
    // Where water is in the way it goes nowhere and begins at the bowl.
    this.bot.walkOn((a, _y, c) => Math.hypot(a - x, c - z) < 4);
    const order = ORDERS[(seed - 1) % ORDERS.length];
    if (!order) throw new Error('no order');
    // The oak is no task: it is done between two of them, at a place the seed picks.
    // After the yard door: the bot does not heal between two fights as a player would.
    const opened = order.tasks.indexOf(TASK.yardDoor) + 1;
    const oakAt = oak ? opened + Math.floor(rng() * (order.tasks.length + 1 - opened)) : -1;
    [TASK.bowl, ...order.tasks].forEach((id, i) => {
      const task = this.tables.tasks.find((t) => t.id === id);
      // Done early it counts when its chapter opens (SB section 3): only its flag is made.
      if (id === TASK.cleft && this.bot.session.progress.done.length < TASKS.length - 1) {
        this.solveFlag(CLEFT_CROSSED, []);
      } else if (task) this.playTask(task, []);
      // With the bowl burning the player makes what stone allows (storybook, section 7).
      if (id === TASK.bowl) this.makeStoneTools();
      if (i === oakAt) this.takeOak();
    });
  }

  private makeStoneTools(): void {
    for (const item of [Item.WOODEN_PICKAXE, Item.STONE_PICKAXE, Item.STONE_AXE, Block.FURNACE]) {
      this.bot.obtain(item, 1);
    }
    this.bot.leavePit();
  }

  /** The Old Oak's camp beaten and its box emptied of torches. */
  private takeOak(): void {
    const [bx, , bz] = this.bot.cell;
    this.beat('oak-yard', 'oak.entry');
    expect(this.takeFromChest(Block.TORCH)).toBe(true);
    this.takeFromChest(Item.COOKED_MEAT);
    // Back towards where it came from: the bot looks for wood only near by.
    this.bot.walkOn((x, _y, z) => Math.hypot(x - bx, z - bz) < 4, 300_000);
  }

  check(): void {
    const { bot, tables } = this;
    const { record, progress, flags } = bot.session;
    expect([...progress.done].sort()).toEqual([...TASKS].sort());
    expect(flags.has('cleft.crossed')).toBe(true);
    const points = tables.tasks
      .filter((t) => progress.done.includes(t.id))
      .reduce((sum, t) => sum + t.xp, 0);
    expect(points).toBe(135);
    expect(record.xp).toBeGreaterThanOrEqual(180);
    expect(levelOf(record.xp, tables)).toBeGreaterThanOrEqual(3);
    expect(bot.health.died).toBeNull();
    expect(bot.world.verifyLight()).toBe(0);
  }
}

describe('AC8.5: from the shore to the bunkhouse, alone', () => {
  // Seeds 1 to 10 take every order twice; the even ones take the oak too.
  it.each(Array.from({ length: 10 }, (_, i) => i + 1))(
    'seed %i',
    (seed) => {
      const oak = seed % 2 === 0;
      const player = new Wanderer(STORY_3);
      player.playSeed(seed, oak);
      player.check();
      expect(player.bot.session.flags.has(campBeatenFlag('oak-yard'))).toBe(oak);
    },
    120_000,
  );
});

describe('AC8.6: from the shore to the bunkhouse, for two', () => {
  it.each([3, 4, 5])(
    'seed %i: both get the tasks’ points',
    async (seed) => {
      const { runner, rig } = await hostingBot(
        STORY_3,
        { hostCenter: [-1, 0] },
        (story, room) => new Wanderer(story, room),
      );
      const { bot } = runner;
      const g = rig.guest();
      expect(await rig.join(g, 2000)).toBeNull();
      bot.clockMs = rig.net.nowMs;
      const door = rig.host.guestRecordDoor(g.client.selfId ?? 0);
      if (!door) throw new Error('no guest');
      const slots = createPlayerRecord('gathering').slots.slice();
      slots[0] = { item: Block.LOG, count: 1 };
      door.replaceRecord({ ...door.record, slots });
      const [x, y, z] = landMarker('shore.fire').from;
      g.client.setPose({ x: x + 0.5, y, z: z + 3.5, yaw: 0, pitch: 0 }, rig.net.nowMs, true);
      await rig.run(200);
      // The guest feeds the bowl, the host does the rest.
      g.client.submit({ kind: 'place', x, y, z, slot: 0 });
      await rig.run(500);
      bot.clockMs = rig.net.nowMs;
      runner.playSeed(seed, seed === 4);
      await rig.run(1000);
      runner.check();
      expect(g.ends).toEqual([]);
      expect(g.progress.done).toEqual(rig.host.progress.done);
      expect([...g.client.flags].sort()).toEqual([...rig.host.flags].sort());
      expect(rig.guestHash(g)).toBe(rig.hostHash());
      expect(g.client.record.xp).toBeGreaterThanOrEqual(135);
    },
    300_000,
  );
});
