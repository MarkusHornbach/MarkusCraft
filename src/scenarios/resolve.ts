// Turns a lab scenario into the inputs of a world load: pose, record, book, edits, camps.
import { createPlayerRecord, type ItemStack } from '../actions/playerRecord';
import { campPlanner } from '../creatures/camps';
import { GUARD_TRIP_RADIUS, PLAYER_EYE_HEIGHT } from '../game/config';
import { maxHealthOf } from '../health/maxHealth';
import { stairCellAt } from '../guards/chamber';
import { nearestGuardCamp } from '../guards/guardCamps';
import { EMPTY_PROGRESS } from '../progress/progress';
import { findSpawn } from '../world/generation/spawn';
import { getTerrain, type TerrainSource } from '../world/generation/terrain';
import { caveSites, type SiteCell, type TerrainV3 } from '../world/generation/terrainV3';
import { lootSites, type TerrainV4 } from '../world/generation/terrainV4';
import {
  DEFAULT_WORLD_OPTIONS,
  type WorldGen,
  type WorldOptions,
} from '../world/generation/worldOptions';
import { type WorldStates, emptyChest } from '../world/blockState';
import { blockIndex, chunkKey, toChunkCoord, toLocalCoord } from '../world/chunk';
import { ScenarioBlocks } from './blocks';
import { storyById, storyTables, type Story } from '../story/story';
import { storyStartRecord } from '../actions/storyStart';
import { scenarioBook } from './book';
import {
  type Anchor,
  anchorName,
  type BlockPlacement,
  type Offset,
  type ResolvedScenario,
  type Scenario,
} from './types';
import { TerrainV5 } from '../world/generation/terrainV5';

/** Noon: the default time of a scenario. */
export const SCENARIO_NOON = 0.25;

const ZERO: Offset = { x: 0, y: 0, z: 0 };

/** The `guardedChamber` anchor's step: this far above the chamber's floor (out of reach). */
export const GUARD_ANCHOR_ABOVE = 6;

/**
 * Map 1a: the `mapView` anchor's offset from the spawn, found by `scripts/mapAnchor.ts` for
 * seed 1337, generator 4 (every map layer of plan 6.14 in reach). Its y is the ground's.
 */
export const MAP_VIEW_OFFSET = { x: 12, z: -147 } as const;

export function scenarioGen(scenario: Scenario): WorldGen {
  const story = scenarioStory(scenario);
  if (story) return { version: 5, story: story.id, base: story.base };
  return { version: scenario.gen ?? 4, options: scenarioOptions(scenario) };
}

/** The world's seed: the story's for a story scenario (Kit 1a). */
export function scenarioSeed(scenario: Scenario): number {
  return (scenarioStory(scenario)?.seed ?? scenario.seed ?? 0) >>> 0;
}

/** The story of a story scenario (Kit 1a), or null; an unknown story throws. */
export function scenarioStory(scenario: Scenario): Story | null {
  if (scenario.story === undefined) return null;
  const story = storyById(scenario.story);
  if (!story) throw new Error(`Scenario ${scenario.id}: no story ${scenario.story}`);
  return story;
}

function scenarioOptions(scenario: Scenario): WorldOptions {
  return scenarioStory(scenario)?.base.options ?? scenario.options ?? DEFAULT_WORLD_OPTIONS;
}

/**
 * The anchor's cell in this world, or null if its generator has no such place (an anchor
 * of a newer generator; a registry error the unit test catches).
 */
