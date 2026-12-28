// The test lab's scenarios in card order (Lab 1a). Adding one needs no UI code.
import type { ItemStack } from '../actions/playerRecord';
import { STACK_SIZE } from '../game/config';
import { Item } from '../items/items';
import { SpeciesId } from '../creatures/species';
import { Block } from '../world/blocks';
import type { BlockPlacement, Scenario } from './types';
import { settableFlags, storyById } from '../story/story';
import { HALF2 } from '../story/story3/half2/values';

/** Seed 1337: the seed of the specs; its places are known. */
const SEED = 1337;
/** The arena's cleared air reaches this far above its floor (trees of "Few" included). */
const ARENA_AIR = 12;
/** Story 1b: the flags of `story-1`'s first chapter (its points C and D start after it). */
const STORY1_CHAPTER_ONE = [
  'board.read',
  'stone.shore',
  'stone.wood',
  'stone.ridge',
  'stones.read',
  'barrow.open',
  'barrow.entered',
  'blade.taken',
] as const;

/** Story 1b: what the player holds after the first chapter of `story-1`. */
const STORY1_GEAR = [
  { item: Item.IRON_SWORD, count: 1 },
  { item: Item.COOKED_MEAT, count: 6 },
  { item: Item.SALVE_MOSS, count: 2 },
  { item: Block.TORCH, count: 4 },
];

/** Story 2b: the flags of `story-2`'s first chapter (its points B and C start after it). */
const STORY2_CHAPTER_ONE = ['ledger.read', 'hold.bench'] as const;

/** Story 2c: the flags of the chapters before points D, E and F. */
const STORY2_CHAPTER_THREE = [
  ...STORY2_CHAPTER_ONE,
  'meadow.found',
  'meadow.stair',
  'meadow.lit',
  'hold.hearth',
  'adit.found',
] as const;
const STORY2_CHAPTER_FOUR = [
  ...STORY2_CHAPTER_THREE,
  'cleft.bridged',
  'ridge.cleared',
  'ridge.lit',
  'hold.wall',
] as const;
const STORY2_CHAPTER_FIVE = [...STORY2_CHAPTER_FOUR, 'hold.windows', 'grove.cleared'] as const;

/** Trial 1e: the foot of the stair to the Undercroft, by day and by night. */
const UNDERCROFT = {
  story: 'story-3-trial',
  anchor: { marker: 'works.stair-foot' },
  look: { x: 0, y: 1, z: 6 },
  flags: ['camp.count-yard.beaten', 'yard.open', 'walk.span-1', 'walk.span-2'],
  inventory: [
    { item: Item.STONE_SWORD, count: 1 },
    { item: Block.TORCH, count: 3 },
    { item: Item.COOKED_MEAT, count: 3 },
    { item: Item.HEARTWOOD, count: 1 },
  ],
} as const;

/** Story 3 H9: the flags of a player who stood in the bunkhouse and lit the small door's lamp. */
const BEHIND_THE_CLEFT = [
  ...['bowl.fed', 'bowl.morning', 'home.stage-1', 'brow.seen', 'torch.seen'],
  ...['camp.count-yard.beaten', 'yard.open', 'walk.span-1', 'walk.span-2', 'cleft.crossed'],
  'small-door.open',
];

/** Story 3 H9: the old house from `shore.floor`: furnace, chest, lamp and 26 roof cells of 27. */
const KEEPERS_HOUSE: readonly BlockPlacement[] = [
  { at: { x: 5, y: 3, z: 0 }, block: Block.PLANKS },
  { from: { x: 3, y: 3, z: 1 }, to: { x: 5, y: 3, z: 1 }, block: Block.PLANKS },
  { from: { x: 2, y: 3, z: 2 }, to: { x: 5, y: 3, z: 2 }, block: Block.PLANKS },
  { from: { x: 0, y: 3, z: 3 }, to: { x: 5, y: 3, z: 3 }, block: Block.PLANKS },
  { from: { x: 0, y: 3, z: 4 }, to: { x: 1, y: 3, z: 4 }, block: Block.PLANKS },
  { at: { x: 0, y: 0, z: 0 }, block: Block.FURNACE },
  { at: { x: 1, y: 0, z: 0 }, block: Block.CHEST },
  { at: { x: 5, y: 0, z: 0 }, block: Block.KEEPERS_LAMP_LIT },
];

/** Story 3 H11: seven torches of the ring round the bowl, from `shore.floor`; the one before the bowl is missing. */
const RING_WITH_A_GAP = [
  [11, 1, 9],
  [9, 0, 15],
  [-3, -2, 15],
  [-5, -2, 9],
  [-3, 0, 3],
  [3, 0, 1],
  [9, 1, 3],
] as const;
const LAST_OF_THE_RING = [3, -2, 17] as const;

/** Story 3 H10: … and of one whose house is finished: the inner door is open. */
const BEHIND_THE_INNER_DOOR = [...BEHIND_THE_CLEFT, 'lamp.found', 'home.stage-2'];

/** Story 3, second half, B1: … and of one who has slept the night at home after the key. */
export const AFTER_THE_FIRST_HALF = [
  ...BEHIND_THE_INNER_DOOR,
  ...['vault.open', 'vault.read', 'key.found', 'home.haunted', 'home.slept'],
];

/** Story 3, second half, B2: what a careful player carries to the iron. */
const FOR_THE_IRON = [
  { item: Item.STONE_SWORD, count: 1 },
  { item: Block.TORCH, count: 24 },
  { item: Item.STONE_PICKAXE, count: 1 },
  { item: Item.COOKED_MEAT, count: 6 },
  { item: Block.STONE, count: 24 },
  { item: Block.WORKBENCH, count: 1 },
  { item: Block.FURNACE, count: 1 },
  { item: Item.HEARTWOOD, count: 3 },
  { item: Item.COAL, count: 4 },
  { item: Item.TOR_KEY, count: 1 },
] as const;

/** Story 3, second half, B4: the stores are laid, the road is open, the bag is full. */
const AT_THE_TOR = [
  ...AFTER_THE_FIRST_HALF,
  ...['iron.seen', 'fire.near-used', 'road.gate', 'road.delve', 'home.stage-4'],
];
const FOR_THE_TOR: readonly ItemStack[] = [
  { item: Item.IRON_SWORD, count: 1 },
  { item: Block.TORCH, count: 16 },
  { item: Item.COOKED_MEAT, count: 6 },
  { item: Block.CAMPFIRE, count: 1 },
  { item: Item.HEARTWOOD, count: 2 },
  { item: Item.TOR_KEY, count: 1 },
];

/** Behind the open gate, the bowl in the fire room used. */
const UNDER_THE_TOR = [...AT_THE_TOR, 'camp.gate-court.beaten', 'tor-gate.open', 'road.tor'];
const IN_THE_BAR_ROOM = [
  ...UNDER_THE_TOR,
  ...['hall.side-stair', 'hall.crossed', 'dusk.passed', 'bar.seen'],
];
const FOR_THE_HALL = FOR_THE_TOR.filter((s) => s.item !== Item.TOR_KEY);

/** Seed 99: its Flat spawn lies within 3 of the ground for 20 blocks around (Balance 1a). */
const ARENA_SEED = 99;

