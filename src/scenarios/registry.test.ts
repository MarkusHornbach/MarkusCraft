// The lab scenarios: registry rules, where the player stands, the book (Lab 1a AC2.x).
import { storyStartRecord } from '../actions/storyStart';
import { STORY_3_TRIAL } from '../story/story3/trial';
import { describe, expect, it } from 'vitest';
import {
  CHEST_SLOTS,
  GUARD_TRIP_RADIUS,
  STACK_SIZE,
  HEALTH_MAX,
  SNARL_AGGRO_RADIUS_1,
  SNARL_AGGRO_RADIUS_2,
  TARGET_FRAME_RANGE,
  WORLD_HEIGHT,
} from '../game/config';
import { SpeciesId, speciesById } from '../creatures/species';
import { Item, getItemDef, isItem } from '../items/items';
import { featureUnlocked, levelOf, openChapter } from '../progress/progress';
import { PROGRESS_TABLES } from '../progress/tables';
import { BLOCKS, Block } from '../world/blocks';
import { World } from '../world/World';
import { getTerrain } from '../world/generation/terrain';
import { isKnownGeneratorVersion, type WorldGen } from '../world/generation/worldOptions';
import { storyById, storyTables } from '../story/story';
import { KIT_FLAGS, KIT_PROGRESS } from '../story/testStories';
import { scenarioBook } from './book';
import {
  SCENARIOS,
  SCENARIO_ID_PATTERN,
  labScenario,
  scenarioById,
  scenarioFlagErrors,
} from './registry';
import {
  GUARD_ANCHOR_ABOVE,
  anchorCell,
  resolveScenario,
  scenarioBlocks,
  scenarioGen,
  scenarioSeed,
} from './resolve';
import { campPlanner } from '../creatures/camps';
import { stairCellAt } from '../guards/chamber';
import { nearestGuardCamp } from '../guards/guardCamps';
import { findSpawn } from '../world/generation/spawn';
import { ANCHORS, type Scenario } from './types';
import { MAP_LAYERS } from '../radar/layers/catalogue';
import { PlaceIndex } from '../radar/places';
import { scanRadar } from '../radar/scan';
import { VeinIndex } from '../radar/veins';

/** Placements stay this near the anchor (20 since Balance 1a: the arena's 40 × 40 floor). */
const FAR = 20;

function corners(s: Scenario) {
  return (s.blocks ?? []).flatMap((p) => ('at' in p ? [p.at] : [p.from, p.to]));
}

