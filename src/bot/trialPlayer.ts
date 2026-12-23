// Five test players of Story 3's trial (Trial 1g): the story bot with a player's habits, deaths and second tries.
import { storyCampId } from '../story/camps';
import { layoutOf } from '../story/baseLayout';
import { feetInGround } from '../creatures/ground';
import { campBeatenFlag } from '../story/flags';
import type { CellRef } from '../story/conditions';
import { COUNT_PLACES } from '../story/story3/count';
import { STORY_3_TRIAL } from '../story/story3/trial';
import { type StorySign, signCell } from '../story/signs';
import {
  BOT_REACTION_MS,
  DEATH_OVERLAY_MS,
  REST_MORNING_TIME,
  STORY3_DUSK,
  STORY_HUMAN_FACTOR_HIGH,
  STORY_HUMAN_FACTOR_LOW,
} from '../game/config';
import { openChapter } from '../progress/progress';
import { BOT_TIME } from '../progress/tables';
import { foodCount } from '../hunting/foodLimit';
import { Item } from '../items/items';
import { deriveSeed, mulberry32 } from '../util/rng';
import { BLOCK_SOLID, Block } from '../world/blocks';
import { secondsUntil } from '../world/dayNight';
import { SKILLED } from '../combat/yardRows';
import type { FightStyle } from '../combat/policy';
import { fightLive } from './liveFight';
import { StoryBot } from './story';

export const TRIAL_PLAYERS = ['careful', 'hasty', 'unprepared', 'night', 'skilled'] as const;
export type TrialPlayerId = (typeof TRIAL_PLAYERS)[number];

/** What a player is doing (plan, 1g step 3). */
export const TRIAL_ACTIVITIES = [
  'walk',
  'gather',
  'fight',
  'read',
  'solve',
  'wait',
  'dark',
] as const;
export type TrialActivity = (typeof TRIAL_ACTIVITIES)[number];

/** A player's habits. Ranges are drawn per run. */
interface Habits {
  readonly style: FightStyle['kind'];
  readonly reactionMs: readonly [number, number];
  readonly noticeMs: number;
  /** Reads every sign it passes, eats in a fight, and minds the dusk. */
  readonly minds: boolean;
  /** Makes a stone sword after this many defeats in the yard. */
  readonly swordAfter: number;
  /** Opens the shed's chest before the first fight; the others see it at the bench, after a defeat. */
  readonly looksAround: boolean;
  /** Pieces of meat it hunts before the first fight and again after a defeat; cooked or raw. */
  readonly food: readonly [number, number];
  readonly foodAgain: readonly [number, number];
  readonly cooks: boolean;
  /** Seconds it thinks about the nine plates. */
  readonly thinkS: readonly [number, number];
}

const CAREFUL: Habits = {
  style: 'attentive',
  reactionMs: [250, 450],
  noticeMs: 600,
  minds: true,
  swordAfter: 0,
  looksAround: true,
  food: [0, 2],
  foodAgain: [1, 3],
  cooks: true,
  thinkS: [20, 60],
};

const HABITS: Record<TrialPlayerId, Habits> = {
  careful: CAREFUL,
  hasty: {
    ...CAREFUL,
    style: 'careless',
    minds: false,
    looksAround: false,
    food: [0, 0],
    foodAgain: [0, 3],
    cooks: false,
    thinkS: [40, 120],
  },
  unprepared: {
    ...CAREFUL,
    swordAfter: 1,
    looksAround: false,
    food: [0, 0],
    foodAgain: [0, 3],
    cooks: false,
  },
  night: CAREFUL,
  skilled: {
    ...CAREFUL,
    reactionMs: SKILLED.reactionMs,
    noticeMs: SKILLED.noticeMs,
    swordAfter: 3,
    looksAround: false,
    food: [0, 0],
  },
};

/** The plates that must be pressed. */
const STOOD = COUNT_PLACES.filter((p) => p.stood).length;

/** Assumptions about a player beside the bot's time model: reading speed, and opening a sign. */
const READ_CHARS_PER_S = 15;
const READ_OPEN_S = 2;
/** Deaths after which a player gives up. */
const DEATHS_MAX = 8;
/** Of the players who come to the shed's bench after a defeat, so many open the chest beside it. */
const LARDER_SEEN = 0.9;
/** How far a player strays before it gathers (blocks). */
const STRAY: readonly [number, number] = [3, 14];
/** The middle of the ground it strays on: this far before the start, away from the gate (blocks). */
const STRAY_BEFORE = 6;
/** Below this health a player who minds does not go into the dark. */
const DARK_HEALTH = 12;
/** The night player reaches the stair at this time of day. */
const NIGHT_ARRIVAL: readonly [number, number] = [0.55, 0.8];
/** Cells searched for the way back to the yard from wherever it gathered. */
const YARD_WALK_CELLS = 200_000;
/** A stretch without anything new is reported from this length of player time on (s). */
export const TRIAL_GAP_S = 90;

