// The first half's test players go on from their own mornings (Story 3, second half, B4b): iron, the stores, the Gate Court, down to the fire room.
import type { BotOptions, Cell } from './Bot';
import type { LiveStyle } from './liveFight';
import type { TryPlace } from './habitPlayer';
import {
  HalfPlayer,
  type HalfPlayerId,
  type HalfRun,
  type TorRun,
  type TorState,
} from './halfPlayer';
import { ORE, OreHall } from './oreHall';
import type { HalfGoal } from './skimmer';
import { UnsolvableRule } from './story';
import { STORY3_DUSK } from '../game/config';
import { FOODS, healOf } from '../hunting/food';
import { foodCount } from '../hunting/foodLimit';
import { Item } from '../items/items';
import { layoutOf } from '../story/baseLayout';
import { campBeatenFlag, roadFlag } from '../story/flags';
import { refCell } from '../story/layout';
import type { Story } from '../story/story';
import { TASK_2 } from '../story/story3/half2/book';
import { GATE_COURT } from '../story/story3/half2/court';
import { STORY_3_FULL } from '../story/story3/half2/full';
import { HALF2 } from '../story/story3/half2/values';
import { HOME_STAGE_4, type RoadStop } from '../story/story3/half2/voicesRoad';
import { GATE_OPEN } from '../story/story3/half2/voicesTor';
import { HOME_SLEPT } from '../story/story3/night';
import { Block } from '../world/blocks';

/** In this order; the first and the last are nobody's task. What comes after the fire room: `endPlayer.ts`. */
export const TOR_GOALS = [
  ...(['wheel', 'sword', 'stores', 'gate', 'fire-room'] as const),
  ...(['hall', 'dusk-door', 'decide', 'after'] as const),
];

/** What a kind of player does between the first morning and the Tor; shares are chances, drawn per run. */
interface TorHabits {
  /** Digs down beside the hall instead of going through the dark gallery. */
  readonly digsDown: number;
  /** Does not burn the two pieces of heartwood the sword takes. */
  readonly keepsTwo: number;
  /** Pieces of food it wants in the bag before the Delve, and before the Tor. */
  readonly packs: readonly [number, number];
  /** Torches it takes below. */
  readonly torches: readonly [number, number];
  /** Fetches food from its chest at home when it wakes without any. */
  readonly usesStores: number;
}

const TOR_CAREFUL: TorHabits = {
  digsDown: 0.2,
  keepsTwo: 0.9,
  packs: [3, 6],
  torches: [16, 24],
  usesStores: 0.9,
};

/** Assumptions, all of them, as `LAND_HABITS`. */
export const TOR_HABITS: Record<HalfPlayerId, TorHabits> = {
  careful: TOR_CAREFUL,
  hasty: {
    digsDown: 0.3,
    keepsTwo: 0.5,
    packs: [0, 2],
    torches: [10, 14],
    usesStores: 0.5,
  },
  unprepared: {
    digsDown: 0.2,
    keepsTwo: 0.6,
    packs: [0, 0],
    torches: [10, 12],
    usesStores: 0.6,
  },
  night: TOR_CAREFUL,
  skimmer: {
    digsDown: 0.2,
    keepsTwo: 0.6,
    packs: [0, 3],
    torches: [10, 16],
    usesStores: 0.6,
  },
};

/** Two pieces go into the sword. */
const SWORD_WOOD = 2;
/** On an island of light it looks round for so long before the next run (s). */
const ISLAND_S = 1.5;
/** Fewer torches than this and it makes new ones before it goes on in the hall. */
const TORCHES_LEAST = 2;
/** Stones over what the gap takes. */
const SPARE_STONES = 6;

export class TorPlayer extends HalfPlayer {
  protected readonly ways = TOR_HABITS[this.player];
  private hall: OreHall | null = null;
  private way: 'gallery' | 'above' | null = null;
  private keepsTwo: boolean | null = null;
  protected morning: TorState | null = null;
  private withSword: TorState | null = null;
  private door: TorState | null = null;

  constructor(
    player: HalfPlayerId,
    seed: number,
    index: number,
    room?: BotOptions['room'],
    story: Story = STORY_3_FULL,
  ) {
    super(player, seed, index, room, story);
  }

