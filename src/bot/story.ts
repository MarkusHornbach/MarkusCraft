// The story bot (Kit 1a): plays a story world's book, solving flag tasks through triggers.
import { LEVER_BACK_MS, LIGHT_MAX, STORY_TRIGGER_PASSES } from '../game/config';
import { openChapter } from '../progress/progress';
import { BOT_TIME, type ProgressTables, type Task } from '../progress/tables';
import { type Area, inBox, type CellBox } from '../story/areas';
import { layoutOf } from '../story/baseLayout';
import { type CellRef, type Condition, eachCondition, inTimeRange } from '../story/conditions';
import { campfireCells, refCell } from '../story/layout';
import { FOODS, healOf } from '../hunting/food';
import { foodCount } from '../hunting/foodLimit';
import { storyChestCell } from '../story/chests';
import { darkAreasOf } from '../story/dark';
import { type StoryFeed, feedCells } from '../story/feeds';
import { type FireStop, stopCell } from '../story/fireRoad';
import { cupCells } from '../story/flames';
import { appearingCells } from '../story/appearing';
import { type StoryLock, lockCells } from '../story/locks';
import { MIDNIGHT_COLD_FLAG, campBeatenFlag, onceFlag, roadFlag } from '../story/flags';
import { storyCampId } from '../story/camps';
import { Item } from '../items/items';
import { beatCamp } from './fight';
import { type Story, storyById, storyTables } from '../story/story';
import type { Trigger } from '../story/triggers';
import { type StorySign, signCell } from '../story/signs';
import { PLAYER_EYE_HEIGHT, REACH } from '../game/config';
import { BLOCK_SOLID, Block, getBlockDef, isLever } from '../world/blocks';
import { Bot, type BotOptions, type Cell } from './Bot';
import type { OpenTasksSample, TaskKind, TaskPacing, TimelineEvent } from './pacing';
import { english } from '../text/text';

/** The sub-goals the solver fulfils (plan 6.17); the run counts each kind it solved. */
export type SubGoal =
  | 'flag'
  | 'taskDone'
  | 'hasItem'
  | 'time'
  | 'inArea'
  | 'any'
  | 'all'
  | 'not'
  // Kit 1c: a sign read for the flags it sets.
  | 'read'
  // Story 1a: a block placed into a cell; an item taken from a story chest.
  | 'blockAt'
  | 'chest'
  // Story 3 H7: a log put into a fire bowl; a block set down somewhere in an area.
  | 'feed'
  | 'blockIn'
  // Story 3 H9: a roof closed over a floor.
  | 'covered'
  // Story 3 H11: a night slept at home.
  | 'slept'
  // Trial 1a: a plate pressed by a block, or freed of the block and the bot itself.
  | 'pressed'
  // Story 3 H5: a lever pulled, one that stays (`blockAt`) or one that springs back.
  | 'pulled'
  // Story 3 A2: the light taken from a marker; a way to where somebody has to be.
  | 'lightAt'
  | 'anyIn'
  // Story 3 A3: food in one chest; a bowl of the fire road used; a journey between two.
  | 'foodIn'
  | 'bowl'
  | 'travelled'
  // Story 3 A1: a lock opened with its key.
  | 'unlocked'
  // Trial 1b: the camp of a closed ground beaten, with a weapon made first.
  | 'campBeaten';

export interface StoryBotRun {
  readonly story: string;
  readonly completed: boolean;
  readonly error: string | null;
  /** The book's finished tasks in the order they were done. */
  readonly done: readonly number[];
  /** The world's flags at the end, sorted. */
  readonly flags: readonly string[];
  /** How often each kind of sub-goal was fulfilled. */
  readonly solved: Readonly<Record<SubGoal, number>>;
  readonly totalMs: number;
  readonly actions: number;
  readonly lightErrors: number;
  /** Story 1a: the trigger notices the player would have seen, in order. */
  readonly said: readonly string[];
  /** Story 1b: the lowest health over the run and the cause of a death (null: none). */
  readonly lowestHealth: number;
  readonly died: string | null;
  /** Story 1b: bot time per task (since the previous task was done), in book order. */
  readonly taskMs: readonly { readonly task: number; readonly ms: number }[];
  /**
   * Story 2a: moves that ended inside the zone of a natural hostile camp outside a task that
   * hunts its species (the bot keeps away: 0), and the first of them.
   */
  readonly zoneVisits: number;
  /** Story 2a (plan 6.3): success events, open task counts, finished tasks, the start. */
  readonly timeline: readonly TimelineEvent[];
  readonly openTasks: readonly OpenTasksSample[];
  readonly tasks: readonly TaskPacing[];
  readonly start: readonly [number, number, number];
  readonly zoneVisitsSeen: readonly { task: number; camp: number; x: number; z: number }[];
}

/** Story 1b: an area is entered through at most this many dug cells in a line. */
const ENTRY_DIG = 2;
const ENTRY_DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** Story 3 H9: where the bot stands when it opens a chest it dug its way to. */
const STANDS_BESIDE = [
  ...ENTRY_DIRS,
  ...ENTRY_DIRS.map(([dx, dz]) => [dx * 2, dz * 2] as const),
] as const;

/** Story 3 H9: a roof lies this far above the feet: two free cells and one more. */
const ROOF_ABOVE_FLOOR = 3;

/** Trial 1b: what the bot takes for a weapon (a sword or the spear). */
const WEAPONS = [Item.IRON_SWORD, Item.STONE_SWORD, Item.ANTLER_SPEAR];

/** Trial 1a: blocks fetched in one trip for plates (at most this many are pressed at once). */
const PLATE_BLOCKS = 9;

/** Trial 1c: a heartwood is burned only when at least this much health is missing. */
const FEED_BELOW_FULL = 7;
/** … and the bot waits this long for the heal at most (s). */
const FEED_WAIT_S = 20;

/** Trial 1e: a dark area is entered before this time of day, so its shafts give light all the way. */
export const DARK_BY_DAY_UNTIL = 0.4;

/** Waiting for a time of day goes in steps of this much bot time. */
const WAIT_STEP_MS = 1000;
/** At most this many wait steps (more than a cycle of `DAY_SECONDS` + `NIGHT_SECONDS`). */
const WAIT_STEPS_MAX = 2000;
/** Story 2b: how near the bot's way takes it to a cell before it walks on foot. */
const APPROACH_NEAR = 12;
/** Story 3 H9: how far from a buried chest the bot goes on after it. */
const AWAY_FROM_PIT = 3 * APPROACH_NEAR;
/** Story 2b: the walk search's limit on that way. */
const APPROACH_CELLS = 300_000;
/** Story 3 H12: a chest this near to closed ground lies behind it (blocks). */
const GROUND_NEAR = 12;
/** Story 2c: the search budget of a way home across the whole world. */
const APPROACH_CELLS_FAR = 2_500_000;
/** Story 2c: how far round the bot hostile zones are kept away from on that way. */
export const ZONE_RADIUS_FAR = 700;

/** Story 3 H11: the ring of the book's hint round the fire, one beside it; then where more may help. */
export const HOME_RING = [
  ...([
    [8, 0],
    [6, 6],
    [0, 8],
    [-6, 6],
    [-8, 0],
    [-6, -6],
    [0, -8],
    [6, -6],
    [1, 1],
  ] as const),
  ...([
    [7, 3],
    [-7, 3],
    [-7, -3],
    [7, -3],
    [3, 7],
    [-3, 7],
  ] as const),
] as const;
/** The torches of the hint. */
export const HOME_RING_FIRST = 9;
/** Torches it takes home. */
export const HOME_TORCHES = 16;
/** So often it asks the fire for a rest, a second apart. */
export const REST_TRIES = 200;

/** Story 3 B5b: a lever for a shaft stands at most this far from what the shaft lights (blocks). */
const LEVER_NEAR = 24;
/** … and the room a door leads to begins at most this far from where one waits for it (blocks). */
const DOOR_NEAR = 32;

/** Story 3 A3: the bot takes the fire road where it saves at least this much of the way (blocks). */
const ROAD_SAVES = 32;

/** A rule the solver cannot fulfil: the run fails naming it. */
export class UnsolvableRule extends Error {}

function describe(rule: Condition): string {
  return JSON.stringify(rule);
}

