// Test helper (Story 3, second half, B10): a finished world of the first half in which somebody built beside the ground kept for the second, or on the Tor's slope. Made by `scripts/oldWorlds.ts`.
import type { ItemStack } from '../actions/playerRecord';
import { STACK_SIZE, WORLD_HEIGHT } from '../game/config';
import { Item } from '../items/items';
import { encodeMeta } from '../save/saveFormat';
import type { CellBox } from '../story/areas';
import { RESERVED } from '../story/story3/reserved';
import type { Story } from '../story/story';
import { Block } from '../world/blocks';
import type { Cell } from './landSite';
import type { OldWorldId, StoredWorld } from './oldWorlds';
import { decoded, openOld } from './openOld';

/** What the builder carries in the slots that are free. */
const TOOLS: readonly ItemStack[] = [
  { item: Block.PLANKS, count: STACK_SIZE },
  { item: Block.CHEST, count: 8 },
  { item: Block.TORCH, count: STACK_SIZE },
  { item: Block.CAMPFIRE, count: 2 },
  { item: Item.COOKED_MEAT, count: 3 },
];

/** Every block goes through the session, so nothing stands where a player could not have put it. */
class Builder {
  private readonly opened;
  private readonly slots: ReadonlyMap<number, number>;

  constructor(
    stored: StoredWorld,
    private readonly id: OldWorldId,
    story: Story,
  ) {
    const { meta } = decoded(stored);
    const own = [...meta.player.slots];
    const slots = new Map<number, number>();
    // Blocks are set from the bar: what lies there goes into the bag.
    TOOLS.forEach((stack, bar) => {
      const free = own.findIndex((s) => s === null);
      if (free < 0) throw new Error('no room in the bag');
      own[free] = own[bar] ?? null;
      own[bar] = stack;
      slots.set(stack.item, bar);
    });
    this.slots = slots;
    const player = { ...meta.player, slots: own };
    this.opened = openOld({ ...stored, meta: encodeMeta({ ...meta, player }) }, story);
  }

  top(x: number, z: number): number {
    for (let y = WORLD_HEIGHT - 2; y > 0; y--)
      if (this.opened.block(x, y, z) !== Block.AIR) return y;
    return 0;
  }

  stand([x, y, z]: Cell): void {
    Object.assign(this.opened.pose, { x: x + 0.5, y, z: z + 0.5 });
  }

  /** What the game says to it; the stacks never run out. */
  put([x, y, z]: Cell, item: number): string {
    const { session, pose, results } = this.opened;
    this.opened.block(x, y, z);
    const slot = this.slots.get(item);
    if (slot === undefined) throw new Error(`${item} is not in the bag`);
    const count = session.record.slots[slot]?.count ?? 0;
    if (count < 2) this.refill(slot, item);
    // Beside it: nobody builds into its own body.
    Object.assign(pose, { x: x + 2.5, y, z: z + 0.5 });
    session.submit({ kind: 'place', x, y, z, slot });
    return results.at(-1) ?? 'nothing';
  }

  private refill(slot: number, item: number): void {
    const { session } = this.opened;
    const full = TOOLS.find((s) => s.item === item) ?? null;
    session.replaceRecord({
      ...session.record,
      slots: session.record.slots.map((s, i) => (i === slot ? full : s)),
    });
  }

  must(cell: Cell, item: number): void {
    const said = this.put(cell, item);
    if (said !== 'ok') throw new Error(`${item} at ${cell.join()}: ${said}`);
  }

  /** Takes a block of the land away, where nothing closes it. */
  dig([x, y, z]: Cell): void {
    const { session, world, block } = this.opened;
    block(x, y, z);
    if (session.protectedAt(x, y, z)) throw new Error(`closed: ${x},${y},${z}`);
    world.setBlock(x, y, z, Block.AIR);
  }

  /** A chest with meat in it. */
  chest(cell: Cell): void {
    this.must(cell, Block.CHEST);
    const [x, y, z] = cell;
    const item = Item.COOKED_MEAT;
    const slot = this.slots.get(item) ?? 0;
    if (!this.opened.session.record.slots[slot]) this.refill(slot, item);
    this.opened.session.submit({ kind: 'quickMove', x, y, z, slot, fromChest: false, item });
    if (this.opened.results.at(-1) !== 'ok') throw new Error('the chest took nothing');
  }

  sleepAt([x, y, z]: Cell): void {
    this.opened.session.submit({ kind: 'rest', x, y, z, bind: true });
    if (this.opened.results.at(-1) !== 'ok') throw new Error(`no rest: ${this.id}`);
  }

