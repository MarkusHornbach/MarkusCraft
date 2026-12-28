// A test player of Story 3 with habits, deaths and second tries: what the trial's players (Trial 1g) and the full story's (H12) share.
import { storyCampId } from '../story/camps';
import { layoutOf } from '../story/baseLayout';
import { feetInGround } from '../creatures/ground';
import { campBeatenFlag } from '../story/flags';
import type { CellRef } from '../story/conditions';
import { COUNT_PLACES } from '../story/story3/count';
import type { Story } from '../story/story';
import { type StorySign, signCell } from '../story/signs';
import {
  BOT_REACTION_MS,
  DEATH_OVERLAY_MS,
  REST_MORNING_TIME,
  STORY3_DUSK,
  STORY_HUMAN_FACTOR_HIGH,
  STORY_HUMAN_FACTOR_LOW,
} from '../game/config';
import { BOT_TIME } from '../progress/tables';
import { foodCount } from '../hunting/foodLimit';
import { Item } from '../items/items';
import { BLOCK_SOLID, Block } from '../world/blocks';
import { secondsUntil } from '../world/dayNight';
import type { FightStyle } from '../combat/policy';
import type { BotOptions } from './Bot';
import { type LiveStyle, fightLive } from './liveFight';
import { StoryBot } from './story';

/** What a player is doing (plan, 1g step 3). */
export const ACTIVITIES = ['walk', 'gather', 'fight', 'read', 'solve', 'wait', 'dark'] as const;
export type Activity = (typeof ACTIVITIES)[number];

