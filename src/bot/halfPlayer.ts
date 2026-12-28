// The test players of Story 3's first half (H12): from the cold bowl to the morning after the night at home, with deaths, detours and nights.
import {
  type Activity,
  CAREFUL,
  type Death,
  HabitPlayer,
  type Habits,
  type Segment,
  type Try,
  type TryPlace,
} from './habitPlayer';
import { type LiveStyle, fightLive } from './liveFight';
import type { BotOptions, Cell } from './Bot';
import {
  HOME_RING,
  HOME_RING_FIRST,
  HOME_TORCHES,
  REST_TRIES,
  UnsolvableRule,
  ZONE_RADIUS_FAR,
  DARK_BY_DAY_UNTIL,
} from './story';
import { feetInGround } from '../creatures/ground';
import { CreatureState } from '../creatures/brain';
import { SpeciesId } from '../creatures/species';
import { isFighting } from '../enemies/hostile';
import { SNARL_AGGRO_RADIUS_2, STORY3_DUSK, STORY3_FOOD_MAX, STORY3_NIGHT } from '../game/config';
import { holdWeapon } from './hunt';
import { safeLight } from '../enemies/safeLight';
import { campfireStand } from '../health/respawn';
import { FOODS, healOf } from '../hunting/food';
import { foodCount } from '../hunting/foodLimit';
import { Item } from '../items/items';
import { BOT_TIME, LEVELS, levelIn } from '../progress/tables';
import { inBox } from '../story/areas';
import { layoutOf } from '../story/baseLayout';
import type { Condition } from '../story/conditions';
import { MIDNIGHT_COLD_FLAG, MIDNIGHT_DONE_FLAG } from '../story/flags';
import { campfireCells, refCell } from '../story/layout';
import type { StorySign } from '../story/signs';
import type { Story } from '../story/story';
import { HALF1_BOOK } from '../story/story3/book';
import { FIVE_WORKS } from '../story/story3/farYard';
import { KEY_FOUND } from '../story/story3/eightStones';
import {
  HOME_ROOF,
  HOME_STAGE_2,
  HOUSE_PARTS,
  LAMP_FOUND,
  SMALL_DOOR_OPEN,
} from '../story/story3/keeperHouse';
import { VAULT_OPEN } from '../story/story3/leverHouse';
import { HOME_SLEPT } from '../story/story3/night';
import { STORY_3 } from '../story/story3/story3';
import { BOWL_FED, BROW_SEEN, HOME_STAGE_1 } from '../story/story3/voicesHalf1';
import { CLEFT_CROSSED, WORKS_DARK, YARD_OPEN } from '../story/story3/works';
import { deriveSeed, mulberry32 } from '../util/rng';
import { Block, isLever } from '../world/blocks';
import { secondsUntil } from '../world/dayNight';
import { type HalfGoal, SKIM_HINT_S, hintsNeeded } from './skimmer';

export const HALF_PLAYERS = ['careful', 'hasty', 'unprepared', 'night', 'skimmer'] as const;
export type HalfPlayerId = (typeof HALF_PLAYERS)[number];

/** The play sections of the storybook that belong to the first half (its section 1). */
export const HALF_SECTIONS = [
  { id: 1, name: 'A cold fire', open: 0 },
  { id: 2, name: 'The Brow', open: 1 },
  { id: 3, name: 'The Old Oak', open: 1 },
  { id: 4, name: 'The Count Yard', open: 0 },
  { id: 5, name: 'The Undercroft', open: 0 },
  { id: 6, name: "A keeper's house", open: 1 },
  { id: 7, name: 'The Lever House', open: 0 },
  // "Half open" in the storybook's table.
  { id: 8, name: 'Eyes only', open: 0.5 },
  { id: 9, name: 'Small feet', open: 1 },
] as const;
/** The second half's, as far as `torPlayer.ts` goes. */
export const TOR_SECTIONS = [
  { id: 10, name: 'The Delve' },
  { id: 11, name: 'Before the Tor' },
  { id: 12, name: 'The Gate Court' },
  { id: 13, name: 'The Quiet Hall' },
  { id: 14, name: 'Two levers, and after them' },
] as const;

/** What a kind of player does in the open land; shares are chances, drawn per run. */
interface LandHabits extends Habits {
  /** Below this part of full health it does something about it before it goes on. */
  readonly enough: number;
  readonly opensLocker: number;
  readonly goesToOak: number;
  /** The Stone Seat, the wheel tower and the court: places that give nothing but words. */
  readonly looksRound: number;
  readonly goesToThorn: number;
  /** Uses the bowl at the gate when it comes there first. */
  readonly bindsAtGate: number;
  readonly sleepsAtNight: number;
  /** Carries food home into the chest once it has one. */
  readonly stores: number;
  /** Builds the roof before the Works. */
  readonly roofFirst: number;
  /** Makes the ring of torches before it first lies down at a haunted home. */
  readonly ringFirst: number;
  /** Has logs in the bag for the night. An assumption about whether the task's first sentence is heeded, no measurement. */
  readonly keepsLog: number;
  /** Wrong askings at the vault, at most. */
  readonly wrongAskings: number;
}

const LAND_CAREFUL: LandHabits = {
  ...CAREFUL,
  enough: 0.8,
  opensLocker: 0.9,
  goesToOak: 0.7,
  looksRound: 0.6,
  goesToThorn: 0.2,
  bindsAtGate: 0.9,
  sleepsAtNight: 1,
  stores: 0.9,
  roofFirst: 0.3,
  ringFirst: 0.8,
  keepsLog: 0.9,
  wrongAskings: 1,
};

/** Assumptions, all of them: who does what how often. Reading and thinking as in the trial. */
export const LAND_HABITS: Record<HalfPlayerId, LandHabits> = {
  careful: LAND_CAREFUL,
  hasty: {
    ...LAND_CAREFUL,
    style: 'careless',
    minds: false,
    looksAround: false,
    food: [0, 0],
    foodAgain: [0, 3],
    cooks: false,
    thinkS: [40, 120],
    enough: 0.5,
    opensLocker: 0.5,
    goesToOak: 0.5,
    looksRound: 0.3,
    goesToThorn: 0.3,
    bindsAtGate: 0.6,
    sleepsAtNight: 0.4,
    stores: 0.2,
    roofFirst: 0.1,
    ringFirst: 0.2,
    keepsLog: 0.6,
    wrongAskings: 3,
  },
  unprepared: {
    ...LAND_CAREFUL,
    swordAfter: 1,
    looksAround: false,
    food: [0, 0],
    foodAgain: [0, 3],
    cooks: false,
    enough: 0.6,
    opensLocker: 0.7,
    goesToOak: 0.6,
    looksRound: 0.4,
    goesToThorn: 0.3,
    bindsAtGate: 0.7,
    sleepsAtNight: 0.7,
    stores: 0.4,
    roofFirst: 0.2,
    ringFirst: 0.3,
    keepsLog: 0.8,
    wrongAskings: 2,
  },
  night: { ...LAND_CAREFUL, sleepsAtNight: 0 },
  skimmer: {
    ...LAND_CAREFUL,
    minds: false,
    swordAfter: 1,
    looksAround: false,
    food: [0, 0],
    foodAgain: [0, 3],
    cooks: false,
    enough: 0.6,
    opensLocker: 0.5,
    goesToOak: 0.5,
    looksRound: 0.3,
    goesToThorn: 0.2,
    bindsAtGate: 0.7,
    sleepsAtNight: 0.6,
    stores: 0.3,
    roofFirst: 0,
    ringFirst: 0.2,
    keepsLog: 0.8,
    wrongAskings: 0,
  },
};