/** Plays a story's book with the real story engine (plan 6.17). */
export class StoryBot {
  readonly bot: Bot;
  readonly tables: ProgressTables;
  /** Story 1b: bot time per finished task (`noteDone`). */
  readonly taskMs: { task: number; ms: number }[] = [];
  private lastDoneMs = 0;
  /** Story 2a: each finished task's kind, place and built cells (`pacing.ts`). */
  readonly paced: TaskPacing[] = [];
  /** Story 2a: what each played task was solved by (its kind), by task id. */
  private readonly kinds = new Map<number, { kind: TaskKind; cells: number }>();
  /** Story 2a: story chests the bot took from (the first take is a success event). */
  private readonly opened = new Set<string>();
  readonly solved: Record<SubGoal, number> = {
    flag: 0,
    taskDone: 0,
    hasItem: 0,
    time: 0,
    inArea: 0,
    any: 0,
    all: 0,
    not: 0,
    read: 0,
    blockAt: 0,
    chest: 0,
    feed: 0,
    blockIn: 0,
    covered: 0,
    pressed: 0,
    pulled: 0,
    lightAt: 0,
    anyIn: 0,
    foodIn: 0,
    bowl: 0,
    travelled: 0,
    unlocked: 0,
    campBeaten: 0,
    slept: 0,
  };

  /** Story 3 B5b: it took the light from somewhere, for the next area it goes into. */
  private wantsDark = false;

  /** Trial 1c: how often the bot fed a fire. */
  fed = 0;

  /** The story's areas with markers resolved (Kit 1b). */
  readonly areas: readonly Area[];

  constructor(
    readonly story: Story,
    room?: BotOptions['room'],
    midnight?: BotOptions['midnight'],
  ) {
    this.bot = new Bot(
      story.seed,
      { version: 5, story: story.id, base: story.base },
      { story, ...(room ? { room } : {}), ...(midnight ? { midnight } : {}) },
    );
    this.tables = storyTables(story);
    this.areas = layoutOf(story).areas;
  }

  protected get flags(): ReadonlySet<string> {
    return this.bot.session.flags;
  }

  private done(task: number): boolean {
    return this.bot.session.progress.done.includes(task);
  }

  /** Trial 1g: the open chapter's next task, for a player who may have to begin it again. */
  protected playNext(): void {
    const chapter = openChapter(this.bot.session.progress, this.tables);
    const task = this.tables.tasks.find((t) => t.chapter === chapter?.id && !this.done(t.id));
    if (!task) return;
    this.playTask(task, []);
    this.noteDone();
  }

  /** The open chapter's tasks in table order until the book is complete. */
  play(): void {
    // Story 1a: one story step at the start, as the game steps every frame (a start inside
    // an area sets its flag before anything moves).
    this.bot.pass(0);
    this.bot.noteOpenTasks();
    for (let guard = 0; guard < 1000; guard++) {
      const chapter = openChapter(this.bot.session.progress, this.tables);
      if (!chapter) return;
      const task = this.tables.tasks.find((t) => t.chapter === chapter.id && !this.done(t.id));
      if (!task) return;
      this.playTask(task, []);
      this.noteDone();
    }
    this.bot.fail('the book does not finish');
  }

  /** Story 1b: the time since the last noted task, for each task done since. */
  private noteDone(): void {
    for (const id of this.bot.session.progress.done) {
      if (this.taskMs.some((t) => t.task === id)) continue;
      this.taskMs.push({ task: id, ms: this.bot.clockMs - this.lastDoneMs });
      this.lastDoneMs = this.bot.clockMs;
      const task = this.tables.tasks.find((t) => t.id === id);
      const solved = this.kinds.get(id) ?? { kind: task ? baseKind(task) : 'story', cells: 0 };
      this.paced.push({
        task: id,
        chapter: task?.chapter ?? 0,
        kind: solved.kind,
        ms: this.bot.clockMs,
        at: this.bot.cell,
        cells: solved.cells,
      });
    }
  }

  protected playTask(task: Task, stack: readonly string[]): void {
    if (this.done(task.id)) return;
    this.wantsDark = false;
    // Story 2a: the bot knows the task it plays (which hostile species it may go near).
    const last = this.bot.beginTask(task.id);
    const before = { ...this.solved };
    if (task.type === 'flag') {
      this.solveFlag(task.flag ?? '', stack);
      if (!this.done(task.id))
        this.bot.fail(`task "${english(task.label)}" is not done by its flag`);
    } else {
      this.bot.runTask(task);
    }
    this.bot.beginTask(last);
    // Story 2a (plan 6.3.1): a flag task's kind is what the bot did for its flag.
    const did = (k: SubGoal): number => this.solved[k] - before[k];
    if (task.type === 'flag') {
      const kind: TaskKind =
        did('blockAt') > 0
          ? 'build'
          : did('chest') > 0
            ? 'chest'
            : did('read') > 0
              ? 'read'
              : did('inArea') > 0
                ? 'reach'
                : 'story';
      this.kinds.set(task.id, { kind, cells: did('blockAt') });
    } else {
      this.kinds.set(task.id, {
        kind: baseKind(task),
        cells: task.type === 'place' ? task.count : 0,
      });
    }
  }

  /** The triggers that set a flag: by `set`, or by `once` for its implicit flag. */
  private settersOf(flag: string): Trigger[] {
    return this.story.triggers.filter(
      (t) => (t.set ?? []).includes(flag) || (t.once === true && onceFlag(t.id) === flag),
    );
  }

  /** Kit 1c: the signs whose reading sets a flag. */
  private signsSetting(flag: string): StorySign[] {
    return (this.story.signs ?? []).filter((s) => (s.sets ?? []).includes(flag));
  }

  /** Story 3 H7: the feed that sets a flag, if any. */
  private feedSetting(flag: string): StoryFeed | undefined {
    return this.story.feeds?.find((f) => f.sets?.includes(flag));
  }

  /** Story 3 A1: the lock that sets a flag, if any. */
  private lockSetting(flag: string): StoryLock | undefined {
    return this.story.locks?.find((l) => l.sets?.includes(flag));
  }

  /** Story 3 A3: the bowl whose use sets a flag, if any. */
  private bowlSetting(flag: string): FireStop | undefined {
    return this.story.fireRoad?.stops.find((stop) => roadFlag(stop.id) === flag);
  }

  /** Story 3 A3: walks to a bowl of the road and uses it (it only binds, so the night stays). */
  protected useBowl(stop: FireStop): void {
    const cell = stopCell(stop, layoutOf(this.story));
    if (!cell || !this.approach(cell, this.nearCell(cell))) {
      throw new UnsolvableRule(`bowl "${stop.id}": no way on foot within reach`);
    }
    this.bot.submit({ kind: 'rest', x: cell[0], y: cell[1], z: cell[2], bind: true });
    this.solved.bowl++;
  }

  /** Story 3 A3: the stops the road leads to now with their fire cells; none while it is shut. */
  private openStops(): { readonly id: string; readonly cell: Cell }[] {
    const road = this.story.fireRoad ? this.bot.session.fireRoad() : null;
    if (road?.state !== 'open') return [];
    const layout = layoutOf(this.story);
    return road.stops.flatMap((stop) => {
      const cell = stopCell(stop, layout);
      return cell ? [{ id: stop.id, cell: [...cell] as Cell }] : [];
    });
  }

  /** Story 3 A3: from the nearest bowl of the road to a known one. */
  protected travelTo(id: string): boolean {
    const [from] = this.openStops()
      .filter((s) => s.id !== id)
      .sort((a, b) => this.farFrom(a.cell) - this.farFrom(b.cell));
    if (!from || !this.bot.walkOn(this.nearCell(from.cell))) return false;
    if (!this.bot.travel(from.cell, id)) return false;
    this.solved.travelled++;
    return true;
  }

  private farFrom([x, , z]: Cell): number {
    return Math.hypot(x + 0.5 - this.bot.pose.x, z + 0.5 - this.bot.pose.z);
  }

  /** Story 3 A3: part of a long way by the fire road, where that is shorter. */
  protected byRoad([tx, , tz]: readonly [number, number, number]): void {
    const stops = this.openStops();
    if (stops.length < 2) return;
    const toTarget = ([x, , z]: Cell): number => Math.hypot(x - tx, z - tz);
    const [from] = [...stops].sort((a, b) => this.farFrom(a.cell) - this.farFrom(b.cell));
    const [to] = [...stops].sort((a, b) => toTarget(a.cell) - toTarget(b.cell));
    if (!from || !to || from === to) return;
    const saved =
      toTarget(this.bot.cell) - this.farFrom(from.cell) - toTarget(to.cell) >= ROAD_SAVES;
    if (saved) this.travelTo(to.id);
  }

