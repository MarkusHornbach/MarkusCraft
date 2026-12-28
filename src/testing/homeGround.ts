// Test helper: the two grounds a night at home is measured on (Story 3 H4, H11): `kit-home`, and Lowfire with its finished house.
import { type CreatureWorld, creatureWorldOf } from '../creatures/creaturePhysics';
import type { PlacedDark } from '../enemies/darkPack';
import { CHUNK_SIZE, HOME_MURKLINGS } from '../game/config';
import { darkAreasOf } from '../story/dark';
import type { Story } from '../story/story';
import { STORY_3 } from '../story/story3/story3';
import { KIT_HOME } from '../story/testStories';
import { Block } from '../world/blocks';
import type { World } from '../world/World';
import { ground } from './homeNights';
import { type Cell, HOME_DARK, homeMarker, homeSite } from './homeSite';
import { landMarker, landWorld } from './landSite';

export interface HomeSite {
  readonly world: World;
  readonly view: CreatureWorld;
}

export interface HomeGround {
  readonly story: Story;
  /** The flags of a world in which the first night at home begins. */
  readonly flags: readonly string[];
  readonly bowl: Cell;
  /** The cell a log is aimed at. */
  readonly log: Cell;
  readonly dark: PlacedDark;
  /** Eight torches round the bowl, and what stands beside it (columns from the bowl). */
  readonly ring: readonly (readonly [number, number])[];
  /** A fresh world, every chunk of the dark box lit. */
  site(): HomeSite;
  /** Where feet or a torch stand in a column. */
  floor(world: World, dx: number, dz: number): number;
  /** A closed wall round the bowl. */
  wall(world: World): void;
  /** The two cells of the wall that serve as its gate. */
  gate(world: World): readonly Cell[];
}

/** The wall stands so far from the bowl. */
const WALL = 6;

const [KX, KY, KZ] = homeMarker('bowl').from;
export const KIT_GROUND: HomeGround = {
  story: KIT_HOME,
  flags: ['home.haunted'],
  bowl: [KX, KY, KZ],
  log: homeMarker('log').from,
  dark: HOME_DARK,
  ring: [
    [8, 0],
    [4, 4],
    [0, 8],
    [-4, 4],
    [-8, 0],
    [-4, -4],
    [0, -8],
    [4, -4],
  ],
  site: homeSite,
  // The ruin's floor, not its roof.
  floor: (world, dx, dz) => (dz === -8 ? KY : ground(world, KX + dx, KZ + dz)),
  wall(world) {
    for (let dx = -WALL; dx <= WALL; dx++)
      for (let dz = -WALL; dz <= WALL; dz++)
        if (Math.max(Math.abs(dx), Math.abs(dz)) === WALL)
          for (let y = KY; y <= KY + 2; y++) world.setBlock(KX + dx, y, KZ + dz, Block.STONE);
  },
  gate: () => [0, 1].map((dy): Cell => [KX + WALL, KY + dy, KZ]),
};

const [BX, BY, BZ] = landMarker('shore.fire').from;
const FLOOR = landMarker('shore.floor');

/** What a finished house has: the roof whole, a furnace, a chest, a keepers' lamp. */
export function houseCells(): { x: number; y: number; z: number; id: number }[] {
  const { from, to } = FLOOR;
  const cells: { x: number; y: number; z: number; id: number }[] = [];
  for (let z = from[2]; z <= to[2]; z++)
    for (let x = from[0]; x <= to[0]; x++) cells.push({ x, y: from[1] + 3, z, id: Block.PLANKS });
  const [x, y, z] = from;
  cells.push({ x, y, z, id: Block.FURNACE }, { x: x + 1, y, z, id: Block.CHEST });
  cells.push({ x: to[0], y, z, id: Block.KEEPERS_LAMP_LIT });
  return cells;
}