/** SB section 3: the hill, the chest and the yard come in any order. */
const VALLEY_ORDERS: readonly (readonly HalfGoal[])[] = [
  ['brow', 'place', 'yard', 'cleft'],
  ['place', 'brow', 'yard', 'cleft'],
  ['brow', 'yard', 'place', 'cleft'],
  ['yard', 'brow', 'place', 'cleft'],
  ['yard', 'cleft', 'brow', 'place'],
];
/** How often each: most follow the book, few run ahead. */
const ORDER_SHARES = [0.45, 0.65, 0.85, 0.95, 1];

export const SECTION_OF: Record<HalfGoal, number> = {
  bowl: 1,
  locker: 1,
  evening: 1,
  tools: 2,
  brow: 2,
  place: 2,
  seat: 2,
  oak: 3,
  yard: 4,
  cleft: 5,
  roof: 6,
  door: 6,
  lamp: 6,
  tower: 6,
  court: 6,
  house: 6,
  thorn: 6,
  vault: 7,
  key: 8,
  night: 9,
  wheel: 10,
  sword: 10,
  stores: 11,
  gate: 12,
  'fire-room': 12,
  hall: 13,
  'dusk-door': 13,
  decide: 14,
  after: 14,
};
/** The guided parts: who begins one is asked for its health. */
const GUIDED: readonly HalfGoal[] = ['yard', 'cleft', 'vault'];
/** What nobody has to do; a goal lost at so often is left alone. */
const OPTIONAL: Partial<Record<HalfGoal, number>> = {
  locker: 1,
  evening: 1,
  seat: 1,
  oak: 3,
  tower: 1,
  court: 1,
  thorn: 2,
  wheel: 1,
};

/** A player gives up after so many deaths, or so many at one goal. */
const HALF_DEATHS_MAX = 24;
const GOAL_DEATHS_MAX = 8;
/** It stands free if it can walk this far (blocks). */
const FREE_STEPS = 8;
/** How far beside a pit's floor it looks for higher ground to dig its steps to (blocks). */
const CLIMB_REACH = [6, 12, 18, 24];
/** Tries to get a thing: the first ones near, the others by the shore. */
const FETCH_HERE = 1;
const FETCH_TRIES = 4;
/** A Murkling this near is struck at, for so long at most (blocks, ms). */
const STRIKE_NEAR = 3;
const STRIKE_MS = 6000;
/** How far from the bowl it looks for dark places (blocks), and among how many it takes one. */
const DARK_FAR = 16;
const DARK_PLACES = 4;
/** Torches it sets before it asks to sleep again. */
const TORCHES_A_ROUND = 2;
/** The search budget of a way (cells); it looks towards its goal first. */
const FAR_CELLS = 1_500_000;
/** Blocks over its feet that must not belong to a house where it digs up. */
const ROOF_ABOVE = [1, 2, 3, 4, 5, 6, 7, 8];
/** Logs in the bag for the night: more torches may take one. */
const LOGS_KEPT = 3;
/** Tries again so often at one goal after it got stuck, and what that takes (s). */
const STUCK_TRIES = 3;
const STUCK_S = 20;
/** Seconds it looks round where there is something to see: a hill, a yard, a ring of stones. */
const LOOK_S: readonly [number, number] = [10, 40];
/** Seconds to search the bunkhouse, the pit, the ring and the dark corners at home. */
const SEARCH_S: readonly [number, number] = [20, 60];
/** Steps a torch of the ring may stand off its place: nobody counts exactly. */
const RING_OFF = 1;
/** An enemy this near that hunts the player is fought or fled from. */
const NOTICES = SNARL_AGGRO_RADIUS_2 + 2;
/** The open ground a fight on the way takes place on: this far round the player. */
const OPEN_FIGHT = 14;
/** Who stands this near its chest goes and looks into it (blocks). */
const CHEST_NEAR = 45;
/** Seconds to wait where an enemy keeps it from lying down, at most. */
const REST_WAITS = 60;
/** With more food than this it leaves a chest's meat where it is (six is the most one carries). */
const FOOD_LEAVES = STORY3_FOOD_MAX - 3;
/** Pieces of cooked meat kept in the bag; more goes into the chest at home. */
const KEEPS_FOOD = 2;

export interface HalfDeath extends Death {
  readonly goal: HalfGoal;
  readonly section: number;
  readonly night: boolean;
  /** Home stage 1 stood. */
  readonly home: boolean;
  /** It hunted before it went on. */
  hunted: boolean;
}

export interface HalfNight {
  /** Health when midnight woke it, and points lost until it slept again; null: no midnight came. */
  readonly health: number | null;
  readonly lost: number;
  readonly died: boolean;
  /** Bot time from the waking to the sleep that counted (ms). */
  readonly ms: number;
  readonly torches: number;
  readonly refusals: number;
  /** It had to fetch a log after midnight had come. */
  readonly logless: boolean;
}

export interface HalfGuest {
  /** Its deaths: the goal and the cause. */
  readonly deaths: readonly string[];
  /** Points each lost in the Undercroft, in a run in which neither died there. */
  readonly darkLost: { readonly host: number; readonly guest: number } | null;
  /** At the fire room, when the host comes down (B4b); null: it is not there with it. */
  readonly door: { readonly health: number; readonly food: number } | null;
  /** In the Bar Room, when the host pulls the lever (B7). */
  readonly bar?: { readonly health: number; readonly food: number } | null;
  /** The last choice as its own screen has it. */
  readonly end?: HallSide | null;
}

/** What a player has in the bag and at home at one moment (B4b). */
export interface TorState {
  /** Bot time (ms). */
  readonly ms: number;
  readonly health: number;
  readonly full: number;
  readonly food: number;
  /** Health all that food gives back. */
  readonly foodHeals: number;
  readonly heartwood: number;
  readonly torches: number;
  /** Pieces of food in the player's own chest at home. */
  readonly foodAtHome: number;
}

/** From the first morning to the fire room's door (`torPlayer.ts`). */
export interface TorRun {
  readonly morning: TorState | null;
  /** Down the stair, before the bowl there is used; null: it never came so far. */
  readonly door: TorState | null;
  readonly way: 'gallery' | 'above' | null;
  readonly sword: TorState | null;
}

export type HallSide = 'right' | 'left';

/** One way through one half of the Quiet Hall. */
export interface RowTry {
  readonly part: 1 | 2;
  readonly row: 'middle' | 'aisle';
  /** Health and food before it. */
  readonly health: number;
  readonly food: number;
  /** Points the bites took. */
  readonly lost: number;
  readonly died: boolean;
}

/** A piece of heartwood that came or went, in which goal's time. */
export interface FuelNote {
  readonly kind: 'won' | 'burned' | 'forged';
  readonly pieces: number;
  readonly goal: HalfGoal;
}