describe('Lab 1a AC2.1: the registry', () => {
  it('has unique ids, short names and lines', () => {
    const ids = SCENARIOS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of SCENARIOS) {
      expect(s.id).toMatch(SCENARIO_ID_PATTERN);
      expect(s.name.length).toBeGreaterThan(0);
      expect(s.name.length).toBeLessThanOrEqual(24);
      expect(s.line.length).toBeGreaterThan(0);
      expect(s.line.length).toBeLessThanOrEqual(70);
      expect(scenarioById(s.id)).toBe(s);
    }
    expect(scenarioById('nonsense')).toBeNull();
    expect(labScenario('fall')?.id).toBe('fall');
    expect(labScenario('Fall')).toBeNull();
    expect(labScenario('nonsense')).toBeNull();
  });

  it('names only things that exist, within their limits', () => {
    for (const s of SCENARIOS) {
      expect(isKnownGeneratorVersion(scenarioGen(s).version), s.id).toBe(true);
      for (const p of s.blocks ?? []) expect(BLOCKS[p.block], `${s.id} block`).toBeDefined();
      for (const stack of s.inventory ?? []) {
        expect(isItem(stack.item), `${s.id} item ${stack.item}`).toBe(true);
        expect(stack.count).toBeGreaterThanOrEqual(1);
        expect(stack.count).toBeLessThanOrEqual(getItemDef(stack.item)?.stackSize ?? 0);
      }
      expect((s.inventory ?? []).length).toBeLessThanOrEqual(36);
      for (const chest of s.chests ?? []) {
        expect(chest.stacks.length, `${s.id} chest`).toBeLessThanOrEqual(CHEST_SLOTS);
        for (const stack of chest.stacks) {
          expect(stack.count).toBeGreaterThanOrEqual(1);
          expect(stack.count).toBeLessThanOrEqual(getItemDef(stack.item)?.stackSize ?? 0);
        }
      }
      for (const c of s.camps ?? []) {
        expect(speciesById(c.species), `${s.id} species`).not.toBeNull();
        expect(c.count).toBeGreaterThanOrEqual(1);
      }
      const health = s.health ?? HEALTH_MAX;
      expect(Number.isInteger(health) && health >= 1 && health <= HEALTH_MAX).toBe(true);
      const time = s.time ?? 0.25;
      expect(time >= 0 && time < 1).toBe(true);
      if (s.book) {
        // Story 2a (plan 6.4): a story scenario's chapter is one of its story's book.
        const story = s.story === undefined ? undefined : storyById(s.story);
        const chapters = (story ? story.book.chapters : PROGRESS_TABLES.chapters).map((c) => c.id);
        expect(chapters, s.id).toContain(s.book.openChapter);
      }
    }
  });

  it('Kit 1a: a story scenario names a story and no seed, generator or options (Story 2a: a book may)', () => {
    for (const s of SCENARIOS) {
      if (s.story === undefined) {
        expect(s.seed, s.id).toBeTypeOf('number');
        expect(s.gen, s.id).toBeTypeOf('number');
        continue;
      }
      expect(storyById(s.story), s.id).toBeDefined();
      expect(s.seed, s.id).toBeUndefined();
      expect(s.gen, s.id).toBeUndefined();
      expect(s.options, s.id).toBeUndefined();
      expect(scenarioGen(s).version).toBe(5);
    }
    const flags = scenarioById('flags') as Scenario;
    const r = resolveScenario(flags);
    expect(r.story).toBe('kit-flags');
    expect(r.seed).toBe(KIT_FLAGS.seed);
    expect(r.stand).toEqual({ x: 0, y: 54, z: 0 });
    // The start faces area A.
    expect(r.pose.yaw).toBeCloseTo(-Math.PI / 2, 1);
    const bad: Scenario = { ...flags, story: 'no-such-story' };
    expect(() => resolveScenario(bad)).toThrow(/no-such-story/);
  });

  it('Trial 1f AC6.6: a scenario "as new" is the record and look of a new world of its story', () => {
    const trial = scenarioById('trial') as Scenario;
    const r = resolveScenario(trial);
    expect(r.record).toEqual(storyStartRecord(STORY_3_TRIAL));
    expect([r.pose.yaw, r.pose.pitch]).toEqual([STORY_3_TRIAL.start.yaw, 0]);
    expect(r.time).toBe(STORY_3_TRIAL.time);
    expect(r.progress).toEqual({ done: [], counts: [] });
    expect(scenarioById('story-3')?.asNew).toBe(true);
    for (const s of SCENARIOS.filter((c) => c.asNew)) {
      expect(s.story, s.id).toBeDefined();
      expect([s.look, s.book, s.inventory, s.health, s.flags, s.time], s.id).toEqual(
        Array(6).fill(undefined),
      );
    }
  });

  it("Story 1a AC1.6: scenario flags are settable in the scenario's story", () => {
    for (const s of SCENARIOS) expect(scenarioFlagErrors(s), s.id).toEqual([]);
    const fight = scenarioById('story-fight') as Scenario;
    expect(fight.flags).toEqual(['sword.taken', 'socket.lit']);
    expect(scenarioFlagErrors({ ...fight, flags: ['nobody.sets'] })).toEqual([
      'story-fight: flag "nobody.sets" cannot be set',
    ]);
    const plain = SCENARIOS.find((s) => s.story === undefined) as Scenario;
    expect(scenarioFlagErrors({ ...plain, flags: ['a.entered'] })).toEqual([
      `${plain.id}: flags need a story`,
    ]);
  });

  it('Kit 1b: a story scenario may anchor at a story marker; an unknown one throws', () => {
    const zones = SCENARIOS.find((s) => s.id === 'zones');
    if (!zones) throw new Error('no zones scenario');
    const gen = scenarioGen(zones);
    const at = anchorCell({ marker: 'yard.gate' }, getTerrain(scenarioSeed(zones), gen), gen);
    expect(at).toEqual({ x: 8, y: 56, z: 0 });
    const gen4 = { version: 4, options: { terrain: 'balanced', trees: 'few' } } as const;
    expect(anchorCell({ marker: 'yard.gate' }, getTerrain(1337, gen4), gen4)).toBeNull();
    const bad: Scenario = { ...zones, anchor: { marker: 'yard.nowhere' } };
    expect(() => resolveScenario(bad)).toThrow(/marker yard.nowhere/);
  });

  it('uses anchors its generator has', () => {
    for (const s of SCENARIOS) {
      const gen = scenarioGen(s);
      expect(anchorCell(s.anchor, getTerrain(scenarioSeed(s), gen), gen), s.id).not.toBeNull();
    }
  });

  it('knows no anchor of a newer generator in an older world', () => {
    const gen2 = { version: 2, options: { terrain: 'balanced', trees: 'few' } } as const;
    const terrain = getTerrain(1337, gen2);
    expect(anchorCell('spawn', terrain, gen2)).not.toBeNull();
    for (const a of ANCHORS.filter((a) => a !== 'spawn')) {
      expect(anchorCell(a, terrain, gen2), a).toBeNull();
    }
    const gen3 = { version: 3, options: { terrain: 'balanced', trees: 'few' } } as const;
    expect(anchorCell('lootChest', getTerrain(1337, gen3), gen3)).toBeNull();
    expect(anchorCell('ravine', getTerrain(1337, gen3), gen3)).not.toBeNull();
    expect(anchorCell('shaftChamber', getTerrain(1337, gen3), gen3)).not.toBeNull();
    const bad: Scenario = { ...SCENARIOS[0], gen: 3, anchor: 'lootChest' };
    expect(() => resolveScenario(bad)).toThrow(/lootChest/);
  });
});