export interface TrialSegment {
  readonly mode: TrialActivity;
  readonly fromMs: number;
  readonly toMs: number;
}

/** One try at the yard or at the dark. */
export interface TrialTry {
  readonly place: 'yard' | 'dark';
  /** What was in the hand, or for the dark the time of day. */
  readonly how: 'tool' | 'sword' | 'day' | 'night';
  readonly healthBefore: number;
  readonly full: number;
  readonly foodBefore: number;
  readonly healthAfter: number;
  /** Points the creatures took (food and a level-up may have given some back). */
  readonly lost: number;
  readonly eaten: number;
  readonly died: boolean;
  readonly ms: number;
}

export interface TrialDeath {
  readonly place: 'yard' | 'dark' | 'elsewhere';
  readonly cause: string;
  readonly at: readonly [number, number, number];
  readonly wokeWith: number;
  /** Walking from the waking place back to where it died (s); null: no way on foot. */
  readonly backS: number | null;
  /** From waking to the next try at the place (s of bot time), or null if there was none. */
  againS: number | null;
}

export interface TrialRun {
  readonly player: TrialPlayerId;
  readonly index: number;
  readonly completed: boolean;
  /** Why it stopped, if it did. */
  readonly reason: string | null;
  readonly totalMs: number;
  /** A person's time per bot time, drawn for this run; the day goes by with it. */
  readonly factor: number;
  readonly segments: readonly TrialSegment[];
  readonly tries: readonly TrialTry[];
  readonly deaths: readonly TrialDeath[];
  /** The sun went down before it had crossed; it slept a night. */
  readonly dusk: boolean;
  readonly rested: number;
  readonly fed: number;
  /** Stretches over `TRIAL_GAP_S` of player time with nothing new: from, length, mostly doing. */
  readonly gaps: readonly { fromMs: number; ms: number; mode: TrialActivity }[];
  readonly doorMs: number | null;
  readonly lightErrors: number;
}

export class TrialPlayer extends StoryBot {
  private readonly habits: Habits;
  private readonly rng: () => number;
  private mode: TrialActivity = 'walk';
  private modeMs = 0;
  private readonly segments: TrialSegment[] = [];
  private readonly tries: TrialTry[] = [];
  private readonly deaths: TrialDeath[] = [];
  private readonly news: number[] = [0];
  private readonly known = new Set<number>();
  private readonly read_ = new Set<string>();
  private readonly factor: number;
  private rested = 0;
  private thought = false;
  private lookedInShed = false;
  private arrivedByNight = false;
  /** The try that runs now, for the one who dies in it. */
  private trying: { place: 'yard' | 'dark'; begin: number; done: (died: boolean) => void } | null =
    null;
  private wokeMs = 0;

  constructor(
    readonly player: TrialPlayerId,
    seed: number,
    readonly index: number,
  ) {
    super(STORY_3_TRIAL);
    this.habits = HABITS[player];
    this.rng = mulberry32(deriveSeed(seed, index * TRIAL_PLAYERS.length + nth(player)));
    this.factor = this.between([STORY_HUMAN_FACTOR_LOW, STORY_HUMAN_FACTOR_HIGH]);
    const { bot } = this;
    bot.dayRate = this.factor;
    bot.sparesItself = false;
    const submit = bot.submit.bind(bot);
    bot.submit = (action) => {
      submit(action);
      this.watch();
    };
    // Nobody looks for a tree from the bottom of a pit.
    const mineOne = bot.mineOne.bind(bot);
    bot.mineOne = (item) => {
      const ground = layoutOf(STORY_3_TRIAL).start[1];
      if (item !== Block.STONE && item !== Item.COAL && bot.cell[1] < ground - 1) bot.leavePit();
      mineOne(item);
    };
  }

  private between([from, to]: readonly [number, number]): number {
    return from + this.rng() * (to - from);
  }
  private whole([from, to]: readonly [number, number]): number {
    return from + Math.floor(this.rng() * (to - from + 1));
  }

  // --- what it does, and what is new ---------------------------------------------------