/** From the fire room to an ending, and what the whole second half took (`endPlayer.ts`). */
export interface EndRun {
  readonly side: HallSide;
  /** The book is done and this lever's ending holds. */
  readonly ended: boolean;
  /** As it steps into the Hall for the first time, behind the Dusk Door, and at the very end. */
  readonly hall: TorState | null;
  readonly bar: TorState | null;
  readonly end: TorState | null;
  readonly rows: readonly RowTry[];
  /** Over the whole run, the first half too. */
  readonly fuel: readonly FuelNote[];
  /** Nights slept and journeys by the fire road since the first morning. */
  readonly slept: number;
  readonly journeys: readonly { readonly to: string; readonly goal: HalfGoal }[];
  /** When the two places to stop for an evening came: the stores laid by, the gate open (bot ms). */
  readonly stops: { readonly stores: number | null; readonly gate: number | null };
  /** The longest time since the first morning in which nothing new came (bot ms), and where. */
  readonly gap: { readonly ms: number; readonly mode: Activity; readonly goal: HalfGoal } | null;
}

export interface HalfRun {
  readonly player: HalfPlayerId | 'pair';
  readonly index: number;
  readonly completed: boolean;
  readonly reason: string | null;
  readonly totalMs: number;
  readonly factor: number;
  readonly segments: readonly Segment[];
  /** Bot time by play section, from 1. */
  readonly sections: readonly { section: number; ms: number }[];
  readonly tries: readonly Try[];
  readonly deaths: readonly HalfDeath[];
  /** Health and full health where a guided part begins. */
  readonly starts: readonly { goal: HalfGoal; health: number; full: number; food: number }[];
  /** When each stage of the home stood (bot ms), in the order reached. */
  readonly stages: readonly { stage: string; ms: number }[];
  readonly slept: number;
  readonly hunts: number;
  /** Times it was stuck and tried again: the player's own faults, not the land's. */
  readonly stumbles: number;
  readonly left: { readonly torches: number; readonly food: number; readonly heartwood: number };
  readonly night: HalfNight | null;
  readonly level: number;
  /** The second of a pair (`src/testing/halfPair.ts`). */
  readonly guest?: HalfGuest;
  readonly lightErrors: number;
  /** Only of a run that went on after the first half. */
  readonly tor?: TorRun;
  /** Only of one that was to go on into the Hall. */
  readonly end?: EndRun;
}

export class HalfPlayer extends HabitPlayer {
  protected readonly land: LandHabits;
  protected goal: HalfGoal = 'bowl';
  private readonly sections: { section: number; ms: number }[] = [];
  private sectionMs = 0;
  protected readonly halfDeaths: HalfDeath[] = [];
  private readonly starts: { goal: HalfGoal; health: number; full: number; food: number }[] = [];
  private readonly stages: { stage: string; ms: number }[] = [];
  protected readonly thoughtOf = new Set<string>();
  protected readonly tried = new Set<HalfGoal>();
  private fighting = false;
  private elsewhere = false;
  /** Dark spots no way leads to: not tried twice. */
  private readonly outOfReach = new Set<string>();
  private readonly skimmed = new Set<HalfGoal>();
  private stumbles = 0;
  private loglessNight = false;
  private nearby = false;
  private huntsAtWaking = 0;
  private night: HalfNight | null = null;
  private torchesSet = 0;
  private refusals = 0;
  private midnightAt: { health: number; taken: number; deaths: number; ms: number } | null = null;

  constructor(
    readonly player: HalfPlayerId,
    seed: number,
    readonly index: number,
    room?: BotOptions['room'],
    story: Story = STORY_3,
  ) {
    super(
      story,
      LAND_HABITS[player],
      mulberry32(deriveSeed(seed, index * HALF_PLAYERS.length + HALF_PLAYERS.indexOf(player) + 1)),
      room,
    );
    this.land = LAND_HABITS[player];
    const { bot } = this;
    const below = WORKS_DARK.flatMap((d) => this.areas.find((a) => a.id === d.area)?.boxes ?? []);
    const dark = (x: number, y: number, z: number): boolean => below.some((b) => inBox(b, x, y, z));
    bot.shuns = (x, y, z) => this.flags.has(SMALL_DOOR_OPEN) && dark(x, y, z);
    bot.afterStep = () => {
      this.noteStages();
      this.lookOut();
      this.strikeBack();
    };
  }

  /** For the pair (`src/testing/halfPair.ts`): where it is, and what it cost so far. */
  protected get currentGoal(): HalfGoal {
    return this.goal;
  }

  get lostSoFar(): number {
    return this.taken();
  }

  get deathsSoFar(): number {
    return this.halfDeaths.length;
  }

  protected chance(share: number): boolean {
    return this.rng() < share;
  }

  /** Player time as it is: a page takes a slow player no longer in the bot's slower clock. */
  protected override seconds(s: number): number {
    return (1000 * s) / this.factor;
  }

  protected override get nocturnal(): boolean {
    return this.player === 'night';
  }

  protected override inPit(): boolean {
    const { bot } = this;
    const [x, y, z] = bot.cell;
    for (let up = 2; up < 24; up++) {
      const block = bot.block([x, y + up, z]);
      if (block !== Block.AIR && block !== Block.LEAVES && block !== Block.LOG) return true;
    }
    return false;
  }

  /** Looks for things where it is; found nothing there, by the shore, where trees and stone are. */
  protected override strayRound(): readonly [number, number] {
    const start = this.elsewhere ? refCell('shore.fire', layoutOf(this.story)) : null;
    const [x, , z] = start ?? this.bot.cell;
    return [x, z];
  }

  /** What cannot be got here is looked for elsewhere: a wood without a tree, a tree behind a wall. */
  protected override fetch(item: number, n: number): void {
    for (let again = 0; ; again++) {
      try {
        this.elsewhere = again >= FETCH_HERE;
        return super.fetch(item, n);
      } catch (e) {
        if (this.bot.health.died !== null || again >= FETCH_TRIES) throw e;
        this.bot.leavePit();
      } finally {
        this.elsewhere = false;
      }
    }
  }

  protected override wakingPlace(): { x: number; y: number; z: number } {
    const { bot } = this;
    const stand = campfireStand(bot.session.record.respawn, {
      getBlock: (x, y, z) => bot.block([x, y, z]),
    });
    return stand ?? super.wakingPlace();
  }

  // --- the evenings, goal by goal ----------------------------------------------------------

  /** What this player will do, in its order: the open land leaves it to them (SB section 3). */
  protected plan(until?: HalfGoal): HalfGoal[] {
    const { land } = this;
    const some = (goal: HalfGoal, share: number): HalfGoal[] => (this.chance(share) ? [goal] : []);
    const draw = this.rng();
    const order = VALLEY_ORDERS[ORDER_SHARES.findIndex((s) => draw < s)] ?? VALLEY_ORDERS[0];
    const valley = [...(order ?? [])];
    const put = (goals: HalfGoal[], from: number): void => {
      for (const g of goals) {
        const at = from + Math.floor(this.rng() * (valley.length + 1 - from));
        valley.splice(at, 0, g);
      }
    };
    // Seen from the Brow, or on the way: after the first of the valley's goals.
    put(some('seat', land.looksRound), 1);
    put(some('oak', land.goesToOak), 1);
    put(some('roof', land.roofFirst), valley.indexOf('place') + 1);
    const shore: HalfGoal[] = [...some('locker', land.opensLocker), 'bowl', 'tools', 'evening'];
    // Out of the bunkhouse the small door is the way that does not bite.
    valley.splice(valley.indexOf('cleft') + 1, 0, 'door');
    const goals: HalfGoal[] = [
      ...shore,
      ...valley,
      'lamp',
      ...some('tower', land.looksRound),
      ...some('court', land.looksRound / 2),
      'house',
      ...some('thorn', land.goesToThorn),
      ...(['vault', 'key', 'night'] as const),
    ];
    return until && goals.includes(until) ? goals.slice(0, goals.indexOf(until) + 1) : goals;
  }