describe('Lab 1a AC2.2: the player stands', () => {
  for (const s of SCENARIOS) {
    it(`in ${s.id}`, () => {
      const r = resolveScenario(s);
      const blocks = scenarioBlocks(s, r);
      const { x, y, z } = r.stand;
      const free = s.id === 'drown' ? Block.WATER : Block.AIR;
      expect(blocks.get(x, y, z), 'feet').toBe(free);
      expect(blocks.get(x, y + 1, z), 'head').toBe(free);
      expect(blocks.isSolid(x, y - 1, z), 'below').toBe(true);
      expect(r.pose.x).toBe(x + 0.5);
      expect(r.pose.y).toBe(y);
      expect(r.pose.z).toBe(z + 0.5);
    });
  }
});

describe('Lab 1a AC2.3: camps and blocks stay near', () => {
  for (const s of SCENARIOS) {
    it(`in ${s.id}`, () => {
      const r = resolveScenario(s);
      const blocks = scenarioBlocks(s, r);
      for (const c of r.camps) {
        expect(Math.hypot(c.x - r.stand.x, c.z - r.stand.z)).toBeLessThanOrEqual(32);
        const top = blocks.surfaceY(c.x, c.z);
        expect(blocks.get(c.x, top, c.z), `camp at ${c.x},${c.z}`).not.toBe(Block.WATER);
        expect(blocks.isSolid(c.x, top, c.z)).toBe(true);
      }
      const gen = scenarioGen(s);
      const anchor = anchorCell(s.anchor, getTerrain(scenarioSeed(s), gen), gen);
      expect(anchor).not.toBeNull();
      for (const o of corners(s)) {
        expect(Math.max(Math.abs(o.x), Math.abs(o.y), Math.abs(o.z))).toBeLessThanOrEqual(FAR);
        const y = (anchor?.y ?? 0) + o.y;
        expect(y >= 0 && y < WORLD_HEIGHT).toBe(true);
      }
    });
  }
});

describe('Language 1a: a scenario with filled chests', () => {
  it('split: full stacks in the chest ahead, two free slots in the inventory', () => {
    const s = scenarioById('split') as Scenario;
    const r = resolveScenario(s);
    const world = new World(r.seed, scenarioGen(s), r.edits, r.states);
    const at = { x: r.stand.x + 2, y: r.stand.y, z: r.stand.z };
    world.generate(Math.floor(at.x / 16), Math.floor(at.z / 16));
    expect(world.getBlock(at.x, at.y, at.z)).toBe(Block.CHEST);
    const slots = world.getState(at.x, at.y, at.z)?.slots ?? [];
    expect(slots.slice(0, 2)).toEqual([
      { item: Block.STONE, count: STACK_SIZE },
      { item: Block.PLANKS, count: STACK_SIZE },
    ]);
    expect(slots).toHaveLength(CHEST_SLOTS);
    expect(r.record.slots.filter((x) => x === null)).toHaveLength(2);
    // Every other scenario fills none.
    for (const other of SCENARIOS) {
      if (!other.chests) expect(resolveScenario(other).states.size, other.id).toBe(0);
    }
  });
});