  private get oreHall(): OreHall {
    const at = layoutOf(this.story).markers.get('ore-hall.hall');
    if (!at) throw new UnsolvableRule('no ore hall');
    this.hall ??= new OreHall(
      {
        bot: this.bot,
        standable: (cell) => this.standable(cell),
        go: (cell) => {
          this.goTo(cell);
        },
        approach: (cell) => this.approach(cell, this.nearCell(cell)),
      },
      { from: [...at.from], to: [...at.to] },
    );
    return this.hall;
  }

  override playHalf(until?: HalfGoal): HalfRun {
    const run = super.playHalf(until);
    const tor: TorRun = {
      morning: this.morning,
      door: this.door,
      way: this.way,
      sword: this.withSword,
    };
    return this.morning ? { ...run, tor } : run;
  }

  /**
   * Without a goal in the second half it ends with the first. Nothing is drawn here: the first half is
   * played as if nothing came after it.
   */
  protected override plan(until?: HalfGoal): HalfGoal[] {
    const last = TOR_GOALS.findIndex((g) => g === until);
    return last < 0 ? super.plan(until) : [...super.plan(), ...TOR_GOALS.slice(0, last + 1)];
  }

  protected override pursue(goal: HalfGoal): void {
    if (this.morning === null && TOR_GOALS.some((g) => g === goal)) this.morning = this.state();
    if (goal === 'wheel' && !this.chance(this.land.bindsAtGate)) return;
    super.pursue(goal);
  }

  /** After the first half a try ends where it got stuck: else every later wound would count to it. */
  protected override stuckAt(): void {
    if (this.morning) this.trying = null;
  }

  protected state(): TorState {
    const { bot } = this;
    const { health, slots } = bot.session.record;
    const chest = this.homeChest();
    return {
      ms: bot.clockMs,
      health,
      full: bot.fullHealth,
      food: foodCount(slots),
      foodHeals: FOODS.reduce((n, f) => n + healOf(f) * bot.count(f), 0),
      heartwood: bot.count(Item.HEARTWOOD),
      torches: bot.count(Block.TORCH),
      foodAtHome: foodCount((chest && bot.world.getState(...chest)?.slots) ?? []),
    };
  }

  protected override reached(goal: HalfGoal): boolean {
    const { flags } = this;
    switch (goal) {
      case 'sword':
        return this.bot.session.progress.done.includes(TASK_2.sword);
      case 'stores':
        return flags.has(HOME_STAGE_4);
      case 'gate':
        return flags.has(GATE_OPEN);
      case 'fire-room':
        return flags.has(roadFlag('tor'));
      default:
        return super.reached(goal);
    }
  }

  protected override achieve(goal: HalfGoal): void {
    if (this.halfDeaths.some((d) => d.goal === goal && d.night)) this.byDay();
    switch (goal) {
      case 'wheel':
        this.readAll(['delve-slate', 'delve-stone']);
        return this.useStop('delve');
      case 'sword':
        return this.sword();
      case 'stores':
        this.mend();
        this.goHome();
        return this.solveFlag(HOME_STAGE_4, []);
      case 'gate':
        return this.gate();
      case 'fire-room':
        return this.fireRoom();
      default:
        super.achieve(goal);
    }
  }

  /** The night has beaten it once: after that even who plays by night sleeps, or waits by its fire. */
  private byDay(): void {
    if (this.bot.timeOfDay >= STORY3_DUSK) this.sleep();
    this.waitFor(0, STORY3_DUSK);
  }

  protected useStop(id: RoadStop): void {
    const stop = this.story.fireRoad?.stops.find((s) => s.id === id);
    if (!stop) throw new UnsolvableRule(`no stop "${id}"`);
    this.useBowl(stop);
  }

  protected at(marker: string): Cell {
    const cell = refCell(marker, layoutOf(this.story));
    if (!cell) throw new UnsolvableRule(`unknown marker "${marker}"`);
    return [...cell];
  }

  /** To a cell itself, not only within reach of it. */
  protected goTo(to: Cell): void {
    if (!this.approach(to, (x, y, z) => String([x, y, z]) === String(to)))
      this.bot.fail(`no way to ${to.join()}`);
  }

  /** The fire road, once it is open and shorter; then on foot. */
  protected override approach(
    to: readonly [number, number, number],
    within: (x: number, y: number, z: number) => boolean,
  ): boolean {
    if (this.flags.has(HOME_STAGE_4) && !within(...this.bot.cell)) this.byRoad(to);
    return super.approach(to, within);
  }