  /** The first half from the start, all of it or up to and with one goal. */
  playHalf(until?: HalfGoal): HalfRun {
    let reason: string | null = null;
    const { bot } = this;
    const begun = bot.clockMs;
    this.sectionMs = begun;
    try {
      bot.pass(0);
      this.watch();
      const goals = this.plan(until);
      this.goal = goals[0] ?? 'bowl';
      for (const goal of goals) this.pursue(goal);
    } catch (e) {
      reason = e instanceof Error ? e.message : String(e);
    }
    this.turnTo('walk');
    this.endSection();
    const { record, progress } = bot.session;
    const completed =
      reason === null &&
      (until !== undefined || HALF1_BOOK.tasks.every((task) => progress.done.includes(task.id)));
    return {
      player: this.player,
      index: this.index,
      completed,
      reason,
      totalMs: bot.clockMs - begun,
      factor: this.factor,
      segments: this.segments,
      sections: this.sections,
      tries: this.tries,
      deaths: this.halfDeaths,
      starts: this.starts,
      stages: this.stages,
      slept: this.rested,
      hunts: bot.hunting.kills,
      stumbles: this.stumbles,
      left: {
        torches: bot.count(Block.TORCH),
        food: foodCount(record.slots),
        heartwood: bot.count(Item.HEARTWOOD),
      },
      night: this.night,
      level: levelIn(LEVELS, bot.session.record.xp),
      lightErrors: this.index === 0 ? bot.world.verifyLight() : 0,
    };
  }

  private endSection(): void {
    const { clockMs } = this.bot;
    if (clockMs > this.sectionMs)
      this.sections.push({ section: SECTION_OF[this.goal], ms: clockMs - this.sectionMs });
    this.sectionMs = clockMs;
  }

  /** After it got stuck; false: that was in the dark, and it died there. */
  private looksRound(): boolean {
    const { bot } = this;
    try {
      bot.pass(this.seconds(STUCK_S));
      this.outOfHoles();
    } catch (e) {
      if (bot.health.died === null) throw e;
      return false;
    }
    return true;
  }

  /** One goal until it is reached, however often the player dies at it. */
  protected pursue(goal: HalfGoal): void {
    const { bot } = this;
    this.endSection();
    this.goal = goal;
    let stuck = 0;
    for (let died = 0; !this.reached(goal);) {
      try {
        if (goal === 'door' && this.land.minds) this.tillMorning(died === 0);
        this.bedtime();
        if (!this.skimmed.has(goal)) this.skim(goal);
        this.skimmed.add(goal);
        this.start(goal);
        this.achieve(goal);
        this.newThing();
        if (goal in OPTIONAL) this.tried.add(goal);
        else if (!this.reached(goal)) bot.fail(`the goal "${goal}" is not reached`);
      } catch (e) {
        if (bot.health.died === null) {
          // What nobody has to reach is left when no way leads there.
          if (goal in OPTIONAL && e instanceof UnsolvableRule) return void this.tried.add(goal);
          // Stuck in a hole or before a wall: it looks round, goes out and tries again.
          if (stuck++ >= STUCK_TRIES) throw e;
          this.stumbles++;
          this.stuckAt();
          if (this.looksRound()) continue;
        }
        this.die();
        if (++died >= GOAL_DEATHS_MAX || this.halfDeaths.length >= HALF_DEATHS_MAX) {
          throw new Error(`gives up after ${died} deaths at "${goal}"`, { cause: e });
        }
        if (died >= (OPTIONAL[goal] ?? Infinity)) this.tried.add(goal);
      }
    }
  }

  /** It gives a try up without having died. */
  protected stuckAt(): void {}

  protected reached(goal: HalfGoal): boolean {
    const { flags } = this;
    switch (goal) {
      case 'bowl':
        return flags.has(BOWL_FED);
      case 'tools':
        return this.bot.count(Item.STONE_PICKAXE) > 0;
      case 'brow':
        return flags.has(BROW_SEEN);
      case 'place':
        return flags.has(HOME_STAGE_1);
      case 'yard':
        return flags.has(YARD_OPEN);
      case 'cleft':
        return flags.has(CLEFT_CROSSED);
      case 'roof':
        return flags.has(HOME_ROOF);
      case 'door':
        return flags.has(SMALL_DOOR_OPEN);
      case 'lamp':
        return flags.has(LAMP_FOUND);
      case 'house':
        return flags.has(HOME_STAGE_2);
      case 'vault':
        return flags.has(VAULT_OPEN);
      case 'key':
        return flags.has(KEY_FOUND);
      case 'night':
        return flags.has(HOME_SLEPT);
      default:
        return this.tried.has(goal);
    }
  }

  /** The health a guided part begins with, asked once, after whatever the player did for it. */
  private start(goal: HalfGoal): void {
    if (!GUIDED.includes(goal) || this.starts.some((s) => s.goal === goal)) return;
    if (goal === 'vault') this.mend();
    if (goal !== 'vault') return;
    this.noteStart(goal);
  }

  private noteStart(goal: HalfGoal): void {
    if (this.starts.some((s) => s.goal === goal)) return;
    const { bot } = this;
    const { health, slots } = bot.session.record;
    this.starts.push({ goal, health, full: bot.fullHealth, food: foodCount(slots) });
  }

  protected override begin(place: TryPlace, how: Try['how']): void {
    if (place === 'yard') this.noteStart('yard');
    if (place === 'dark') this.noteStart('cleft');
    this.noteHunt();
    super.begin(place, how);
  }