describe('Lab 1a AC2.4: the book', () => {
  it('Story 2a AC1.6: story-midbook opens chapter 1001 of kit-progress with its XP', () => {
    const r = resolveScenario(scenarioById('story-midbook') as Scenario);
    const tables = storyTables(KIT_PROGRESS);
    expect(openChapter(r.progress, tables)?.id).toBe(1001);
    expect(r.progress.done).toEqual([1000, 1001, 1002]);
    expect(r.record.xp).toBe(90);
    expect(levelOf(r.record.xp, tables)).toBe(2);
    expect(r.story).toBe('kit-progress');
  });

  it('marks chapters 1 to n − 1 done with their XP', () => {
    for (let n = 1; n <= PROGRESS_TABLES.chapters.length; n++) {
      const book = scenarioBook(n);
      const before = PROGRESS_TABLES.tasks.filter((t) => t.chapter < n);
      expect(book.progress.done).toEqual(before.map((t) => t.id));
      expect(book.progress.counts).toEqual([]);
      expect(book.xp).toBe(before.reduce((sum, t) => sum + t.xp, 0));
      expect(openChapter(book.progress)?.id).toBe(n);
    }
  });

  it('opens Hunting in hunting and unlocks the radar in caves', () => {
    const hunting = resolveScenario(scenarioById('hunting') as Scenario);
    expect(openChapter(hunting.progress)?.title).toMatchObject({ en: 'Hunting' });
    const caves = resolveScenario(scenarioById('caves') as Scenario);
    expect(featureUnlocked('radar', caves.record, caves.progress)).toBe(true);
    const fall = resolveScenario(scenarioById('fall') as Scenario);
    expect(fall.progress.done).toEqual([]);
    expect(fall.record.xp).toBe(0);
  });

  it('fills the bar first, then the inventory', () => {
    const r = resolveScenario(scenarioById('hunting') as Scenario);
    expect(r.record.slots[0]).toEqual({ item: 272, count: 1 });
    expect(r.record.slots[1]).toEqual({ item: 268, count: 4 });
    expect(r.record.slots.length).toBe(36);
    expect(r.record.health).toBe(12);
  });
});

describe('Lab 1a AC2.5: resolution', () => {
  it('is deterministic and leaves the registry alone', () => {
    const before = JSON.stringify(SCENARIOS);
    for (const s of SCENARIOS) {
      const a = resolveScenario(s);
      const b = resolveScenario(s);
      expect(a).toEqual(b);
      expect(a.edits).not.toBe(b.edits);
    }
    expect(JSON.stringify(SCENARIOS)).toBe(before);
  });

  it('faces the loot chest and the camps', () => {
    const loot = resolveScenario(scenarioById('loot') as Scenario);
    expect(loot.pose.pitch).toBeLessThan(0);
    const hunting = resolveScenario(scenarioById('hunting') as Scenario);
    // Looking towards +x is yaw −π/2 (the view is (−sin yaw, ·, −cos yaw)).
    expect(hunting.pose.yaw).toBeCloseTo(-Math.PI / 2, 5);
  });
});

describe('Phase 9D1 AC7.1: the Snarlstumps scenario', () => {
  it('stands between a tier-1 and a tier-2 camp, outside both aggro radii', () => {
    const r = resolveScenario(scenarioById('snarlstumps') as Scenario);
    expect(r.camps.map((c) => [c.species, c.tier, c.count])).toEqual([
      [SpeciesId.SNARLSTUMP, 1, 2],
      [SpeciesId.SNARLSTUMP, 2, 2],
    ]);
    const [one, two] = r.camps;
    expect(Math.hypot(one.x - r.stand.x, one.z - r.stand.z)).toBeGreaterThan(
      SNARL_AGGRO_RADIUS_1 + 3,
    );
    expect(Math.hypot(two.x - r.stand.x, two.z - r.stand.z)).toBeGreaterThan(
      SNARL_AGGRO_RADIUS_2 + 3,
    );
    expect(openChapter(r.progress)?.id).toBe(7);
    expect(r.record.health).toBe(20);
  });
});

