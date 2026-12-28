// Test helper (unit tests only): the player of Story 3 from the shore to the open inner door (H9) and on to the Tor key (H10).
import { expect } from 'vitest';
import { Item } from '../items/items';
import { levelOf, openChapter } from '../progress/progress';
import { layoutOf } from '../story/baseLayout';
import { MIDNIGHT_COLD_FLAG, MIDNIGHT_DONE_FLAG } from '../story/flags';
import { KEY_FOUND } from '../story/story3/eightStones';
import { FIVE_WORKS } from '../story/story3/farYard';
import { HALF1_BOOK, TASK } from '../story/story3/book';
import { HOME_STAGE_2, HOUSE_PARTS, LAMP_FOUND, ROOF_FIRST } from '../story/story3/keeperHouse';
import { VAULT_OPEN } from '../story/story3/leverHouse';
import { HOME_HAUNTED, HOME_SLEPT } from '../story/story3/night';
import { STORY_3 } from '../story/story3/story3';
import { mulberry32 } from '../util/rng';
import { Block, isLever } from '../world/blocks';
import { landMarker } from './landSite';
import { TASKS_TO_CLEFT, Wanderer } from './wanderer';

/** The points with the inner door open: 160 of the tasks and 45 of the first crafts. */
export const POINTS_AT_DOOR = 205;
/** … and with the key (storybook, section 7). */
export const POINTS_AT_KEY = 285;
/** … and in the morning after the night: 250 of the tasks and 45 of the first crafts. */
export const POINTS_AT_END = 295;
/** Where the path meets the ring. */
const ENTRY = landMarker('stones.entry').from;

/** Seeds that build the house before the Works, each in an order of its own: the storybook lets the player. */
export const houseFirst = (seed: number): boolean => [3, 6, 7].includes(seed);

export class Keeper extends Wanderer {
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

  /** The vault stayed shut, the seed's wrong answers given; how often it did not answer. */
  silent = 0;

  /**
   * Chapters 5 and 6 from the open inner door: some look at the ring first, some ask with levers
   * that do not tell the truth.
   */
  playToKey(seed: number): void {
    const { bot, tables } = this;
    const rng = mulberry32(seed * 101);
    if (seed % 3 === 0) this.readStone('ring-stone');
    this.readStone('lever-slate');
    for (let wrong = Math.floor(rng() * 3); wrong > 0; wrong--) {
      for (const { id } of FIVE_WORKS) if (rng() < 0.5) this.pullLever(`far.lever-${id}`);
      // By chance the truth: one lever more, and it is wrong again.
      if (this.leversTrue()) this.pullLever('far.lever-wood');
      this.pullLever('works.asking');
      expect(bot.session.flags.has(VAULT_OPEN)).toBe(false);
      this.silent++;
    }
    for (const id of [TASK.vault, TASK.key]) {
      const task = tables.tasks.find((t) => t.id === id);
      if (!task) throw new Error(`no task ${id}`);
      this.playTask(task, []);
      if (id === TASK.vault && seed % 2 === 0) this.takeFromChest(Item.SALVE_MOSS);
    }
    this.readStone('cellar-first');
    this.readStone('cellar-last');
    // Up again and into the light.
    expect(bot.walkOn((x, y, z) => String([x, y, z]) === String(ENTRY))).toBe(true);
  }

  private readStone(id: string): void {
    const sign = this.story.signs?.find((s) => s.id === id);
    if (!sign) throw new Error(`no sign ${id}`);
    this.walkAndRead(sign);
  }

  private leversTrue(): boolean {
    return FIVE_WORKS.every(({ id, warm }) => {
      const block = this.bot.block([...landMarker(`far.lever-${id}`).from]);
      if (!isLever(block)) throw new Error(`no lever ${id}`);
      return (block === Block.LEVER_UP) === warm;
    });
  }

  /** Chapter 7: the night at home, from the ring to the morning; a guest at the fire sleeps too. */
  playToMorning(guestRests: () => void = () => {}): void {
    const task = this.tables.tasks.find((t) => t.id === TASK.night);
    if (!task) throw new Error('no night');
    this.others = guestRests;
    this.playTask(task, []);
  }

  private others: () => void = () => {};
  protected override askedForRest(): void {
    this.others();
  }

  /** The end of the first half: its tasks are done, 250 points; the full story's next chapter opens; no midnight is left. */
  checkEnd(midnight = true): void {
    const { bot, tables } = this;
    const { flags, progress, record } = bot.session;
    const { tasks, chapters } = HALF1_BOOK;
    const mine = tables.tasks.filter((t) => tasks.some((first) => first.id === t.id));
    expect([...progress.done].sort()).toEqual(mine.map((t) => t.id).sort());
    expect(mine.reduce((sum, t) => sum + t.xp, 0)).toBe(250);
    expect(openChapter(progress, tables)).toBe(tables.chapters[chapters.length] ?? null);
    for (const flag of [HOME_HAUNTED, HOME_SLEPT]) expect(flags.has(flag), flag).toBe(true);
    expect(flags.has(MIDNIGHT_DONE_FLAG)).toBe(midnight);
    expect(flags.has(MIDNIGHT_COLD_FLAG)).toBe(false);
    expect(bot.block([...landMarker('shore.fire').from])).toBe(Block.CAMPFIRE);
    expect(bot.timeOfDay).toBeLessThan(0.1);
    expect(record.xp).toBeGreaterThanOrEqual(POINTS_AT_END);
    expect(levelOf(record.xp, tables)).toBe(5);
    expect(bot.health.died).toBeNull();
    expect(bot.world.verifyLight()).toBe(0);
  }

  checkKey(): void {
    const { bot } = this;
    const { flags, progress } = bot.session;
    for (const flag of [VAULT_OPEN, KEY_FOUND]) expect(flags.has(flag), flag).toBe(true);
    for (const id of [TASK.vault, TASK.key]) expect(progress.done).toContain(id);
    expect([bot.count(Item.TOR_KEY), bot.count(Block.EMBERGLASS)]).toEqual([1, 0]);
    expect(
      bot.said.filter(
        (t) => t === 'The vault does not answer. The levers do not tell the truth yet.',
      ),
    ).toHaveLength(this.silent);
    // The storybook's table: level 5 with the key.
    expect(bot.session.record.xp).toBeGreaterThanOrEqual(POINTS_AT_KEY);
    expect(levelOf(bot.session.record.xp, this.tables)).toBe(5);
    expect(bot.health.died).toBeNull();
    expect(bot.world.verifyLight()).toBe(0);
  }
}
