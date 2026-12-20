// The campfire block in the action layer (Camp 1a AC1.7, AC1.9): support, standing in it, break, recipe.
import { describe, expect, it } from 'vitest';
import { breakTimeMs } from '../items/hardness';
import { countItems } from '../items/inventory';
import { Item } from '../items/items';
import { getRecipe } from '../items/recipes';
import { completeProgress, EMPTY_PROGRESS, maxLevelXp } from '../progress/progress';
import { Block } from '../world/blocks';
import { type ActionContext, type ActionResult, applyAction } from './apply';
import { type ItemStack, createPlayerRecord } from './playerRecord';

class Cells {
  readonly cells = new Map<string, number>();
  getBlock(x: number, y: number, z: number): number {
    if (y < 0) return Block.BEDROCK;
    return this.cells.get(`${x},${y},${z}`) ?? (y === 9 ? Block.DIRT : Block.AIR);
  }
  set(x: number, y: number, z: number, id: number): void {
    this.cells.set(`${x},${y},${z}`, id);
  }
}

const pose = { x: 0.5, y: 10, z: 0.5 };

function context(
  mode: 'gathering' | 'creative',
  slots: Record<number, ItemStack>,
  progress = completeProgress(),
): { world: Cells; ctx: ActionContext } {
  const world = new Cells();
  const record = createPlayerRecord(mode);
  const filled = [...record.slots];
  for (const [index, stack] of Object.entries(slots)) filled[Number(index)] = stack;
  return {
    world,
    ctx: {
      world,
      mode,
      pose,
      record: { ...record, slots: filled, xp: maxLevelXp() },
      players: [pose],
      progress,
    },
  };
}

const reasonOf = (r: ActionResult): string => (r.ok ? 'ok' : r.reason);
const FIRES = { 0: { item: Block.CAMPFIRE, count: 3 } };

describe('the campfire as a block (Camp 1a AC1.7)', () => {
  it('needs a solid cube below, like a torch', () => {
    const { world, ctx } = context('gathering', FIRES);
    expect(reasonOf(applyAction(ctx, { kind: 'place', x: 2, y: 10, z: 0, slot: 0 }, 0))).toBe('ok');
    expect(reasonOf(applyAction(ctx, { kind: 'place', x: 2, y: 11, z: 0, slot: 0 }, 0))).toBe(
      'support',
    );
    world.set(3, 10, 0, Block.CAMPFIRE);
    expect(reasonOf(applyAction(ctx, { kind: 'place', x: 3, y: 11, z: 0, slot: 0 }, 0))).toBe(
      'support',
    );
  });

  it('may be placed into the cell the player stands in: it is not solid', () => {
    const { ctx } = context('gathering', FIRES);
    expect(reasonOf(applyAction(ctx, { kind: 'place', x: 0, y: 10, z: 0, slot: 0 }, 0))).toBe('ok');
  });

  it('is given back when broken (as planks by hand) and goes with its support', () => {
    const { world, ctx } = context('gathering', {});
    world.set(2, 10, 0, Block.CAMPFIRE);
    expect(breakTimeMs(Block.CAMPFIRE)).toBe(breakTimeMs(Block.PLANKS));
    const started = applyAction(ctx, { kind: 'startBreak', x: 2, y: 10, z: 0 }, 0);
    if (!started.ok || !started.player) throw new Error('startBreak refused');
    const broken = applyAction(
      { ...ctx, record: started.player },
      { kind: 'break', x: 2, y: 10, z: 0 },
      5000,
    );
    if (!broken.ok || !broken.player) throw new Error('refused');
    expect(broken.blocks).toEqual([{ x: 2, y: 10, z: 0, id: Block.AIR }]);
    expect(countItems(broken.player.slots, Block.CAMPFIRE)).toBe(1);
    // Breaking the block under it carries it away in the same action.
    const under = applyAction({ ...ctx, mode: 'creative' }, { kind: 'break', x: 2, y: 9, z: 0 }, 0);
    expect(under.ok && under.blocks.map((c) => `${c.x},${c.y},${c.z}`)).toEqual([
      '2,9,0',
      '2,10,0',
    ]);
  });
});

describe('the campfire recipe (Camp 1a AC1.7, AC1.9)', () => {
  const ingredients = {
    0: { item: Block.LOG, count: 3 },
    1: { item: Block.STONE, count: 3 },
    2: { item: Item.COAL, count: 1 },
  };

  it('makes one campfire from 3 logs, 3 stone and 1 coal, with no station', () => {
    const recipe = getRecipe(29);
    expect(recipe?.name).toBe('campfire');
    expect(recipe?.station).toBeNull();
    const { ctx } = context('gathering', ingredients);
    const result = applyAction(ctx, { kind: 'craft', recipe: 29 }, 0);
    if (!result.ok || !result.player) throw new Error(reasonOf(result));
    expect(countItems(result.player.slots, Block.CAMPFIRE)).toBe(1);
    expect(countItems(result.player.slots, Block.LOG)).toBe(0);
    expect(countItems(result.player.slots, Item.COAL)).toBe(0);
  });

  it('is locked before task 11 and open once it is done', () => {
    const base = context('gathering', ingredients).ctx;
    const fresh = { ...base, record: { ...base.record, xp: 0 }, progress: EMPTY_PROGRESS };
    expect(reasonOf(applyAction(fresh, { kind: 'craft', recipe: 29 }, 0))).toBe('locked');
    const done = { ...fresh, progress: { done: [11], counts: [] } };
    expect(reasonOf(applyAction(done, { kind: 'craft', recipe: 29 }, 0))).toBe('ok');
  });
});