describe('the cragkeeper scenario (Phase 9E1 AC8.1)', () => {
  it('Phase 9E1 AC8.1 starts on the stair 6 above the nearest guarded chamber, facing down', () => {
    const s = scenarioById('cragkeeper') as Scenario;
    const gen = scenarioGen(s);
    const terrain = getTerrain(scenarioSeed(s), gen);
    const spawn = findSpawn(terrain);
    const guards = campPlanner(scenarioSeed(s), gen).guards;
    const camp = nearestGuardCamp(guards, spawn.x, spawn.z, GUARD_TRIP_RADIUS);
    expect(camp?.tier).toBe(1);
    const shaft = camp ? guards.shaftOf(camp) : null;
    if (!shaft) throw new Error('no guarded shaft');
    const r = resolveScenario(s);
    expect(r.stand).toEqual(stairCellAt(shaft, shaft.floor + GUARD_ANCHOR_ABOVE));
    // The step is a plank one below the feet, and the look goes down (towards the chamber).
    expect(scenarioBlocks(s, r).get(r.stand.x, r.stand.y - 1, r.stand.z)).toBe(Block.PLANKS);
    expect(r.pose.pitch).toBeLessThan(0);
    expect(openChapter(r.progress)?.id).toBe(8);
    const gen3: WorldGen = { version: 3, options: { terrain: 'balanced', trees: 'few' } };
    expect(anchorCell('guardedChamber', getTerrain(scenarioSeed(s), gen3), gen3)).toBeNull();
  });
});

describe('Map 1a AC6.2: the map scenario', () => {
  it('stands 130–165 from the spawn with every layer of plan 6.14 in reach, task 27 tracked', () => {
    const s = scenarioById('map') as Scenario;
    const gen = scenarioGen(s);
    const terrain = getTerrain(scenarioSeed(s), gen);
    const spawn = findSpawn(terrain);
    const r = resolveScenario(s);
    const fromSpawn = Math.hypot(r.stand.x - Math.floor(spawn.x), r.stand.z - Math.floor(spawn.z));
    expect(fromSpawn).toBeGreaterThanOrEqual(130);
    expect(fromSpawn).toBeLessThanOrEqual(165);
    expect(openChapter(r.progress)?.id).toBe(7);
    const scan = scanRadar({
      index: new VeinIndex(scenarioSeed(s), gen),
      ...r.stand,
      probe: () => null,
      kinds: MAP_LAYERS,
      perKind: 1,
      radius: 48,
      farRadius: 48,
      places: new PlaceIndex(scenarioSeed(s), gen),
      placesPerKind: 8,
      placeRadius: 192,
      placeFarRadius: 192,
      camps: campPlanner(scenarioSeed(s), gen),
      campsPerKind: 8,
    });
    const reach: Record<string, number> = {
      coal: 48,
      iron: 48,
      shaft: 96,
      cave: 96,
      chest: 96,
      camp: 192,
      // Map 1b: both animal species.
      animal1: 192,
      animal2: 192,
    };
    for (const [key, within] of Object.entries(reach)) {
      const near = scan.entries.filter((e) => e.kind === key && Math.hypot(e.dx, e.dz) <= within);
      expect(near.length, key).toBeGreaterThan(0);
    }
    const gen3: WorldGen = { version: 3, options: { terrain: 'balanced', trees: 'few' } };
    expect(anchorCell('mapView', getTerrain(scenarioSeed(s), gen3), gen3)).toBeNull();
  });
});

describe('Balance 1a AC1.10: the arena', () => {
  it('a stone floor, cleared air, the bar and a chamber-like room with its column', () => {
    const s = scenarioById('arena');
    expect(s).not.toBeNull();
    if (!s) return;
    const r = resolveScenario(s);
    const b = scenarioBlocks(s, r);
    const { x, y, z } = r.stand;
    for (const [dx, dz] of [
      [-20, -20],
      [19, 19],
      [-20, 19],
      [0, 0],
    ]) {
      expect(b.get(x + dx, y - 1, z + dz)).toBe(Block.STONE);
      expect(b.get(x + dx, y, z + dz)).toBe(Block.AIR);
    }
    expect(r.record.slots.slice(0, 6).map((st) => st?.item)).toEqual([
      Item.STONE_SWORD,
      Item.IRON_SWORD,
      Item.ANTLER_SPEAR,
      Item.STONE_PICKAXE,
      Item.COOKED_MEAT,
      Item.SALVE_MOSS,
    ]);
    expect(r.record.health).toBe(20);
    // The room: 7 × 7 × 3 inside, the log column in its middle, walls, a ceiling, a door.
    for (let dy = 0; dy < 3; dy++) expect(b.get(x + 12, y + dy, z)).toBe(Block.LOG);
    expect(b.get(x + 9, y, z - 3)).toBe(Block.AIR);
    expect(b.get(x + 15, y + 2, z + 3)).toBe(Block.AIR);
    expect(b.get(x + 16, y + 1, z)).toBe(Block.STONE);
    expect(b.get(x + 12, y + 1, z + 4)).toBe(Block.STONE);
    expect(b.get(x + 12, y + 3, z + 2)).toBe(Block.STONE);
    expect(b.get(x + 8, y, z)).toBe(Block.AIR);
    expect(b.get(x + 8, y + 1, z)).toBe(Block.AIR);
    expect(b.get(x + 8, y, z + 1)).toBe(Block.STONE);
  });
});