  /** Story 3 A1: what must no longer hold for a lock to be free: the rules of what covers its cell. */
  private coversOf(lock: StoryLock): Condition[] {
    const layout = layoutOf(this.story);
    const cell = lockCells(lock, layout)?.from.join();
    return (this.story.appearing ?? []).flatMap(({ when }, i, all) => {
      const covers = appearingCells(all[i], layout)?.some((c) => c.join() === cell);
      return covers ? ['not' in when ? when.not : { not: when }] : [];
    });
  }

  /** Story 3 A1: everything a lock asks for: its cover gone, its time come. */
  private lockRules(lock: StoryLock): Condition[] {
    return [...this.coversOf(lock), ...(lock.when ? [lock.when] : [])];
  }

  /** Story 3 A1: frees a lock, fetches its key, walks to it and uses it. */
  private openLock(lock: StoryLock, stack: readonly string[]): void {
    const cell = lockCells(lock, layoutOf(this.story))?.from;
    if (!cell || lock.item === undefined) throw new UnsolvableRule(`lock "${lock.id}"`);
    for (const rule of this.lockRules(lock)) this.fulfil(rule, stack);
    this.getItem(lock.item);
    if (!this.approach(cell, this.nearCell(cell))) {
      throw new UnsolvableRule(`lock "${lock.id}": no way on foot within reach`);
    }
    this.bot.submit({ kind: 'use', x: cell[0], y: cell[1], z: cell[2] });
    this.solved.unlocked++;
  }

  /** Story 3 H11: the condition under which a night slept at home sets a flag, if any does. */
  private nightSetting(flag: string): Condition | undefined {
    return this.story.rules?.sleep?.marks?.find((m) => m.sets.includes(flag))?.when;
  }

  /**
   * Sets a flag by fulfilling the condition of the first trigger that can set it; else
   * (Kit 1c) by reading the first sign that sets it, else (Story 3 H7) by feeding what sets it,
   * or (A1) by opening the lock that does, or (A3) by using the bowl that does.
   */
  protected solveFlag(flag: string, stack: readonly string[]): void {
    if (this.flags.has(flag)) return;
    if (stack.includes(flag) || stack.length >= STORY_TRIGGER_PASSES) {
      throw new UnsolvableRule(`flag "${flag}" depends on itself`);
    }
    const next = [...stack, flag];
    const sign = this.signsSetting(flag)[0];
    if (sign && !this.settersOf(flag).some((t) => this.solvable(t.when, next))) {
      this.walkAndRead(sign);
      if (!this.flags.has(flag)) this.bot.fail(`sign "${sign.id}" read but "${flag}" is not set`);
      this.solved.flag++;
      return;
    }
    const trigger = this.settersOf(flag).find((t) => this.solvable(t.when, next));
    const feed = this.feedSetting(flag);
    if (feed && !trigger) {
      this.fulfil(feed.when, next);
      this.feedBowl(feed);
      if (!this.flags.has(flag)) this.bot.fail(`fed "${feed.at}" but "${flag}" is not set`);
      this.solved.flag++;
      return;
    }
    const lock = this.lockSetting(flag);
    if (lock && !trigger) {
      this.openLock(lock, next);
      if (!this.flags.has(flag)) this.bot.fail(`used lock "${lock.id}" but "${flag}" is not set`);
      this.solved.flag++;
      return;
    }
    const bowl = this.bowlSetting(flag);
    if (bowl) {
      this.useBowl(bowl);
      if (!this.flags.has(flag)) this.bot.fail(`used bowl "${bowl.id}" but "${flag}" is not set`);
      this.solved.flag++;
      return;
    }
    const night = this.nightSetting(flag);
    if (night && !trigger) {
      this.sleepAtHome(flag, night, next);
      this.solved.flag++;
      return;
    }
    if (!trigger) {
      const rules = this.settersOf(flag).map((t) => `${t.id}: ${describe(t.when)}`);
      throw new UnsolvableRule(`unsolvable: "${flag}" (${rules.join('; ') || 'no trigger'})`);
    }
    this.fulfil(trigger.when, next);
    if (!this.flags.has(flag)) {
      this.bot.fail(`trigger "${trigger.id}" held but "${flag}" is not set`);
    }
    this.solved.flag++;
  }

  /** Whether the solver can make a condition hold (without trying). */
  private solvable(rule: Condition, stack: readonly string[]): boolean {
    if ('flag' in rule) {
      if (this.flags.has(rule.flag)) return true;
      if (stack.includes(rule.flag) || stack.length >= STORY_TRIGGER_PASSES) return false;
      if (this.signsSetting(rule.flag).length > 0 || this.bowlSetting(rule.flag)) return true;
      const feed = this.feedSetting(rule.flag);
      if (feed && this.solvable(feed.when, [...stack, rule.flag])) return true;
      const lock = this.lockSetting(rule.flag);
      if (lock && this.lockRules(lock).every((r) => this.solvable(r, [...stack, rule.flag])))
        return true;
      const night = this.nightSetting(rule.flag);
      if (night && this.solvable(night, [...stack, rule.flag])) return true;
      return this.settersOf(rule.flag).some((t) => this.solvable(t.when, [...stack, rule.flag]));
    }
    if ('taskDone' in rule) return this.tables.tasks.some((t) => t.id === rule.taskDone);
    if ('all' in rule) return rule.all.every((r) => this.solvable(r, stack));
    if ('any' in rule) return rule.any.some((r) => this.solvable(r, stack));
    if ('not' in rule) {
      if ('pulled' in rule.not) return true;
      if ('blockAt' in rule.not) return isLever(rule.not.block);
      if ('pressed' in rule.not) return this.plateCell(rule.not.pressed) !== null;
      return 'flag' in rule.not && !this.flags.has(rule.not.flag);
    }
    if ('pressed' in rule) return this.plateCell(rule.pressed) !== null;
    if ('pulled' in rule) return refCell(rule.pulled, layoutOf(this.story)) !== null;
    if ('campBeaten' in rule) return this.groundCamp(rule.campBeaten) >= 0;
    if ('hasItem' in rule || 'time' in rule || 'always' in rule) return true;
    if ('covered' in rule) return layoutOf(this.story).markers.has(rule.covered);
    if ('blockIn' in rule) return this.areas.some((a) => a.id === rule.blockIn);
    if ('foodIn' in rule) return this.areas.some((a) => a.id === rule.foodIn);
    if ('inArea' in rule) return this.areas.some((a) => a.id === rule.inArea);
    if ('anyIn' in rule) return this.areas.some((a) => a.id === rule.anyIn);
    if ('lightAt' in rule) return 'atMost' in rule && this.brightest(rule.lightAt) !== undefined;
    if ('blockAt' in rule) return refCell(rule.blockAt, layoutOf(this.story)) !== null;
    return false;
  }