  protected achieve(goal: HalfGoal): void {
    const { bot } = this;
    switch (goal) {
      case 'locker':
        for (const item of [Item.COOKED_MEAT, Block.PLANKS, Item.COAL, Item.WOODEN_AXE])
          this.as('gather', () => this.takeFromChest(item));
        return;
      case 'bowl':
        this.readAll(['shore-slate']);
        return this.solveFlag(BOWL_FED, []);
      case 'tools':
        this.readAll(['boat-name']);
        this.fetch(Item.WOODEN_PICKAXE, 1);
        this.fetch(Item.STONE_PICKAXE, 1);
        if (this.land.minds) this.fetch(Item.STONE_AXE, 1);
        return;
      case 'evening':
        // The first night: a fire burns, and the slate said to sleep.
        if (this.chance(this.land.sleepsAtNight) && bot.timeOfDay >= 0.4) this.sleep();
        this.again('shore-slate');
        return;
      case 'brow':
        this.readAll(['brow-slate']);
        this.solveFlag(BROW_SEEN, []);
        return this.think('brow', LOOK_S);
      case 'seat':
        this.look('seat.words', ['seat-stone', 'seat-sketch']);
        return;
      case 'tower':
        return this.look('delve.slate', ['delve-slate']);
      case 'court':
        return this.look('court.slate', ['court-slate']);
      case 'place':
        this.solveFlag(HOME_STAGE_1, []);
        this.stock();
        return;
      case 'oak':
        this.readAll(['oak-stone']);
        this.beat('oak-yard');
        for (const item of [Block.TORCH, Item.COOKED_MEAT, Item.SALVE_MOSS, Item.COAL])
          this.as('gather', () => this.takeFromChest(item));
        return;
      case 'yard':
        return this.yard();
      case 'cleft':
        this.solveFlag(CLEFT_CROSSED, []);
        this.readAll(['bunk-stone', 'bunk-slate']);
        return;
      case 'roof':
        this.goHome();
        return this.fulfil(HOUSE_PARTS.roof, []);
      case 'door':
        this.think('bunkhouse', SEARCH_S);
        this.readAll(['inner-stone', 'small-stone']);
        return this.solveFlag(SMALL_DOOR_OPEN, []);
      case 'lamp':
        this.think('pit', SEARCH_S);
        return this.solveFlag(LAMP_FOUND, []);
      case 'house':
        this.goHome();
        this.stock();
        this.solveFlag(HOME_STAGE_2, []);
        this.stock();
        return;
      case 'thorn':
        return this.thorn();
      case 'vault':
        return this.vault();
      case 'key':
        this.look('far.eye', []);
        this.think('ring', SEARCH_S);
        this.solveFlag(KEY_FOUND, []);
        this.readAll(['cellar-first', 'cellar-last']);
        return;
      case 'night':
        return this.lastNight();
      default:
        throw new UnsolvableRule(`"${goal}" is no goal of the first half`);
    }
  }

  // --- walking ------------------------------------------------------------------------------

  /** Whether a walk can begin where it stands. */
  private freeToGo(): boolean {
    const [x, , z] = this.bot.cell;
    return this.bot.wayTo((a, _y, c) => Math.hypot(a - x, c - z) > FREE_STEPS, 4000) !== null;
  }

  /** Down from a tree or out of its own hole, before any long way. */
  protected footing(): void {
    const { bot } = this;
    if (this.freeToGo()) return;
    try {
      bot.leavePit();
    } catch (e) {
      // A house stands over it: another way out below.
      if (bot.health.died !== null) throw e;
    }
    if (this.freeToGo() || (bot.climbOut() && this.freeToGo())) return;
    bot.stepAside(() => this.freeToGo());
  }

  /** Up to the surface near by, whatever hole it stands in. */
  protected outOfHoles(): void {
    const [x, y, z] = this.bot.cell;
    const height = (cx: number, cz: number): number => this.bot.topOf(cx, cz)[1];
    // Open sky alone is no way out: its own shaft has that. The land around must not be higher.
    const top = (cx: number, cy: number, cz: number): boolean =>
      cy >= y &&
      cy >= height(cx, cz) &&
      Math.hypot(cx - x, cz - z) < 40 &&
      [-2, 2].every((d) => height(cx + d, cz) <= cy + 1 && height(cx, cz + d) <= cy + 1);
    if (this.bot.walkOn(top)) return;
    // Under a house nothing above breaks: along its own tunnel to where the ground is free.
    const free = (cx: number, cy: number, cz: number): boolean =>
      ROOF_ABOVE.every((up) => !this.bot.protectedCell([cx, cy + up, cz]));
    this.bot.walkOn(free);
    this.climbThen(() => this.bot.walkOn(top));
  }

  /** On foot all the way, as a player goes; the story bot would dig a straight way at last. */
  protected override approach(
    [tx, , tz]: readonly [number, number, number],
    within: (x: number, y: number, z: number) => boolean,
  ): boolean {
    const { bot } = this;
    if (within(...bot.cell)) return true;
    // A torch more or less is not worth a climb.
    if (this.nearby) return bot.walkOn(within);
    this.footing();
    // Below the bridge it is the shortest way that counts, not the first one found.
    const straight = this.goal === 'cleft' ? undefined : { x: tx, z: tz };
    const far = (): boolean => bot.walkOn(within, FAR_CELLS, ZONE_RADIUS_FAR, straight);
    return far() || this.climbThen(far);
  }

  /** From the floor of a pit no walk leads up: steps to higher ground beside it, then on. */
  private climbThen(then: () => boolean): boolean {
    const { bot } = this;
    const from = bot.cell;
    for (const r of CLIMB_REACH) {
      for (let turn = 0; turn < 8; turn++) {
        const x = Math.round(from[0] + r * Math.cos((turn * Math.PI) / 4));
        const z = Math.round(from[2] + r * Math.sin((turn * Math.PI) / 4));
        const top = bot.topOf(x, z);
        // Never up a tree: from its crown no way leads anywhere.
        const under = bot.block([x, top[1] - 1, z]);
        if (under === Block.LEAVES || under === Block.LOG) continue;
        if (top[1] <= bot.cell[1] || bot.protectedCell([x, top[1] - 1, z])) continue;
        if (bot.crossesProtection(bot.cell, top)) continue;
        try {
          bot.goTo(top, () => false, false);
        } catch (e) {
          // A wall in the way: another side.
          if (bot.health.died !== null) throw e;
          continue;
        }
        if (then()) return true;
      }
    }
    return false;
  }

  /** The lamp store is one chest: what else lies in it comes along. */
  protected override takeFromChest(item: number): boolean {
    // A full bag of food: the rest stays in the chest.
    if (FOODS.includes(item) && foodCount(this.bot.session.record.slots) > FOOD_LEAVES)
      return false;
    const taken = super.takeFromChest(item);
    if (taken && item === Block.KEEPERS_LAMP_LIT) this.takeFromChest(Item.COOKED_MEAT);
    return taken;
  }

  protected override walkInto(id: string): void {
    this.footing();
    super.walkInto(id);
  }

  // --- reading, thinking, looking ----------------------------------------------------------

  /** Any sign it stands before takes the time of its text, also one it has to read. */
  override walkAndRead(sign: StorySign): void {
    super.walkAndRead(sign);
    if (!this.land.minds) this.as('read', () => this.bot.pass(this.readingMs()));
  }

  /** A slate whose words are new. */
  protected again(id: string): void {
    this.read_.delete(id);
    this.readAll([id]);
  }

  protected think(about: string, seconds: readonly [number, number]): void {
    if (this.thoughtOf.has(about)) return;
    this.thoughtOf.add(about);
    this.as('solve', () => this.bot.pass(this.seconds(this.between(seconds))));
  }

  /** A place that gives nothing but a sight and words. */
  protected look(marker: string, signs: readonly string[]): void {
    const cell = refCell(marker, layoutOf(this.story));
    if (!cell) throw new UnsolvableRule(`unknown marker "${marker}"`);
    if (!this.approach(cell, this.nearCell(cell)))
      throw new UnsolvableRule(`no way to "${marker}"`);
    this.readAll(signs);
    this.think(marker, LOOK_S);
  }

  /** The skimmer: what no notice, name or first sentence says it learns from hints, ten minutes each. */
  private skim(goal: HalfGoal): void {
    if (this.player !== 'skimmer') return;
    const hints = hintsNeeded(goal);
    if (hints === null) throw new Error(`stuck at "${goal}": the fact stands on a sign alone`);
    this.as('solve', () => {
      for (let i = 0; i < hints * SKIM_HINT_S; i += 10) {
        this.bot.pass(this.seconds(10));
        if ((i + 10) % SKIM_HINT_S === 0) this.newThing();
      }
    });
  }

