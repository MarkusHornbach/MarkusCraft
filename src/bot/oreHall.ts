// The ore hall under the wheel tower, as a player lights it, mines it and comes into it from above (Story 3, second half: B2's walker and B4b's test players).
import { safeLight } from '../enemies/safeLight';
import { REACH } from '../game/config';
import { mulberry32 } from '../util/rng';
import { Block } from '../world/blocks';
import type { Bot, Cell } from './Bot';

/** A sword takes so many ingots. */
export const ORE = 2;
/** More torches than this and something is wrong. */
const TORCHES_MAX = 16;
/** A torch's light counts so far (steps). */
const TORCH_FAR = 6;
/** So far from the hall's wall its own shaft goes down, and so many cells it digs inwards at most. */
const OUTSIDE = 3;
const INWARDS = 8;

const same = (a: Cell, b: Cell): boolean => String(a) === String(b);

/** The hands and eyes of whoever is in the hall. */
export interface OreHands {
  readonly bot: Bot;
  standable(cell: Cell): boolean;
  /** Over lit ground to a cell of the hall. */
  go(cell: Cell): void;
  approach(cell: Cell): boolean;
  /** Another player sets this torch, if there is one and it is its turn. */
  other?(torch: Cell): boolean;
}

export class OreHall {
  private shaft: readonly [top: Cell, foot: Cell] | null = null;

  constructor(
    private readonly hands: OreHands,
    private readonly hall: { readonly from: Cell; readonly to: Cell },
  ) {}

  private get bot(): Bot {
    return this.hands.bot;
  }

  private safe([x, y, z]: Cell): boolean {
    return safeLight(this.bot.world.getLight(x, y, z) ?? 0, true);
  }

  private standing(): Cell[] {
    const out: Cell[] = [];
    const { from, to } = this.hall;
    for (let x = from[0]; x <= to[0]; x++)
      for (let z = from[2]; z <= to[2]; z++) {
        const cell: Cell = [x, from[1], z];
        if (this.hands.standable(cell) && this.bot.block(cell) === Block.AIR) out.push(cell);
      }
    return out;
  }

  /** From lit ground a torch as far into the dark as the arm reaches, until enough iron lies in the light. */
  light(ore = ORE): void {
    for (let torches = 0; this.litOre().length < ore; torches++) {
      if (torches > TORCHES_MAX) this.bot.fail('the hall stays dark');
      const [x, y, z] = this.bot.cell;
      const dark = this.standing().filter((c) => !this.safe(c));
      const reach = (from: Cell, c: Cell): boolean =>
        Math.hypot(c[0] - from[0], c[2] - from[2]) <= REACH - 1.5;
      const near = this.standing().filter((c) => reach([x, y, z], c) && this.sees(c));
      const gain = (c: Cell): number =>
        dark.filter((d) => Math.abs(d[0] - c[0]) + Math.abs(d[2] - c[2]) <= TORCH_FAR).length;
      const [best] = near.filter((c) => !same(c, [x, y, z])).sort((a, b) => gain(b) - gain(a));
      if (!best) this.bot.fail('no place for a torch');
      if (!this.hands.other?.(best)) this.bot.placeAt([...best], Block.TORCH);
      this.bot.pass(200);
      // On to the edge of the light, where the most dark lies before one.
      const edge = this.standing().filter((c) => this.safe(c));
      edge.sort((a, b) => gain(b) - gain(a));
      const to = edge.find((c) =>
        this.bot
          .wayTo((ax, ay, az) => same([ax, ay, az], c))
          ?.every((p) => this.safe([p.x, p.y, p.z])),
      );
      if (to && this.litOre().length < ore) this.hands.go(to);
    }
  }

  /** Torch by torch over lit ground to within reach of a cell (its words are cut into a dark corner). */
  lightTo(near: (x: number, y: number, z: number) => boolean): void {
    const { bot } = this;
    for (let torches = 0; torches <= TORCHES_MAX; torches++) {
      const cells = (bot.wayTo(near) ?? []).map((p): Cell => [p.x, p.y, p.z]);
      const dark = cells.findIndex((c) => !this.safe(c));
      if (cells.length === 0) return;
      // Who already stands in the dark lights the way from there.
      const edge = dark === 0 ? bot.cell : cells[dark < 0 ? cells.length - 1 : dark - 1];
      if (!same(edge, bot.cell)) this.hands.go(edge);
      if (dark < 0) return this.lightHere();
      if (bot.count(Block.TORCH) === 0) return;
      const [x, , z] = edge;
      const ahead = cells
        .slice(dark)
        .filter((c) => !same(c, edge) && Math.hypot(c[0] - x, c[2] - z) <= REACH - 1.5)
        .filter((c) => this.sees(c));
      bot.placeAt([...(ahead[ahead.length - 1] ?? cells[dark])], Block.TORCH);
      bot.pass(200);
    }
  }