  /** Makes a condition hold now (plan 6.17); anything else fails the run naming the rule. */
  protected fulfil(rule: Condition, stack: readonly string[]): void {
    if ('flag' in rule) {
      this.solveFlag(rule.flag, stack);
    } else if ('taskDone' in rule) {
      const task = this.tables.tasks.find((t) => t.id === rule.taskDone);
      if (!task) throw new UnsolvableRule(`unsolvable rule ${describe(rule)}`);
      this.playTask(task, stack);
      this.solved.taskDone++;
    } else if ('all' in rule) {
      // Story 3 H7: all that is to stand in an area is made first: a later trip for wood would dig
      // its way through what stands there already.
      for (const r of rule.all) if ('blockIn' in r && !this.standsIn(r)) this.getItem(r.block);
      // A pull is over at once: it comes last.
      for (const r of rule.all) if (!('pulled' in r)) this.fulfil(r, stack);
      for (const r of rule.all) if ('pulled' in r) this.fulfil(r, stack);
      // Trial 1a: a later part may have walked the bot over a plate that must stay free.
      for (const r of rule.all) {
        if ('not' in r && 'pressed' in r.not) this.freePlate(r.not.pressed);
      }
      this.solved.all++;
    } else if ('any' in rule) {
      const first = rule.any.find((r) => this.solvable(r, stack));
      if (!first) throw new UnsolvableRule(`unsolvable rule ${describe(rule)}`);
      this.fulfil(first, stack);
      this.solved.any++;
    } else if ('not' in rule && 'flag' in rule.not && !this.flags.has(rule.not.flag)) {
      this.solved.not++;
    } else if ('not' in rule && 'pulled' in rule.not) {
      this.solved.not++;
    } else if ('not' in rule && 'blockAt' in rule.not && isLever(rule.not.block)) {
      this.setLever(rule.not.blockAt, rule.not.block, false);
      this.solved.not++;
    } else if ('not' in rule && 'pressed' in rule.not) {
      this.freePlate(rule.not.pressed);
      this.solved.not++;
    } else if ('pressed' in rule) {
      this.pressPlate(rule.pressed);
      this.solved.pressed++;
    } else if ('pulled' in rule) {
      this.pullLever(rule.pulled);
      this.solved.pulled++;
    } else if ('blockAt' in rule && isLever(rule.block)) {
      this.setLever(rule.blockAt, rule.block, true);
      this.solved.pulled++;
    } else if ('campBeaten' in rule) {
      this.beat(rule.campBeaten);
      this.solved.campBeaten++;
    } else if ('hasItem' in rule) {
      this.getItem(rule.hasItem);
      this.solved.hasItem++;
    } else if ('time' in rule) {
      this.waitFor(rule.time[0], rule.time[1]);
      this.solved.time++;
    } else if ('lightAt' in rule && 'atMost' in rule) {
      this.darken(rule.lightAt, rule.atMost);
      this.solved.lightAt++;
    } else if ('anyIn' in rule) {
      this.runInto(rule.anyIn);
      this.solved.anyIn++;
    } else if ('inArea' in rule) {
      this.passDoors(rule.inArea, stack);
      this.walkInto(rule.inArea);
      this.solved.inArea++;
    } else if ('covered' in rule) {
      this.cover(rule.covered, rule.atLeast, rule.up);
    } else if ('blockIn' in rule) {
      this.putInto(rule.blockIn, rule.block);
    } else if ('foodIn' in rule) {
      this.fillLarder(rule.foodIn, rule.atLeast);
    } else if ('blockAt' in rule) {
      this.putBlock(rule.blockAt, rule.block);
      this.solved.blockAt++;
    } else if (!('always' in rule)) {
      throw new UnsolvableRule(`unsolvable rule ${describe(rule)}`);
    }
  }

  /**
   * Kit 1c: walks (on foot) to a standing cell whose eye has the sign within reach, then
   * reads it; the session sets the sign's flags.
   */
  walkAndRead(sign: StorySign): void {
    const cell = signCell(sign, layoutOf(this.story));
    if (!cell) throw new UnsolvableRule(`sign "${sign.id}": unknown marker`);
    const [sx, sy, sz] = cell;
    // A little inside the reach, so the eye's place within the cell never matters.
    const near = REACH - 1;
    const within = (x: number, y: number, z: number): boolean =>
      Math.hypot(x + 0.5 - (sx + 0.5), y + PLAYER_EYE_HEIGHT - (sy + 0.5), z + 0.5 - (sz + 0.5)) <=
      near;
    if (!this.approach(cell, within)) {
      throw new UnsolvableRule(`sign "${sign.id}": no way on foot within reach`);
    }
    this.bot.submit({ kind: 'read', x: sx, y: sy, z: sz });
    this.solved.read++;
  }

  /** One of an item (Story 1a): from a story chest that holds it first, else `obtain`. */
  protected getItem(item: number): void {
    if (this.bot.count(item) > 0 || this.takeFromChest(item) || this.getKeepsake(item)) return;
    this.bot.obtain(item, 1);
  }

  /** Story 3 H9: a keepsake is nowhere else; its chest may lie behind stones. */
  protected getKeepsake(item: number): boolean {
    if (!this.story.keepsakes?.some((k) => k.item === item)) return false;
    return this.openGround(item) || this.digToChest(item);
  }

  /**
   * Story 3 H10: ground that stays closed until a flag holds (`protect: { not: { flag } }`): the
   * flag is made, all of it is dug out from the top, and the item taken from the chest behind it.
   */
  private openGround(item: number): boolean {
    for (const area of this.areas) {
      const rule = area.protect;
      if (!rule || !('not' in rule) || !('flag' in rule.not)) continue;
      if (!this.liesUnder(area.boxes, item) || !this.solvable(rule.not, [])) continue;
      this.solveFlag(rule.not.flag, []);
      const cells: Cell[] = area.boxes.flatMap((box) => [...cellsOf(box)]);
      for (const cell of cells.sort((a, b) => b[1] - a[1])) {
        if (!this.bot.solid(cell)) continue;
        const [cx, cy, cz] = cell;
        const near = this.nearCell(cell);
        // Never the block it stands on.
        const beside = (x: number, y: number, z: number): boolean =>
          near(x, y, z) && !(x === cx && z === cz && y === cy + 1);
        if (!this.approach(cell, beside)) return false;
        this.bot.breakBlock(cell);
      }
      if (this.takeFromChest(item)) return true;
    }
    return false;
  }

  /** Whether a chest with the item stands near this ground (Story 3 H12): other ground stays shut. */
  private liesUnder(boxes: readonly CellBox[], item: number): boolean {
    const layout = layoutOf(this.story);
    return (this.story.chests ?? []).some((chest) => {
      const cell = storyChestCell(chest, layout);
      if (!cell || !chest.items.some((s) => s.item === item)) return false;
      return boxes.some(
        ({ from, to }) =>
          cell[0] >= from[0] - GROUND_NEAR &&
          cell[0] <= to[0] + GROUND_NEAR &&
          cell[2] >= from[2] - GROUND_NEAR &&
          cell[2] <= to[2] + GROUND_NEAR,
      );
    });
  }

  /**
   * Story 3 H9: a story chest no walk leads to: on foot to the land above it, down by a staircase
   * of its own, the item taken, and up again to where it began. False if no chest holds the item.
   */
  private digToChest(item: number): boolean {
    const { bot } = this;
    for (const chest of this.story.chests ?? []) {
      const cell = storyChestCell(chest, layoutOf(this.story));
      if (!cell || !chest.items.some((s) => s.item === item)) continue;
      const [cx, cy, cz] = cell;
      const above = (x: number, y: number, z: number): boolean =>
        y > cy + APPROACH_NEAR && Math.hypot(x - cx, z - cz) <= APPROACH_NEAR;
      if (!this.farWalk(above) && !bot.walkOn(above, APPROACH_CELLS_FAR, ZONE_RADIUS_FAR)) continue;
      const top = bot.cell;
      const beside = STANDS_BESIDE.map(([dx, dz]): Cell => [cx + dx, cy, cz + dz]).find((c) =>
        this.standable(c),
      );
      if (!beside) continue;
      bot.goTo(beside, () => false, false);
      const taken = this.takeFromChest(item);
      bot.goTo(top, () => false, false);
      // Well away from the rim: a few steps the wrong way lead down into the pit again.
      this.farWalk(
        (x, y, z) => y > cy + APPROACH_NEAR && Math.hypot(x - cx, z - cz) > AWAY_FROM_PIT,
      );
      return taken;
    }
    return false;
  }

  /**
   * Story 1a: walks on foot within reach of a story chest that still holds the item (story
   * order), opens it, takes the item's stacks and closes it; false if none is reachable.
   */
  protected takeFromChest(item: number): boolean {
    const layout = layoutOf(this.story);
    for (const chest of this.story.chests ?? []) {
      const cell = storyChestCell(chest, layout);
      if (!cell || this.bot.block(cell) !== Block.CHEST) continue;
      const [x, y, z] = cell;
      const slots = this.bot.world.getState(x, y, z)?.slots ?? [];
      if (!slots.some((s) => s?.item === item)) continue;
      const within = this.nearCell(cell);
      const [bx, by, bz] = this.bot.cell;
      if (!within(bx, by, bz) && !this.bot.walkOn(within)) continue;
      // One `actionRepeatMs` per chest action, as the bot's own chests.
      this.bot.submit({ kind: 'openChest', x, y, z });
      this.bot.clockMs += BOT_TIME.actionRepeatMs;
      slots.forEach((s, slot) => {
        if (s?.item !== item) return;
        this.bot.submit({ kind: 'quickMove', x, y, z, slot, fromChest: true, item });
        this.bot.clockMs += BOT_TIME.actionRepeatMs;
      });
      this.bot.submit({ kind: 'closeChest' });
      this.solved.chest++;
      if (!this.opened.has(chest.id)) {
        this.opened.add(chest.id);
        this.bot.timeline.push({ ms: this.bot.clockMs, kind: 'storyChest', detail: chest.id });
      }
      return this.bot.count(item) > 0;
    }
    return false;
  }