  // --- health, food, nights -----------------------------------------------------------------

  protected get missing(): number {
    return this.bot.fullHealth - this.bot.session.record.health;
  }

  protected get poor(): boolean {
    return this.bot.session.record.health < this.land.enough * this.bot.fullHealth;
  }

  /** The cell of the player's own chest at home, if one stands. */
  protected homeChest(): Cell | null {
    const home = this.areas.find((a) => a.id === 'home');
    for (const { from, to } of home?.boxes ?? [])
      for (let y = from[1]; y <= to[1]; y++)
        for (let x = from[0]; x <= to[0]; x++)
          for (let z = from[2]; z <= to[2]; z++) {
            const cell: Cell = [x, y, z];
            // The boat's locker lies on home ground too.
            if (this.bot.block(cell) === Block.CHEST && !this.isLocker(cell)) return cell;
          }
    return null;
  }

  private isLocker(cell: Cell): boolean {
    return String(refCell('shore.locker', layoutOf(this.story))) === String(cell);
  }

  protected override getItem(item: number): void {
    if (this.bot.count(item) > 0) return;
    const kept = this.story.keepsakes?.some((k) => k.item === item) === true;
    if (kept && (this.takeFromChest(item) || this.getKeepsake(item))) return;
    super.getItem(item);
  }

  /** Moves food between the bag and the chest at home, as a player's clicks would. */
  protected withChest(cell: Cell, what: (x: number, y: number, z: number) => void): void {
    const { bot } = this;
    if (!this.approach(cell, this.nearCell(cell))) return;
    const [x, y, z] = cell;
    bot.submit({ kind: 'openChest', x, y, z });
    bot.pass(BOT_TIME.actionRepeatMs);
    what(x, y, z);
    bot.submit({ kind: 'closeChest' });
  }

  /** Food beyond what it carries goes into the chest: there a death does not take it. */
  protected stock(): void {
    const { bot } = this;
    const cell = this.homeChest();
    if (!cell || !this.chance(this.land.stores)) return;
    if (foodCount(bot.session.record.slots) <= KEEPS_FOOD) return;
    this.withChest(cell, (x, y, z) => {
      const { slots } = bot.session.record;
      slots.forEach((s, slot) => {
        if (!s || !FOODS.includes(s.item)) return;
        if (foodCount(bot.session.record.slots) - s.count < 1) return;
        bot.submit({ kind: 'quickMove', x, y, z, slot, fromChest: false, item: s.item });
        bot.pass(BOT_TIME.actionRepeatMs);
      });
    });
  }

  /** Takes food out of the chest at home, if it stands near and holds some. */
  protected fromChest(): boolean {
    const { bot } = this;
    const cell = this.homeChest();
    if (!cell || Math.hypot(cell[0] - bot.pose.x, cell[2] - bot.pose.z) > CHEST_NEAR) return false;
    const before = foodCount(bot.session.record.slots);
    const has = (): readonly ({ item: number; count: number } | null)[] =>
      bot.world.getState(...cell)?.slots ?? [];
    if (!has().some((s) => s && FOODS.includes(s.item))) return false;
    this.withChest(cell, (x, y, z) => {
      has().forEach((s, slot) => {
        if (!s || !FOODS.includes(s.item)) return;
        if (foodCount(bot.session.record.slots) >= STORY3_FOOD_MAX) return;
        bot.submit({ kind: 'quickMove', x, y, z, slot, fromChest: true, item: s.item });
        bot.pass(BOT_TIME.actionRepeatMs);
      });
    });
    return foodCount(bot.session.record.slots) > before;
  }

  /** Does something about its health before a danger: eats, looks into the chest, sleeps, hunts. */
  protected mend(): void {
    const { bot } = this;
    this.recover();
    if (!this.poor) return;
    if (this.fromChest()) this.recover();
    if (this.poor && bot.timeOfDay >= STORY3_DUSK && !this.nocturnal) this.sleep();
    if (!this.poor) return;
    const pieces = Math.min(
      this.whole(this.land.foodAgain),
      Math.ceil(this.missing / healOf(Item.COOKED_MEAT)),
    );
    this.feed(pieces);
  }

  /** By need, not by habit: heartwood lies in the bag, and the bowl at the gate burns it. */
  protected override feedAgain(): void {
    this.mend();
  }

  protected override prepare(place: TryPlace, defeats: number): void {
    const { land } = this;
    const beatenWithTools = this.tries.filter((t) => t.died && t.how === 'tool').length;
    if (beatenWithTools >= land.swordAfter) this.arm();
    if (place === 'yard') this.larder(defeats);
    if (defeats === 0)
      this.feed(Math.max(0, this.whole(land.food) - foodCount(this.bot.session.record.slots)));
    this.mend();
    // Back from the hunt or the chest at home, before it steps in.
    const door = place === 'yard' ? 'gate.fire' : null;
    const before = door ? refCell(door, layoutOf(this.story)) : null;
    if (before) this.approach(before, this.nearCell(before));
  }

  /** A sword; its recipe opens with level 2, which the first tools bring. */
  protected arm(): void {
    if (this.bot.count(Item.STONE_SWORD) > 0) return;
    if (this.bot.locked(Item.STONE_SWORD)) this.fetch(Item.WOODEN_PICKAXE, 1);
    this.fetch(Item.STONE_SWORD, 1);
  }

  protected override placeOf(camp: string): TryPlace {
    return camp === 'oak-yard' ? 'oak' : 'yard';
  }

  /** Who sleeps by night does so before the next goal; the haunted home is a goal of its own. */
  protected bedtime(): void {
    const { bot } = this;
    if (this.goal === 'bowl' || this.goal === 'locker' || !this.flags.has(BOWL_FED)) return;
    if (this.goal === 'night') return;
    if (this.flags.has(KEY_FOUND) && !this.flags.has(HOME_SLEPT)) return;
    if (bot.timeOfDay < STORY3_DUSK) return;
    if (this.chance(this.land.sleepsAtNight)) this.sleep();
  }

  /**
   * From the bunkhouse every way out leads through the dark again: who minds eats and waits there
   * for the day. Awake at a fire after a death it mends itself and sleeps first.
   */
  private tillMorning(inside: boolean): void {
    if (inside) this.recover();
    else {
      this.mend();
      this.bedtime();
    }
    this.waitFor(0, DARK_BY_DAY_UNTIL);
  }

  /** The night at the nearest fire that burns: half the health back, and one wakes there from now on. */
  protected sleep(): void {
    const { bot } = this;
    const fire = this.nearestFire();
    if (!fire || !this.approach(fire, this.nearCell(fire))) return;
    this.as('wait', () => {
      for (let i = 0; bot.timeOfDay >= STORY3_DUSK && bot.timeOfDay < STORY3_NIGHT && i < 600; i++)
        bot.pass(1000);
      for (let i = 0; i < REST_WAITS; i++) {
        if (bot.timeOfDay < STORY3_NIGHT) return;
        const resting = bot.rest(fire) === 'resting';
        if (resting) this.askedForRest();
        if (resting && bot.timeOfDay < STORY3_NIGHT) {
          this.rested++;
          this.newThing();
          return;
        }
        bot.pass(1000);
      }
    });
  }