  private as<T>(mode: TrialActivity, what: () => T): T {
    const before = this.mode;
    this.turnTo(mode);
    try {
      return what();
    } finally {
      this.turnTo(before);
    }
  }

  private turnTo(mode: TrialActivity): void {
    const { clockMs } = this.bot;
    if (clockMs > this.modeMs) {
      this.segments.push({ mode: this.mode, fromMs: this.modeMs, toMs: clockMs });
    }
    this.mode = mode;
    this.modeMs = clockMs;
  }

  private newThing(): void {
    this.news.push(this.bot.clockMs);
  }

  /** An item it never had is something new. */
  private watch(): void {
    for (const s of this.bot.session.record.slots) {
      if (!s || this.known.has(s.item)) continue;
      this.known.add(s.item);
      this.newThing();
    }
  }

  // --- the whole trial ------------------------------------------------------------------

  run(): TrialRun {
    let reason: string | null = null;
    try {
      this.playOn();
    } catch (e) {
      reason = e instanceof Error ? e.message : String(e);
    }
    const { bot } = this;
    this.turnTo('walk');
    return {
      player: this.player,
      index: this.index,
      completed: reason === null && openChapter(bot.session.progress, this.tables) === null,
      reason,
      totalMs: bot.clockMs,
      factor: this.factor,
      segments: this.segments,
      tries: this.tries,
      deaths: this.deaths,
      dusk: bot.session.flags.has('once.dusk') || bot.said.some((t) => t.startsWith('The sun')),
      rested: this.rested,
      fed: this.fed,
      gaps: this.gaps(),
      doorMs: this.taskMs.find((t) => t.task === 1000)?.ms ?? null,
      // Slow, and the same code in every run: the first of each player is checked.
      lightErrors: this.index === 0 ? bot.world.verifyLight() : 0,
    };
  }

  private playOn(): void {
    const { bot } = this;
    bot.pass(0);
    this.watch();
    this.readAll(['trial-slate', 'gate-slate', 'gate-stone', 'fire-stone', 'sketch-stone']);
    while (openChapter(bot.session.progress, this.tables)) {
      try {
        const before = this.taskMs.length;
        this.playNext();
        if (this.taskMs.length > before) this.newThing();
      } catch (e) {
        if (bot.health.died === null) throw e;
        this.wake();
        if (this.deaths.length >= DEATHS_MAX) {
          throw new Error(`gives up after ${DEATHS_MAX} deaths`, { cause: e });
        }
      }
    }
    this.readAll(['bunk-stone', 'bunk-slate']);
  }

  /** The player wakes at the gate's fire; the session has already taken what the death costs. */
  private wake(): void {
    const { bot } = this;
    const at = bot.cell;
    const place = this.trying?.place ?? 'elsewhere';
    this.trying?.done(true);
    this.trying = null;
    const cause = bot.health.died ?? '';
    bot.health.died = null;
    const [x, y, z] = layoutOf(this.story).start;
    bot.pose = { x: Math.floor(x) + 0.5, y, z: Math.floor(z) + 0.5 };
    this.as('wait', () => bot.pass(DEATH_OVERLAY_MS));
    const path = bot.wayTo((cx, cy, cz) => cx === at[0] && cy === at[1] && cz === at[2], 200_000);
    const backS = path && ((path.length - 1) * BOT_TIME.pathFactor) / BOT_TIME.walkSpeed;
    this.deaths.push({
      place,
      cause,
      at,
      wokeWith: bot.session.record.health,
      backS,
      againS: null,
    });
    this.wokeMs = bot.clockMs;
    this.newThing();
  }

  /** Points every creature took so far. */
  private taken(): number {
    return this.bot.enemies.chapters.reduce((n, c) => n + c.damage, 0);
  }

  private begin(place: 'yard' | 'dark', how: TrialTry['how']): void {
    const { bot } = this;
    const { health, slots } = bot.session.record;
    const begin = bot.clockMs;
    const eats = bot.hunting.eats;
    const taken = this.taken();
    const before = {
      healthBefore: health,
      full: bot.fullHealth,
      foodBefore: foodCount(slots),
    };
    const last = this.deaths[this.deaths.length - 1];
    if (last && last.againS === null) last.againS = (begin - this.wokeMs) / 1000;
    this.newThing();
    this.trying = {
      place,
      begin,
      done: (died) => {
        this.tries.push({
          place,
          how,
          ...before,
          healthAfter: died ? 0 : bot.session.record.health,
          lost: this.taken() - taken,
          eaten: bot.hunting.eats - eats,
          died,
          ms: bot.clockMs - begin,
        });
        this.newThing();
      },
    };
  }

