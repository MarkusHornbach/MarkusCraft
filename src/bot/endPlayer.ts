// The test players go on from the fire room to an ending (Story 3, second half, B7): through the Quiet Hall and the Dusk Door to a lever, and what comes after it.
import type { Cell } from './Bot';
import type { BotOptions } from './Bot';
import { holdWeapon } from './hunt';
import { mostly } from './habitPlayer';
import type {
  EndRun,
  FuelNote,
  HalfPlayerId,
  HalfRun,
  HallSide,
  RowTry,
  TorState,
} from './halfPlayer';
import type { HalfGoal } from './skimmer';
import { UnsolvableRule } from './story';
import { TorPlayer } from './torPlayer';
import { CreatureState } from '../creatures/brain';
import { boxGap } from '../enemies/hostile';
import { meleeOf } from '../hunting/attack';
import { foodCount } from '../hunting/foodLimit';
import { Item } from '../items/items';
import { openChapter } from '../progress/progress';
import { inBox } from '../story/areas';
import { layoutOf } from '../story/baseLayout';
import { refCell } from '../story/layout';
import { StoryLights } from '../story/lights';
import type { Story } from '../story/story';
import { TASK_2 } from '../story/story3/half2/book';
import { leverOf } from '../story/story3/half2/choice';
import { DUSK_PASSED } from '../story/story3/half2/duskDoor';
import {
  HALL_AREA,
  type HallPart,
  type HallRow,
  SIDE_STAIR,
  hallWay,
} from '../story/story3/half2/hall';
import { STORY_3_FULL } from '../story/story3/half2/full';
import { HALF2 } from '../story/story3/half2/values';
import { BAR_SEEN } from '../story/story3/half2/voicesDoor';
import { CHOSEN, END_OPEN, END_SEALED } from '../story/story3/half2/voicesEnd';
import { HALL_CROSSED } from '../story/story3/half2/voicesHall';
import { HOME_STAGE_4 } from '../story/story3/half2/voicesRoad';
import { GATE_OPEN } from '../story/story3/half2/voicesTor';
import { Block } from '../world/blocks';

const ENDS: Readonly<Record<HallSide, string>> = { right: END_OPEN, left: END_SEALED };

/** What a kind of player does under the Tor; shares are chances, drawn per run. */
interface HallHabits {
  /** Goes home by the fire road for its stores before the Hall, with fewer pieces than `wants`. */
  readonly fetches: number;
  readonly wants: number;
  /** Pulls the lever of the rest room. */
  readonly pulls: number;
  /** Runs at the shut Dusk Door once more, with the shaft closed and its own torch still burning. */
  readonly wrongRun: number;
  /** Seconds it thinks at the last cup, and before the two levers. */
  readonly doorS: readonly [number, number];
  readonly leversS: readonly [number, number];
}

const HALL_CAREFUL: HallHabits = {
  fetches: 0.5,
  wants: 4,
  pulls: 1,
  wrongRun: 0.2,
  doorS: [20, 60],
  leversS: [20, 90],
};

/** Assumptions, all of them, as `TOR_HABITS`. */
export const HALL_HABITS: Record<HalfPlayerId, HallHabits> = {
  careful: HALL_CAREFUL,
  hasty: { ...HALL_CAREFUL, fetches: 0.1, pulls: 0.9, wrongRun: 0.6, doorS: [40, 120] },
  unprepared: { ...HALL_CAREFUL, fetches: 0.2, pulls: 0.95, wrongRun: 0.4 },
  night: HALL_CAREFUL,
  // The notices alone tell it what the door wants: it tries more, and longer.
  skimmer: { ...HALL_CAREFUL, fetches: 0.1, pulls: 0.9, wrongRun: 0.8, doorS: [60, 240] },
};