export const SCENARIOS: readonly Scenario[] = [
  {
    id: 'hunting',
    name: 'Hunting',
    line: 'Hunt the animals ahead, then cook and eat the meat',
    seed: SEED,
    gen: 4,
    anchor: 'spawn',
    onSurface: true,
    look: { x: 10, y: 0, z: 0 },
    blocks: [
      { at: { x: 0, y: 0, z: 2 }, block: Block.WORKBENCH },
      { at: { x: 1, y: 0, z: 2 }, block: Block.FURNACE },
    ],
    book: { openChapter: 6 },
    inventory: [
      { item: Item.ANTLER_SPEAR, count: 1 },
      { item: Item.RAW_MEAT, count: 4 },
      { item: Item.COAL, count: 8 },
      { item: Item.STONE_PICKAXE, count: 1 },
    ],
    health: 12,
    camps: [
      { species: SpeciesId.TUFTHOP, at: { x: 10, y: 0, z: 0 }, count: 4 },
      { species: SpeciesId.BRAMBLEBUCK, at: { x: 16, y: 0, z: 0 }, count: 2 },
    ],
  },
  {
    id: 'snarlstumps',
    name: 'Snarlstumps',
    line: 'Dodge the wind-up, strike back in the rest',
    seed: SEED,
    gen: 4,
    anchor: 'spawn',
    onSurface: true,
    look: { x: 11, y: 0, z: -11 },
    book: { openChapter: 7 },
    inventory: [
      { item: Item.ANTLER_SPEAR, count: 1 },
      { item: Item.STONE_PICKAXE, count: 1 },
      { item: Item.COOKED_MEAT, count: 8 },
    ],
    health: 20,
    camps: [
      { species: SpeciesId.SNARLSTUMP, at: { x: 11, y: 0, z: -11 }, count: 2, tier: 1 },
      { species: SpeciesId.SNARLSTUMP, at: { x: -11, y: 0, z: 11 }, count: 2, tier: 2 },
    ],
  },
  {
    id: 'fall',
    name: 'Fall damage',
    line: 'Step off the pillar: a 12-block drop costs 8',
    seed: SEED,
    gen: 4,
    anchor: 'spawn',
    stand: { x: 0, y: 12, z: 0 },
    look: { x: 4, y: 12, z: 0 },
    blocks: [{ from: { x: 0, y: 0, z: 0 }, to: { x: 0, y: 11, z: 0 }, block: Block.STONE }],
    inventory: [{ item: Block.DIRT, count: 16 }],
  },
  {
    id: 'drown',
    name: 'Drowning',
    line: 'Stay under water until your breath runs out',
    seed: SEED,
    gen: 4,
    anchor: 'spawn',
    stand: { x: 0, y: -3, z: 0 },
    blocks: [
      // A stone basin first, so the water is enclosed on every side but the top.
      { from: { x: -2, y: -4, z: -2 }, to: { x: 2, y: -1, z: 2 }, block: Block.STONE },
      { from: { x: -1, y: -3, z: -1 }, to: { x: 1, y: -1, z: 1 }, block: Block.WATER },
    ],
  },
  {
    id: 'loot',
    name: 'Loot chest',
    line: 'Open the chest in the spawn shaft and take the loot',
    seed: SEED,
    gen: 4,
    anchor: 'lootChest',
    look: 'chest',
    book: { openChapter: 3 },
    inventory: [
      { item: Block.TORCH, count: 16 },
      { item: Item.STONE_PICKAXE, count: 1 },
    ],
  },
  {
    id: 'caves',
    name: 'Caves and radar',
    line: 'Follow the radar into the cave with your torches',
    seed: SEED,
    gen: 4,
    anchor: 'caveMouth',
    // The mouth cell lies above the carved floor: stand on the ground there, facing in.
    onSurface: true,
    look: { x: 4, y: -3, z: 1 },
    book: { openChapter: 4 },
    inventory: [
      { item: Block.TORCH, count: 32 },
      { item: Item.STONE_PICKAXE, count: 1 },
      { item: Item.COAL, count: 8 },
    ],
    time: 0.46,
  },
  {
    id: 'cragkeeper',
    name: 'Cragkeeper',
    line: 'Side-step the lunge, strike while it is dazed',
    seed: SEED,
    gen: 4,
    // The stair step 6 above the floor of the guarded chamber nearest the spawn (tier 1,
    // 257 from it), out of the guard's reach; facing two steps down the stair.
    anchor: 'guardedChamber',
    look: { x: -2, y: -2, z: 0 },
    book: { openChapter: 8 },
    inventory: [
      { item: Item.IRON_SWORD, count: 1 },
      { item: Item.STONE_SWORD, count: 1 },
      { item: Item.SALVE_MOSS, count: 4 },
      { item: Item.COOKED_MEAT, count: 8 },
    ],
  },
  {
    id: 'arena',
    name: 'Arena',
    line: 'Fight with each weapon, read the last fight in the dev tools',
    seed: ARENA_SEED,
    gen: 4,
    options: { terrain: 'flat', trees: 'few' },
    anchor: 'spawn',
    look: { x: 12, y: 1, z: 0 },
    blocks: [
      // A 40 × 40 stone floor under the start, the air above it cleared (Balance 1a, 6.10).
      { from: { x: -20, y: -1, z: -20 }, to: { x: 19, y: -1, z: 19 }, block: Block.STONE },
      { from: { x: -20, y: 0, z: -20 }, to: { x: 19, y: ARENA_AIR, z: 19 }, block: Block.AIR },
      // East: a walled 7 × 7 × 3 room with a log column in its middle (a guard chamber's
      // shape) and a doorway facing the start: stand by the column, press "Cragkeeper camp".
      { from: { x: 8, y: 0, z: -4 }, to: { x: 16, y: 3, z: 4 }, block: Block.STONE },
      { from: { x: 9, y: 0, z: -3 }, to: { x: 15, y: 2, z: 3 }, block: Block.AIR },
      { from: { x: 12, y: 0, z: 0 }, to: { x: 12, y: 2, z: 0 }, block: Block.LOG },
      { from: { x: 8, y: 0, z: 0 }, to: { x: 8, y: 1, z: 0 }, block: Block.AIR },
    ],
    book: { openChapter: 8 },
    inventory: [
      { item: Item.STONE_SWORD, count: 1 },
      { item: Item.IRON_SWORD, count: 1 },
      { item: Item.ANTLER_SPEAR, count: 1 },
      { item: Item.STONE_PICKAXE, count: 1 },
      { item: Item.COOKED_MEAT, count: 8 },
      { item: Item.SALVE_MOSS, count: 8 },
    ],
    health: 20,
  },
  {
    // Polish 3: the combat readout (target frame, floating numbers, the hearts' number):
    // the arena's floor without its room, a Snarlstump 13 ahead (beyond its aggro radius,
    // within the frame's range; `combatReadout.spec.ts` measures it), Tufthops 12 behind,
    // health 13.
    id: 'readout',
    name: 'Combat readout',
    line: 'Look at the Snarlstump, hit it, eat, read the numbers',
    seed: ARENA_SEED,
    gen: 4,
    options: { terrain: 'flat', trees: 'few' },
    anchor: 'spawn',
    look: { x: 13, y: 1, z: 0 },
    blocks: [
      { from: { x: -20, y: -1, z: -20 }, to: { x: 19, y: -1, z: 19 }, block: Block.STONE },
      { from: { x: -20, y: 0, z: -20 }, to: { x: 19, y: ARENA_AIR, z: 19 }, block: Block.AIR },
    ],
    book: { openChapter: 8 },
    inventory: [
      { item: Item.STONE_SWORD, count: 1 },
      { item: Item.IRON_SWORD, count: 1 },
      { item: Item.COOKED_MEAT, count: 8 },
      { item: Item.SALVE_MOSS, count: 4 },
    ],
    health: 13,
    camps: [
      // The camp's centre 9 ahead: its one creature's hashed spawn cell lies 4 further on.
      { species: SpeciesId.SNARLSTUMP, at: { x: 9, y: 0, z: 0 }, count: 1, tier: 1 },
      { species: SpeciesId.TUFTHOP, at: { x: -12, y: 0, z: 0 }, count: 3 },
    ],
  },
  {
    id: 'map',
    name: 'Map and radar',
    line: 'Zoom out, switch layers on and off',
    seed: SEED,
    gen: 4,
    // 147 north of the spawn: coal and iron within 48, a shaft, a cave and a chest within
    // 96, a Snarlstump camp, the ring-1 border and the spawn within 192 (`mapAnchor.ts`).
    anchor: 'mapView',
    onSurface: true,
    // Chapter 7 is open, so task 27 "Defeat 3 Snarlstumps" is tracked (plan: chapter 8).
    book: { openChapter: 7 },
    inventory: [
      { item: Item.IRON_PICKAXE, count: 1 },
      { item: Item.IRON_SWORD, count: 1 },
    ],
  },
  {
    id: 'flags',
    name: 'Story flags',
    line: 'Walk into the marked area and watch the task',
    // Kit 1a: a world of the test story `kit-flags`; area A (x 6–9, z −2–2) lies 6 east of
    // the start, its corners marked with torches on the ground (heights from `ScenarioBlocks`).
    story: 'kit-flags',
    anchor: 'spawn',
    look: { x: 7, y: 0, z: 0 },
    blocks: [
      { at: { x: 6, y: 1, z: -2 }, block: Block.TORCH },
      { at: { x: 9, y: 1, z: -2 }, block: Block.TORCH },
      { at: { x: 6, y: 1, z: 2 }, block: Block.TORCH },
      { at: { x: 9, y: 2, z: 2 }, block: Block.TORCH },
    ],
  },
  {
    id: 'zones',
    name: 'Protected yard',
    line: 'Walk in through the gate, then try to break a wall',
    // Kit 1b: `kit-zones`' walled yard, protected with the margin; outside its west gate.
    story: 'kit-zones',
    anchor: { marker: 'yard.gate' },
    stand: { x: -3, y: 0, z: 0 },
    onSurface: true,
    look: { x: 0, y: 0, z: 0 },
  },
  {
    id: 'templates',
    name: 'Story templates',
    line: 'Every test template in all 8 orientations, side by side',
    // Kit 1b: `kit-templates`; west of the hillside yard, facing the gallery's rows.
    story: 'kit-templates',
    anchor: { marker: 'hill.gate' },
    stand: { x: -14, y: 0, z: 2 },
    onSurface: true,
    look: { x: -30, y: -4, z: 24 },
  },
  {
    id: 'story-camps',
    name: 'Story camps',
    line: 'Enter the yard and watch the Tufthops leave',
    // Kit 1b: `kit-zones`' meadow camp (12 west, 10 south of the start) leaves once
    // `yard.entered` is set; the pasture camp stays.
    story: 'kit-zones',
    anchor: 'spawn',
    look: { x: -12, y: 0, z: 10 },
  },
  {
    id: 'signs',
    name: 'Signs',
    line: 'Read sign B, then sign A, then sign B again',
    // Kit 1c: `kit-signs`' row of three signs; 3 south of the middle board, facing it, so
    // that every sign is within reach.
    story: 'kit-signs',
    anchor: { marker: 'signs.blank' },
    stand: { x: 0, y: 0, z: 3 },
    onSurface: true,
    look: { x: 0, y: 0, z: 0 },
  },
  {
    id: 'kit-all',
    name: 'All story tools',
    line: 'Meadow, the old sign, the gate opens, into the yard',
    // Kit 1c: the combined test story at its start, facing the yard (the sign post lies
    // northwest, the meadow south).
    story: 'kit-all',
    anchor: 'spawn',
    look: { x: 12, y: 2, z: 0 },
  },
  {
    id: 'socket',
    name: 'Story socket',
    line: 'Take the glowing stone from the chest, place it on the pedestal',
    // Story 1a: `kit-extras`' altar; on its floor between the chest (4 west) and the socket.
    story: 'kit-extras',
    anchor: { marker: 'altar.socket' },
    stand: { x: -2, y: -1, z: -1 },
    look: { x: 0, y: 0, z: 0 },
  },
  {
    id: 'story-chest',
    name: 'Story chest',
    line: 'Open the chest: a stone, a sword and meat, in that order',
    // Story 1a: north-east of `kit-extras`' chest on the altar's floor (not straight north:
    // a look due south has two yaws, ±π).
    story: 'kit-extras',
    anchor: { marker: 'altar.chest' },
    stand: { x: 1, y: 0, z: -1 },
    look: { x: 0, y: 0, z: 0 },
  },
  {
    id: 'story-fight',
    name: 'Story fight',
    line: 'Two Snarlstumps of tier 1 ahead: defeat one',
    // Story 1a: `kit-extras` after the socket was filled (scenario flags): the den is there.
    // 12 west of its centre (30, −16), sword and meat in hand.
    story: 'kit-extras',
    anchor: 'spawn',
    stand: { x: 18, y: 0, z: -16 },
    onSurface: true,
    look: { x: 30, y: 1, z: -16 },
    inventory: [
      { item: Item.STONE_SWORD, count: 1 },
      { item: Item.COOKED_MEAT, count: 4 },
    ],
    flags: ['sword.taken', 'socket.lit'],
  },
  // Story 1b: points of the first chapter (`story-1`); names and lines stay spoiler-free.
  {
    id: 'story1-a',
    name: 'Story 1 · point A',
    line: 'The first chapter from its start',
    story: 'story-1',
    anchor: 'spawn',
    look: { x: 0, y: 1, z: -4 },
  },
  {
    id: 'story1-b',
    name: 'Story 1 · point B',
    line: 'A later point of the first chapter',
    story: 'story-1',
    anchor: { marker: 'barrow.door' },
    look: { x: 1, y: 1, z: 0 },
    flags: ['board.read', 'stone.shore', 'stone.wood', 'stone.ridge'],
  },
  {
    id: 'story1-c',
    name: 'Story 1 · point C',
    line: 'A later point of the first chapter',
    story: 'story-1',
    anchor: { marker: 'beacon.foot' },
    stand: { x: -2, y: 0, z: -4 },
    look: { x: 0, y: 0, z: 0 },
    inventory: STORY1_GEAR,
    flags: [...STORY1_CHAPTER_ONE],
  },
  {
    id: 'story1-d',
    name: 'Story 1 · point D',
    line: 'A later point of the first chapter',
    story: 'story-1',
    anchor: { marker: 'beacon.cup' },
    stand: { x: 0, y: 0, z: -1 },
    look: { x: 0, y: -1, z: 0 },
    inventory: [{ item: Block.TORCH, count: 4 }],
    flags: [...STORY1_CHAPTER_ONE, 'hill.cleared'],
  },
  // Story 2b: points of the second story (`story-2`, unlisted); names and lines spoiler-free.
  {
    id: 'story2-a',
    name: 'Story 2 · point A',
    line: 'Starts the second story at its first point',
    story: 'story-2',
    anchor: { marker: 'hold.start' },
    look: { x: 0, y: 1, z: 2 },
    book: { openChapter: 1000 },
  },
  {
    id: 'story2-b',
    name: 'Story 2 · point B',
    line: 'Starts the second story at its second point',
    story: 'story-2',
    anchor: { marker: 'meadow.ring' },
    look: { x: 4, y: 6, z: 4 },
    book: { openChapter: 1001 },
    inventory: [
      { item: Item.STONE_PICKAXE, count: 1 },
      { item: Item.WOODEN_AXE, count: 1 },
      { item: Block.STONE, count: 16 },
      { item: Block.LOG, count: 8 },
    ],
    flags: [...STORY2_CHAPTER_ONE],
  },
  {
    id: 'story2-c',
    name: 'Story 2 · point C',
    line: 'Starts the second story at its third point',
    story: 'story-2',
    anchor: { marker: 'adit.mouth' },
    look: { x: 0, y: -1, z: -6 },
    book: { openChapter: 1002 },
    inventory: [
      { item: Item.STONE_PICKAXE, count: 1 },
      { item: Item.STONE_SWORD, count: 1 },
      { item: Block.TORCH, count: 16 },
      { item: Item.COOKED_MEAT, count: 6 },
    ],
    flags: [...STORY2_CHAPTER_ONE, 'meadow.found', 'meadow.stair', 'meadow.lit'],
  },
  {
    id: 'story2-d',
    name: 'Story 2 · point D',
    line: 'Starts the second story at its fourth point',
    story: 'story-2',
    anchor: { marker: 'cleft.post' },
    stand: { x: 0, y: -1, z: -1 },
    look: { x: 0, y: 0, z: 0 },
    book: { openChapter: 1003 },
    inventory: [
      { item: Item.IRON_PICKAXE, count: 1 },
      { item: Item.STONE_SWORD, count: 1 },
      { item: Block.PLANKS, count: 16 },
      { item: Block.TORCH, count: 8 },
      { item: Item.COOKED_MEAT, count: 6 },
    ],
    flags: [...STORY2_CHAPTER_THREE],
  },
  {
    id: 'story2-e',
    name: 'Story 2 · point E',
    line: 'Starts the second story at its fifth point',
    story: 'story-2',
    anchor: { marker: 'grove.stone' },
    stand: { x: 0, y: 0, z: 1 },
    look: { x: 0, y: 1, z: 0 },
    book: { openChapter: 1004 },
    inventory: [
      { item: Item.IRON_PICKAXE, count: 1 },
      { item: Item.STONE_SWORD, count: 1 },
      { item: Item.ANTLER_SPEAR, count: 1 },
      { item: Item.COOKED_MEAT, count: 8 },
      { item: Item.SALVE_MOSS, count: 2 },
    ],
    flags: [...STORY2_CHAPTER_FOUR],
  },
  {
    id: 'story2-f',
    name: 'Story 2 · point F',
    line: 'Starts the second story at its sixth point',
    story: 'story-2',
    anchor: { marker: 'far.stone' },
    stand: { x: 0, y: 0, z: 1 },
    look: { x: 0, y: 1, z: 0 },
    book: { openChapter: 1005 },
    inventory: [
      { item: Item.IRON_PICKAXE, count: 1 },
      { item: Item.IRON_SWORD, count: 1 },
      { item: Block.EMBERGLASS, count: 4 },
      { item: Item.COOKED_MEAT, count: 8 },
      { item: Item.SALVE_MOSS, count: 2 },
    ],
    flags: [...STORY2_CHAPTER_FIVE],
  },
  {
    // Guide 1c: the hold's window holes with glass in the bar, from outside the north wall.
    id: 'story2-windows',
    name: 'Story 2 · windows',
    line: 'Place glass into the hold windows, from outside or inside',
    story: 'story-2',
    anchor: { marker: 'hold.win-1' },
    stand: { x: 0, y: 0, z: -2 },
    onSurface: true,
    look: { x: 0, y: 0, z: 0 },
    book: { openChapter: 1004 },
    inventory: [
      { item: Block.GLASS, count: 16 },
      { item: Item.IRON_PICKAXE, count: 1 },
    ],
    flags: [...STORY2_CHAPTER_FOUR],
  },
  {
    // Guide 1c: only the walk home is left; the book's ending opens when the yard is entered.
    id: 'story2-end',
    name: 'Story 2 · the end',
    line: 'Walk into the hold to finish the story and read its ending',
    story: 'story-2',
    anchor: { marker: 'hold.start' },
    stand: { x: 0, y: 0, z: -14 },
    onSurface: true,
    look: { x: 0, y: 0, z: 1 },
    book: { openChapter: 1005, leaveLast: true },
    flags: [...STORY2_CHAPTER_FIVE, 'hold.crown', 'far.cleared', 'far.lit'],
  },
  {
    // Story 2a (plan 6.5): Emberglass at midnight on the arena's floor: a lit wall of it
    // ahead, a furnace beside the start and what recipe 28 takes; chapter 8 is level 7.
    id: 'emberglass',
    name: 'Emberglass',
    line: 'Look at the glowing wall at night, smelt four more at the furnace',
    seed: ARENA_SEED,
    gen: 4,
    options: { terrain: 'flat', trees: 'few' },
    anchor: 'spawn',
    look: { x: 8, y: 1, z: 0 },
    blocks: [
      { from: { x: -12, y: -1, z: -12 }, to: { x: 11, y: -1, z: 11 }, block: Block.STONE },
      { from: { x: -12, y: 0, z: -12 }, to: { x: 11, y: ARENA_AIR, z: 11 }, block: Block.AIR },
      { from: { x: 8, y: 0, z: -2 }, to: { x: 8, y: 2, z: 2 }, block: Block.EMBERGLASS },
      { from: { x: 2, y: 0, z: -2 }, to: { x: 2, y: 0, z: -2 }, block: Block.FURNACE },
    ],
    book: { openChapter: 8 },
    inventory: [
      { item: Block.GLASS, count: 4 },
      { item: Item.IRON_INGOT, count: 1 },
      { item: Item.COAL, count: 2 },
    ],
    time: 0.75,
  },
  {
    // Polish 4a: the held light at midnight on open ground in front of a cave mouth: a torch in
    // slot 1 (selected), stone in slot 2. Switch with 2 and 1 and watch the ground light up.
    id: 'held-torch',
    name: 'Held torch',
    line: 'At night, switch between the torch (1) and stone (2) in hand',
    seed: SEED,
    gen: 4,
    anchor: 'caveMouth',
    onSurface: true,
    look: { x: 4, y: -3, z: 1 },
    book: { openChapter: 4 },
    inventory: [
      { item: Block.TORCH, count: 16 },
      { item: Block.STONE, count: 64 },
    ],
    time: 0.75,
  },
  {
    // Polish 4b: a craft before its chapter opens. Chapter one is open; make the wooden pickaxe at
    // the bench now, then finish chapter one: the pickaxe task of the next chapter is done at once.
    id: 'craft-ahead',
    name: 'Craft ahead',
    line: 'Make a wooden pickaxe now, then finish chapter one',
    seed: SEED,
    gen: 4,
    anchor: 'spawn',
    onSurface: true,
    look: { x: 0, y: 0, z: 2 },
    blocks: [{ at: { x: 0, y: 0, z: 2 }, block: Block.WORKBENCH }],
    book: { openChapter: 1 },
    inventory: [
      { item: Block.LOG, count: 64 },
      { item: Block.PLANKS, count: 64 },
      { item: Item.STICK, count: 8 },
      { item: Block.WORKBENCH, count: 1 },
    ],
  },
  {
    // Camp 1a (plan 4.4): a generated tree three blocks ahead with a second canopy touching it
    // behind, and a hedge of placed leaves beside the first trunk (found by `scripts/campSites.ts`:
    // seed 1337, generator 4, Balanced, Many). Fell the near tree: its leaves go, the hedge stays
    // (placed leaves are edits) and so do the leaves the other tree still holds.
    id: 'leaf-decay',
    name: 'Leaf decay',
    line: 'Fell the tree ahead; its leaves go, the hedge and the next tree stay',
    seed: SEED,
    gen: 4,
    options: { terrain: 'balanced', trees: 'many' },
    anchor: 'spawn',
    onSurface: true,
    stand: { x: 0, y: 0, z: 5 },
    look: { x: -3, y: 1, z: 5 },
    blocks: [{ from: { x: -5, y: 0, z: 4 }, to: { x: -5, y: 1, z: 6 }, block: Block.LEAVES }],
    book: { openChapter: 2 },
    inventory: [{ item: Item.STONE_AXE, count: 1 }],
  },
  {
    // Camp 1a (plan 4.4): a campfire at night on the arena's floor: the ingredients and four
    // finished campfires in the bar, the book past task 11 (the recipe is open).
    id: 'campfire',
    name: 'Campfire',
    line: 'Craft a campfire, set it down and watch it light the night',
    seed: ARENA_SEED,
    gen: 4,
    options: { terrain: 'flat', trees: 'few' },
    anchor: 'spawn',
    look: { x: 3, y: -1, z: 0 },
    blocks: [
      { from: { x: -12, y: -1, z: -12 }, to: { x: 11, y: -1, z: 11 }, block: Block.STONE },
      { from: { x: -12, y: 0, z: -12 }, to: { x: 11, y: ARENA_AIR, z: 11 }, block: Block.AIR },
    ],
    book: { openChapter: 4 },
    inventory: [
      { item: Block.LOG, count: 3 },
      { item: Block.STONE, count: 3 },
      { item: Item.COAL, count: 1 },
      { item: Block.CAMPFIRE, count: 4 },
    ],
    // Deep night (the plan said 0.55, dusk, where the sky still outshines the fire's light).
    time: 0.7,
  },
  {
    // Camp 1b (plan 5.7): a campfire two blocks ahead at night; use it to rest until morning.
    id: 'campfire-rest',
    name: 'Rest at a campfire',
    line: 'Use the campfire at night and rest until morning',
    seed: ARENA_SEED,
    gen: 4,
    options: { terrain: 'flat', trees: 'few' },
    anchor: 'spawn',
    look: { x: 2, y: 0, z: 0 },
    blocks: [
      { from: { x: -12, y: -1, z: -12 }, to: { x: 11, y: -1, z: 11 }, block: Block.STONE },
      { from: { x: -12, y: 0, z: -12 }, to: { x: 11, y: ARENA_AIR, z: 11 }, block: Block.AIR },
      { at: { x: 2, y: 0, z: 0 }, block: Block.CAMPFIRE },
    ],
    book: { openChapter: 4 },
    inventory: [{ item: Block.CAMPFIRE, count: 2 }],
    time: 0.6,
  },
  {
    // Camp 1b (plan 5.7): wake at the campfire after a death. The campfire stands 12 blocks
    // east and is the bound respawn point; health 2 beside a 7-block pit (the fall takes 3).
    id: 'campfire-respawn',
    name: 'Wake at your campfire',
    line: 'Step into the pit, die, and wake beside your campfire',
    seed: ARENA_SEED,
    gen: 4,
    options: { terrain: 'flat', trees: 'few' },
    anchor: 'spawn',
    look: { x: 3, y: -1, z: 0 },
    blocks: [
      { from: { x: -12, y: -1, z: -12 }, to: { x: 19, y: -1, z: 11 }, block: Block.STONE },
      { from: { x: -12, y: 0, z: -12 }, to: { x: 19, y: ARENA_AIR, z: 11 }, block: Block.AIR },
      { from: { x: 2, y: -8, z: -1 }, to: { x: 4, y: -2, z: 1 }, block: Block.AIR },
      { from: { x: 2, y: -9, z: -1 }, to: { x: 4, y: -9, z: 1 }, block: Block.STONE },
      { from: { x: 2, y: -1, z: -1 }, to: { x: 4, y: -1, z: 1 }, block: Block.AIR },
      { at: { x: 12, y: 0, z: 0 }, block: Block.CAMPFIRE },
    ],
    respawn: { x: 12, y: 0, z: 0 },
    book: { openChapter: 4 },
    health: 2,
    time: 0.25,
  },
  {
    id: 'story-midbook',
    name: 'Story mid-book',
    line: 'Chapter two of the progress story: level 2, sword in hand',
    // Story 2a (plan 6.4): `kit-progress` with its first chapter done (its XP, level 2, its
    // flags) and the supplies of that point; at the start, facing the pad.
    story: 'kit-progress',
    anchor: 'spawn',
    look: { x: 6, y: 1, z: 5 },
    book: { openChapter: 1001 },
    inventory: [
      { item: Item.IRON_SWORD, count: 1 },
      { item: Item.SALVE_MOSS, count: 8 },
      { item: Item.COOKED_MEAT, count: 8 },
      { item: Block.PLANKS, count: 16 },
    ],
    flags: ['wall.built', 'supply.taken'],
  },
  {
    id: 'guide-quest',
    name: 'Guidance: quest book',
    line: 'One plank ends chapter one: see the panel, the quest book, hints',
    // Guide 1a (plan 6.8): `kit-guide` in its first chapter, the meadow done and five of the
    // wall's six cells filled; standing on the pad with the last plank, facing the last cell.
    story: 'kit-guide',
    anchor: { marker: 'pad.w1' },
    stand: { x: 5, y: 0, z: -1 },
    look: { x: 5, y: 0, z: 0 },
    book: { openChapter: 1000 },
    blocks: [{ from: { x: 0, y: 0, z: 0 }, to: { x: 4, y: 0, z: 0 }, block: Block.PLANKS }],
    inventory: [{ item: Block.PLANKS, count: 1 }],
    flags: ['meadow.entered'],
  },
  {
    id: 'guide-sites',
    name: 'Guidance: map and sites',
    line: 'Ghost blocks, the build count, a hunt target and the direction',
    // Guide 1b (plan 7.8): `kit-sites` in its first chapter: the wall's six cells empty and
    // ghosted, six planks in the bar, the hunt of a small animal open beside the build.
    story: 'kit-sites',
    anchor: { marker: 'pad.w1' },
    stand: { x: 2, y: 0, z: -3 },
    look: { x: 2, y: 0, z: 0 },
    book: { openChapter: 1000 },
    inventory: [{ item: Block.PLANKS, count: 6 }],
  },
  {
    id: 'plates',
    name: 'Plates and named cells',
    line: 'Stand on a plate, put dirt on it, then press plate A alone',
    // Trial 1a: `kit-plates`' walled yard, in its gateway (the west wall) facing the door.
    story: 'kit-plates',
    anchor: { marker: 'yard.gate' },
    look: { x: 6, y: 2, z: 0 },
    inventory: [
      { item: Block.DIRT, count: 8 },
      { item: Block.PLANKS, count: 8 },
    ],
  },
  {
    id: 'keepsake',
    name: 'The room with a keepsake',
    line: 'Take the lamp, step on the plate; a guest leaves the lamp behind',
    // Story 3 H1: `kit-room`, in its gateway facing the plate and the door.
    story: 'kit-room',
    anchor: { marker: 'room.gate' },
    look: { x: 6, y: 1, z: 0 },
    inventory: [{ item: Block.DIRT, count: 8 }],
  },
  {
    id: 'home-roof',
    name: 'The last hole in a roof',
    line: 'Put stone in the hole, use the bowl: you wake up whole',
    // Story 3 H3: `kit-home` by night in the ruin's room, hurt: furnace and chest stand, the
    // roof covers 26 cells of 30 and needs one more of the row over the player.
    story: 'kit-home',
    anchor: { marker: 'home.ridge' },
    stand: { x: 0, y: -3, z: 0 },
    // Up at the edge of the hole.
    look: { x: 0, y: 2, z: -1 },
    blocks: [
      { from: { x: -2, y: 0, z: -3 }, to: { x: 2, y: 0, z: -1 }, block: Block.PLANKS },
      { at: { x: -2, y: 0, z: 0 }, block: Block.PLANKS },
      { at: { x: 2, y: -3, z: -5 }, block: Block.FURNACE },
      { at: { x: 2, y: -3, z: -4 }, block: Block.CHEST },
    ],
    time: 0.6,
    health: 6,
    inventory: [
      { item: Block.STONE, count: 8 },
      { item: Block.TORCH, count: 8 },
    ],
  },
  {
    id: 'story-tools',
    name: 'Levers, a lamp, a door',
    line: 'Left lever up, then the middle one; hit the lamp behind you',
    // Story 3 H5: `kit-tools` in its yard, facing the lever that stays.
    story: 'kit-tools',
    anchor: { marker: 'yard.stand' },
    look: { x: -2, y: 1, z: -3 },
    inventory: [{ item: Block.TORCH, count: 8 }],
  },
  {
    id: 'story-lock',
    name: 'A key and its door',
    line: 'Ask the keyhole, then fetch the key from the chest by the gate',
    // Story 3 A1: `kit-lock` after the fight, before the keyhole.
    story: 'kit-lock',
    anchor: { marker: 'yard.stand' },
    look: { x: 0, y: 1, z: -2 },
    flags: ['camp.warden.beaten'],
    inventory: [{ item: Block.TORCH, count: 8 }],
  },
  {
    id: 'story-dusk',
    name: 'A door in the dark',
    line: 'Pull the lever, take the torch out, run to the door',
    // Story 3 A2: `kit-dusk` at its last cup, which burns: the light on the door is left to end.
    story: 'kit-dusk',
    anchor: { marker: 'dusk.cup-3' },
    stand: { x: 0, y: 0, z: -2 },
    look: { x: 0, y: 1, z: -4 },
    blocks: [{ at: { x: 0, y: 0, z: 0 }, block: Block.TORCH }],
    inventory: [
      { item: Item.STONE_SWORD, count: 1 },
      { item: Block.TORCH, count: 8 },
    ],
  },
  {
    id: 'story-flame',
    name: 'One flame',
    line: 'Walk to the next cup, light it and look back',
    // Story 3 A2: `kit-dusk` between its first cup, which burns, and its second.
    story: 'kit-dusk',
    anchor: { marker: 'dusk.cup-1' },
    stand: { x: 2, y: 0, z: 0 },
    look: { x: 9, y: 0, z: 0 },
    blocks: [{ at: { x: 0, y: 0, z: 0 }, block: Block.TORCH }],
    inventory: [
      { item: Block.TORCH, count: 8 },
      { item: Item.STONE_SWORD, count: 1 },
    ],
  },
  {
    id: 'story-road',
    name: 'From fire to fire',
    line: 'Put six pieces of food in the chest: the fires lead on',
    // Story 3 A3: `kit-road` with the far bowl used already: the full chest opens road and hall.
    story: 'kit-road',
    anchor: { marker: 'yard.bin' },
    stand: { x: 2, y: 0, z: 0 },
    look: { x: 0, y: 0, z: 0 },
    flags: ['road.far'],
    inventory: [
      { item: Item.COOKED_MEAT, count: 4 },
      { item: Item.RAW_MEAT, count: 2 },
    ],
  },
  {
    id: 'story-travel',
    name: 'Where to?',
    line: 'Use the fire bowl and choose another one, or sleep there',
    // Story 3 A4: `kit-road` by night with the road open and all four bowls used.
    story: 'kit-road',
    anchor: { marker: 'yard.fire' },
    stand: { x: 2, y: 0, z: 0 },
    look: { x: 0, y: 0, z: 0 },
    time: 0.7,
    flags: ['larder.full', 'road.far', 'road.hall', 'road.west', 'road.yard'],
    inventory: [
      { item: Item.HEARTWOOD, count: 2 },
      { item: Item.COOKED_MEAT, count: 2 },
      { item: Block.TORCH, count: 8 },
    ],
  },
  {
    id: 'home-night',
    name: 'Small feet by the bowl',
    line: 'Use the bowl: too dark. Set torches round it, then sleep',
    // Story 3 H3: `kit-home` by night after the lamp was taken: Murklings on open ground.
    story: 'kit-home',
    anchor: { marker: 'home.stand' },
    look: { x: 0, y: 0, z: 2 },
    time: 0.6,
    health: 12,
    flags: ['home.haunted'],
    inventory: [
      { item: Block.TORCH, count: 12 },
      { item: Block.STONE, count: 32 },
    ],
  },
  {
    id: 'home-midnight',
    name: 'Midnight at home',
    line: 'Use the bowl and sleep; at midnight feed it a log, then sleep on',
    // Story 3 H4: `kit-home` at dusk, finished and with the ring of eight torches round the bowl
    // (the fewest that let one sleep); the Murklings come with the dark.
    story: 'kit-home',
    anchor: { marker: 'home.bowl' },
    stand: { x: 0, y: 0, z: -2 },
    look: { x: 0, y: 0, z: 0 },
    blocks: [
      { from: { x: -2, y: 3, z: -10 }, to: { x: 2, y: 3, z: -5 }, block: Block.PLANKS },
      { at: { x: 2, y: 0, z: -10 }, block: Block.FURNACE },
      { at: { x: 2, y: 0, z: -9 }, block: Block.CHEST },
      { at: { x: 8, y: 0, z: 0 }, block: Block.TORCH },
      { at: { x: 4, y: 0, z: 4 }, block: Block.TORCH },
      { at: { x: 0, y: 0, z: 8 }, block: Block.TORCH },
      { at: { x: -4, y: 0, z: 4 }, block: Block.TORCH },
      { at: { x: -8, y: 0, z: 0 }, block: Block.TORCH },
      { at: { x: -4, y: 0, z: -4 }, block: Block.TORCH },
      { at: { x: 0, y: 0, z: -8 }, block: Block.TORCH },
      { at: { x: 4, y: 0, z: -4 }, block: Block.TORCH },
    ],
    time: 0.495,
    health: 12,
    flags: ['home.haunted', 'home.done', 'home.slept'],
    inventory: [
      { item: Item.STONE_SWORD, count: 1 },
      { item: Block.TORCH, count: 4 },
      { item: Block.STONE, count: 16 },
      { item: Item.COOKED_MEAT, count: 4 },
      { item: Block.LOG, count: 3 },
    ],
  },
  {
    id: 'trial',
    name: 'The Old Works (trial)',
    line: 'The whole trial from its start, as the Story entry opens it',
    // Trial 1f: the same record, look and first page as a new world from the menu.
    story: 'story-3-trial',
    anchor: 'spawn',
    asNew: true,
  },
  {
    id: 'story-3',
    name: 'The Second Hand',
    line: 'Story 3 from its start: feed the cold bowl, then climb the hill',
    // Story 3 H7: not in the Story view before the first half is whole (H13).
    story: 'story-3',
    anchor: 'spawn',
    asNew: true,
  },
  {
    id: 'story-3-oak',
    name: 'The Old Oak',
    line: 'Beat all three stumps, then open the box in the oak',
    // Story 3 H8: on the path before the paved yard, armed and fed, as a player comes from the Brow.
    story: 'story-3',
    anchor: { marker: 'oak.entry' },
    // Two steps back, a block up: before the closed ground, so the stumps wait.
    stand: { x: 0, y: 1, z: 2 },
    look: { x: 0, y: 2, z: -8 },
    inventory: [
      { item: Item.STONE_SWORD, count: 1 },
      { item: Item.COOKED_MEAT, count: 3 },
    ],
  },
  {
    id: 'story-3-pit',
    name: 'The Old Cut',
    line: 'Get down into the pit, find what glows, and get out again',
    // Story 3 H9: on the pit's edge beside Merrin's stone, as a player comes from the small door.
    story: 'story-3',
    anchor: { marker: 'cut.words' },
    stand: { x: -1, y: -1, z: 3 },
    look: { x: 15, y: -14, z: 6 },
    book: { openChapter: 1004 },
    flags: BEHIND_THE_CLEFT,
    inventory: [
      { item: Item.STONE_PICKAXE, count: 1 },
      { item: Item.STONE_SWORD, count: 1 },
      { item: Block.TORCH, count: 4 },
      { item: Block.STONE, count: 10 },
    ],
  },
  {
    id: 'story-3-house',
    name: "A keeper's house",
    line: 'Close the last hole in the roof: far away a door opens',
    // Story 3 H9: in the old house; furnace, chest and lamp stand, 26 of the 27 roof cells it needs.
    story: 'story-3',
    anchor: { marker: 'shore.floor' },
    stand: { x: 2, y: 0, z: 2 },
    look: { x: 2, y: 3, z: 4 },
    book: { openChapter: 1004 },
    flags: BEHIND_THE_CLEFT,
    blocks: KEEPERS_HOUSE,
    inventory: [
      { item: Block.PLANKS, count: 8 },
      { item: Item.STONE_AXE, count: 1 },
    ],
  },
  {
    id: 'story-3-levers',
    name: 'Five levers',
    line: 'Go out into the yard, look at the five works, and tell the truth',
    // Story 3 H10: in the bunkhouse before the open inner door.
    story: 'story-3',
    anchor: { marker: 'works.inner-front' },
    stand: { x: 2, y: 0, z: 2 },
    look: { x: 1, y: 1, z: -10 },
    book: { openChapter: 1005 },
    flags: BEHIND_THE_INNER_DOOR,
    inventory: [
      { item: Item.STONE_PICKAXE, count: 1 },
      { item: Item.STONE_SWORD, count: 1 },
      { item: Block.TORCH, count: 4 },
    ],
  },
  {
    id: 'story-3-stones',
    name: 'The Eight Stones',
    line: 'Look through the hole, then go out by the back door and count',
    // Story 3 H10: in the open vault; the levers stand as they were answered.
    story: 'story-3',
    anchor: { marker: 'far.eye' },
    look: { x: 40, y: 1, z: 0 },
    book: { openChapter: 1006 },
    flags: [...BEHIND_THE_INNER_DOOR, 'vault.open'],
    blocks: [
      { at: { x: -5, y: 1, z: 4 }, block: Block.LEVER_UP },
      { from: { x: -8, y: 1, z: 4 }, to: { x: -7, y: 1, z: 4 }, block: Block.LEVER_UP },
    ],
    inventory: [
      { item: Item.STONE_PICKAXE, count: 1 },
      { item: Item.STONE_SWORD, count: 1 },
      { item: Block.TORCH, count: 4 },
    ],
  },
  {
    id: 'story-3-key',
    name: 'The key in hand',
    line: 'The key is found, the house is finished, the afternoon goes on',
    // Story 3 H10: in the finished house. Far away the ring is as at the start: the lab builds only near by.
    story: 'story-3',
    anchor: { marker: 'shore.floor' },
    stand: { x: 2, y: 0, z: 2 },
    look: { x: 5, y: 0, z: 0 },
    book: { openChapter: 1006 },
    flags: [...BEHIND_THE_INNER_DOOR, 'vault.open', 'vault.read', 'key.found'],
    time: 0.4,
    blocks: [...KEEPERS_HOUSE, { at: { x: 2, y: 3, z: 4 }, block: Block.PLANKS }],
    inventory: [
      { item: Item.STONE_PICKAXE, count: 1 },
      { item: Item.STONE_SWORD, count: 1 },
      { item: Block.TORCH, count: 4 },
      { item: Item.TOR_KEY, count: 1 },
      { item: Block.EMBERGLASS, count: 4 },
      { item: Item.COOKED_MEAT, count: 3 },
    ],
  },
  {
    id: 'story-3-night',
    name: 'Small feet',
    line: 'Set the missing torch, sleep at the bowl, feed it at midnight',
    // Story 3 H11: between the bowl and the ring's gap, seconds before the notice.
    story: 'story-3',
    anchor: { marker: 'shore.floor' },
    stand: { x: 3, y: -1, z: 13 },
    look: { x: 3, y: -1, z: 9 },
    book: { openChapter: 1007 },
    flags: [...BEHIND_THE_INNER_DOOR, 'vault.open', 'vault.read', 'key.found'],
    time: 0.459,
    blocks: [
      ...KEEPERS_HOUSE,
      { at: { x: 2, y: 3, z: 4 }, block: Block.PLANKS },
      ...RING_WITH_A_GAP.map(([x, y, z]) => ({ at: { x, y, z }, block: Block.TORCH })),
    ],
    inventory: [
      { item: Block.TORCH, count: 4 },
      { item: Block.LOG, count: 3 },
      { item: Item.STONE_SWORD, count: 1 },
      { item: Item.TOR_KEY, count: 1 },
      { item: Item.COOKED_MEAT, count: 3 },
    ],
  },
  {
    id: 'story-3-full',
    name: 'The full story (test)',
    line: 'Story 3 with the second half as far as it is built, from its start',
    // Story 3, second half, B0: beside `story-3` until B10 swaps them.
    story: 'story-3-full',
    anchor: 'spawn',
    asNew: true,
  },
  {
    id: 'story-3-delve',
    name: 'The Delve',
    line: 'Go down the stair under the wheel tower and bridge the fallen floor',
    // Story 3, second half, B1: the morning after the first half, before the wheel tower.
    story: 'story-3-full',
    anchor: { marker: 'delve.firm' },
    look: { x: -2, y: 1, z: 1 },
    book: { openChapter: 1008 },
    flags: AFTER_THE_FIRST_HALF,
    time: 0.1,
    inventory: [
      { item: Item.STONE_PICKAXE, count: 1 },
      { item: Item.STONE_SWORD, count: 1 },
      { item: Block.TORCH, count: 8 },
      { item: Block.STONE, count: 12 },
      { item: Block.CAMPFIRE, count: 1 },
      { item: Item.COOKED_MEAT, count: 3 },
      { item: Item.HEARTWOOD, count: 3 },
      { item: Item.TOR_KEY, count: 1 },
    ],
  },
  {
    id: 'story-3-gallery',
    name: 'The Long Gallery',
    line: 'Run from cup to cup, light each one, find the iron behind',
    // Story 3, second half, B2: behind the bridged gap; who dies wakes at the fire in the shaft.
    story: 'story-3-full',
    anchor: { marker: 'shaft.far' },
    look: { x: 0, y: 1, z: -7 },
    blocks: [
      {
        from: { x: 0, y: -1, z: 1 },
        to: { x: 0, y: -1, z: HALF2.delve.gapWide },
        block: Block.STONE,
      },
      { at: { x: 0, y: 0, z: 15 }, block: Block.CAMPFIRE },
    ],
    respawn: { x: 0, y: 0, z: 15 },
    book: { openChapter: 1008 },
    flags: AFTER_THE_FIRST_HALF,
    time: 0.1,
    inventory: FOR_THE_IRON,
  },
  {
    id: 'story-3-ore',
    name: 'The dark ore hall',
    line: 'Light the hall, dig iron, forge the sword and go back with it',
    // … at the last cup, all three lit (`gallery.test.ts` holds them against the row).
    story: 'story-3-full',
    anchor: { marker: 'gallery.cup-2' },
    stand: { x: 1, y: 0, z: -20 },
    look: { x: 1, y: 1, z: -28 },
    blocks: [-20, 0, 20].map((z) => ({ at: { x: 0, y: 0, z }, block: Block.TORCH })),
    book: { openChapter: 1008 },
    flags: AFTER_THE_FIRST_HALF,
    time: 0.1,
    inventory: FOR_THE_IRON,
  },
  {
    id: 'story-3-stores',
    name: 'Before the Tor',
    line: 'Lay the food into the chest, then ask the bowl for the way',
    // Story 3, second half, B3: at home with the sword; the wheel tower's bowl was used, the ring is whole.
    story: 'story-3-full',
    anchor: { marker: 'shore.floor' },
    stand: { x: 1, y: 0, z: 2 },
    look: { x: 1, y: 0, z: 0 },
    book: { openChapter: 1009 },
    flags: [...AFTER_THE_FIRST_HALF, 'iron.seen', 'fire.near-used', 'road.delve'],
    time: 0.1,
    blocks: [
      ...KEEPERS_HOUSE,
      { at: { x: 2, y: 3, z: 4 }, block: Block.PLANKS },
      ...[...RING_WITH_A_GAP, LAST_OF_THE_RING].map(([x, y, z]) => ({
        at: { x, y, z },
        block: Block.TORCH,
      })),
    ],
    inventory: [
      { item: Item.IRON_SWORD, count: 1 },
      { item: Block.TORCH, count: 8 },
      { item: Item.STONE_PICKAXE, count: 1 },
      { item: Item.COOKED_MEAT, count: 4 },
      { item: Item.RAW_MEAT, count: 2 },
      { item: Item.TOR_KEY, count: 1 },
    ],
  },
  {
    id: 'story-3-court',
    name: 'The Gate Court',
    line: 'Beat all three in one go, then find the lock and turn the key',
    // Story 3, second half, B4: on the grass before the way in, with a full bag and a fire to set.
    story: 'story-3-full',
    anchor: { marker: 'court.firm' },
    look: { x: 6, y: 0, z: -1 },
    book: { openChapter: 1010 },
    flags: AT_THE_TOR,
    time: 0.1,
    inventory: FOR_THE_TOR,
  },
  {
    id: 'story-3-fire-room',
    name: 'The room under the Tor',
    line: 'Use the bowl, go home by it, come back; or climb to the court',
    // … behind the open gate, beside the bowl that nobody has used yet.
    story: 'story-3-full',
    anchor: { marker: 'fire-room.fire' },
    stand: { x: 0, y: 0, z: 2 },
    look: { x: 0, y: 0, z: 0 },
    book: { openChapter: 1010 },
    flags: [...AT_THE_TOR, 'camp.gate-court.beaten', 'tor-gate.open'],
    time: 0.1,
    inventory: FOR_THE_HALL,
  },
  {
    id: 'story-3-hall',
    name: 'The Quiet Hall',
    line: 'Pick a row, light a torch in each cup, reach the lit room',
    // Story 3, second half, B5a: in the fire room before the mouth; both rows of the first half are awake.
    story: 'story-3-full',
    anchor: { marker: 'hall-1.start' },
    stand: { x: -3, y: 0, z: 1 },
    look: { x: 6, y: 1, z: 1 },
    book: { openChapter: 1010 },
    flags: UNDER_THE_TOR,
    time: 0.1,
    inventory: FOR_THE_HALL,
  },
  {
    id: 'story-3-rest',
    name: 'Halfway through',
    line: 'Read the stone, pull the lever, then go on with one flame',
    // … in the room between the halves, before the stone; the lever is at its south end.
    story: 'story-3-full',
    anchor: { marker: 'hall-rest.words' },
    stand: { x: -3, y: -1, z: 0 },
    look: { x: 0, y: 0, z: 0 },
    book: { openChapter: 1010 },
    flags: UNDER_THE_TOR,
    time: 0.1,
    inventory: FOR_THE_HALL,
  },
  {
    id: 'story-3-dusk',
    name: 'The last cup',
    line: 'Your torch burns in the last cup. Get the door at the end open',
    // Story 3, second half, B5b: at the last cup by day, the shaft open, the four in the dark behind it.
    story: 'story-3-full',
    anchor: { marker: 'hall-2.cup-last' },
    stand: { x: 0, y: 0, z: -1 },
    look: { x: -5, y: 1, z: -1 },
    blocks: [{ at: { x: 0, y: 0, z: 0 }, block: Block.TORCH }],
    book: { openChapter: 1010 },
    flags: [...UNDER_THE_TOR, 'hall.side-stair', 'hall.crossed'],
    time: 0.1,
    inventory: FOR_THE_HALL,
  },
  {
    id: 'story-3-bar',
    name: 'Two levers',
    line: 'Read the stone and both signs, look through the window',
    // … in the Bar Room beside its bowl.
    story: 'story-3-full',
    anchor: { marker: 'bar-room.fire' },
    stand: { x: 2, y: 0, z: 0 },
    look: { x: 8, y: 1, z: 0 },
    book: { openChapter: 1011 },
    flags: IN_THE_BAR_ROOM,
    time: 0.1,
    inventory: FOR_THE_HALL,
  },
  {
    id: 'story-3-levers-end',
    name: 'The last choice',
    line: 'Pull one of the two levers and see what it did, then go up',
    // Story 3, second half, B6a: before the levers, everything of the book done but the choice.
    story: 'story-3-full',
    anchor: { marker: 'bar-room.words' },
    stand: { x: -1, y: 0, z: 2 },
    look: { x: 1, y: 1, z: 3 },
    book: { openChapter: 1011 },
    flags: IN_THE_BAR_ROOM,
    time: 0.1,
    inventory: FOR_THE_HALL,
  },
  {
    id: 'story-3-open',
    name: 'The open valley',
    line: 'Read the slate beside the cairn, then wait for the night',
    // … after the right lever, before the stair's door on the crown: the book's last page comes first.
    story: 'story-3-full',
    anchor: { marker: 'tor-crown.before-door' },
    stand: { x: 0, y: 0, z: 0 },
    look: { x: 4, y: 1, z: 1 },
    book: { openChapter: 1011 },
    flags: [...IN_THE_BAR_ROOM, 'end.open', 'end.chosen'],
    time: 0.2,
    inventory: FOR_THE_HALL,
  },
  {
    id: 'story-3-sealed',
    name: 'The sealed valley',
    line: 'Walk home from lamp to lamp, then ask the bowl for the way',
    // … B6b: after the left lever, at nightfall beside the last post of the Tor road, which burns.
    story: 'story-3-full',
    anchor: { marker: 'court-stone.firm' },
    stand: { x: 2, y: 0, z: 0 },
    look: { x: -2, y: 2, z: -2 },
    book: { openChapter: 1011 },
    flags: [...IN_THE_BAR_ROOM, 'end.sealed', 'end.chosen'],
    time: 0.55,
    inventory: FOR_THE_HALL,
  },
  {
    id: 'slate-pages',
    name: "A slate's two pages",
    line: 'Read the slate, then turn its page to the newest word',
    // Trial 1f: before the slate in the gate's left pillar, a torch in the bar.
    story: 'story-3-trial',
    anchor: { marker: 'gate.start' },
    stand: { x: 2, y: 0, z: -3 },
    look: { x: 4, y: 1, z: -3 },
    inventory: [{ item: Block.TORCH, count: 1 }],
  },
  {
    id: 'trial-yard',
    name: 'The Count Yard',
    line: 'Make a weapon, beat both stumps at once, then read the plates',
    // Trial 1a/1b: `story-3-trial` at its start before the gate, as a player comes to it:
    // stone, wood and a pickaxe, no weapon (a pickaxe loses).
    story: 'story-3-trial',
    anchor: 'spawn',
    look: { x: 20, y: 2, z: 0 },
    inventory: [
      { item: Item.STONE_PICKAXE, count: 1 },
      { item: Block.STONE, count: 12 },
      { item: Block.LOG, count: 6 },
    ],
  },
  {
    id: 'closed-ground',
    name: 'A closed fighting ground',
    line: 'Fell one stump and step out: both are whole. Fell both: gone',
    // Trial 1b: before the yard's gateway, two steps outside the ground, with a sword; the plates answer once the camp is beaten.
    story: 'story-3-trial',
    anchor: { marker: 'yard.camp' },
    stand: { x: -10, y: 0, z: 0 },
    look: { x: 0, y: 1, z: 0 },
    inventory: [
      { item: Item.STONE_SWORD, count: 1 },
      { item: Item.STONE_PICKAXE, count: 1 },
      { item: Block.STONE, count: 9 },
      { item: Item.COOKED_MEAT, count: 2 },
    ],
  },
  {
    id: 'trial-walk',
    name: 'The Lamp Walk',
    line: 'A torch in each lamp cup wakes a span; then find the stair',
    // Trial 1e: `story-3-trial` before the open yard door, with torches: the walk, the window, the stair.
    story: 'story-3-trial',
    anchor: { marker: 'yard.door' },
    stand: { x: -2, y: 0, z: 1 },
    look: { x: 8, y: 1, z: 1 },
    flags: ['camp.count-yard.beaten', 'yard.open'],
    inventory: [
      { item: Item.STONE_SWORD, count: 1 },
      { item: Block.TORCH, count: 5 },
      { item: Item.COOKED_MEAT, count: 2 },
      { item: Item.HEARTWOOD, count: 2 },
    ],
  },
  {
    id: 'trial-undercroft',
    name: 'The Undercroft by day',
    line: 'Light the first cup, run to the sun, then to the second cup',
    // Trial 1e: at the foot of the tower's stair; the walk's spans are awake.
    ...UNDERCROFT,
    time: 0.2,
  },
  {
    id: 'trial-under-night',
    name: 'The Undercroft by night',
    line: 'The sun is gone: one long dark run between the two cups',
    // Trial 1e: the same place at night.
    ...UNDERCROFT,
    time: 0.7,
  },
  {
    id: 'fed-fire',
    name: 'A fed fire',
    line: 'Use the heartwood on the fire: full health within 15 seconds',
    // Trial 1c: `kit-body`'s hearth, hurt, two pieces of heartwood in the hand.
    story: 'kit-body',
    anchor: { marker: 'hearth.stand' },
    look: { x: 0, y: 0, z: 2 },
    health: 5,
    inventory: [{ item: Item.HEARTWOOD, count: 2 }],
  },
  {
    id: 'story-death',
    name: 'What a death costs',
    line: 'Step off the pillar: no food, 6 health, awake at the fire',
    // Trial 1c: on a pillar beside `kit-body`'s hearth, whose fire is the respawn point.
    story: 'kit-body',
    anchor: { marker: 'hearth.stand' },
    stand: { x: 7, y: 7, z: 0 },
    look: { x: 0, y: 0, z: 2 },
    health: 2,
    respawn: { x: 0, y: 0, z: 2 },
    blocks: [{ from: { x: 7, y: 0, z: 0 }, to: { x: 7, y: 6, z: 0 }, block: Block.STONE }],
    inventory: [
      { item: Item.COOKED_MEAT, count: 2 },
      { item: Block.PLANKS, count: 4 },
    ],
  },
  {
    id: 'food-limit',
    name: 'Six pieces of food',
    line: 'Take the food chest: only two more pieces fit, the rest stays',
    // Trial 1c: before `kit-body`'s food chest with four pieces carried.
    story: 'kit-body',
    anchor: { marker: 'hearth.stand' },
    look: { x: -2, y: 0, z: 0 },
    inventory: [{ item: Item.COOKED_MEAT, count: 4 }],
  },
  {
    id: 'murklings',
    name: 'Murklings in the dark',
    line: 'Run from light to light, eat between, then light the way',
    // Trial 1d: `kit-dark` at its first light: 4, 7 and 9 dark steps to the next ones.
    story: 'kit-dark',
    anchor: { marker: 'dark.light-1' },
    look: { x: 10, y: 1, z: 0 },
    inventory: [
      { item: Item.STONE_SWORD, count: 1 },
      { item: Item.IRON_SWORD, count: 1 },
      { item: Block.TORCH, count: 4 },
      { item: Item.COOKED_MEAT, count: 4 },
    ],
  },
  {
    id: 'murkling-window',
    name: 'Murklings at a window',
    line: 'Look through the glass: they wait where the light ends',
    // Trial 1d: at the hall's window beside the first light, which nothing crosses.
    story: 'kit-dark',
    anchor: { marker: 'dark.light-1' },
    look: { x: 0, y: 0, z: 10 },
    inventory: [{ item: Block.TORCH, count: 2 }],
  },
  {
    id: 'split',
    name: 'Splitting stacks',
    line: 'Open the chest, pick a stack, press Split and choose where it goes',
    // Language 1a: full stacks in a chest ahead; two free slots and two started stacks carried.
    seed: ARENA_SEED,
    gen: 4,
    options: { terrain: 'flat', trees: 'few' },
    anchor: 'spawn',
    look: { x: 2, y: 0, z: 0 },
    blocks: [
      { from: { x: -6, y: -1, z: -6 }, to: { x: 6, y: -1, z: 6 }, block: Block.STONE },
      { from: { x: -6, y: 0, z: -6 }, to: { x: 6, y: ARENA_AIR, z: 6 }, block: Block.AIR },
      { at: { x: 2, y: 0, z: 0 }, block: Block.CHEST },
    ],
    chests: [
      {
        at: { x: 2, y: 0, z: 0 },
        stacks: [
          { item: Block.STONE, count: STACK_SIZE },
          { item: Block.PLANKS, count: STACK_SIZE },
          { item: Block.LOG, count: STACK_SIZE },
          { item: Item.COAL, count: STACK_SIZE },
          { item: Block.TORCH, count: 7 },
        ],
      },
    ],
    inventory: [
      { item: Block.STONE, count: 20 },
      { item: Block.PLANKS, count: 90 },
      ...Array.from({ length: 32 }, () => ({ item: Block.DIRT, count: STACK_SIZE })),
    ],
  },
];

/**
 * Story 1a: the problems of a scenario's `flags`: only with a story, and each one a flag the
 * story can set (`settableFlags`). Empty: valid.
 */
export function scenarioFlagErrors(scenario: Scenario): string[] {
  const flags = scenario.flags ?? [];
  if (flags.length === 0) return [];
  const story = scenario.story ? storyById(scenario.story) : undefined;
  if (!story) return [`${scenario.id}: flags need a story`];
  const settable = new Set(settableFlags(story));
  return flags
    .filter((f) => !settable.has(f))
    .map((f) => `${scenario.id}: flag "${f}" cannot be set`);
}

/** The scenario with this id, or null. */
export function scenarioById(id: string): Scenario | null {
  return SCENARIOS.find((s) => s.id === id) ?? null;
}

/** What a URL may name: kebab-case, at most 24 characters. */
export const SCENARIO_ID_PATTERN = /^[a-z0-9-]{1,24}$/;

/** The scenario a URL names (`lab=`): an id outside the pattern is unknown. */
export function labScenario(id: string): Scenario | null {
  return SCENARIO_ID_PATTERN.test(id) ? scenarioById(id) : null;
}
