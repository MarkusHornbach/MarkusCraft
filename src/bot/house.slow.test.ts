// Story 3 H9 AC9.7: the story bot from the bunkhouse to the open inner door, alone and for two, and with the house first.
import { describe, expect, it } from 'vitest';
import { layoutOf } from '../story/baseLayout';
import { TASK } from '../story/story3/book';
import { HOME_STAGE_2, HOUSE_PARTS, LAMP_FOUND, ROOF_FIRST } from '../story/story3/keeperHouse';
import { STORY_3 } from '../story/story3/story3';
import { landMarker } from '../testing/landSite';
import { hostingBot } from '../testing/roomBot';
import { TASKS_TO_CLEFT, Wanderer } from '../testing/wanderer';
import { mulberry32 } from '../util/rng';
import { Block } from '../world/blocks';

/** Seeds that build the house before the Works, each in an order of its own: the storybook lets the player. */
const houseFirst = (seed: number): boolean => [3, 6, 7].includes(seed);

class Keeper extends Wanderer {
  /** The end of the way to the bunkhouse. */
  inBunkhouse = 0;

  playToDoor(seed: number): void {
    this.playSeed(seed, false);
    const { bot, tables } = this;
    this.inBunkhouse = bot.clockMs;
    this.putBlock('works.small-cup', Block.TORCH);
    expect(bot.block([...landMarker('works.small-door').from])).toBe(Block.AIR);
    const tasks = [TASK.lamp, TASK.house].map((id) => tables.tasks.find((t) => t.id === id));
    for (const task of tasks) if (task) this.playTask(task, []);
    this.walkInto('inner-front');
  }

  protected override betweenTasks(id: number, seed: number): void {
    const { cleft, yardDoor } = TASK;
    // Torches for the cup of the small door, made while there is wood.
    if (id === yardDoor) {
      this.bot.obtain(Block.TORCH, 4);
      this.bot.leavePit();
    }
    if (!houseFirst(seed) || id !== TASK.place || this.bot.session.progress.done.includes(cleft))
      return;
    // Any order of the four parts, but for the lamp: it lies behind the Works.
    const parts = [HOUSE_PARTS.roof, HOUSE_PARTS.furnace, HOUSE_PARTS.chest];
    const first = Math.floor(mulberry32(seed)() * parts.length);
    for (let i = 0; i < parts.length; i++) {
      const part = parts[(first + i) % parts.length];
      if (part) this.fulfil(part, []);
    }
    expect(this.bot.session.flags.has(ROOF_FIRST)).toBe(true);
  }

  check(): void {
    const { bot } = this;
    const { progress, flags } = bot.session;
    expect([...progress.done].sort()).toEqual([...TASKS_TO_CLEFT, TASK.lamp, TASK.house].sort());
    for (const flag of [LAMP_FOUND, HOME_STAGE_2]) expect(flags.has(flag), flag).toBe(true);
    const door = layoutOf(STORY_3).markers.get('works.inner-door');
    expect(bot.block([...(door?.from ?? [0, 0, 0])])).toBe(Block.AIR);
    expect(bot.health.died).toBeNull();
    expect(bot.world.verifyLight()).toBe(0);
  }
}

describe('AC9.7: from the bunkhouse to the open inner door', () => {
  it.each(Array.from({ length: 10 }, (_, i) => i + 1))(
    'alone, seed %i',
    (seed) => {
      const player = new Keeper(STORY_3);
      player.playToDoor(seed);
      player.check();
      expect(player.bot.session.flags.has(ROOF_FIRST)).toBe(houseFirst(seed));
    },
    120_000,
  );

  it.each([1, 3, 4])(
    'for two, seed %i: both have the lamp’s and the house’s points',
    async (seed) => {
      const { runner, rig } = await hostingBot(
        STORY_3,
        { hostCenter: [-1, 0] },
        (story, room) => new Keeper(story, room),
      );
      const { bot } = runner;
      const g = rig.guest();
      expect(await rig.join(g, 2000)).toBeNull();
      bot.clockMs = rig.net.nowMs;
      const [x, y, z] = landMarker('shore.fire').from;
      g.client.setPose({ x: x + 0.5, y, z: z + 3.5, yaw: 0, pitch: 0 }, rig.net.nowMs, true);
      await rig.run(500);
      bot.clockMs = rig.net.nowMs;
      runner.playToDoor(seed);
      await rig.run(1000);
      runner.check();
      expect(g.ends).toEqual([]);
      expect(g.progress.done).toEqual(rig.host.progress.done);
      expect([...g.client.flags].sort()).toEqual([...rig.host.flags].sort());
      expect(rig.guestHash(g)).toBe(rig.hostHash());
      expect(g.client.record.xp).toBeGreaterThanOrEqual(160);
    },
    300_000,
  );
});
