// Test helper (Story 3, second half, B2): chapter 8 from the wheel tower to the iron sword and back, through the gallery or down from above, alone or as two.
import { createPlayerRecord, type PlayerRecord } from '../actions/playerRecord';
import { safeLight } from '../enemies/safeLight';
import { EAT_MS, REACH } from '../game/config';
import { healOf } from '../hunting/food';
import { Item } from '../items/items';
import { RECIPES } from '../items/recipes';
import { playerKeyFromBytes } from '../net/roomCode';
import type { WorldProgress } from '../progress/progress';
import type { CellRef } from '../story/conditions';
import { STORY_3_FULL } from '../story/story3/half2/full';
import { TASK_2 } from '../story/story3/half2/book';
import { HALF1_BOOK } from '../story/story3/book';
import { mulberry32 } from '../util/rng';
import { Block } from '../world/blocks';
import { DelveWalker } from './delveRun';
import { GALLERY_HEALTH } from './hallRun';
import { POINTS_AT_END } from './keeper';
import { type Cell, landMarker } from './landSite';
import type { RigGuest } from './netRig';
import { hostingBot } from './roomBot';

const at = (name: string): { from: Cell; to: Cell } => landMarker(name, STORY_3_FULL);
const HALL = at('ore-hall.hall');
/** A careful player looks round where it is light. */
const ISLAND_MS = 1500;
/** The second of a pair comes so long after the first. */
const GUEST_BEHIND_MS = 500;
/** A sword takes so many ingots. */
const ORE = 2;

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

  private safe([x, y, z]: Cell): boolean {
    return safeLight(this.bot.world.getLight(x, y, z) ?? 0, true);
  }

  private standing(): Cell[] {
    const out: Cell[] = [];
    const { from, to } = HALL;
    for (let x = from[0]; x <= to[0]; x++)
      for (let z = from[2]; z <= to[2]; z++)
        if (this.standable([x, from[1], z]) && this.bot.block([x, from[1], z]) === Block.AIR)
          out.push([x, from[1], z]);
    return out;
  }

  /** From lit ground a torch as far into the dark as the arm reaches, until enough iron lies in the light. */
  lightHall(): void {
    for (let torches = 0; this.litOre().length < ORE; torches++) {
      if (torches > 16) this.bot.fail('the hall stays dark');
      const [x, y, z] = this.bot.cell;
      const dark = this.standing().filter((c) => !this.safe(c));
      const reach = (from: Cell, c: Cell): boolean =>
        Math.hypot(c[0] - from[0], c[2] - from[2]) <= REACH - 1.5;
      const near = this.standing().filter((c) => reach([x, y, z], c) && this.sees(c));
      const gain = (c: Cell): number =>
        dark.filter((d) => Math.abs(d[0] - c[0]) + Math.abs(d[2] - c[2]) <= 6).length;
      const [best] = near
        .filter((c) => String(c) !== String([x, y, z]))
        .sort((a, b) => gain(b) - gain(a));
      if (!best) this.bot.fail('no place for a torch');
      if (!this.other?.(best)) this.bot.placeAt([...best], Block.TORCH);
      this.bot.pass(200);
      // On to the edge of the light, where the most dark lies before one.
      const edge = this.standing().filter((c) => this.safe(c));
      edge.sort((a, b) => gain(b) - gain(a));
      const to = edge.find((c) =>
        this.bot
          .wayTo((ax, ay, az) => String([ax, ay, az]) === String(c))
          ?.every((p) => this.safe([p.x, p.y, p.z])),
      );
      if (to && this.litOre().length < ORE) this.go(to);
    }
  }

  /** Nothing solid at the feet's height between here and a cell. */
  private sees([x, y, z]: Cell): boolean {
    const [px, , pz] = this.bot.cell;
    const n = 2 * Math.max(Math.abs(x - px), Math.abs(z - pz));
    for (let i = 1; i < n; i++)
      if (
        this.bot.solid([
          Math.round(px + ((x - px) * i) / n),
          y,
          Math.round(pz + ((z - pz) * i) / n),
        ])
      )
        return false;
    return true;
  }

  /** Iron at hand's height beside a lit cell of the floor. */
  private litOre(): Cell[] {
    const lit = this.standing().filter((c) => this.safe(c));
    const out = new Map<string, Cell>();
    for (const [x, y, z] of lit)
      for (const [dx, dz] of [[1, 0] as const, [-1, 0] as const, [0, 1] as const, [0, -1] as const])
        for (const dy of [0, 1]) {
          const c: Cell = [x + dx, y + dy, z + dz];
          if (this.bot.block([...c]) === Block.IRON_ORE) out.set(String(c), c);
        }
    return [...out.values()];
  }

  /** At the bench it carries, which it takes along again: it is wanted below. */
  makePickaxe(): void {
    this.bot.obtain(Item.STONE_PICKAXE, 1);
    this.takeStations();
  }

  private takeStations(): void {
    const { bot } = this;
    const [x, y, z] = bot.cell;
    for (let dx = -2; dx <= 2; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (let dz = -2; dz <= 2; dz++) {
          const cell: [number, number, number] = [x + dx, y + dy, z + dz];
          if ([Block.WORKBENCH, Block.FURNACE].some((b) => b === bot.block(cell)))
            bot.breakBlock(cell);
        }
  }

  /** Lights, mines, forges beside the ore and reads Merrin's stone. */
  forge(): void {
    const { bot } = this;
    this.lightHall();
    const ores = this.litOre();
    for (let i = 0; bot.count(Block.IRON_ORE) < ORE && i < ores.length; i++) {
      const ore = ores[i];
      if (!this.approach(ore, this.nearCell(ore))) bot.fail(`no way to the ore ${ore.join()}`);
      bot.breakBlock([...ore]);
    }
    const task = this.tables.tasks.find((t) => t.id === TASK_2.sword);
    if (!task) throw new Error('no sword');
    const before = bot.session.record.xp;
    this.playTask(task, []);
    // Set down in its own tunnel they would bar the way back.
    this.takeStations();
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

  private shaft: readonly [top: Cell, foot: Cell] | null = null;
  /** By its own shaft, not through the gallery. */
  upAgain(start: Cell): void {
    if (!this.shaft) return;
    const [top, foot] = this.shaft;
    super.go(foot);
    this.bot.goTo([...top], () => false, false);
    super.go(start);
  }

  /** Down through the rock beside the hall, then through its wall with a torch in the hand. */
  fromAbove(seed: number): void {
    const { bot } = this;
    const [x0, , z0] = HALL.from;
    const [x1, y, z1] = [HALL.to[0], HALL.from[1], HALL.to[2]];
    const along = mulberry32(seed * 31)();
    const [zs, xs] = [Math.round(z1 - 5 - along * 8), Math.round(x0 + 4 + along * 9)];
    // West, north or east of it; the gallery lies in the south.
    const sides: readonly (readonly [outside: Cell, inwards: readonly [number, number]])[] = [
      [
        [x0 - 3, y, zs],
        [1, 0],
      ],
      [
        [xs, y, z0 - 3],
        [0, 1],
      ],
      [
        [x1 + 3, y, zs],
        [-1, 0],
      ],
    ];
    // Nobody digs down through a pond.
    const dry = sides.filter(([[x, , z]]) => {
      const high = bot.topOf(x, z)[1];
      for (let dx = -1; dx <= 1; dx++)
        for (let dz = -1; dz <= 1; dz++)
          for (let cy = y; cy <= high + 1; cy++)
            if (bot.block([x + dx, cy, z + dz]) === Block.WATER) return false;
      return true;
    });
    const [outside, step] = dry[seed % dry.length] ?? bot.fail('water on all sides');
    const [ox, , oz] = outside;
    const top = bot.topOf(ox, oz);
    if (!bot.walkOn((x, y2, z) => String([x, y2, z]) === String(top), 300_000)) bot.goTo(top);
    bot.goTo([...outside], () => false, false);
    this.shaft = [top, outside];
    for (let i = 1; i <= 8; i++) {
      const cell: Cell = [ox + i * step[0], y, oz + i * step[1]];
      const head: Cell = [cell[0], y + 1, cell[2]];
      const wall = bot.solid(head) || bot.solid(cell);
      if (bot.solid(head)) bot.breakBlock([...head]);
      if (bot.solid(cell)) bot.breakBlock([...cell]);
      if (!wall) {
        bot.placeAt([...cell], Block.TORCH);
        bot.pass(200);
        return;
      }
      const here = bot.cell;
      if (String(here) !== String([cell[0] - step[0], y, cell[2] - step[1]])) bot.fail('astray');
      const next: Cell = [cell[0] + step[0], y, cell[2] + step[1]];
      // One wall stays before the hall: the step into it only over lit ground.
      if (bot.solid([...next])) bot.goTo([...cell], () => false, false);
    }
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
  const slotOf = (item: number): number => client.record.slots.findIndex((s) => s?.item === item);
  // Two or three steps behind the host, all the way, so that the last of the two is the guest; it eats where the host rests.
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
      const slot = slotOf(Item.COOKED_MEAT);
      if (slot >= 0) client.submit({ kind: 'eat', slot, item: Item.COOKED_MEAT });
      nextBiteMs = now + 2 * EAT_MS;
    }
    runNow.call(rig, until);
  };
  const place = (item: number, [x, y, z]: Cell): void => {
    client.submit({ kind: 'place', x, y, z, slot: slotOf(item) });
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