  private survived(): void {
    this.trying?.done(false);
    this.trying = null;
  }

  private defeats(place: 'yard' | 'dark'): number {
    return this.deaths.filter((d) => d.place === place).length;
  }

  // --- reading and thinking --------------------------------------------------------------

  private readAll(ids: readonly string[]): void {
    if (!this.habits.minds) return;
    for (const id of ids) {
      const sign = this.story.signs?.find((s) => s.id === id);
      if (sign && !this.read_.has(id)) this.readOne(sign);
    }
  }

  private readOne(sign: StorySign): void {
    const { bot } = this;
    if (!signCell(sign, layoutOf(this.story))) return;
    this.walkAndRead(sign);
    this.read_.add(sign.id);
    const chars = bot.signShown?.lines.en.join(' ').length ?? 0;
    this.as('read', () => bot.pass(1000 * (READ_OPEN_S + chars / READ_CHARS_PER_S)));
    this.newThing();
  }

  // --- gathering ------------------------------------------------------------------------

  /** Gets an item as a player would: it strays a little first, so every run goes elsewhere. */
  private fetch(item: number, n: number): void {
    const { bot } = this;
    if (bot.count(item) >= n) return;
    this.as('gather', () => {
      const [sx, , sz] = layoutOf(this.story).start;
      const angle = this.rng() * 2 * Math.PI;
      const far = this.between(STRAY);
      const [x, z] = [sx - STRAY_BEFORE + Math.cos(angle) * far, sz + Math.sin(angle) * far];
      bot.walkOn((cx, _y, cz) => Math.hypot(cx - x, cz - z) < 3, 20_000);
      // Never a workbench in the yard.
      bot.leaveProtected(null);
      bot.obtain(item, n);
      bot.leavePit();
    });
  }

  protected override getItem(item: number): void {
    this.fetch(item, 1);
  }

  /** The meat in the shed: a careful player looks before the fight, the others when they craft a blade. */
  private larder(defeats: number): void {
    if (this.lookedInShed || !(this.habits.looksAround || defeats > 0)) return;
    this.lookedInShed = true;
    if (!this.habits.looksAround && this.rng() >= LARDER_SEEN) return;
    this.as('gather', () => this.takeFromChest(Item.COOKED_MEAT));
  }

  /** Hunts for a meal, then eats what heals without waste. */
  private feed(pieces: number): void {
    if (pieces > 0) {
      const item = this.habits.cooks ? Item.COOKED_MEAT : Item.RAW_MEAT;
      this.fetch(item, this.bot.count(item) + pieces);
    }
    this.recover();
  }

  // --- the yard ---------------------------------------------------------------------------

  protected override beat(id: string): void {
    const { bot, habits } = this;
    const flag = campBeatenFlag(id);
    const beaten = (): boolean => bot.session.flags.has(flag);
    if (beaten()) return;
    const defeats = this.defeats('yard');
    if (defeats >= habits.swordAfter) this.fetch(Item.STONE_SWORD, 1);
    this.larder(defeats);
    this.feed(this.whole(defeats === 0 ? habits.food : habits.foodAgain));
    const camp = bot
      .startCreatures()
      .placedStoryCamps()
      .find((c) => c.id === storyCampId(this.groundCamp(id)));
    const ground = camp?.ground;
    if (!ground) return bot.fail(`the camp ${id} is not there`);
    const inside = (x: number, y: number, z: number): boolean => feetInGround(ground, { x, y, z });
    const enter = (): boolean => inside(...bot.cell) || bot.walkOn(inside, YARD_WALK_CELLS);
    if (!enter() && !bot.stepAside(enter)) bot.fail('no way into the yard');
    bot.loadAround(camp.x, camp.z);
    this.begin('yard', bot.count(Item.STONE_SWORD) > 0 ? 'sword' : 'tool');
    const style = {
      kind: habits.style,
      reactionMs: this.between(habits.reactionMs),
      noticeMs: habits.noticeMs,
      eats: habits.minds,
    };
    const won = this.as('fight', () => fightLive(bot, ground, style, this.rng, beaten));
    this.survived();
    if (!won) bot.fail('the fight in the yard does not end');
    if (habits.minds) this.recover();
  }