/** Torches for both halves, whichever rows it takes, and for the last cup once more. */
const HALL_TORCHES = 8;
/** At full health a player takes the long dark of the middle row so often; the less it has, the less often. */
const MIDDLE_SHARE = 0.5;
/** So near to the fire room, and so far below the court, it is under the Tor (blocks). */
const UNDER = { far: 90, deep: 3 } as const;
/** Pieces of heartwood that go into a sword at once; a fire takes one at a time. */
const FORGED = 2;

/** From the torch to the sword (ms): nothing is struck meanwhile. */
const SWITCH_MS = 250;
/** Nobody strikes at the very end of the reach (blocks). */
const HIT_MARGIN = 0.5;

const other = (row: HallRow): HallRow => (row === 'middle' ? 'aisle' : 'middle');

export class EndPlayer extends TorPlayer {
  readonly side: HallSide = this.index % 2 === 0 ? 'right' : 'left';
  private readonly under = HALL_HABITS[this.player];
  private before: TorState | null = null;
  private bar: TorState | null = null;
  private readonly rows: RowTry[] = [];
  /** The way through a half that runs now. */
  private rowNow: { readonly row: Omit<RowTry, 'lost' | 'died'>; readonly taken: number } | null =
    null;
  private readonly fuel: FuelNote[] = [];
  private fuelThen = 0;
  private readonly trips: { to: string; goal: HalfGoal }[] = [];
  private sleptBefore = 0;
  private readonly stops: { stores: number | null; gate: number | null } = {
    stores: null,
    gate: null,
  };
  /** The sword is not in the hand before (bot ms). */
  private handsUntil = 0;
  private flagsSeen = 0;
  private readonly goalsAt: { readonly ms: number; readonly goal: HalfGoal }[] = [];

  constructor(
    player: HalfPlayerId,
    seed: number,
    index: number,
    room?: BotOptions['room'],
    story: Story = STORY_3_FULL,
  ) {
    super(player, seed, index, room, story);
    const { bot } = this;
    const { afterStep, shuns } = bot;
    bot.afterStep = () => {
      afterStep?.();
      this.note();
      this.strikeOnTheRun();
    };
    // With the side stair open nobody goes through the first half again.
    const first = this.areas.filter((a) => a.id.startsWith('hall-1-')).flatMap((a) => a.boxes);
    bot.shuns = (x, y, z) =>
      (shuns?.(x, y, z) ?? false) ||
      (this.flags.has(SIDE_STAIR) && first.some((b) => inBox(b, x, y, z)));
  }

  override playHalf(until?: HalfGoal): HalfRun {
    const run = super.playHalf(until);
    if (!this.morning) return run;
    const { flags, bot } = this;
    const end: EndRun = {
      side: this.side,
      ended: flags.has(ENDS[this.side]) && openChapter(bot.session.progress, this.tables) === null,
      hall: this.before,
      bar: this.bar,
      end: flags.has(CHOSEN) ? this.state() : null,
      ...{ rows: this.rows, fuel: this.fuel, journeys: this.trips, stops: this.stops },
      slept: this.rested - this.sleptBefore,
      gap: this.longestGap(this.morning.ms),
    };
    return { ...run, end };
  }

  /** The longest time from the morning on without anything new, and what it did in it. */
  private longestGap(fromMs: number): EndRun['gap'] {
    const { bot } = this;
    const marks = [...this.news, ...bot.timeline.map((e) => e.ms), fromMs, bot.clockMs]
      .filter((ms) => ms >= fromMs)
      .sort((a, b) => a - b);
    let best = { from: fromMs, ms: 0 };
    for (let i = 1; i < marks.length; i++) {
      const ms = marks[i] - marks[i - 1];
      if (ms > best.ms) best = { from: marks[i - 1], ms };
    }
    const goal = this.goalsAt.filter((g) => g.ms <= best.from).at(-1)?.goal ?? 'wheel';
    return { ms: best.ms, mode: mostly(this.segments, best.from, best.from + best.ms), goal };
  }

