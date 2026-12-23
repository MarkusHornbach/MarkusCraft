// Story 3 H3: `covered` (a room that got its roof) and `blockIn` (what a player placed at home).
import { beforeEach, describe, expect, it } from 'vitest';
import { WORLD_HEIGHT } from '../game/config';
import { homeMarker, homeSite, roofCells } from '../testing/homeSite';
import { mulberry32 } from '../util/rng';
import { Block } from '../world/blocks';
import { World } from '../world/World';
import { layoutOf } from './baseLayout';
import { storyCell } from './blockLookup';
import { StoryPlaces } from './places';
import { KIT_HOME } from './testStories';

const layout = layoutOf(KIT_HOME);
const placesOf = (world: World): StoryPlaces =>
  new StoryPlaces(
    layout,
    (x, y, z) => storyCell(world, layout, x, y, z),
    () => world.edits,
  );
let world: World;
let places: StoryPlaces;
beforeEach(() => {
  ({ world } = homeSite());
  places = placesOf(world);
});
const set = (x: number, y: number, z: number, id: number): void => {
  world.setBlock(x, y, z, id);
  places.noteEdits([{ x, y, z }]);
};
const roofed = (up = 8): number => places.coveredCells('home.floor', up);

describe('covered (AC3.1)', () => {
  it('a roof over 26 cells is not over 27; any solid block counts, taking one away counts too', () => {
    // A third of it stands from the start.
    expect(roofed()).toBe(10);
    const kinds = [Block.STONE, Block.GLASS, Block.LEAVES, Block.PLANKS];
    roofCells(4).forEach(([x, y, z], i) => set(x, y, z, kinds[i % kinds.length]));
    expect(roofed()).toBe(26);
    const [x, y, z] = roofCells(3).at(-1) ?? [0, 0, 0];
    set(x, y, z, Block.GLASS);
    expect(roofed()).toBe(27);
    set(x, y, z, Block.TORCH);
    expect(roofed()).toBe(26);
  });

  it('a block eight cells above counts, nine above does not', () => {
    const [x, y, z] = homeMarker('floor').to;
    set(x, y + 9, z, Block.STONE);
    expect(roofed()).toBe(10);
    set(x, y + 8, z, Block.STONE);
    expect(roofed()).toBe(11);
  });

  it('is worked out again only after an edit in its box', () => {
    roofed();
    const { scans } = places;
    const [x, y, z] = homeMarker('floor').from;
    set(x + 20, y, z, Block.STONE);
    set(x, y, z, Block.STONE);
    for (let i = 0; i < 100; i++) roofed();
    expect(places.scans).toBe(scans);
    set(x, y + 1, z, Block.STONE);
    roofed();
    expect(places.scans).toBe(scans + 1);
  });

  it('is known in unloaded chunks from the edits and the template', () => {
    for (const [x, y, z] of roofCells(3)) set(x, y, z, Block.PLANKS);
    const away = placesOf(new World(world.seed, world.gen, world.edits));
    // Up to the walls' height all is known; above it an unloaded cell is asked again.
    expect(away.coveredCells('home.floor', 3)).toBe(27);
  });
});

describe('blockIn (AC3.2)', () => {
  const box = KIT_HOME.areas[0].boxes[0];
  if (!('from' in box)) throw new Error('the home is a plain box');
  const ids = [Block.FURNACE, Block.CHEST, Block.STONE, Block.TORCH, Block.AIR];

  it("the template's own chest counts for nothing", () => {
    expect(places.blockIn('home', Block.CHEST)).toBe(false);
    const [x, y, z] = homeMarker('stand').from;
    set(x, y, z, Block.CHEST);
    expect(places.blockIn('home', Block.CHEST)).toBe(true);
    set(x, y, z, Block.AIR);
    expect(places.blockIn('home', Block.CHEST)).toBe(false);
  });

  it("what the story itself lets appear is nobody's work", () => {
    const [x, y, z] = homeMarker('stand').from;
    const own = new StoryPlaces(
      layout,
      () => null,
      () => world.edits,
      [[x, y, z]],
    );
    world.setBlock(x, y, z, Block.FURNACE);
    expect(own.blockIn('home', Block.FURNACE)).toBe(false);
    world.setBlock(x + 1, y, z, Block.FURNACE);
    own.noteEdits([{ x: x + 1, y, z }]);
    expect(own.blockIn('home', Block.FURNACE)).toBe(true);
  });

  it('equals a full scan of what was placed after 500 edits, also with the chunks unloaded', () => {
    const rng = mulberry32(3);
    const pick = (a: number, b: number): number => a + Math.floor(rng() * (b - a + 1));
    const placed = new Map<string, number>();
    for (let n = 0; n < 500; n++) {
      // Mostly on few cells, so that blocks also go again; some outside the home.
      const x = pick(box.from[0] - 2, box.from[0] + 3);
      const y = Math.min(WORLD_HEIGHT - 1, pick(box.from[1] - 1, box.from[1] + 2));
      const z = pick(box.from[2] - 2, box.from[2] + 2);
      const id = ids[pick(0, n % 50 < 25 ? 4 : 5)] ?? Block.AIR;
      if (world.setBlock(x, y, z, id)) placed.set(`${x},${y},${z}`, id);
      places.noteEdits([{ x, y, z }]);
      const found = new Set<number>();
      for (const [key, block] of placed) {
        const cell = key.split(',').map(Number);
        if (cell.every((v, k) => v >= box.from[k] && v <= box.to[k])) found.add(block);
      }
      for (const block of ids.slice(0, 4))
        expect(places.blockIn('home', block), `${n}: ${block}`).toBe(found.has(block));
      if (n % 100 > 0) continue;
      const away = placesOf(new World(world.seed, world.gen, world.edits));
      for (const block of ids.slice(0, 4))
        expect(away.blockIn('home', block)).toBe(found.has(block));
    }
  });
});