  /** Story 2b: a long walk, out of a pit first when the bot stands in one. */
  private farWalk(goal: (x: number, y: number, z: number) => boolean): boolean {
    if (this.bot.walkOn(goal, APPROACH_CELLS)) return true;
    return this.bot.climbOut() && this.bot.walkOn(goal, APPROACH_CELLS);
  }

  /**
   * Within reach of a cell: on foot when the way is near; Story 2b: from farther, first on
   * foot until within reach or `APPROACH_NEAR` away (else the way a walk back from there
   * takes, else the bot's digging way round unbreakable template cells), then on foot.
   */
  protected approach(
    [cx, cy, cz]: readonly [number, number, number],
    within: (x: number, y: number, z: number) => boolean,
  ): boolean {
    const here = (): boolean => within(...this.bot.cell);
    if (!here()) this.byRoad([cx, cy, cz]);
    if (here() || this.bot.walkOn(within)) return true;
    const near = (): boolean =>
      here() || Math.hypot(this.bot.cell[0] - cx, this.bot.cell[2] - cz) <= APPROACH_NEAR;
    // On foot near it first (never through water), else the bot's straight way.
    // Story 3 H8: from far hills the way is longer than that search reaches (as `walkInto`).
    const close = (x: number, _y: number, z: number): boolean =>
      Math.hypot(x - cx, z - cz) <= APPROACH_NEAR;
    if (!this.farWalk(near) && !this.bot.walkOn(close, APPROACH_CELLS_FAR, ZONE_RADIUS_FAR)) {
      const back = this.bot.walkBack([cx, cy, cz], APPROACH_NEAR, APPROACH_CELLS);
      if (!back || !near()) this.bot.goTo([cx, cy, cz], near);
    }
    if (here() || this.bot.walkOn(within, 80_000)) return true;
    // Story 3 H10: near it, but on the wrong side of a wall: the whole way round.
    return this.bot.walkOn(within, APPROACH_CELLS_FAR, ZONE_RADIUS_FAR);
  }

  /** A standing cell's eye has `cell` within reach and the body is not in it. */
  protected nearCell([sx, sy, sz]: readonly [number, number, number]) {
    const near = REACH - 1;
    return (x: number, y: number, z: number): boolean =>
      !(x === sx && z === sz && (y === sy || y + 1 === sy)) &&
      Math.hypot(x + 0.5 - (sx + 0.5), y + PLAYER_EYE_HEIGHT - (sy + 0.5), z + 0.5 - (sz + 0.5)) <=
        near;
  }

  /**
   * Story 1a: makes `blockAt` hold: one of the block (`getItem`), on foot within reach,
   * what stands in the cell broken, then the block placed against a solid neighbour face.
   * A protected cell, no way on foot or no face to place against is unsolvable.
   */
  protected putBlock(at: CellRef, block: number): void {
    const cell = refCell(at, layoutOf(this.story));
    const rule = describe({ blockAt: at, block });
    if (!cell) throw new UnsolvableRule(`unsolvable rule ${rule}: unknown marker`);
    if (this.bot.block(cell) === block) return;
    if (this.bot.refusesEdit([...cell], { kind: 'place', block })) {
      throw new UnsolvableRule(`unsolvable rule ${rule}: the cell is protected`);
    }
    const [cx, cy, cz] = cell;
    const faces: Cell[] = [
      [cx + 1, cy, cz],
      [cx - 1, cy, cz],
      [cx, cy + 1, cz],
      [cx, cy - 1, cz],
      [cx, cy, cz + 1],
      [cx, cy, cz - 1],
    ];
    if (!faces.some((c) => this.bot.solid(c))) {
      throw new UnsolvableRule(`unsolvable rule ${rule}: no face to place against`);
    }
    const carried = this.bot.count(block) > 0;
    this.getItem(block);
    this.carryFlame([...cell], block);
    // Trial 1e: out of the pit its coal came from, before anything walks (older stories as before).
    if (!carried && this.story.dark) this.bot.leavePit();
    const within = this.nearCell(cell);
    if (!this.approach(cell, within)) {
      throw new UnsolvableRule(`unsolvable rule ${rule}: no way on foot within reach`);
    }
    if (this.bot.block(cell) !== Block.AIR) this.bot.breakBlock([cx, cy, cz]);
    this.bot.placeAt([cx, cy, cz], block);
  }

  /** Story 3 A2: the light on a marker now; null: not known; undefined: no such marker. */
  protected brightest(marker: string): number | null | undefined {
    if (!layoutOf(this.story).markers.has(marker)) return undefined;
    return this.bot.session.conditionContext?.().light?.brightest(marker) ?? null;
  }

  /**
   * Story 3 A2: takes the light from a marker: first the levers near it that stay, each left where
   * less light falls (a slide over a shaft), then the torches out of the cups that light it still. A
   * flame may hide what a lever does: that one is pulled again if it stays too light. The
   * last cup leaves the bot in the dark, so nothing else comes after it but a run.
   */
  private darken(marker: string, atMost: number): void {
    this.wantsDark = true;
    const light = (): number => this.brightest(marker) ?? LIGHT_MAX;
    const layout = layoutOf(this.story);
    const [mx, , mz] = layout.markers.get(marker)?.from ?? [NaN, 0, NaN];
    const hidden: CellRef[] = [];
    for (const lever of this.story.levers ?? []) {
      const at = refCell(lever.at, layout);
      const near = at !== null && Math.hypot(at[0] - mx, at[2] - mz) <= LEVER_NEAR;
      if (lever.springs || !near || light() <= atMost) continue;
      const before = light();
      this.pullLever(lever.at);
      const after = light();
      if (after >= before) this.pullLever(lever.at);
      if (after === before) hidden.push(lever.at);
    }
    for (const flame of this.story.oneFlame ?? []) {
      for (const cup of cupCells(flame, layout)) {
        if (light() <= atMost) return;
        const cell: Cell = [...cup];
        if (this.bot.block(cell) !== flame.block) continue;
        if (!this.approach(cell, this.nearCell(cell))) break;
        this.bot.breakBlock(cell);
      }
    }
    for (const lever of hidden) if (light() > atMost) this.pullLever(lever);
    if (light() > atMost) throw new UnsolvableRule(`"${marker}" does not get dark`);
  }

  /** Story 3 A2: into an area by the straight way, without lighting it: the dark is wanted. */
  private runInto(id: string): void {
    const boxes = this.areas.find((a) => a.id === id)?.boxes ?? [];
    const inside = (x: number, y: number, z: number): boolean =>
      boxes.some((b) => inBox(b, x, y, z));
    if (!this.bot.walkOn(inside)) throw new UnsolvableRule(`area "${id}": no way on foot`);
  }

  /**
   * Story 3 A2: doors that open only for somebody near (their flag's trigger reads `anyIn`), when no
   * way leads into an area yet. B4b: only flags that make a block come or go are doors. B5b: and only
   * a door one can walk up to, for an area close behind it: no other place is kept shut by it.
   */
  protected passDoors(id: string, stack: readonly string[]): void {
    const doors = new Set<string>();
    for (const { when } of this.story.appearing ?? [])
      eachCondition(when, (r) => {
        if ('flag' in r) doors.add(r.flag);
      });
    const inBoxes =
      (area: string) =>
      (x: number, y: number, z: number): boolean =>
        this.areas.find((a) => a.id === area)?.boxes.some((b) => inBox(b, x, y, z)) ?? false;
    for (const t of this.story.triggers) {
      let before: string | null = null;
      eachCondition(t.when, (r) => {
        if ('anyIn' in r) before ??= r.anyIn;
      });
      if (before === null || !(t.set ?? []).some((flag) => doors.has(flag))) continue;
      if (!this.areasNear(id, before)) continue;
      if (this.bot.wayTo(inBoxes(id))) return;
      if (!this.bot.wayTo(inBoxes(before), APPROACH_CELLS_FAR, ZONE_RADIUS_FAR)) continue;
      for (const flag of t.set ?? []) this.solveFlag(flag, stack);
    }
  }

  /** Story 3 B5b: whether two areas come within `DOOR_NEAR` of each other, seen from above. */
  private areasNear(one: string, other: string): boolean {
    const boxes = (id: string): readonly CellBox[] =>
      this.areas.find((a) => a.id === id)?.boxes ?? [];
    const gap = (a: CellBox, b: CellBox, k: 0 | 2): number =>
      Math.max(0, b.from[k] - a.to[k], a.from[k] - b.to[k]);
    return boxes(one).some((a) =>
      boxes(other).some((b) => Math.hypot(gap(a, b, 0), gap(a, b, 2)) <= DOOR_NEAR),
    );
  }

