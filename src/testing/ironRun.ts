// Test helper (Story 3, second half, B2): chapter 8 from the wheel tower to the iron sword and back, through the gallery or down from above, alone or as two.
import { createPlayerRecord, type PlayerRecord } from '../actions/playerRecord';
import { OreHall } from '../bot/oreHall';
import type { StoryBot } from '../bot/story';
import { EAT_MS } from '../game/config';
import { healOf } from '../hunting/food';
import { Item } from '../items/items';
import { RECIPES } from '../items/recipes';
import { playerKeyFromBytes } from '../net/roomCode';
import type { WorldProgress } from '../progress/progress';
import type { CellRef } from '../story/conditions';
import { STORY_3_FULL } from '../story/story3/half2/full';
import { TASK_2 } from '../story/story3/half2/book';
import { HALF1_BOOK } from '../story/story3/book';
import { Block } from '../world/blocks';
import { DelveWalker } from './delveRun';
import { GALLERY_HEALTH } from './hallRun';
import { POINTS_AT_END } from './keeper';
import { type Cell, landMarker } from './landSite';
import type { Rig, RigGuest } from './netRig';
import { hostingBot } from './roomBot';

const at = (name: string): { from: Cell; to: Cell } => landMarker(name, STORY_3_FULL);
const HALL = at('ore-hall.hall');
/** A careful player looks round where it is light. */
const ISLAND_MS = 1500;
/** The second of a pair comes so long after the first. */
const GUEST_BEHIND_MS = 500;

/** What everybody crafts on the way through the first half (storybook, section 7): 45 points. */
const FIRST_CRAFTS: readonly number[] = [
  ...[Block.PLANKS, Item.STICK, Block.WORKBENCH, Item.WOODEN_PICKAXE, Block.CHEST],
  ...[Item.STONE_SWORD, Block.FURNACE, Item.COAL, Block.TORCH],
].map((item) => {
  const recipe = RECIPES.find((r) => r.result.item === item);
  if (!recipe) throw new Error(`no recipe for ${item}`);
  return recipe.id;
});

/** The morning after the first half, everything optional skipped: no stone pickaxe yet. */
export function morningRecord(): PlayerRecord {
  const record = createPlayerRecord('gathering');
  const items = [
    ...[Block.STONE, 40, Item.STONE_SWORD, 1, Item.COOKED_MEAT, 6, Block.TORCH, 24],
    ...[Item.HEARTWOOD, 2, Item.COAL, 4, Item.STICK, 6, Block.WORKBENCH, 1, Block.FURNACE, 1],
    ...[Block.DIRT, 40, Item.TOR_KEY, 1],
  ];
  return {
    ...record,
    ...{ selectedSlot: 0, health: GALLERY_HEALTH, xp: POINTS_AT_END, crafted: FIRST_CRAFTS },
    slots: record.slots.map((_, i) => {
      const [item, count] = items.slice(2 * i, 2 * i + 2);
      return item === undefined || count === undefined ? null : { item, count };
    }),
  };
}
export const MORNING_PROGRESS: WorldProgress = {
  done: HALF1_BOOK.tasks.map((t) => t.id),
  counts: [],
};

/** With the first ingot, the first sword and the sword's task (`iron.test.ts`). */
export const POINTS_WITH_SWORD = 390;

export type IronWay = 'gallery' | 'above';

/** Somebody who came for the iron. */
export class IronWalker extends DelveWalker {
  /** Points before the first ingot, with the first ingot and sword, and with the sword's task. */
  points: [number, number, number] = [0, 0, 0];
  /** Lets another player set the next torch, if there is one and it is its turn. */
  other: ((torch: Cell) => boolean) | null = null;

  private readonly oreHall = new OreHall(
    {
      bot: this.bot,
      standable: (cell) => this.standable(cell),
      go: (cell) => {
        this.go(cell);
      },
      approach: (cell) => this.approach(cell, this.nearCell(cell)),
      other: (torch) => this.other?.(torch) ?? false,
    },
    { from: [...HALL.from], to: [...HALL.to] },
  );

  /** At the bench it carries, which it takes along again: it is wanted below. */
  makePickaxe(): void {
    this.bot.obtain(Item.STONE_PICKAXE, 1);
    this.oreHall.takeStations();
  }

  /** Lights, mines, forges beside the ore and reads Merrin's stone. */
  forge(): void {
    const { bot } = this;
    this.oreHall.mine();
    const task = this.tables.tasks.find((t) => t.id === TASK_2.sword);
    if (!task) throw new Error('no sword');
    const before = bot.session.record.xp;
    this.playTask(task, []);
    // Set down in its own tunnel they would bar the way back.
    this.oreHall.takeStations();
    const after = bot.session.record.xp;
    this.points = [before, after - task.xp, after];
  }

  /** The gallery's cups from the mouth on, then into the hall's first row. */
  throughGallery(): void {
    this.go(at('ore-hall.in').from);
  }
  /** On an island: the torch burns, whoever bites goes, and what a piece gives in full is eaten. */
  protected override putBlock(cell: CellRef, block: number): void {
    super.putBlock(cell, block);
    const { bot } = this;
    bot.pass(ISLAND_MS);
    const missing = (): number => bot.fullHealth - bot.session.record.health;
    while (bot.count(Item.COOKED_MEAT) > 0 && healOf(Item.COOKED_MEAT) <= missing())
      bot.eat(Item.COOKED_MEAT);
  }