  // --- food and heartwood ---------------------------------------------------------------------

  /** The task's last hint: "Do not burn your last two". Before it nobody knows. */
  protected override get fuelKept(): number {
    if (!this.flags.has(HOME_SLEPT) || this.reached('sword')) return 0;
    this.keepsTwo ??= this.chance(this.ways.keepsTwo);
    return this.keepsTwo ? SWORD_WOOD : 0;
  }

  /** Who sleeps by night does not start for something in the dusk. */
  protected override fetch(item: number, n: number): void {
    if (this.morning && !this.trying && !this.inPit() && this.bot.count(item) < n) this.bedtime();
    super.fetch(item, n);
  }

  /** Whether meat lies in the chest at home. */
  protected hasStores(): boolean {
    return this.state().foodAtHome > 0;
  }

  /** Back without food: the stores are for this day. */
  protected override mend(): void {
    this.recover();
    if (
      this.poor &&
      this.flags.has(HOME_STAGE_4) &&
      foodCount(this.bot.session.record.slots) === 0 &&
      this.hasStores() &&
      this.chance(this.ways.usesStores)
    ) {
      this.goHome();
      this.fromChest();
    }
    super.mend();
  }

  /** Food for the way, by habit. */
  protected pack(): void {
    const { bot, land } = this;
    const want = this.whole(this.ways.packs) - foodCount(bot.session.record.slots);
    if (want <= 0) return;
    const item = land.cooks ? Item.COOKED_MEAT : Item.RAW_MEAT;
    this.fetch(item, bot.count(item) + want);
  }

  /** Two pieces for the sword: what the land has left, the Tor's own stumps last. */
  private heartwood(): void {
    const { bot } = this;
    const short = (): boolean => bot.count(Item.HEARTWOOD) < SWORD_WOOD;
    if (short() && !this.flags.has(campBeatenFlag('oak-yard'))) this.beat('oak-yard');
    if (short()) this.thorn();
    if (short()) this.beatCourt();
    if (short()) bot.fail('no heartwood left in the valley');
  }

  /** Eats where it is light: who minds as soon as a piece is not wasted, the others when they are low. */
  protected snack(): void {
    const { bot, land } = this;
    const foods = [...FOODS].sort((a, b) => healOf(b) - healOf(a));
    while (land.minds || this.poor) {
      const food = foods.find((f) => bot.count(f) > 0 && healOf(f) <= this.missing);
      if (food === undefined) return;
      bot.eat(food);
    }
  }

  /** The stores: what one has cooked or raw, by habit, in trips of a full bag. */
  protected override fillLarder(id: string, atLeast: number): void {
    const { bot, land } = this;
    if (land.cooks) {
      const want = Math.min(HALF2.stores, atLeast) - this.state().foodAtHome;
      const carried = foodCount(bot.session.record.slots);
      if (want > carried)
        this.fetch(Item.COOKED_MEAT, bot.count(Item.COOKED_MEAT) + want - carried);
    }
    super.fillLarder(id, atLeast);
  }

  // --- the Delve --------------------------------------------------------------------------------

  private sword(): void {
    const { bot, land } = this;
    this.fetch(Item.STONE_PICKAXE, 1);
    this.arm();
    this.heartwood();
    this.fetch(Block.TORCH, this.whole(this.ways.torches));
    this.fetch(Item.COAL, ORE);
    this.fetch(Block.FURNACE, 1);
    this.fetch(Block.WORKBENCH, 1);
    this.fetch(Block.STONE, HALF2.delve.gapWide + SPARE_STONES);
    this.pack();
    this.bedtime();
    this.mend();
    this.way ??= this.chance(this.ways.digsDown) ? 'above' : 'gallery';
    this.look('delve.slate', ['delve-slate', 'delve-stone']);
    // Its chest is far: what a player still has it eats before the dark.
    this.snack();
    this.begin('delve', bot.timeOfDay < 0.5 ? 'day' : 'night');
    this.as('dark', () => {
      if (this.way === 'above') this.oreHall.fromAbove(Math.floor(this.rng() * 1000));
      else this.throughGallery();
      if (bot.count(Block.TORCH) < TORCHES_LEAST) this.fetch(Block.TORCH, TORCHES_LEAST);
      this.oreHall.mine();
      this.snack();
      const task = this.tables.tasks.find((t) => t.id === TASK_2.sword);
      if (!task) throw new UnsolvableRule('no sword in the book');
      this.playTask(task, []);
      this.withSword = this.state();
      this.oreHall.takeStations();
    });
    this.survived();
    this.as('dark', () => {
      if (land.minds) {
        this.oreHall.lightTo(this.nearCell(this.at('ore-hall.words')));
        this.readAll(['ore-hall-stone']);
      }
      if (!this.oreHall.up()) this.backThrough();
    });
  }