  /**
   * Story 3 A2: before a cup of a one flame is lit, the cups before it, one after the other: each
   * lights the way to the next.
   */
  protected carryFlame(cell: Cell, block: number): void {
    const layout = layoutOf(this.story);
    for (const flame of this.story.oneFlame ?? []) {
      const cups = cupCells(flame, layout);
      const to = cups.findIndex((c) => c.join() === cell.join());
      if (flame.block !== block || to < 0) continue;
      const from = cups.findIndex((c) => this.bot.block([...c]) === block);
      if (this.bot.count(block) < to - from) this.bot.obtain(block, to - from);
      for (const cup of cups.slice(from + 1, to)) {
        if (!this.approach(cup, this.nearCell(cup))) return;
        this.bot.placeAt([...cup], block);
      }
    }
  }

  /** Story 3 H7: gets the block a feed takes and puts it into the middle of its cells. */
  protected feedBowl(feed: StoryFeed): void {
    const cells = feedCells(feed, layoutOf(this.story));
    if (!cells) throw new UnsolvableRule(`feed "${feed.at}": unknown marker`);
    this.getItem(feed.block);
    this.bot.leavePit();
    const mid = (i: 0 | 1 | 2): number => Math.floor((cells.from[i] + cells.to[i]) / 2);
    const cell: Cell = [mid(0), mid(1), mid(2)];
    if (!this.approach(cell, this.nearCell(cell))) {
      throw new UnsolvableRule(`feed "${feed.at}": no way on foot within reach`);
    }
    this.bot.hold(feed.block);
    const [x, y, z] = cell;
    this.bot.submit({ kind: 'place', x, y, z, slot: this.bot.session.record.selectedSlot });
    this.bot.clockMs += BOT_TIME.actionRepeatMs;
    this.solved.feed++;
  }

  /**
   * Story 3 H11: a night slept at the home's fire. It carries torches and a log home, does there
   * what the night asks for, lights a ring round the bowl, and rests until the flag is set: more
   * light where the fire asks for it, the log when the bowl is cold.
   */
  protected sleepAtHome(flag: string, when: Condition, stack: readonly string[]): void {
    const { bot } = this;
    const layout = layoutOf(this.story);
    const home = this.areas.find((a) => a.id === this.story.rules?.sleep?.home);
    const fire = campfireCells(layout).find((c) => home?.boxes.some((b) => inBox(b, ...c)));
    if (!fire) throw new UnsolvableRule('no fire at home');
    bot.obtain(Block.LOG, 1);
    bot.obtain(Block.TORCH, HOME_TORCHES);
    bot.leavePit();
    const atFire = (): void => {
      if (!this.approach(fire, this.nearCell(fire))) bot.fail('no way to the fire at home');
    };
    atFire();
    this.fulfil(when, stack);
    // Home in the dark, and bitten on the way: the night is waited for in the fire's light, the ring set by day.
    if (bot.timeOfDay >= 0.5) this.waitFor(0, DARK_BY_DAY_UNTIL);
    const ring = [...HOME_RING];
    for (let i = 0; i < HOME_RING_FIRST; i++) this.lightNear(fire, ring.shift());
    atFire();
    this.waitFor(0.5, 0.95);
    for (let i = 0; i < REST_TRIES; i++) {
      const cold = this.story.feeds?.find((f) => f.clears?.includes(MIDNIGHT_COLD_FLAG));
      if (cold && this.flags.has(MIDNIGHT_COLD_FLAG)) this.feedBowl(cold);
      atFire();
      const answer = bot.rest(fire);
      this.askedForRest();
      if (this.flags.has(flag)) {
        this.solved.slept++;
        return;
      }
      if (answer === 'dark') this.lightNear(fire, ring.shift());
      else bot.pass(WAIT_STEP_MS);
    }
    bot.fail('no sleep at home');
  }

  /** Story 3 H11: it lies at the fire: in a room the others have to rest too. */
  protected askedForRest(): void {}

  /** Sets a torch on the free ground nearest to a place given from the fire. */
  protected lightNear(
    fire: Cell | readonly [number, number, number],
    at?: readonly [number, number],
  ) {
    const { bot } = this;
    if (!at || bot.count(Block.TORCH) === 0)
      return bot.fail('too dark to sleep, and no torch left');
    const [x, z] = [fire[0] + at[0], fire[2] + at[1]];
    const places: Cell[] = [];
    for (let dx = -2; dx <= 2; dx++)
      for (let dz = -2; dz <= 2; dz++)
        for (let dy = -4; dy <= 4; dy++) places.push([x + dx, fire[1] + dy, z + dz]);
    const far = ([a, b, c]: Cell): number =>
      2 * Math.hypot(a - x, c - z) + Math.abs(b - fire[1]) / 4;
    const cell = places
      .sort((a, b) => far(a) - far(b))
      .find(
        (c) =>
          this.standable(c) &&
          bot.block(c) === Block.AIR &&
          !bot.refusesEdit([...c], { kind: 'place', block: Block.TORCH }),
      );
    if (!cell || !this.approach(cell, this.nearCell(cell))) return bot.fail('no place for a torch');
    bot.placeAt(cell, Block.TORCH);
  }

  /** Story 3 H7: whether a placed block stands in an area (a room's door does not tell: no). */
  private standsIn(rule: { readonly blockIn: string; readonly block: number }): boolean {
    const places = this.bot.session.conditionContext?.().places;
    return places?.blockIn(rule.blockIn, rule.block) ?? false;
  }

  /** Story 3 H7: makes `blockIn` hold: the block set down near the middle of the area. */
  protected putInto(id: string, block: number): void {
    const { bot } = this;
    const area = this.areas.find((a) => a.id === id);
    if (!area) throw new UnsolvableRule(`unknown area "${id}"`);
    if (this.standsIn({ blockIn: id, block })) return;
    this.getItem(block);
    bot.leavePit();
    const [{ from, to }] = area.boxes;
    const mid = (i: 0 | 1 | 2): number => Math.floor((from[i] + to[i]) / 2);
    const near = (x: number, _y: number, z: number): boolean =>
      Math.hypot(x - mid(0), z - mid(2)) <= Math.min(to[0] - from[0], to[2] - from[2]) / 4;
    if (!this.approach([mid(0), mid(1), mid(2)], near)) {
      throw new UnsolvableRule(`area "${id}": no way on foot to its middle`);
    }
    const cell = bot.placeOne(block);
    if (!area.boxes.some((b) => inBox(b, ...cell))) bot.fail(`${cell.join(',')} is not in "${id}"`);
    bot.pass(0);
    this.solved.blockIn++;
  }

  /**
   * Story 3 A3: makes `foodIn` hold: food carried, trip by trip, into the chest of the area that
   * holds most of it; one is set down there if it has none but the story's own.
   */
  protected fillLarder(id: string, atLeast: number): void {
    const { bot } = this;
    const area = this.areas.find((a) => a.id === id);
    if (!area) throw new UnsolvableRule(`unknown area "${id}"`);
    const layout = layoutOf(this.story);
    const own = new Set((this.story.chests ?? []).map((c) => storyChestCell(c, layout)?.join()));
    const chests = (): Cell[] =>
      area.boxes
        .flatMap((box) => [...cellsOf(box)])
        .filter((c) => bot.block(c) === Block.CHEST && !own.has(c.join()));
    if (chests().length === 0) this.putInto(id, Block.CHEST);
    const held = ([x, y, z]: Cell): number => foodCount(bot.world.getState(x, y, z)?.slots ?? []);
    const [chest] = chests().sort((a, b) => held(b) - held(a));
    if (!chest) bot.fail(`no chest in "${id}"`);
    const [x, y, z] = chest;
    while (held(chest) < atLeast) {
      const before = held(chest);
      const carried = (): number => foodCount(bot.session.record.slots);
      for (const food of FOODS) if (before + carried() < atLeast) this.takeFromChest(food);
      if (carried() === 0) bot.obtain(Item.RAW_MEAT, atLeast - before);
      if (!this.approach(chest, this.nearCell(chest))) {
        throw new UnsolvableRule(`area "${id}": no way on foot to its chest`);
      }
      bot.submit({ kind: 'openChest', x, y, z });
      bot.clockMs += BOT_TIME.actionRepeatMs;
      bot.session.record.slots.forEach((s, slot) => {
        if (!s || !FOODS.includes(s.item)) return;
        bot.submit({ kind: 'quickMove', x, y, z, slot, fromChest: false, item: s.item });
        bot.clockMs += BOT_TIME.actionRepeatMs;
      });
      bot.submit({ kind: 'closeChest' });
      if (held(chest) <= before) bot.fail(`the chest in "${id}" takes no food`);
    }
    bot.pass(0);
    this.solved.foodIn++;
  }