  protected override pressPlate(marker: string): void {
    const { bot } = this;
    if (!this.thought) {
      this.thought = true;
      this.readAll(['well-stone', 'yard-slate']);
      this.as('solve', () => {
        // Back to the lamps in the gate's floor, a look, and the thought itself.
        const [x, y, z] = layoutOf(this.story).start;
        bot.walkOn((cx, cy, cz) => cy === y && Math.hypot(cx - x, cz - z) < 4);
        bot.pass(1000 * this.between(this.habits.thinkS));
      });
      this.newThing();
      // Any block does: what it carries, else logs, which it needs for torches as well.
      const blocks = bot.session.record.slots.reduce(
        (n, s) => n + (s && BLOCK_SOLID[s.item] === 1 ? s.count : 0),
        0,
      );
      if (blocks < STOOD) this.fetch(Block.LOG, STOOD - blocks + bot.count(Block.LOG));
    }
    this.as('solve', () => super.pressPlate(marker));
  }

  // --- the walk and the dark --------------------------------------------------------------

  protected override putBlock(at: CellRef, block: number): void {
    super.putBlock(at, block);
    if (block === Block.TORCH) this.newThing();
    this.readAll(['walk-slate', 'window-slate']);
  }

  protected override lightTheWay(goal: (x: number, y: number, z: number) => boolean): void {
    const cups = this.darkCups(goal);
    if (!cups) return;
    const { bot, habits } = this;
    const tries = this.defeats('dark');
    this.readAll(['stair-stone']);
    this.fetch(Block.TORCH, cups.length);
    this.feed(tries === 0 ? 0 : this.whole(habits.foodAgain));
    if (this.player === 'night' && !this.arrivedByNight) {
      this.arrivedByNight = true;
      const to = this.between(NIGHT_ARRIVAL);
      bot.dayShiftS += secondsUntil(bot.timeOfDay, to);
      bot.pass(0);
    } else if (bot.timeOfDay >= STORY3_DUSK && (habits.minds || tries > 0)) {
      this.rest();
    }
    if (habits.minds && this.player !== 'night') {
      for (let i = 0; bot.session.record.health < DARK_HEALTH && i < 3; i++) this.feed(1);
    }
    this.begin('dark', bot.timeOfDay < 0.5 ? 'day' : 'night');
    this.turnTo('dark');
    for (const cup of cups) super.putBlock(cup, Block.TORCH);
  }

  protected override walkInto(id: string): void {
    super.walkInto(id);
    this.survived();
    this.turnTo('walk');
  }

  /** Sleeps at the gate's fire; before the night it has to wait for it. */
  private rest(): void {
    const { bot } = this;
    const fire = this.nearestFire();
    if (fire) this.approach(fire, this.nearCell(fire));
    this.as('wait', () => {
      for (let i = 0; bot.timeOfDay >= STORY3_DUSK && bot.timeOfDay < 0.5 && i < 600; i++) {
        bot.pass(1000);
      }
      bot.dayShiftS += secondsUntil(bot.timeOfDay, REST_MORNING_TIME);
      bot.pass(BOT_REACTION_MS);
    });
    this.rested++;
    this.newThing();
  }

  // --- the readout ------------------------------------------------------------------------

  /** Player time in stretches between new things, the long ones. */
  private gaps(): TrialRun['gaps'] {
    const marks = [...this.news, ...this.bot.timeline.map((e) => e.ms), this.bot.clockMs].sort(
      (a, b) => a - b,
    );
    const out: { fromMs: number; ms: number; mode: TrialActivity }[] = [];
    for (let i = 1; i < marks.length; i++) {
      const [fromMs, toMs] = [marks[i - 1], marks[i]];
      if (((toMs - fromMs) * this.factor) / 1000 <= TRIAL_GAP_S) continue;
      out.push({ fromMs, ms: toMs - fromMs, mode: mostly(this.segments, fromMs, toMs) });
    }
    return out;
  }
}

function nth(player: TrialPlayerId): number {
  return TRIAL_PLAYERS.indexOf(player) + 1;
}

/** What a player mostly does in a stretch of time. */
export function mostly(
  segments: readonly TrialSegment[],
  fromMs: number,
  toMs: number,
): TrialActivity {
  const sums = new Map<TrialActivity, number>();
  for (const s of segments) {
    const ms = Math.min(s.toMs, toMs) - Math.max(s.fromMs, fromMs);
    if (ms > 0) sums.set(s.mode, (sums.get(s.mode) ?? 0) + ms);
  }
  let best: TrialActivity = 'walk';
  for (const [mode, ms] of sums) if (ms > (sums.get(best) ?? 0)) best = mode;
  return best;
}

/** One run of one player; deterministic. */
export function runTrial(player: TrialPlayerId, seed: number, index: number): TrialRun {
  return new TrialPlayer(player, seed, index).run();
}