export function anchorCell(anchor: Anchor, terrain: TerrainSource, gen: WorldGen): SiteCell | null {
  if (anchor === 'spawn') {
    const s = findSpawn(terrain);
    return { x: s.x, y: s.y, z: s.z };
  }
  // Kit 1b: a story world knows its start and its markers, none of the generators' places.
  if (typeof anchor !== 'string') {
    if (!(terrain instanceof TerrainV5)) return null;
    const m = terrain.layout.markers.get(anchor.marker);
    return m ? { x: m.from[0], y: m.from[1], z: m.from[2] } : null;
  }
  if (gen.version < 3 || gen.version === 5) return null;
  if (anchor === 'mapView') return gen.version < 4 ? null : mapViewCell(terrain);
  if (anchor === 'lootChest') {
    if (gen.version < 4) return null;
    return lootSites(terrain as TerrainV4).spawn?.stand ?? null;
  }
  if (anchor === 'guardedChamber') return guardedChamberStep(terrain, gen);
  const sites = caveSites(terrain as TerrainV3);
  if (anchor === 'caveMouth') return sites.entrance?.mouth ?? null;
  if (anchor === 'ravine') return sites.ravine?.floor ?? null;
  return sites.shaft?.chamber ?? null;
}

/** The `mapView` anchor: the spawn plus `MAP_VIEW_OFFSET`, on the ground (generator 4). */
function mapViewCell(terrain: TerrainSource): SiteCell {
  const s = findSpawn(terrain);
  const x = Math.floor(s.x) + MAP_VIEW_OFFSET.x;
  const z = Math.floor(s.z) + MAP_VIEW_OFFSET.z;
  return { x, y: terrain.heightAt(x, z) + 1, z };
}

/**
 * Phase 9 part E1: the stair step `GUARD_ANCHOR_ABOVE` above the floor of the guarded
 * chamber nearest the spawn (within `GUARD_TRIP_RADIUS`; generator 4 only).
 */
export function guardedChamberStep(terrain: TerrainSource, gen: WorldGen): SiteCell | null {
  if (gen.version < 4) return null;
  const spawn = findSpawn(terrain);
  const guards = campPlanner(terrain.seed, gen).guards;
  const camp = nearestGuardCamp(guards, spawn.x, spawn.z, GUARD_TRIP_RADIUS);
  const shaft = camp ? guards.shaftOf(camp) : null;
  return shaft ? stairCellAt(shaft, shaft.floor + GUARD_ANCHOR_ABOVE) : null;
}

/** The spawn shaft's loot chest (for `look: 'chest'`), or null. */
function chestCell(terrain: TerrainSource, gen: WorldGen): SiteCell | null {
  if (gen.version < 4) return null;
  return lootSites(terrain as TerrainV4).spawn?.chest ?? null;
}

function place(blocks: ScenarioBlocks, anchor: SiteCell, p: BlockPlacement): void {
  const from = 'at' in p ? p.at : p.from;
  const to = 'at' in p ? p.at : p.to;
  for (let y = Math.min(from.y, to.y); y <= Math.max(from.y, to.y); y++) {
    for (let z = Math.min(from.z, to.z); z <= Math.max(from.z, to.z); z++) {
      for (let x = Math.min(from.x, to.x); x <= Math.max(from.x, to.x); x++) {
        blocks.set(anchor.x + x, anchor.y + y, anchor.z + z, p.block);
      }
    }
  }
}

/** Yaw and pitch of an eye looking at the centre of a cell (the player's convention). */
export function lookAt(
  eye: { x: number; y: number; z: number },
  cell: SiteCell,
): { yaw: number; pitch: number } {
  const dx = cell.x + 0.5 - eye.x;
  const dy = cell.y + 0.5 - eye.y;
  const dz = cell.z + 0.5 - eye.z;
  // `viewDirection` is (−sin yaw, ·, −cos yaw).
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.sqrt(dx * dx + dz * dz)) };
}

/** Bar first, then the inventory: one slot per entry. */
function slotsOf(inventory: Scenario['inventory']): (ItemStack | null)[] {
  const slots = [...createPlayerRecord('gathering').slots];
  (inventory ?? []).forEach((s, i) => {
    slots[i] = { item: s.item, count: s.count };
  });
  return slots;
}