/** A player's habits. Ranges are drawn per run. */
export interface Habits {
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

export const CAREFUL: Habits = {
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

/** The plates that must be pressed. */
const STOOD = COUNT_PLACES.filter((p) => p.stood).length;

/** Assumptions about a player beside the bot's time model: reading speed, and opening a sign. */
export const READ_CHARS_PER_S = 15;
export const READ_OPEN_S = 2;
/** Deaths after which a player gives up. */
export const DEATHS_MAX = 8;
/** Of the players who come to the shed's bench after a defeat, so many open the chest beside it. */
const LARDER_SEEN = 0.9;
/** How far a player strays before it gathers (blocks). */
const STRAY: readonly [number, number] = [3, 14];
/** The middle of the ground it strays on: this far before the start, away from the gate (blocks). */
const STRAY_BEFORE = 6;
/** Below this health a player who minds does not go into the dark. */
const DARK_HEALTH = 12;
/** Cells searched for the way back to the yard from wherever it gathered. */
const YARD_WALK_CELLS = 200_000;
export interface Segment {
  readonly mode: Activity;
  readonly fromMs: number;
  readonly toMs: number;
}

/** Where a player may be defeated: the closed grounds, the dark ways, and in the full story the open land. */
export type TryPlace =
  'yard' | 'dark' | 'oak' | 'open' | 'home' | 'delve' | 'gate-court' | 'hall' | 'dusk-door';

/** One try at the yard, the dark or another danger. */
export interface Try {
  readonly place: TryPlace;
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

export interface Death {
  readonly place: TryPlace | 'elsewhere';
  readonly cause: string;
  readonly at: readonly [number, number, number];
  readonly wokeWith: number;
  /** Walking from the waking place back to where it died (s); null: no way on foot. */
  readonly backS: number | null;
  /** From waking to the next try at the place (s of bot time), or null if there was none. */
  againS: number | null;
}

export class HabitPlayer extends StoryBot {
  protected mode: Activity = 'walk';
  protected modeMs = 0;
  protected readonly segments: Segment[] = [];
  protected readonly tries: Try[] = [];
  protected readonly deaths: Death[] = [];
  protected readonly news: number[] = [0];
  protected readonly known = new Set<number>();
  protected readonly read_ = new Set<string>();
  protected readonly factor: number;
  protected rested = 0;
  protected thought = false;
  protected lookedInShed = false;
  /** The try that runs now, for the one who dies in it. */
  protected trying: { place: TryPlace; begin: number; done: (died: boolean) => void } | null = null;
  protected wokeMs = 0;

  constructor(
    story: Story,
    protected readonly habits: Habits,
    protected readonly rng: () => number,
    room?: BotOptions['room'],
  ) {
    super(story, room);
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
      if (item !== Block.STONE && item !== Item.COAL && this.inPit()) bot.leavePit();
      mineOne(item);
    };
  }

  /** Whether it stands in a hole it dug. */
  protected inPit(): boolean {
    return this.bot.cell[1] < layoutOf(this.story).start[1] - 1;
  }

  protected between([from, to]: readonly [number, number]): number {
    return from + this.rng() * (to - from);
  }
  protected whole([from, to]: readonly [number, number]): number {
    return from + Math.floor(this.rng() * (to - from + 1));
  }

  // --- what it does, and what is new ---------------------------------------------------

  protected as<T>(mode: Activity, what: () => T): T {
    const before = this.mode;
    this.turnTo(mode);
    try {
      return what();
    } finally {
      this.turnTo(before);
    }
  }

  protected turnTo(mode: Activity): void {
    const { clockMs } = this.bot;
    if (clockMs > this.modeMs) {
      this.segments.push({ mode: this.mode, fromMs: this.modeMs, toMs: clockMs });
    }
    this.mode = mode;
    this.modeMs = clockMs;
  }

  protected newThing(): void {
    this.news.push(this.bot.clockMs);
  }

  /** An item it never had is something new. */
  protected watch(): void {
    for (const s of this.bot.session.record.slots) {
      if (!s || this.known.has(s.item)) continue;
      this.known.add(s.item);
      this.newThing();
    }
  }

  /** Where it wakes after a death: at the start, the trial's fire. */
  protected wakingPlace(): { x: number; y: number; z: number } {
    const [x, y, z] = layoutOf(this.story).start;
    return { x: Math.floor(x) + 0.5, y, z: Math.floor(z) + 0.5 };
  }

  /** The player wakes at its fire; the session has already taken what the death costs. */
  protected wake(): void {
    const { bot } = this;
    const at = bot.cell;
    const place = this.trying?.place ?? 'elsewhere';
    this.trying?.done(true);
    this.trying = null;
    const cause = bot.health.died ?? '';
    bot.health.died = null;
    bot.pose = this.wakingPlace();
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
  protected taken(): number {
    return this.bot.enemies.chapters.reduce((n, c) => n + c.damage, 0);
  }

  protected begin(place: TryPlace, how: Try['how']): void {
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

  protected survived(): void {
    this.trying?.done(false);
    this.trying = null;
  }

  protected defeats(place: TryPlace): number {
    return this.deaths.filter((d) => d.place === place).length;
  }

  /** Bot time for seconds of reading or thinking: the trial takes them as the bot's own. */
  protected seconds(s: number): number {
    return 1000 * s;
  }

  // --- reading and thinking --------------------------------------------------------------

  protected readAll(ids: readonly string[]): void {
    if (!this.habits.minds) return;
    for (const id of ids) {
      const sign = this.story.signs?.find((s) => s.id === id);
      if (sign && !this.read_.has(id)) this.readOne(sign);
    }
  }

  protected readOne(sign: StorySign): void {
    const { bot } = this;
    if (!signCell(sign, layoutOf(this.story))) return;
    this.walkAndRead(sign);
    this.read_.add(sign.id);
    this.as('read', () => bot.pass(this.readingMs()));
    this.newThing();
  }

  /** Bot time for the text of the sign read last. */
  protected readingMs(): number {
    const chars = this.bot.signShown?.lines.en.join(' ').length ?? 0;
    return this.seconds(READ_OPEN_S + chars / READ_CHARS_PER_S);
  }

  // --- gathering ------------------------------------------------------------------------

  /** The middle of the ground it strays on before it gathers. */
  protected strayRound(): readonly [number, number] {
    const [x, , z] = layoutOf(this.story).start;
    return [x - STRAY_BEFORE, z];
  }

  /** Gets an item as a player would: it strays a little first, so every run goes elsewhere. */
  protected fetch(item: number, n: number): void {
    const { bot } = this;
    if (bot.count(item) >= n) return;
    this.as('gather', () => {
      const [mx, mz] = this.strayRound();
      const angle = this.rng() * 2 * Math.PI;
      const far = this.between(STRAY);
      const [x, z] = [mx + Math.cos(angle) * far, mz + Math.sin(angle) * far];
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
  protected larder(defeats: number): void {
    if (this.lookedInShed || !(this.habits.looksAround || defeats > 0)) return;
    this.lookedInShed = true;
    if (!this.habits.looksAround && this.rng() >= LARDER_SEEN) return;
    this.as('gather', () => this.takeFromChest(Item.COOKED_MEAT));
  }

  /** After a defeat in the dark: food for the next try, by habit. */
  protected feedAgain(): void {
    this.feed(this.whole(this.habits.foodAgain));
  }

  /** Hunts for a meal, then eats what heals without waste. */
  protected feed(pieces: number): void {
    if (pieces > 0) {
      const item = this.habits.cooks ? Item.COOKED_MEAT : Item.RAW_MEAT;
      this.fetch(item, this.bot.count(item) + pieces);
    }
    this.recover();
  }

  // --- the yard ---------------------------------------------------------------------------

  /** Which kind of try a camp's ground is. */
  protected placeOf(_camp: string): TryPlace {
    return 'yard';
  }

  /** Arms and feeds itself before a fight, by what it learned from its defeats there. */
  protected prepare(_place: TryPlace, defeats: number): void {
    const { habits } = this;
    if (defeats >= habits.swordAfter) this.fetch(Item.STONE_SWORD, 1);
    this.larder(defeats);
    this.feed(this.whole(defeats === 0 ? habits.food : habits.foodAgain));
  }

  /** How it fights this time. */
  protected fightStyle(): LiveStyle {
    const { habits } = this;
    return {
      kind: habits.style,
      reactionMs: this.between(habits.reactionMs),
      noticeMs: habits.noticeMs,
      eats: habits.minds,
    };
  }

  protected override beat(id: string): void {
    const { bot, habits } = this;
    const flag = campBeatenFlag(id);
    const beaten = (): boolean => bot.session.flags.has(flag);
    if (beaten()) return;
    const place = this.placeOf(id);
    this.prepare(place, this.defeats(place));
    // The other of a pair did not wait.
    if (beaten()) return;
    const camp = bot
      .startCreatures()
      .placedStoryCamps()
      .find((c) => c.id === storyCampId(this.groundCamp(id)));
    const ground = camp?.ground;
    if (!ground) return bot.fail(`the camp ${id} is not there`);
    const inside = (x: number, y: number, z: number): boolean => feetInGround(ground, { x, y, z });
    const enter = (): boolean => inside(...bot.cell) || bot.walkOn(inside, YARD_WALK_CELLS);
    if (!enter() && !bot.stepAside(enter)) bot.fail(`no way into the ${place}`);
    bot.loadAround(camp.x, camp.z);
    this.begin(place, bot.count(Item.STONE_SWORD) > 0 ? 'sword' : 'tool');
    const style = this.fightStyle();
    const won = this.as('fight', () => fightLive(bot, ground, style, this.rng, beaten));
    this.survived();
    if (!won) bot.fail(`the fight in the ${place} does not end`);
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
        bot.pass(this.seconds(this.between(this.habits.thinkS)));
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

  /** Plays by night, and is not careful about it. */
  protected get nocturnal(): boolean {
    return false;
  }

  /** Whether it comes to the dark in the night now, on purpose. */
  protected comesByNight(): boolean {
    return false;
  }

  protected override lightTheWay(goal: (x: number, y: number, z: number) => boolean): void {
    const cups = this.darkCups(goal);
    if (!cups) return;
    const { bot, habits } = this;
    const tries = this.defeats('dark');
    this.readAll(['stair-stone']);
    this.fetch(Block.TORCH, cups.length);
    if (tries > 0) this.feedAgain();
    else this.recover();
    if (this.comesByNight()) {
      bot.pass(0);
    } else if (bot.timeOfDay >= STORY3_DUSK && (habits.minds || tries > 0)) {
      this.rest();
    }
    if (habits.minds && !this.nocturnal) {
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
  protected rest(): void {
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
}

/** What a player mostly does in a stretch of time. */
export function mostly(segments: readonly Segment[], fromMs: number, toMs: number): Activity {
  const sums = new Map<Activity, number>();
  for (const s of segments) {
    const ms = Math.min(s.toMs, toMs) - Math.max(s.fromMs, fromMs);
    if (ms > 0) sums.set(s.mode, (sums.get(s.mode) ?? 0) + ms);
  }
  let best: Activity = 'walk';
  for (const [mode, ms] of sums) if (ms > (sums.get(best) ?? 0)) best = mode;
  return best;
}