  /** Who stays a while sets a torch down: from the dark beside a lit cell one is still bitten. */
  private lightHere(): void {
    const { bot } = this;
    const [x, y, z] = bot.cell;
    const round = this.standing().filter(
      (c) => Math.max(Math.abs(c[0] - x), Math.abs(c[2] - z)) <= 2,
    );
    const beside = round.find((c) => !same(c, [x, y, z]) && this.sees(c));
    if (round.every((c) => this.safe(c)) || !beside || bot.count(Block.TORCH) === 0) return;
    bot.placeAt(beside, Block.TORCH);
    bot.pass(200);
  }

  /** Nothing solid at the feet's height between here and a cell. */
  private sees([x, y, z]: Cell): boolean {
    const [px, , pz] = this.bot.cell;
    const n = 2 * Math.max(Math.abs(x - px), Math.abs(z - pz));
    for (let i = 1; i < n; i++) {
      const [cx, cz] = [px + ((x - px) * i) / n, pz + ((z - pz) * i) / n];
      if (this.bot.solid([Math.round(cx), y, Math.round(cz)])) return false;
    }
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

  /** Lights the hall and breaks iron until so many pieces are in the bag. */
  mine(ore = ORE): void {
    const { bot } = this;
    if (bot.count(Block.IRON_ORE) >= ore) return;
    this.light(ore);
    const ores = this.litOre();
    for (let i = 0; bot.count(Block.IRON_ORE) < ore && i < ores.length; i++) {
      const cell = ores[i];
      if (!this.hands.approach(cell)) bot.fail(`no way to the ore ${cell.join()}`);
      bot.breakBlock([...cell]);
    }
  }

  /** The bench and the furnace it set down come along: in a tunnel they would bar the way back. */
  takeStations(): void {
    const { bot } = this;
    const [x, y, z] = bot.cell;
    for (let dx = -2; dx <= 2; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (let dz = -2; dz <= 2; dz++) {
          const cell: Cell = [x + dx, y + dy, z + dz];
          if ([Block.WORKBENCH, Block.FURNACE].some((b) => b === bot.block(cell)))
            bot.breakBlock(cell);
        }
  }

  /** Down through the rock beside the hall, then through its wall with a torch in the hand. */
  fromAbove(seed: number): void {
    const { bot } = this;
    const [x0, , z0] = this.hall.from;
    const [x1, y, z1] = [this.hall.to[0], this.hall.from[1], this.hall.to[2]];
    const along = mulberry32(seed * 31)();
    const [zs, xs] = [Math.round(z1 - 5 - along * 8), Math.round(x0 + 4 + along * 9)];
    // West, north or east of it; the gallery lies in the south.
    const sides: readonly (readonly [outside: Cell, inwards: readonly [number, number]])[] = [
      [
        [x0 - OUTSIDE, y, zs],
        [1, 0],
      ],
      [
        [xs, y, z0 - OUTSIDE],
        [0, 1],
      ],
      [
        [x1 + OUTSIDE, y, zs],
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
    if (!bot.walkOn((x, y2, z) => same([x, y2, z], top), 300_000)) bot.goTo(top);
    bot.goTo([...outside], () => false, false);
    this.shaft = [top, outside];
    for (let i = 1; i <= INWARDS; i++) {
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
      if (!same(bot.cell, [cell[0] - step[0], y, cell[2] - step[1]])) bot.fail('astray');
      const next: Cell = [cell[0] + step[0], y, cell[2] + step[1]];
      // One wall stays before the hall: the step into it only over lit ground.
      if (bot.solid([...next])) bot.goTo([...cell], () => false, false);
    }
  }

  /** Up again by its own shaft; false for who came another way. */
  up(): boolean {
    if (!this.shaft) return false;
    const [top, foot] = this.shaft;
    this.hands.go(foot);
    this.bot.goTo([...top], () => false, false);
    return true;
  }
}