  /**
   * Under the Tor it strikes what comes in reach while it runs, as the players the Hall was measured with
   * (`src/testing/hallBody.ts`). In the Delve it only runs (B4b).
   */
  private strikeOnTheRun(): void {
    const { bot } = this;
    const sim = bot.creatures;
    if (
      !sim ||
      bot.clockMs < Math.max(bot.hitReadyMs, this.handsUntil) ||
      !this.inHall() ||
      !sim.darkAt(bot.pose)
    )
      return;
    const inReach = (): number => {
      const { slots, selectedSlot } = bot.session.record;
      const { reach } = meleeOf(slots[selectedSlot]?.item ?? null);
      for (let i = 0; i < sim.count; i++) {
        const c = sim.creatures[i];
        if (c.state === CreatureState.DYING) continue;
        if (boxGap(c, bot.pose.x, bot.pose.z) <= reach - HIT_MARGIN) return c.id;
      }
      return -1;
    };
    const { slots, selectedSlot } = bot.session.record;
    const held = slots[selectedSlot]?.item;
    holdWeapon(bot);
    if (bot.session.record.slots[bot.session.record.selectedSlot]?.item !== held) {
      this.handsUntil = bot.clockMs + SWITCH_MS;
      return;
    }
    const creature = inReach();
    if (creature >= 0) bot.session.submit({ kind: 'hit', creature });
  }

  /** After each step: what is new, and where the heartwood went. */
  private note(): void {
    const { bot, flags, stops } = this;
    const pieces = bot.count(Item.HEARTWOOD);
    const came = pieces - this.fuelThen;
    this.fuelThen = pieces;
    if (came !== 0) {
      const kind = came > 0 ? 'won' : came <= -FORGED ? 'forged' : 'burned';
      this.fuel.push({ kind, pieces: Math.abs(came), goal: this.goal });
    }
    if (flags.size <= this.flagsSeen) return;
    this.flagsSeen = flags.size;
    this.newThing();
    if (flags.has(HOME_STAGE_4)) stops.stores ??= bot.clockMs;
    if (flags.has(GATE_OPEN)) stops.gate ??= bot.clockMs;
  }

  protected override pursue(goal: HalfGoal): void {
    if (goal === 'wheel') this.sleptBefore = this.rested;
    this.goalsAt.push({ ms: this.bot.clockMs, goal });
    super.pursue(goal);
  }

  protected override travelTo(id: string): boolean {
    const there = super.travelTo(id);
    if (there) this.trips.push({ to: id, goal: this.goal });
    return there;
  }

  protected override reached(goal: HalfGoal): boolean {
    const { flags } = this;
    switch (goal) {
      case 'hall':
        return flags.has(HALL_CROSSED);
      case 'dusk-door':
        return flags.has(BAR_SEEN);
      case 'decide':
        return flags.has(CHOSEN);
      case 'after':
        return this.thoughtOf.has('after');
      default:
        return super.reached(goal);
    }
  }

  protected override achieve(goal: HalfGoal): void {
    switch (goal) {
      case 'hall':
        return this.toLastCup();
      case 'dusk-door':
        return this.duskDoor();
      case 'decide':
        return this.decide();
      case 'after':
        this.after();
        this.thoughtOf.add('after');
        return;
      default:
        super.achieve(goal);
    }
  }

  // --- the ground under the Tor -----------------------------------------------------------------

  private inHall(): boolean {
    const [x, y, z] = this.bot.cell;
    return this.areas.some((a) => a.id === HALL_AREA && a.boxes.some((b) => inBox(b, x, y, z)));
  }

  /** Between the cups nobody thinks of the evening: there is no fire. */
  protected override bedtime(): void {
    if (!this.inHall()) super.bedtime();
  }

  /** What is not in the bag lies outside: up to the court first, then as everywhere. */
  protected override fetch(item: number, n: number): void {
    if (this.morning && this.bot.count(item) < n && this.underTor()) {
      const slate = this.at('court.slate');
      if (!this.approach(slate, this.nearCell(slate))) this.bot.fail('no way up to the court');
    }
    super.fetch(item, n);
  }

