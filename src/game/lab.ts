// Lab worlds (Lab 1a): the in-memory world of a test scenario; never stored.
import { BOOK_VERSION, SAVE_FORMAT_VERSION } from './config';
import type { WorldMeta } from '../save/saveFormat';
import { resolveScenario } from '../scenarios/resolve';
import type { ResolvedScenario, Scenario } from '../scenarios/types';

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
} {
  const resolved = resolveScenario(scenario);
  const meta: WorldMeta = {
    // Never stored: the id only has to differ from stored worlds' (they start with digits).
    id: `lab-${scenario.id}`,
    name: labWorldName(scenario),
    seed: resolved.seed,
    mode: 'gathering',
    generatorVersion: resolved.gen,
    options: resolved.options,
    formatVersion: SAVE_FORMAT_VERSION,
    createdMs: 0,
    playedMs: 0,
    time: resolved.time,
    pose: { ...resolved.pose },
    moveMode: 'walk',
    player: resolved.record,
    guests: [],
    progress: resolved.progress,
    book: BOOK_VERSION,
  };
  // The resolved edits stay as they were: the world gets its own copy.
  const edits = new Map([...resolved.edits].map(([k, v]) => [k, new Map(v)]));
  return { lab: { scenario, resolved }, meta, edits };
}