describe('Polish 3 AC5.1: the readout scenario', () => {
  it("the arena's floor without its room, health 13, the bar, a Snarlstump ahead and Tufthops behind", () => {
    const s = scenarioById('readout');
    expect(s).not.toBeNull();
    if (!s) return;
    const r = resolveScenario(s);
    const b = scenarioBlocks(s, r);
    const { x, y, z } = r.stand;
    expect(b.get(x + 12, y, z)).toBe(Block.AIR);
    expect(b.get(x + 13, y - 1, z)).toBe(Block.STONE);
    expect(b.get(x - 12, y - 1, z)).toBe(Block.STONE);
    expect(r.record.health).toBe(13);
    expect(r.record.slots.slice(0, 4)).toEqual([
      { item: Item.STONE_SWORD, count: 1 },
      { item: Item.IRON_SWORD, count: 1 },
      { item: Item.COOKED_MEAT, count: 8 },
      { item: Item.SALVE_MOSS, count: 4 },
    ]);
    const snarl = r.camps.find((c) => c.species === SpeciesId.SNARLSTUMP);
    const hops = r.camps.find((c) => c.species === SpeciesId.TUFTHOP);
    expect(snarl?.count).toBe(1);
    expect(snarl?.tier).toBe(1);
    expect(hops?.count).toBe(3);
    // The camp's centre ahead within the frame's range (its creature's spawn cell, 4
    // further on, beyond the aggro radius, is measured by `combatReadout.spec.ts`).
    const d = Math.hypot((snarl?.x ?? 0) - x, (snarl?.z ?? 0) - z);
    expect(d).toBeGreaterThan(SNARL_AGGRO_RADIUS_1 - 4);
    expect(d + 4).toBeLessThanOrEqual(TARGET_FRAME_RANGE);
  });
});

describe('Camp 1b AC2.15: the campfire scenarios and the field respawn', () => {
  it('Trial 1c: story-death binds the fire of its hearth, on a pillar that kills', () => {
    const s = scenarioById('story-death');
    if (!s) throw new Error('no scenario');
    const r = resolveScenario(s);
    const b = scenarioBlocks(s, r);
    const at = r.record.respawn;
    expect(at && b.get(at[0], at[1], at[2])).toBe(Block.CAMPFIRE);
    expect(b.get(r.stand.x, r.stand.y - 1, r.stand.z)).toBe(Block.STONE);
    for (let d = 1; d <= 6; d++) {
      expect(b.get(r.stand.x + 1, r.stand.y - d, r.stand.z)).toBe(Block.AIR);
    }
    expect(r.record.health).toBe(2);
  });

  it('only campfire-respawn binds, to a campfire 12 blocks from the start', () => {
    for (const s of SCENARIOS) {
      // Trial 1c's binds too: above; B2's gallery to the fire in the shaft.
      if (['story-death', 'story-3-gallery'].includes(s.id)) continue;
      const r = resolveScenario(s);
      if (s.id !== 'campfire-respawn') {
        expect(r.record.respawn, s.id).toBeNull();
        continue;
      }
      const b = scenarioBlocks(s, r);
      const at = r.record.respawn;
      expect(at).not.toBeNull();
      if (!at) return;
      expect(b.get(at[0], at[1], at[2])).toBe(Block.CAMPFIRE);
      expect(at[0] - r.stand.x).toBe(12);
      expect(r.record.health).toBe(2);
      // Beside a pit deeper than the free fall: the fall takes at least the health.
      expect(b.get(r.stand.x + 3, r.stand.y - 7, r.stand.z)).toBe(Block.AIR);
      expect(b.get(r.stand.x + 3, r.stand.y - 9, r.stand.z)).toBe(Block.STONE);
    }
  });

  it('campfire-rest starts at night with a campfire ahead and none bound', () => {
    const s = scenarioById('campfire-rest');
    expect(s).not.toBeNull();
    if (!s) return;
    const r = resolveScenario(s);
    expect(r.time).toBe(0.6);
    expect(scenarioBlocks(s, r).get(r.stand.x + 2, r.stand.y, r.stand.z)).toBe(Block.CAMPFIRE);
    expect(r.record.respawn).toBeNull();
  });
});