  private underTor(): boolean {
    const [x, y, z] = this.bot.cell;
    const [cx, cy, cz] = this.at('court.slate');
    return y <= cy - UNDER.deep && Math.hypot(x - cx, z - cz) <= UNDER.far;
  }

  /** The player of a world alone knows no room that would tell it the light. */
  protected override brightest(marker: string): number | null | undefined {
    const { bot } = this;
    if (bot.session.conditionContext) return super.brightest(marker);
    return new StoryLights(layoutOf(this.story), [bot.world], () => bot.timeOfDay).brightest(
      marker,
    );
  }

  /** The bowl behind the Dusk Door is the nearest one of the rest room, and out of reach. */
  protected override knowsFire(cell: Cell): boolean {
    // The pair plays `story-3` too, which has no such bowl.
    const behind = refCell('bar-room.fire', layoutOf(this.story));
    return this.flags.has(DUSK_PASSED) || String(cell) !== String(behind);
  }

  /** The flame goes along one row, not from cup to cup of both. */
  protected override carryFlame(): void {}

  // --- the Quiet Hall -----------------------------------------------------------------------------

  /** Before the Hall: the stores, torches, health, each by habit. */
  private ready(): void {
    const { bot, under } = this;
    if (!this.thoughtOf.has('stores')) {
      this.thoughtOf.add('stores');
      const short = foodCount(bot.session.record.slots) < under.wants;
      if (short && this.hasStores() && this.chance(under.fetches)) {
        this.goHome();
        this.fromChest();
        this.bedtime();
      }
    }
    this.mend();
    this.fetch(Block.TORCH, HALL_TORCHES);
    const bowl = this.at('fire-room.fire');
    if (!this.approach(bowl, this.nearCell(bowl))) bot.fail('no way back to the fire room');
    this.before ??= this.state();
  }

  /** From the fire room to the last cup, by the side stair once it is open. */
  private toLastCup(): void {
    const { bot } = this;
    this.ready();
    this.begin('hall', bot.timeOfDay < 0.5 ? 'day' : 'night');
    this.as('dark', () => {
      if (!this.flags.has(SIDE_STAIR)) {
        this.cross(1);
        this.restRoom();
      }
      this.cross(2);
    });
    this.survived();
  }

  /** The other row after a death in one; else by a look at the two doorways and at its own health. */
  private rowFor(part: HallPart): HallRow {
    const last = this.rows.filter((r) => r.part === part).at(-1);
    if (last?.died) return other(last.row);
    const { bot } = this;
    const whole = bot.session.record.health / bot.fullHealth;
    return this.chance(MIDDLE_SHARE * whole) ? 'middle' : 'aisle';
  }

  private cross(part: HallPart): void {
    const { bot } = this;
    const row = this.rowFor(part);
    const { cells, lights } = hallWay(HALF2, part, row);
    this.goTo([...cells[0]]);
    const { health, slots } = bot.session.record;
    this.rowNow = {
      row: { part, row, health, food: foodCount(slots) },
      taken: this.taken(),
    };
    for (const { cell, cup } of lights) {
      if (!cup) continue;
      if (bot.block([...cell]) !== Block.TORCH) this.putBlock([...cell], Block.TORCH);
      else if (!this.approach(cell, this.nearCell(cell))) bot.fail('no way to a burning cup');
      this.island();
    }
    this.goTo([...cells[cells.length - 1]]);
    this.rowDone(false);
  }

  private rowDone(died: boolean): void {
    if (!this.rowNow) return;
    const { row, taken } = this.rowNow;
    this.rowNow = null;
    this.rows.push({ ...row, lost: this.taken() - taken, died });
  }

  protected override wake(): void {
    super.wake();
    this.rowDone(true);
  }

  protected override stuckAt(): void {
    super.stuckAt();
    this.rowNow = null;
  }