  /**
   * Story 3 H9: makes `covered` hold: from under the open cells a roof of planks at the full height,
   * each cell against one that stands.
   */
  protected cover(marker: string, atLeast: number, up: number): void {
    const { bot } = this;
    const at = layoutOf(this.story).markers.get(marker);
    if (!at) throw new UnsolvableRule(`unknown marker "${marker}"`);
    const columns: Cell[] = [];
    for (let z = at.from[2]; z <= at.to[2]; z++)
      for (let x = at.from[0]; x <= at.to[0]; x++) columns.push([x, at.from[1], z]);
    const covered = ([x, y, z]: Cell): boolean => {
      for (let i = 1; i <= up; i++) if (bot.solid([x, y + i, z])) return true;
      return false;
    };
    const missing = (): number => atLeast - columns.filter(covered).length;
    if (missing() <= 0) return;
    // No `leavePit`: from a rim its few steps may lead down into a real pit.
    bot.obtain(Block.PLANKS, missing());
    while (missing() > 0) {
      const next = columns
        .filter((c) => !covered(c))
        .map(([x, y, z]): Cell => [x, y + ROOF_ABOVE_FLOOR, z])
        .find(([x, y, z]) => ENTRY_DIRS.some(([dx, dz]) => bot.solid([x + dx, y, z + dz])));
      if (!next) throw new UnsolvableRule(`roof over "${marker}": nothing to build against`);
      if (!this.approach(next, this.nearCell(next))) {
        throw new UnsolvableRule(`roof over "${marker}": no way within reach`);
      }
      bot.placeAt(next, Block.PLANKS);
    }
    bot.pass(0);
    this.solved.covered++;
  }

  /** Trial 1b: the index of the story camp with this id and a closed ground, or −1. */
  protected groundCamp(id: string): number {
    return (this.story.camps ?? []).findIndex((c) => c.id === id && c.ground !== undefined);
  }

  /**
   * Trial 1b: beats the camp of a closed ground, armed (a tool is no weapon). Story 3 H8:
   * `from` is where it steps in; else the nearest cell of the ground, which may be a corner.
   */
  protected beat(id: string, from?: CellRef): void {
    const flag = campBeatenFlag(id);
    if (this.flags.has(flag)) return;
    if (!WEAPONS.some((w) => this.bot.count(w) > 0)) {
      // Story 3 H8: the camp before any other task: the sword is still locked, and the level
      // that opens it comes with the first wooden pickaxe (storybook, section 7).
      if (this.bot.locked(Item.STONE_SWORD)) this.getItem(Item.WOODEN_PICKAXE);
      this.getItem(Item.STONE_SWORD);
      // Out of the pit its stone came from, before anything walks.
      this.bot.leavePit();
    }
    this.recover();
    const index = this.groundCamp(id);
    // Story 3 H8: from wherever the last task ended, on the long way if need be.
    const ground = this.story.camps?.[index]?.ground;
    if (ground !== undefined) this.walkInto(ground);
    if (from !== undefined) {
      const cell = refCell(from, layoutOf(this.story));
      this.bot.walkOn(
        (x, y, z) => cell !== null && x === cell[0] && y === cell[1] && z === cell[2],
      );
    }
    beatCamp(this.bot, storyCampId(index), () => this.flags.has(flag));
  }

  /**
   * Trial 1c: before a fight, in a story whose fires heal only when fed: eats while a piece is
   * not wasted, then burns one heartwood at the nearest fire it can walk to and waits there for
   * the heal. Without food and fuel it goes on as it is: waiting would not heal it.
   */
  recover(): void {
    const { bot } = this;
    const fuel = this.story.rules?.fire?.fuel;
    if (fuel === undefined) return;
    const missing = (): number => bot.fullHealth - bot.session.record.health;
    // The strongest food that is used up whole, first.
    const foods = [...FOODS].sort((a, b) => healOf(b) - healOf(a));
    for (;;) {
      const food = foods.find((f) => bot.count(f) > 0 && healOf(f) <= missing());
      if (food === undefined) break;
      bot.eat(food);
    }
    if (missing() < FEED_BELOW_FULL || bot.count(fuel) <= this.fuelKept) return;
    const cell = this.nearestFire();
    if (!cell || !this.approach(cell, this.nearCell(cell))) return;
    bot.hold(fuel);
    bot.submit({ kind: 'rest', x: cell[0], y: cell[1], z: cell[2] });
    for (let i = 0; i < FEED_WAIT_S && missing() > 0; i++) bot.pass(1000);
    this.fed++;
  }

  /** Story 3 B4b: pieces of fuel it does not burn, because it wants them for something else. */
  protected get fuelKept(): number {
    return 0;
  }

  /** Where the story's templates have fires; looked for once. */
  private fires: readonly Cell[] | null = null;

  /** Story 3 B7: false for a fire nobody can have seen yet. */
  protected knowsFire(_cell: Cell): boolean {
    return true;
  }

  /** Trial 1c: the nearest fixed fire of the story's templates that still stands, or null. */
  protected nearestFire(): Cell | null {
    const [x, y, z] = this.bot.cell;
    let best: Cell | null = null;
    let bestD = Infinity;
    this.fires ??= campfireCells(layoutOf(this.story));
    for (const cell of this.fires) {
      if (this.bot.block(cell) !== Block.CAMPFIRE || !this.knowsFire(cell)) continue;
      const d = Math.hypot(cell[0] - x, cell[1] - y, cell[2] - z);
      if (d < bestD) [best, bestD] = [cell, d];
    }
    return best;
  }

  /** Trial 1a: the cell above a plate (null: unknown marker). */
  private plateCell(marker: string): Cell | null {
    const plate = layoutOf(this.story).markers.get(marker)?.from;
    return plate ? [plate[0], plate[1] + 1, plate[2]] : null;
  }

  /** Trial 1a: the blocks a plate's cell takes: what the bot carries first, then dirt. */
  private plateBlock(cell: Cell): number {
    const takes = (block: number): boolean =>
      BLOCK_SOLID[block] === 1 && !this.bot.refusesEdit(cell, { kind: 'place', block });
    const carried = this.bot.session.record.slots.find((s) => s && s.item < 256 && takes(s.item));
    if (carried) return carried.item;
    if (takes(Block.DIRT)) return Block.DIRT;
    throw new UnsolvableRule(`the plate under ${cell.join(',')} takes no block the bot can get`);
  }

  /**
   * Trial 1a: puts a block on a plate. A block the bot has to fetch comes from outside the
   * protected ground, so all it may need are got in one trip.
   */
  protected pressPlate(marker: string): void {
    const cell = this.plateCell(marker);
    if (!cell) throw new UnsolvableRule(`unknown plate "${marker}"`);
    if (this.bot.solid(cell)) return;
    const block = this.plateBlock(cell);
    if (this.bot.count(block) === 0) {
      this.bot.obtain(block, PLATE_BLOCKS);
      this.bot.leavePit();
    }
    if (!this.approach(cell, this.nearCell(cell))) {
      throw new UnsolvableRule(`plate "${marker}": no way on foot within reach`);
    }
    this.bot.placeAt(cell, block);
  }

  /** Story 3 H5: walks within reach of a lever and pulls it once. */
  protected pullLever(at: CellRef): void {
    const cell = refCell(at, layoutOf(this.story));
    if (!cell) throw new UnsolvableRule(`unknown lever "${String(at)}"`);
    if (!this.approach(cell, this.nearCell(cell))) {
      throw new UnsolvableRule(`lever "${String(at)}": no way on foot within reach`);
    }
    this.bot.submit({ kind: 'pull', x: cell[0], y: cell[1], z: cell[2] });
    this.bot.pass(LEVER_BACK_MS);
  }

  /** Story 3 H5: sets a lever that stays to `block`, or (`want` false) to the other end. */
  private setLever(at: CellRef, block: number, want: boolean): void {
    const cell = refCell(at, layoutOf(this.story));
    if (cell && (this.bot.block([...cell]) === block) !== want) this.pullLever(at);
  }