  /** The same world under a name of its own. */
  save(): StoredWorld {
    const { meta, chunks } = this.opened.save();
    const { id } = this;
    return {
      meta: { ...meta, id, name: `Old ${id}` },
      chunks: chunks.map((c) => ({ ...c, key: `${id}|${c.cx},${c.cz}`, worldId: id })),
    };
  }
}

/** The columns one step outside a box, every `step`-th. */
function round({ from, to }: CellBox, step: number): (readonly [x: number, z: number])[] {
  const [x0, x1, z0, z1] = [from[0] - 1, to[0] + 1, from[2] - 1, to[2] + 1];
  const out: (readonly [number, number])[] = [];
  for (let x = x0; x <= x1; x += step) out.push([x, z0], [x, z1]);
  for (let z = z0; z <= z1; z += step) out.push([x0, z], [x1, z]);
  return out;
}

/** The one place of the open land where the second half puts something: its stone by the last lamp post. */
export const ON_THE_STONE: Cell = [256, 50, -17];

/** Posts, torches and chests right round every kept place, as near as the game lets one. */
export function buildBeside(stored: StoredWorld, story: Story): StoredWorld {
  const b = new Builder(stored, 'beside', story);
  let built = 0;
  for (const boxes of Object.values(RESERVED))
    for (const box of boxes)
      round(box, 7).forEach(([x, z], i) => {
        const y = b.top(x, z) + 1;
        if (b.put([x, y, z], Block.PLANKS) !== 'ok') return;
        built++;
        b.put([x, y + 1, z], Block.PLANKS);
        if (i % 4 === 0) b.put([x, y + 2, z], Block.TORCH);
        if (i === 5) b.chest([x, y + 2, z]);
      });
  if (built < 60) throw new Error(`only ${built} posts`);
  b.must(ON_THE_STONE, Block.PLANKS);
  // It stands on its last post but one, right at the wheel tower's ground.
  const [box] = RESERVED.delve;
  if (!box) throw new Error('no wheel tower');
  const [x, z] = [box.from[0] - 1, box.from[2] - 1];
  b.stand([x, b.top(x, z) + 1, z]);
  return b.save();
}

/** The house on the slope: its corner, and how wide and high it is. */
export const HOUSE = { x: 300, z: -30, wide: 9, high: 5 } as const;

/** A house with a cellar down to the closed ground, a tower beside it and a wall up the slope. */
export function buildOnSlope(stored: StoredWorld, story: Story): StoredWorld {
  const b = new Builder(stored, 'slope', story);
  const { x: x0, z: z0, wide, high } = HOUSE;
  const span = Array.from({ length: wide }, (_, i) => i);
  const tops = span.flatMap((dx) => span.map((dz) => b.top(x0 + dx, z0 + dz)));
  const floor = Math.max(...tops) + 1;
  for (const dx of span)
    for (const dz of span) {
      const [x, z] = [x0 + dx, z0 + dz];
      const wall = dx % (wide - 1) === 0 || dz % (wide - 1) === 0;
      b.must([x, floor, z], Block.PLANKS);
      if (wall) for (let up = 1; up <= high; up++) b.must([x, floor + up, z], Block.PLANKS);
    }
  const [cx, cz] = [x0 + 4, z0 + 4];
  const home: Cell = [cx, floor + 1, cz];
  b.must(home, Block.CAMPFIRE);
  b.sleepAt(home);
  for (const dx of [1, 3, 5]) b.chest([x0 + dx, floor + 1, z0 + 1]);
  // The cellar: as deep as the game lets one, right on the closed ground under the slope.
  const deepest = (RESERVED['under-tor']?.[0]?.to[1] ?? 0) + 1;
  for (const [dx, dz] of [
    [6, 6],
    [6, 7],
    [7, 6],
    [7, 7],
  ])
    for (let y = floor; y >= deepest; y--) b.dig([x0 + dx, y, z0 + dz]);
  // Up the slope towards the crown, until its ground begins.
  for (let x = x0 + wide + 1; x < 318; x++) {
    const y = b.top(x, cz) + 1;
    for (const up of [0, 1, 2]) b.must([x, y + up, cz], Block.PLANKS);
  }
  for (let y = b.top(x0 - 3, z0) + 1, up = 0; up < 15; up++)
    b.must([x0 - 3, y + up, z0], Block.PLANKS);
  b.stand([x0 + 6, deepest, z0 + 6]);
  return b.save();
}
