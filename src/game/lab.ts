// Lab worlds (Lab 1a): the in-memory world of a test scenario; never stored.
import { BOOK_VERSION, SAVE_FORMAT_VERSION } from './config';
import type { PlayerRecord } from '../actions/playerRecord';
import { maxHealthOf } from '../health/maxHealth';
import { allowedCount } from '../hunting/foodLimit';
import { addItems } from '../items/inventory';
import type { WorldMeta } from '../save/saveFormat';
import { ScenarioBlocks } from '../scenarios/blocks';
import { type BlockReader, giveCount } from '../scenarios/devTools';
import { resolveScenario, scenarioStory } from '../scenarios/resolve';
import type { ResolvedScenario, Scenario } from '../scenarios/types';
import type { StoryRules } from '../story/rules';
import type { WorldStates } from '../world/blockState';
import type { World } from '../world/World';
import { toChunkCoord } from '../world/chunk';

/** The world name of a lab world: the pause menu's title line. */
export function labWorldName(scenario: Scenario): string {
  return `Test lab: ${scenario.name}`;
}

/** A lab world being played: its scenario and what it resolved to. */
export interface LabWorld {
  readonly scenario: Scenario;
  readonly resolved: ResolvedScenario;
}

/**
 * The record and blocks of a scenario's world. Resolved anew every time, so a restart
 * starts from scratch (the world takes the edit map over and changes it).
 */
export function labWorld(scenario: Scenario): {
  lab: LabWorld;
  meta: WorldMeta;
  edits: Map<string, Map<number, number>>;
  states: WorldStates;
} {
  const resolved = resolveScenario(scenario);
  const story = scenarioStory(scenario);
  const meta: WorldMeta = {
    // Never stored: the id only has to differ from stored worlds' (they start with digits).
    id: `lab-${scenario.id}`,
    name: labWorldName(scenario),
    seed: resolved.seed,
    mode: 'gathering',
    generatorVersion: resolved.gen,
    // A story scenario's world keeps its base in its story record (Kit 1a).
    options: story ? null : resolved.options,
    formatVersion: SAVE_FORMAT_VERSION,
    createdMs: 0,
    playedMs: 0,
    time: resolved.time,
    pose: { ...resolved.pose },
    moveMode: 'walk',
    player: resolved.record,
    guests: [],
    progress: resolved.progress,
    book: story ? 1 : BOOK_VERSION,
    story: story ? { id: story.id, version: story.version, base: story.base } : null,
    flags: [],
  };
  // The resolved edits and states stay as they were: the world gets its own copy.
  const edits = new Map([...resolved.edits].map(([k, v]) => [k, new Map(v)]));
  const states: WorldStates = new Map([...resolved.states].map(([k, v]) => [k, new Map(v)]));
  return { lab: { scenario, resolved }, meta, edits, states };
}

/** The record door of the dev tools (Lab 1b): a lab world's `LocalSession`. */
export interface LabRecordDoor {
  readonly record: PlayerRecord;
  replaceRecord?: (record: PlayerRecord) => void;
}

/**
 * "Give" of the dev tools: one full stack of the item, past the action layer (allowed for
 * lab worlds only; `pipeline.test.ts` lists this file), food only up to the story's limit
 * (Trial 1c). Returns false if not all of it fitted.
 */
export function labGive(door: LabRecordDoor, item: number, rules?: StoryRules): boolean {
  const count = allowedCount(door.record.slots, item, giveCount(item), rules?.foodMax);
  const added = addItems(door.record.slots, item, count);
  if (added.left === count || !door.replaceRecord) return false;
  door.replaceRecord({ ...door.record, slots: added.slots });
  return added.left === 0 && count === giveCount(item);
}

/** "Heal" of the dev tools: full health, past the action layer (lab worlds only). */
export function labHeal(door: LabRecordDoor, rules?: StoryRules): void {
  const health = maxHealthOf(door.record, rules);
  if (door.replaceRecord) door.replaceRecord({ ...door.record, health });
}

/** The flag door of the dev tools (Kit 1a): a story lab world's `LocalSession`. */
export interface LabFlagDoor {
  changeFlags?: (set: readonly string[], clear: readonly string[]) => void;
}

/**
 * A flag row of the dev tools' "Story" section: sets or clears the flag past the triggers
 * (allowed for lab worlds only; `pipeline.test.ts` names this file the only caller).
 */
export function labSetFlag(door: LabFlagDoor, flag: string, on: boolean): void {
  door.changeFlags?.(on ? [flag] : [], on ? [] : [flag]);
}

/** Story 1a: a story scenario's `flags`, set through the same door when its world loads. */
export function labSetFlags(door: LabFlagDoor, flags: readonly string[]): void {
  if (flags.length > 0) door.changeFlags?.(flags, []);
}

/**
 * The blocks the dev tools look at: the open world where it has the chunk, the generated
 * terrain elsewhere (a jump to a place whose chunks are not loaded yet).
 */
export function labReader(world: World): BlockReader {
  const terrain = new ScenarioBlocks(world.seed, world.gen);
  return {
    get: (x, y, z) =>
      world.hasChunk(toChunkCoord(x), toChunkCoord(z))
        ? world.getBlock(x, y, z)
        : terrain.get(x, y, z),
  };
}