  /** Trial 1a: takes the block off a plate and steps off it. */
  private freePlate(marker: string): void {
    const cell = this.plateCell(marker);
    if (!cell) throw new UnsolvableRule(`unknown plate "${marker}"`);
    if (this.bot.solid(cell)) {
      if (!this.approach(cell, this.nearCell(cell))) {
        throw new UnsolvableRule(`plate "${marker}": no way on foot within reach`);
      }
      this.bot.breakBlock(cell);
    }
    const on = (c: Cell): boolean => this.bot.block([c[0], c[1] - 1, c[2]]) === Block.PLATE;
    if (on(this.bot.cell) && !this.bot.walkOn((x, y, z) => !on([x, y, z]))) {
      throw new UnsolvableRule(`plate "${marker}": no way off it`);
    }
  }

  /** Waits (bot time moves the time of day) until it lies in [from, to). */
  protected waitFor(from: number, to: number): void {
    for (let i = 0; i < WAIT_STEPS_MAX; i++) {
      if (inTimeRange(this.bot.timeOfDay, from, to)) return;
      this.bot.pass(WAIT_STEP_MS);
    }
    this.bot.fail(`the time ${from}–${to} does not come`);
  }

  /**
   * Trial 1e: before a way through a dark area whose cups are out: torches for all of them, whole
   * again, by day (an old shaft may be a light), then a torch into each cup, the nearest first.
   */
  protected lightTheWay(goal: (x: number, y: number, z: number) => boolean): void {
    const { bot } = this;
    const cups = this.darkCups(goal);
    if (!cups || cups.length === 0) return;
    if (bot.count(Block.TORCH) < cups.length) {
      bot.obtain(Block.TORCH, cups.length);
      bot.leavePit();
    }
    this.recover();
    if (!inTimeRange(bot.timeOfDay, 0, DARK_BY_DAY_UNTIL)) this.waitFor(0, DARK_BY_DAY_UNTIL);
    for (const cup of cups) this.putBlock(cup, Block.TORCH);
  }

  /** The cups without a torch beside the dark part of a way, nearest first; null: no dark on it. */
  protected darkCups(goal: (x: number, y: number, z: number) => boolean): CellRef[] | null {
    const { bot, story } = this;
    if (!story.dark) return null;
    const boxes = darkAreasOf(story).flatMap((d) => d.ground);
    const inDark = (x: number, y: number, z: number): boolean =>
      boxes.some((b) => inBox(b, x, y, z));
    const path = bot.wayTo(goal);
    if (!path?.some((c) => inDark(c.x, c.y, c.z))) return null;
    const near = (cell: readonly [number, number, number]): number =>
      path.findIndex((c) => this.nearCell(cell)(c.x, c.y, c.z));
    return this.areas
      .flatMap((a) => (a.open ?? []).map((o) => o.at))
      .filter((c) => inDark(...c) && bot.block([...c]) !== Block.TORCH && near(c) >= 0)
      .sort((a, b) => near(a) - near(b));
  }

  /**
   * Into an area: on foot first (Kit 1b: a walled yard is entered through its gate), else to
   * its nearest standing cell, digging on the way as the bot does (never a protected cell).
   */
  protected walkInto(id: string): void {
    const area = this.areas.find((a) => a.id === id);
    if (!area) throw new UnsolvableRule(`unknown area "${id}"`);
    const inArea = (x: number, y: number, z: number): boolean =>
      area.boxes.some((b) => inBox(b, x, y, z));
    // Story 3 B5b: a torch put back would shut the door again that the dark opened.
    if (!this.wantsDark) this.lightTheWay(inArea);
    this.wantsDark = false;
    if (this.bot.walkOn(inArea)) return;
    // Story 2b: a far area on foot too (digging straight through hills is no player's way).
    if (this.farWalk(inArea)) return;
    // Story 2c: the way home from the far end of the world is longer than that search reaches.
    if (this.bot.walkOn(inArea, APPROACH_CELLS_FAR, ZONE_RADIUS_FAR)) return;
    // Story 1b: on foot to a cell from which a short straight dig through breakable,
    // unprotected blocks leads in (a sealed doorway), so the dig never meets a wall.
    const entry = this.entryOf(area);
    if (entry && this.bot.walkOn(entry.from)) {
      const [ex, ey, ez] = this.bot.cell;
      const into = entry.into(ex, ey, ez);
      if (into) {
        this.bot.goTo(into);
        return;
      }
    }
    const [px, py, pz] = this.bot.cell;
    let best: Cell | null = null;
    let bestD = Infinity;
    for (const box of area.boxes) {
      const [x0, y0, z0] = box.from;
      const [x1, y1, z1] = box.to;
      for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
        for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) {
          for (let y = Math.max(1, Math.min(y0, y1)); y <= Math.max(y0, y1); y++) {
            if (!this.standable([x, y, z])) continue;
            const d = Math.hypot(x - px, y - py, z - pz);
            if (d < bestD) {
              bestD = d;
              best = [x, y, z];
            }
          }
        }
      }
    }
    if (!best) throw new UnsolvableRule(`no standing cell in area "${id}"`);
    this.bot.goTo(best);
  }

  /**
   * Story 1b: the standing cells outside an area from which a straight line of at most
   * `ENTRY_DIG` cells (feet and head breakable or free, none protected) ends on a standing
   * cell of the area, and that cell for a given start.
   */
  private entryOf(area: Area): {
    from: (x: number, y: number, z: number) => boolean;
    into: (x: number, y: number, z: number) => Cell | null;
  } | null {
    const inArea = (c: Cell): boolean => area.boxes.some((b) => inBox(b, c[0], c[1], c[2]));
    const passable = (c: Cell): boolean => {
      const id = this.bot.block(c);
      if (id === Block.WATER || this.bot.protectedCell(c)) return false;
      return id === Block.AIR || getBlockDef(id).breakable;
    };
    const into = (x: number, y: number, z: number): Cell | null => {
      if (inArea([x, y, z])) return null;
      for (const [dx, dz] of ENTRY_DIRS) {
        for (let n = 1; n <= ENTRY_DIG + 1; n++) {
          const c: Cell = [x + dx * n, y, z + dz * n];
          if (inArea(c)) {
            if (this.standable(c)) return c;
            break;
          }
          if (!passable(c) || !passable([c[0], y + 1, c[2]])) break;
        }
      }
      return null;
    };
    return { from: (x, y, z) => into(x, y, z) !== null, into };
  }

  protected standable([x, y, z]: Cell): boolean {
    const free = (c: Cell): boolean => !this.bot.solid(c) && this.bot.block(c) !== Block.WATER;
    const below = this.bot.block([x, y - 1, z]);
    return free([x, y, z]) && free([x, y + 1, z]) && BLOCK_SOLID[below] === 1;
  }
}

function* cellsOf({ from, to }: Area['boxes'][number]): Generator<Cell> {
  for (let x = from[0]; x <= to[0]; x++)
    for (let y = from[1]; y <= to[1]; y++) for (let z = from[2]; z <= to[2]; z++) yield [x, y, z];
}

/** The kind of an adventure task type (plan 6.3.1); a flag task's comes from its solving. */
function baseKind(task: Task): TaskKind {
  switch (task.type) {
    case 'reachAbove':
    case 'reachBelow':
      return 'reach';
    case 'flag':
      return 'story';
    default:
      return task.type;
  }
}

/** Plays the book of a story world (plan 6.17); the run's error names what failed. */
export function runStory(story: Story): StoryBotRun {
  const runner = new StoryBot(story);
  const bot = runner.bot;
  let error: string | null = null;
  try {
    runner.play();
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  return {
    story: story.id,
    completed: error === null && openChapter(bot.session.progress, runner.tables) === null,
    error,
    done: [...bot.session.progress.done],
    flags: [...bot.session.flags].sort(),
    solved: { ...runner.solved },
    totalMs: bot.clockMs,
    actions: bot.actions,
    lightErrors: bot.world.verifyLight(),
    said: [...bot.said],
    lowestHealth: bot.health.lowest,
    died: bot.health.died,
    taskMs: [...runner.taskMs],
    zoneVisits: bot.zoneVisitCount,
    timeline: [...bot.timeline],
    openTasks: [...bot.openTasks],
    tasks: [...runner.paced],
    start: layoutOf(story).start,
    zoneVisitsSeen: [...bot.zoneVisits],
  };
}

/** `runStoryBot('kit-flags')`: plays the test story with this id. */
export function runStoryBot(storyId: string): StoryBotRun {
  const story = storyById(storyId);
  if (!story) throw new Error(`No story named '${storyId}'`);
  return runStory(story);
}
