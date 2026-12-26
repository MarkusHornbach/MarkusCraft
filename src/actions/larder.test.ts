// Story 3 A3: `foodIn`: food counts in one chest, and only where a player put it (AC3.1).
import { describe, expect, it } from 'vitest';
import { Item } from '../items/items';
import { roadCell, roadRig, roadWorld } from '../testing/roadSite';
import type { Cell } from '../testing/toolsSite';
import { layoutOf } from '../story/baseLayout';
import { storyCell } from '../story/blockLookup';
import { StoryPlaces } from '../story/places';
import { KIT_ROAD } from '../story/testStories';
import { Block } from '../world/blocks';

const FULL = 'larder.full';
const COOKED = { item: Item.COOKED_MEAT, count: 4 };
const RAW = { item: Item.RAW_MEAT, count: 2 };
const [BX, BY, BZ] = roadCell('yard.bin');
const STORE = roadCell('yard.store');

type Rig = ReturnType<typeof roadRig>;

/** Moves the stack in a slot of the bag into a chest. */
function put(rig: Rig, [x, y, z]: Cell, slot: number, item: number, count?: number): void {
  Object.assign(rig.pose, { x: x + 1.5, y, z: z + 0.5 });
  const free = (rig.world.getState(x, y, z)?.slots ?? []).findIndex((s) => s === null);
  const move = { x, y, z, from: slot, fromChest: false, to: free, toChest: true, item };
  const result = rig.submit(
    count === undefined
      ? { kind: 'chestMove', ...move }
      : { kind: 'chestMoveSome', ...move, count },
  );
  expect(result.ok).toBe(true);
}

/** Places a chest from the bag's first slot. */
function chestAt(rig: Rig, x: number, y: number, z: number): Cell {
  Object.assign(rig.pose, { x: x + 0.5, y, z: z + 2.5 });
  expect(rig.submit({ kind: 'place', x, y, z, slot: 0 }).ok).toBe(true);
  return [x, y, z];
}

describe('foodIn (AC3.1)', () => {
  it('six pieces of two kinds in one chest hold; five do not', () => {
    const rig = roadRig({ items: [COOKED, RAW] });
    // Six in the bag, and six in the story's own chest that nobody touched.
    rig.steps(3);
    expect(rig.has(FULL)).toBe(false);
    put(rig, [BX, BY, BZ], 0, Item.COOKED_MEAT);
    put(rig, [BX, BY, BZ], 1, Item.RAW_MEAT, 1);
    expect(rig.has(FULL)).toBe(false);
    put(rig, [BX, BY, BZ], 1, Item.RAW_MEAT);
    expect(rig.has(FULL)).toBe(true);
  });

  it('three and three in two chests do not', () => {
    const rig = roadRig({
      items: [
        { item: Block.CHEST, count: 1 },
        { ...COOKED, count: 3 },
        { ...RAW, count: 3 },
      ],
    });
    const other = chestAt(rig, BX + 1, BY, BZ);
    put(rig, [BX, BY, BZ], 1, Item.COOKED_MEAT);
    put(rig, other, 2, Item.RAW_MEAT);
    rig.steps(3);
    expect(rig.has(FULL)).toBe(false);
  });

  it('a chest one block outside the area does not count, the one beside it does', () => {
    const { from } = layoutOf(KIT_ROAD).markers.get('yard.larder') ?? { from: [0, 0, 0] };
    const rig = roadRig({ items: [{ item: Block.CHEST, count: 1 }, COOKED, RAW] });
    const outside = chestAt(rig, from[0] - 1, BY, BZ);
    put(rig, outside, 1, Item.COOKED_MEAT);
    put(rig, outside, 2, Item.RAW_MEAT);
    rig.steps(3);
    expect(rig.has(FULL)).toBe(false);
  });

  it("the story's own chest does not count when somebody only looks in or tidies the bag at it", () => {
    const stone = { item: Block.STONE, count: 8 };
    const rig = roadRig({ items: [stone] });
    const [x, y, z] = STORE;
    Object.assign(rig.pose, { x: x + 1.5, y, z: z + 0.5 });
    const within = { x, y, z, fromChest: false, toChest: false, item: stone.item };
    expect(rig.submit({ kind: 'openChest', x, y, z }).ok).toBe(true);
    expect(rig.submit({ kind: 'chestMove', ...within, from: 0, to: 5 }).ok).toBe(true);
    expect(rig.submit({ kind: 'chestMoveSome', ...within, from: 5, to: 6, count: 3 }).ok).toBe(
      true,
    );
    expect(rig.session.record.slots[6]).toEqual({ ...stone, count: 3 });
    rig.steps(3);
    expect(rig.has(FULL)).toBe(false);
    expect(rig.world.states.size).toBe(0);
  });

  it("the story's own chest counts once a player changed what is in it", () => {
    const rig = roadRig({ items: [{ ...COOKED, count: 1 }] });
    put(rig, STORE, 0, Item.COOKED_MEAT);
    expect(rig.has(FULL)).toBe(true);
  });

  it('counts in chunks that are not loaded, and not in a chest that was broken', () => {
    const rig = roadRig({ items: [COOKED, RAW] });
    put(rig, [BX, BY, BZ], 0, Item.COOKED_MEAT);
    put(rig, [BX, BY, BZ], 1, Item.RAW_MEAT);
    const away = roadWorld(rig.world, KIT_ROAD, 'far.fire');
    expect(away.hasChunk(Math.floor(BX / 16), Math.floor(BZ / 16))).toBe(false);
    const layout = layoutOf(KIT_ROAD);
    const places = new StoryPlaces(
      layout,
      (x, y, z) => storyCell(away, layout, x, y, z),
      () => away.edits,
      [],
      () => away.states,
    );
    expect(places.foodIn('larder')).toBe(6);
    expect(places.foodIn('nowhere')).toBe(0);
    // Loaded with the player far away: the trigger holds at once.
    const later = roadRig({ world: away });
    later.goTo('far.ground');
    later.steps();
    expect(later.has(FULL)).toBe(true);

    rig.world.setBlock(BX, BY, BZ, Block.AIR);
    rig.session.noteEdits([{ x: BX, y: BY, z: BZ }]);
    expect(rig.session.conditionContext().places?.foodIn('larder')).toBe(0);
  });

  it('is worked out again only after a change of a chest or an edit in the area', () => {
    const world = roadWorld();
    const layout = layoutOf(KIT_ROAD);
    const places = new StoryPlaces(
      layout,
      () => null,
      () => world.edits,
      [],
      () => world.states,
    );
    for (let i = 0; i < 50; i++) places.foodIn('larder');
    places.noteStates([{ x: BX + 100, y: BY, z: BZ }]);
    places.noteEdits([{ x: BX, y: BY + 40, z: BZ }]);
    places.foodIn('larder');
    expect(places.scans).toBe(1);
    places.noteStates([{ x: BX, y: BY, z: BZ }]);
    places.foodIn('larder');
    expect(places.scans).toBe(2);
    places.noteEdits([{ x: BX, y: BY, z: BZ }]);
    places.foodIn('larder');
    expect(places.scans).toBe(3);
  });
});