  protected override rest(): void {
    this.sleep();
  }

  // --- the land's dangers ---------------------------------------------------------------------

  /** After each step: an enemy of the open land that hunts it is fought, or it walks on. */
  private lookOut(): void {
    const { bot } = this;
    if (this.fighting || this.trying || !bot.creatures) return;
    if (!this.hunter()) return;
    if (bot.count(Item.STONE_SWORD) === 0 && this.land.style === 'attentive') return;
    this.fighting = true;
    const back = { ...bot.pose };
    try {
      const [x, y, z] = bot.cell;
      const ground = [
        {
          from: [x - OPEN_FIGHT, y - 6, z - OPEN_FIGHT],
          to: [x + OPEN_FIGHT, y + 6, z + OPEN_FIGHT],
        },
      ] as const;
      this.begin('open', bot.count(Item.STONE_SWORD) > 0 ? 'sword' : 'tool');
      this.as('fight', () =>
        fightLive(bot, ground, this.fightStyle(), this.rng, () => this.hunter() === null),
      );
      this.survived();
      // It goes on from where it was.
      const d = Math.hypot(bot.pose.x - back.x, bot.pose.z - back.z);
      bot.clockMs += (1000 * d * BOT_TIME.pathFactor) / BOT_TIME.walkSpeed;
      bot.pose = back;
    } finally {
      this.fighting = false;
    }
  }

  /** The nearest awake Murkling within a few steps. */
  private smallFeet(): number | null {
    const { bot } = this;
    let best: number | null = null;
    let near = STRIKE_NEAR;
    for (let i = 0; i < (bot.creatures?.count ?? 0); i++) {
      const c = bot.creatures?.creatures[i];
      if (!c || c.species.id !== SpeciesId.MURKLING || c.state === CreatureState.DYING) continue;
      const d = Math.hypot(c.x - bot.pose.x, c.y - bot.pose.y, c.z - bot.pose.z);
      if (d < near) [best, near] = [c.id, d];
    }
    return best;
  }

  /** Where it turns round to a Murkling: elsewhere it runs on to the next light. */
  protected strikesHere(): boolean {
    return this.goal === 'night';
  }

  /** At home, bitten in the dark, it turns round and strikes, as the duel runs' `comes` does (H11). */
  private strikeBack(): void {
    const { bot } = this;
    if (this.fighting || !this.strikesHere() || !bot.creatures) return;
    const inDark = (): boolean => bot.creatures?.darkAt(bot.pose) ?? false;
    if (!inDark() || this.smallFeet() === null) return;
    this.fighting = true;
    try {
      this.as('fight', () => {
        holdWeapon(bot);
        bot.pass(this.between([200, 500]));
        for (const end = bot.clockMs + STRIKE_MS; bot.clockMs < end;) {
          const id = this.smallFeet();
          if (id === null) return;
          // Not `submit`: a blow that misses is refused and costs nothing.
          if (bot.clockMs >= bot.hitReadyMs) bot.session.submit({ kind: 'hit', creature: id });
          bot.pass(100);
        }
      });
    } finally {
      this.fighting = false;
    }
  }

  /** The nearest Snarlstump that hunts the player and stands near. */
  private hunter(): number | null {
    const { bot } = this;
    const sim = bot.creatures;
    if (!sim) return null;
    for (let i = 0; i < sim.count; i++) {
      const c = sim.creatures[i];
      if (!c || c.species.id !== SpeciesId.SNARLSTUMP || c.state === CreatureState.DYING) continue;
      if (!isFighting(c) || this.shutIn(c)) continue;
      if (Math.hypot(c.x - bot.pose.x, c.z - bot.pose.z) <= NOTICES) return c.id;
    }
    return null;
  }

  /** Whether a creature belongs to a closed ground: it never leaves it. */
  private shutIn(c: { readonly x: number; readonly y: number; readonly z: number }): boolean {
    const camps = this.bot.creatures?.placedStoryCamps() ?? [];
    return camps.some((camp) => camp.ground != null && feetInGround(camp.ground, c));
  }

  protected override fightStyle(): LiveStyle {
    return { ...super.fightStyle(), eats: this.land.minds || this.player === 'skimmer' };
  }

  private die(): void {
    const { bot } = this;
    const night = bot.timeOfDay >= STORY3_NIGHT;
    this.noteHunt();
    this.wake();
    const last = this.deaths[this.deaths.length - 1];
    if (!last) return;
    this.halfDeaths.push({
      ...last,
      goal: this.goal,
      section: SECTION_OF[this.goal],
      night,
      home: this.flags.has(HOME_STAGE_1),
      hunted: false,
    });
    this.huntsAtWaking = bot.hunting.kills;
  }

  /** Before the next try after a death: whether it hunted for it. */
  private noteHunt(): void {
    const last = this.halfDeaths[this.halfDeaths.length - 1];
    if (last && this.bot.hunting.kills > this.huntsAtWaking) last.hunted = true;
    this.huntsAtWaking = Infinity;
  }

  private noteStages(): void {
    for (const [flag, stage] of [
      [HOME_STAGE_1, '1'],
      [HOME_ROOF, 'roof'],
      [HOME_STAGE_2, '2'],
      [HOME_SLEPT, '3'],
    ] as const)
      if (this.flags.has(flag) && !this.stages.some((s) => s.stage === stage))
        this.stages.push({ stage, ms: this.bot.clockMs });
  }

  protected goHome(): void {
    const { bot } = this;
    const fire = refCell('shore.fire', layoutOf(this.story));
    if (!fire) return;
    if (!this.approach(fire, this.nearCell(fire))) bot.fail('no way home');
  }

  // --- the places ---------------------------------------------------------------------------

  private yard(): void {
    const { bot } = this;
    const fire = refCell('gate.fire', layoutOf(this.story));
    if (fire && !this.thoughtOf.has('gate')) {
      if (!this.approach(fire, this.nearCell(fire))) bot.fail('no way to the gate');
      this.thoughtOf.add('gate');
      if (this.chance(this.land.bindsAtGate)) bot.rest([...fire]);
      this.readAll(['gate-slate', 'gate-stone', 'fire-stone', 'sketch-stone']);
    }
    this.solveFlag(YARD_OPEN, []);
  }

  protected override lightTheWay(goal: (x: number, y: number, z: number) => boolean): void {
    // Elsewhere it goes as its way leads: only the cleft is prepared for.
    if (this.goal === 'cleft' && !this.flags.has(CLEFT_CROSSED)) super.lightTheWay(goal);
  }

  protected override comesByNight(): boolean {
    if (!this.nocturnal || this.thoughtOf.has('night-below')) return false;
    this.thoughtOf.add('night-below');
    const { bot } = this;
    if (bot.timeOfDay < STORY3_NIGHT)
      bot.dayShiftS += secondsUntil(bot.timeOfDay, STORY3_NIGHT + 0.05);
    return true;
  }

  protected thorn(): void {
    this.arm();
    this.mend();
    const cell = refCell('thorn.chest', layoutOf(this.story));
    if (!cell) return;
    // Whoever hunts it on the way is fought by `lookOut`.
    if (!this.approach(cell, this.nearCell(cell))) throw new UnsolvableRule('no way to the thorns');
    for (const item of [Item.SALVE_MOSS, Item.HEARTWOOD])
      this.as('gather', () => this.takeFromChest(item));
  }