  private cups(): Cell[] {
    return Array.from({ length: HALF2.gallery.row.runs }, (_, k) =>
      this.at(`gallery.cup-${k + 1}`),
    );
  }

  /** Down the stair, over the gap, from cup to cup, into the hall's first row. */
  private throughGallery(): void {
    this.goTo(this.at('shaft.near'));
    this.bridge();
    this.goTo(this.at('shaft.far'));
    this.readAll(['gallery-stone']);
    this.snack();
    for (const cup of this.cups()) {
      this.putBlock([...cup], Block.TORCH);
      this.island();
    }
    this.goTo(this.at('ore-hall.in'));
  }

  private backThrough(): void {
    for (const cup of this.cups().reverse()) {
      if (!this.approach(cup, this.nearCell(cup))) this.bot.fail('no way back through the gallery');
      this.island();
    }
    const bowl = this.at('delve-bowl.fire');
    if (!this.approach(bowl, this.nearCell(bowl))) this.bot.fail('no way up the shaft');
  }

  protected island(): void {
    this.bot.pass(this.seconds(ISLAND_S));
    this.snack();
  }

  /** A row of stones over the fallen floor, unless one lies there. */
  private bridge(): void {
    const { bot } = this;
    const gap = layoutOf(this.story).markers.get('shaft.gap');
    if (!gap) throw new UnsolvableRule('no gap');
    const [x] = this.at('shaft.near');
    for (let z = gap.to[2]; z >= gap.from[2]; z--) {
      const cell: Cell = [x, gap.to[1], z];
      if (!bot.solid(cell)) bot.placeAt(cell, Block.STONE);
      this.goTo([x, gap.to[1] + 1, z]);
    }
  }

  /** Not in the gallery and the hall, where the next light is the answer. */
  protected override strikesHere(): boolean {
    return super.strikesHere() || (this.morning !== null && this.trying === null && !this.inPit());
  }

  // --- the Tor --------------------------------------------------------------------------------------

  protected override placeOf(camp: string): TryPlace {
    return camp === GATE_COURT ? 'gate-court' : super.placeOf(camp);
  }

  protected override fightStyle(): LiveStyle {
    return { ...super.fightStyle(), walls: this.trying?.place === 'gate-court' };
  }

  private beatCourt(): void {
    this.mend();
    const slate = this.at('court.slate');
    if (!this.approach(slate, this.nearCell(slate))) this.bot.fail('no way to the court');
    this.readAll(['court-stone', 'court-slate']);
    this.beat(GATE_COURT);
  }

  private gate(): void {
    if (!this.thoughtOf.has('packed')) {
      this.thoughtOf.add('packed');
      this.pack();
      this.bedtime();
    }
    if (!this.flags.has(campBeatenFlag(GATE_COURT))) this.beatCourt();
    this.solveFlag(GATE_OPEN, []);
  }

  /** Down the stair, before the bowl there is used. */
  protected atDoor(): void {}

  private fireRoom(): void {
    const slate = this.at('fire-room.slate');
    if (!this.approach(slate, this.nearCell(slate))) this.bot.fail('no way to the fire room');
    this.door ??= this.state();
    this.atDoor();
    this.readAll(['hall-slate', 'hall-stone']);
    this.useStop('tor');
  }
}

/** One run of one player from the cold bowl to the fire room, or up to a goal on the way; deterministic. */
export function runTor(
  player: HalfPlayerId,
  seed: number,
  index: number,
  until: HalfGoal = 'fire-room',
  story?: Story,
): HalfRun {
  return new TorPlayer(player, seed, index, undefined, story).playHalf(until);
}