  override go(to: Cell): void {
    const goal = (x: number, y: number, z: number): boolean => String([x, y, z]) === String(to);
    this.lightTheWay(goal);
    super.go(to);
  }

  /** By its own shaft, not through the gallery. */
  upAgain(start: Cell): void {
    if (this.oreHall.up()) super.go(start);
  }

  fromAbove(seed: number): void {
    this.oreHall.fromAbove(seed);
  }
}

function begin(walker: IronWalker): void {
  const { bot } = walker;
  bot.session.replaceRecord(morningRecord());
  bot.session.replaceProgress(MORNING_PROGRESS);
  bot.startCreatures();
}

/** One player from the seed's beginning to the sword and back to where it began. */
export function playIron(seed: number, way: IronWay): IronWalker {
  const walker = new IronWalker(STORY_3_FULL);
  begin(walker);
  const start = walker.startNear(seed);
  walker.makePickaxe();
  if (way === 'gallery') {
    walker.goDown();
    walker.throughGallery();
  } else {
    walker.fromAbove(seed);
  }
  walker.forge();
  const { bot } = walker;
  if (way === 'gallery') walker.go(start);
  else walker.upAgain(start);
  bot.pass(0);
  return walker;
}

const slotOf = (record: PlayerRecord, item: number): number =>
  record.slots.findIndex((s) => s?.item === item);

/**
 * The guest goes where the host goes, two or three steps behind, all the way, so that the last of the
 * two is the guest; it eats where the host rests. The number grows with its bites.
 */
export function trailing({ bot }: StoryBot, rig: Rig, { client }: RigGuest): { guest: number } {
  const { runNow } = rig;
  const trail = [{ ms: rig.net.nowMs, ...bot.pose }];
  const bites = { guest: 0 };
  let health = client.record.health;
  let nextBiteMs = 0;
  rig.runNow = (until) => {
    const now = rig.net.nowMs;
    trail.push({ ms: now, ...bot.pose });
    while (trail.length > 1 && trail[1].ms <= now - GUEST_BEHIND_MS) trail.shift();
    const [{ x, y, z }] = trail;
    client.setPose({ x, y, z, yaw: 0, pitch: 0 }, now, false);
    const have = client.record.health;
    if (have < health) bites.guest++;
    health = have;
    const rests = trail.every((p) => p.x === x && p.z === z);
    const missing = bot.fullHealth - have;
    if (rests && now >= nextBiteMs && missing >= healOf(Item.COOKED_MEAT)) {
      const slot = slotOf(client.record, Item.COOKED_MEAT);
      if (slot >= 0) client.submit({ kind: 'eat', slot, item: Item.COOKED_MEAT });
      nextBiteMs = now + 2 * EAT_MS;
    }
    runNow.call(rig, until);
  };
  return bites;
}

/** Two in a room: the guest goes where the host goes, and sets every second stone and torch. */
export async function playIronPair(seed: number) {
  const key = playerKeyFromBytes([98]);
  const [sx, sy, sz] = at('delve.firm').from;
  const pose = { x: sx + 0.5, y: sy, z: sz + 0.5, yaw: 0, pitch: 0 };
  const { runner, rig } = await hostingBot(
    STORY_3_FULL,
    {
      hostCenter: [Math.floor(sx / 16), Math.floor(sz / 16)],
      hostRecord: morningRecord(),
      progress: MORNING_PROGRESS,
      guests: [
        { key, name: 'Guest', record: morningRecord(), pose, lastSeenMs: 0, moveMode: 'walk' },
      ],
      netSeed: seed,
    },
    (story, room) => new IronWalker(story, room),
  );
  const { bot } = runner;
  bot.startCreatures();
  const start = runner.startNear(seed);
  runner.makePickaxe();
  const guest: RigGuest = rig.guest({ key });
  const refused = await rig.join(guest, 4000);
  if (refused) throw new Error(`the guest did not come in: ${refused}`);
  bot.clockMs = Math.max(bot.clockMs, rig.net.nowMs);
  const { client } = guest;
  client.setPose({ ...bot.pose, yaw: 0, pitch: 0 }, rig.net.nowMs, true);
  const bites = trailing(runner, rig, guest);
  const place = (item: number, [x, y, z]: Cell): void => {
    client.submit({ kind: 'place', x, y, z, slot: slotOf(client.record, item) });
    bot.pass(200);
    if (bot.block([x, y, z]) !== item) bot.fail(`the guest set nothing at ${x},${y},${z}`);
  };
  let turn = 0;
  const every2nd = (act: () => void): boolean => {
    if (turn++ % 2 === 0) return false;
    act();
    return true;
  };
  runner.other = (cell) => every2nd(() => place(Block.TORCH, cell));
  runner.goDown(undefined, (cell) => {
    if (!every2nd(() => place(Block.STONE, cell))) runner.lay(cell);
  });
  runner.throughGallery();
  runner.forge();
  runner.go(start);
  bot.pass(500);
  return { runner, rig, guest, guestBites: bites.guest };
}