/** The first evening with the key: all that was done before it. */
export const EVENING_FLAGS: readonly string[] = [
  ...['bowl.fed', 'bowl.night', 'bowl.morning', 'home.stage-1', 'brow.seen', 'torch.seen'],
  ...['camp.count-yard.beaten', 'yard.open', 'walk.span-1', 'walk.span-2', 'cleft.crossed'],
  ...['small-door.open', 'lamp.found', 'home.roof', 'home.stage-2', 'vault.open', 'vault.read'],
  'key.found',
];

function homeDark(): PlacedDark {
  // The nights after the first evening; `duskRun` hands its own number.
  const dark = darkAreasOf(STORY_3).find(
    (d) => d.area === 'home-night' && d.count === HOME_MURKLINGS,
  );
  if (!dark) throw new Error('no dark area at home');
  return dark;
}

/** The lowest free cell of a column over a solid one, from below the shore up: also under a roof. */
function lowFloor(world: World, dx: number, dz: number): number {
  let y = BY - 5;
  while (
    world.getBlock(BX + dx, y, BZ + dz) !== Block.AIR ||
    world.getBlock(BX + dx, y - 1, BZ + dz) === Block.AIR
  )
    y++;
  return y;
}

/** Lowfire with the finished house in a world of the story. */
export function lowfireSite(story: Story = STORY_3): HomeSite {
  const world = landWorld(undefined, story);
  const [box] = homeDark().ground;
  const [x0, z0, x1, z1] = [box.from[0], box.from[2], box.to[0], box.to[2]].map((v) =>
    Math.floor(v / CHUNK_SIZE),
  );
  for (let cz = z0 - 2; cz <= z1 + 2; cz++)
    for (let cx = x0 - 2; cx <= x1 + 2; cx++) world.generate(cx, cz);
  for (let cz = z0 - 1; cz <= z1 + 1; cz++)
    for (let cx = x0 - 1; cx <= x1 + 1; cx++) world.light(cx, cz);
  for (const { x, y, z, id } of houseCells()) world.setBlock(x, y, z, id);
  world.setBlock(BX, BY, BZ, Block.CAMPFIRE);
  return { world, view: creatureWorldOf(world) };
}

export const LOWFIRE_GROUND: HomeGround = {
  story: STORY_3,
  flags: [...EVENING_FLAGS, 'home.haunted'],
  bowl: [BX, BY, BZ],
  log: [BX, BY, BZ],
  dark: homeDark(),
  ring: [
    [8, 0],
    [6, 6],
    [0, 8],
    [-6, 6],
    [-8, 0],
    [-6, -6],
    [0, -8],
    [6, -6],
  ],
  site: () => lowfireSite(),
  floor: lowFloor,
  /** From the house's front corners round the bowl; the house's broken corner is mended. */
  wall(world) {
    const front = FLOOR.to[2] + 1;
    const [left, right] = [FLOOR.from[0] - 1 - BX, FLOOR.to[0] + 1 - BX];
    const at: [number, number][] = [];
    for (let dz = front - BZ; dz <= WALL; dz++)
      for (let dx = -WALL; dx <= WALL; dx++)
        if (
          Math.abs(dx) === WALL ||
          dz === WALL ||
          (dz === front - BZ && (dx < left || dx > right))
        )
          at.push([dx, dz]);
    const tops = at.map(([dx, dz]) => lowFloor(world, dx, dz));
    at.forEach(([dx, dz], i) => {
      for (let up = 0; up < 4; up++) world.setBlock(BX + dx, tops[i] + up, BZ + dz, Block.STONE);
    });
    for (let y = FLOOR.from[1]; y <= FLOOR.to[1] + 2; y++) {
      for (const z of [front, front - 1])
        if (world.getBlock(BX + right, y, z) === Block.AIR)
          world.setBlock(BX + right, y, z, Block.STONE);
      if (world.getBlock(BX + right - 1, y, front) === Block.AIR)
        world.setBlock(BX + right - 1, y, front, Block.STONE);
    }
  },
  gate(world) {
    // The wall's lowest two cells: its column's ground is the first stone of the wall.
    let y = BY + 6;
    while (world.getBlock(BX + WALL, y, BZ) !== Block.STONE) y--;
    return [y - 3, y - 2].map((c): Cell => [BX + WALL, c, BZ]);
  },
};