  /** The far yard: a look into each work, the slate, some wrong askings, then the truth. */
  private vault(): void {
    if (!this.thoughtOf.has('vault')) {
      this.readAll(['lever-slate']);
      for (const { id } of FIVE_WORKS) this.think(`work-${id}`, [3, 10]);
      this.readAll(['oven-stone']);
      this.think('vault', SEARCH_S);
      for (let wrong = Math.floor(this.rng() * (this.land.wrongAskings + 1)); wrong > 0; wrong--) {
        for (const { id } of FIVE_WORKS) if (this.chance(0.5)) this.pullLever(`far.lever-${id}`);
        if (this.leversTrue()) this.pullLever('far.lever-wood');
        this.pullLever('works.asking');
      }
    }
    this.solveFlag(VAULT_OPEN, []);
    this.readAll(['vault-stone', 'vault-label']);
    this.as('gather', () => this.takeFromChest(Item.SALVE_MOSS));
  }

  private leversTrue(): boolean {
    return FIVE_WORKS.every(({ id, warm }) => {
      const cell = refCell(`far.lever-${id}`, layoutOf(this.story));
      const block = cell ? this.bot.block([...cell]) : Block.AIR;
      return isLever(block) && (block === Block.LEVER_UP) === warm;
    });
  }

  // --- the night at home ----------------------------------------------------------------------

  private lastNight(): void {
    this.solveFlag(HOME_SLEPT, []);
    this.noteStages();
    const at = this.midnightAt;
    this.night = {
      health: at?.health ?? null,
      lost: at ? this.taken() - at.taken : 0,
      died: at !== null && this.halfDeaths.length > at.deaths,
      ms: at ? this.bot.clockMs - at.ms : 0,
      torches: this.torchesSet,
      refusals: this.refusals,
      logless: this.loglessNight,
    };
    this.again('shore-slate');
  }

  /** A torch at a place from the fire; false if there is no way there or no ground for it. */
  private torchAt(fire: Cell, at: readonly [number, number]): boolean {
    this.footing();
    this.nearby = true;
    try {
      this.lightNear(fire, at);
      this.torchesSet++;
      return true;
    } catch (e) {
      if (this.bot.health.died !== null) throw e;
      this.outOfReach.add(String(at));
      return false;
    } finally {
      this.nearby = false;
    }
  }

  /** One of the dark places nearest to the bowl, as one sees them by night from beside it. */
  private darkSpot(fire: Cell): readonly [number, number] | null {
    const { bot } = this;
    const spots: { at: readonly [number, number]; d: number }[] = [];
    for (let dx = -DARK_FAR; dx <= DARK_FAR; dx++)
      for (let dz = -DARK_FAR; dz <= DARK_FAR; dz++) {
        if (this.outOfReach.has(String([dx, dz]))) continue;
        for (let dy = -4; dy <= 5; dy++) {
          const cell: Cell = [fire[0] + dx, fire[1] + dy, fire[2] + dz];
          if (bot.block(cell) !== Block.AIR || !this.standable(cell)) continue;
          if (safeLight(bot.world.getLight(...cell) ?? 0, false)) continue;
          spots.push({ at: [dx, dz], d: Math.hypot(dx, 2 * dy, dz) });
        }
      }
    spots.sort((a, b) => a.d - b.d);
    return spots[Math.floor(this.rng() * Math.min(DARK_PLACES, spots.length))]?.at ?? null;
  }

  /**
   * As the story bot, but by habit: a ring first or only what the refusal asks for, a torch may
   * stand a step off, and the log for midnight is in the bag or still a tree.
   */
  protected override sleepAtHome(flag: string, when: Condition, stack: readonly string[]): void {
    const { bot, land } = this;
    const layout = layoutOf(this.story);
    const home = this.areas.find((a) => a.id === 'home');
    const fire = campfireCells(layout).find((c) => home?.boxes.some((b) => inBox(b, ...c)));
    if (!fire) throw new UnsolvableRule('no fire at home');
    const ringFirst = this.chance(land.ringFirst);
    const keepsLog = this.chance(land.keepsLog);
    this.fetch(Block.TORCH, ringFirst ? HOME_TORCHES : HOME_RING_FIRST);
    const atFire = (): void => {
      if (!this.approach(fire, this.nearCell(fire))) bot.fail('no way to the fire at home');
    };
    atFire();
    this.fulfil(when, stack);
    // Last of all: torches made on the way would use it up.
    if (keepsLog) this.fetch(Block.LOG, LOGS_KEPT);
    atFire();
    const ring = [...HOME_RING];
    const light = (): void => {
      const at = ring.shift();
      const off = (): number => Math.round(this.between([-RING_OFF - 0.49, RING_OFF + 0.49]));
      if (bot.count(Block.TORCH) === 0) this.fetch(Block.TORCH, 4);
      if (at && this.torchAt(fire, [at[0] + off(), at[1] + off()])) return;
      for (let n = 0; n < DARK_PLACES; n++) {
        const spot = this.darkSpot(fire);
        if (!spot || this.torchAt(fire, spot)) return;
      }
      this.outOfHoles();
    };
    if (ringFirst) for (let i = 0; i < HOME_RING_FIRST; i++) light();
    this.think('home', SEARCH_S);
    if (keepsLog && bot.timeOfDay < STORY3_NIGHT) this.fetch(Block.LOG, LOGS_KEPT);
    atFire();
    this.waitFor(STORY3_NIGHT, 0.95);
    for (let i = 0; i < REST_TRIES; i++) {
      const cold = this.story.feeds?.find((f) => f.clears?.includes(MIDNIGHT_COLD_FLAG));
      if (cold && this.flags.has(MIDNIGHT_COLD_FLAG)) {
        this.think('midnight', [2, 8]);
        // Who has to look for a log may come back in the morning: then the bowl burns again.
        // To the nearest tree and back, no way round: it is dark out there.
        if (bot.count(Block.LOG) === 0) {
          this.loglessNight = true;
          this.as('gather', () => bot.obtain(Block.LOG, 1));
          this.goHome();
        }
        if (this.flags.has(MIDNIGHT_COLD_FLAG)) this.feedBowl(cold);
      }
      atFire();
      const answer = bot.rest([...fire]);
      this.askedForRest();
      if (this.flags.has(flag)) {
        this.solved.slept++;
        this.rested++;
        return;
      }
      if (this.flags.has(MIDNIGHT_DONE_FLAG) && this.midnightAt === null) {
        this.midnightAt = {
          health: bot.session.record.health,
          taken: this.taken(),
          deaths: this.halfDeaths.length,
          ms: bot.clockMs,
        };
      } else if (answer === 'dark') {
        this.refusals++;
        this.think(`dark-${ring.length}`, [2, 8]);
        for (let n = 0; n < TORCHES_A_ROUND; n++) light();
        atFire();
      } else bot.pass(1000);
      if (bot.timeOfDay < STORY3_NIGHT) this.waitFor(STORY3_NIGHT, 0.95);
    }
    bot.fail('no sleep at home');
  }
}

/** One run of one player over a leg or the whole way; deterministic. */
export function runHalf(
  player: HalfPlayerId,
  seed: number,
  index: number,
  until?: HalfGoal,
  story?: Story,
): HalfRun {
  return new HalfPlayer(player, seed, index, undefined, story).playHalf(until);
}