  /** The stone, the lever, and for who is hurt the way down to the fire and back. */
  private restRoom(): void {
    this.readAll(['rest-stone']);
    if (!this.chance(this.under.pulls)) return this.snack();
    this.pullLever('hall-rest.lever');
    this.bot.pass(100);
    if (this.land.minds || this.poor) this.recover();
  }

  // --- the Dusk Door --------------------------------------------------------------------------------

  private atLastCup(): boolean {
    const cup = this.at('hall-2.cup-last');
    return this.nearCell(cup)(...this.bot.cell);
  }

  private duskDoor(): void {
    const { bot, under } = this;
    if (!this.atLastCup()) this.toLastCup();
    const cup = this.at('hall-2.cup-last');
    const back = [...bot.cell] as const;
    this.begin('dusk-door', bot.timeOfDay < 0.5 ? 'day' : 'night');
    this.as('dark', () => {
      if (!this.thoughtOf.has('door')) {
        // It sees the stretch and goes on, until it stands before the shut door.
        this.goTo(this.at('hall-2.light'));
        // By night it stands there in the black among them: nobody reads then.
        if (!bot.creatures?.darkAt(bot.pose)) this.readAll(['door-slate']);
        this.goTo([...back]);
        this.thoughtOf.add('door');
        this.snack();
      }
      this.readAll(['eye-plate']);
      this.think('door-riddle', under.doorS);
      if (!this.thoughtOf.has('wrong') && this.chance(under.wrongRun)) {
        this.thoughtOf.add('wrong');
        this.pullLever('hall-2.eye-lever');
        this.goTo(this.at('hall-2.light'));
        this.goTo([...back]);
        this.think('door-again', [5, 30]);
      }
      this.thoughtOf.add('wrong');
      this.snack();
      if (!this.approach(cup, this.nearCell(cup))) bot.fail('no way to the last cup');
      const task = this.tables.tasks.find((t) => t.id === TASK_2.door);
      if (!task) throw new UnsolvableRule('no door in the book');
      this.playTask(task, []);
      if (!this.flags.has(DUSK_PASSED)) bot.fail('nobody went through the door');
    });
    this.bar ??= this.state();
  }

  // --- the choice, and after it -------------------------------------------------------------------

  /** In the Bar Room, before the lever. */
  protected atLevers(): void {}

  private decide(): void {
    this.atLevers();
    if (this.land.minds) {
      const bowl = this.at('bar-room.fire');
      if (this.approach(bowl, this.nearCell(bowl)))
        this.bot.submit({ kind: 'rest', x: bowl[0], y: bowl[1], z: bowl[2], bind: true });
    }
    this.readAll(['bar-stone', 'bar-slate-right', 'bar-stone-left']);
    this.think('levers', this.under.leversS);
    this.pullLever(leverOf(this.side));
    this.bot.pass(200);
  }

  /** Up the stair to the crown; after the left lever home on foot along the lamps. */
  private after(): void {
    const { bot } = this;
    if (this.side === 'right')
      for (const item of [Block.EMBERGLASS, Item.SALVE_MOSS, Item.STONE_PICKAXE])
        this.as('gather', () => this.takeFromChest(item));
    for (const name of ['crown-stair.landing', 'tor-crown.before-door']) {
      const cell: Cell = this.at(name);
      if (!this.approach(cell, this.nearCell(cell))) bot.fail(`no way to ${name}`);
    }
    this.newThing();
    if (this.side === 'right') this.readAll(['crown-slate']);
    this.think('crown', [10, 40]);
    if (this.side === 'right') return;
    this.goHome();
    this.again('shore-slate');
    this.useStop('shore');
  }
}

/** One run of one player from the cold bowl to an ending, or up to a goal on the way; deterministic. */
export function runEnd(
  player: HalfPlayerId,
  seed: number,
  index: number,
  until: HalfGoal = 'after',
  story?: Story,
): HalfRun {
  return new EndPlayer(player, seed, index, undefined, story).playHalf(until);
}