/** The block states of the scenario's chests (Language 1a): chunk key → cell index → slots. */
function chestStates(anchor: SiteCell, chests: Scenario['chests']): WorldStates {
  const states: WorldStates = new Map();
  for (const { at, stacks } of chests ?? []) {
    const [x, y, z] = [anchor.x + at.x, anchor.y + at.y, anchor.z + at.z];
    const slots = emptyChest().slots.map((_, i) => (stacks[i] ? { ...stacks[i] } : null));
    const key = chunkKey(toChunkCoord(x), toChunkCoord(z));
    const cells = states.get(key) ?? new Map();
    cells.set(blockIndex(toLocalCoord(x), y, toLocalCoord(z)), { kind: 'chest', slots });
    states.set(key, cells);
  }
  return states;
}

/**
 * The world load of a scenario: pure and deterministic. Throws for a scenario whose
 * anchor its generator does not have (the registry test runs every entry).
 */
export function resolveScenario(scenario: Scenario): ResolvedScenario {
  const gen = scenarioGen(scenario);
  const seed = scenarioSeed(scenario);
  const story = scenarioStory(scenario);
  const terrain = getTerrain(seed, gen);
  const anchor = anchorCell(scenario.anchor, terrain, gen);
  if (!anchor) {
    throw new Error(`Scenario ${scenario.id}: no ${anchorName(scenario.anchor)} in this world`);
  }
  const blocks = new ScenarioBlocks(seed, gen);
  for (const p of scenario.blocks ?? []) place(blocks, anchor, p);

  const s = scenario.stand ?? ZERO;
  const stand = { x: anchor.x + s.x, y: anchor.y + s.y, z: anchor.z + s.z };
  if (scenario.onSurface) stand.y = blocks.surfaceY(stand.x, stand.z) + 1 + s.y;

  const eye = { x: stand.x + 0.5, y: stand.y + PLAYER_EYE_HEIGHT, z: stand.z + 0.5 };
  let view = { yaw: 0, pitch: 0 };
  if (scenario.look === 'chest') {
    const chest = chestCell(terrain, gen);
    if (!chest) throw new Error(`Scenario ${scenario.id}: no loot chest in this world`);
    view = lookAt(eye, chest);
  } else if (scenario.look) {
    const l = scenario.look;
    view = lookAt(eye, { x: anchor.x + l.x, y: anchor.y + l.y, z: anchor.z + l.z });
  }

  const start = scenario.asNew && story ? storyStartRecord(story) : null;
  if (start && story) view = { yaw: story.start.yaw, pitch: 0 };

  // Story 2a (plan 6.4): a story scenario's book is its story's.
  const book = scenario.book
    ? scenarioBook(
        scenario.book.openChapter,
        story ? storyTables(story) : undefined,
        scenario.book.leaveLast === true,
      )
    : null;
  const fresh = createPlayerRecord('gathering');
  return {
    seed,
    gen: story ? 5 : (scenario.gen ?? 4),
    options: scenarioOptions(scenario),
    story: story?.id ?? null,
    time: scenario.time ?? story?.time ?? SCENARIO_NOON,
    pose: { x: eye.x, y: stand.y, z: eye.z, yaw: view.yaw, pitch: view.pitch },
    stand,
    record: start ?? {
      ...fresh,
      slots: slotsOf(scenario.inventory),
      xp: book?.xp ?? 0,
      health: scenario.health ?? maxHealthOf(book ?? fresh, story?.rules),
      respawn: scenario.respawn
        ? [
            anchor.x + scenario.respawn.x,
            anchor.y + scenario.respawn.y,
            anchor.z + scenario.respawn.z,
          ]
        : null,
    },
    progress: book?.progress ?? EMPTY_PROGRESS,
    edits: blocks.edits,
    states: chestStates(anchor, scenario.chests),
    camps: (scenario.camps ?? []).map((c) => ({
      species: c.species,
      x: stand.x + c.at.x,
      z: stand.z + c.at.z,
      count: c.count,
      tier: c.tier ?? 1,
    })),
  };
}

/** The blocks of a resolved scenario's world (tests check where the player stands). */
export function scenarioBlocks(scenario: Scenario, resolved: ResolvedScenario): ScenarioBlocks {
  return new ScenarioBlocks(resolved.seed, scenarioGen(scenario), resolved.edits);
}
