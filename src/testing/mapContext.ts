// A map context for the layer tests (Map 1a): an Adventure world with a given book.
import { createPlayerRecord, type GameMode } from '../actions/playerRecord';
import type { WorldProgress } from '../progress/progress';
import { PROGRESS_TABLES, TASKS, type Task } from '../progress/tables';
import type { MapContext } from '../radar/layers/rules';
import { NO_AREAS, NO_FLAGS, type PlaceLookup } from '../story/conditions';

/** The tasks before `id` in book order (and, with `through`, that one too) as done. */
export function doneBefore(id: number, through = false): number[] {
  const at = TASKS.findIndex((t) => t.id === id);
  return TASKS.slice(0, through ? at + 1 : at).map((t) => t.id);
}

export function task(id: number): Task {
  const t = TASKS.find((x) => x.id === id);
  if (!t) throw new Error(`no task ${id}`);
  return t;
}

export function mapContext(patch: {
  done?: number[];
  mode?: GameMode;
  gen?: number;
  tracked?: Task | null;
  xp?: number;
  ring?: number;
  inRoom?: boolean;
  items?: number[];
  flags?: ReadonlySet<string>;
  places?: PlaceLookup;
}): MapContext {
  const mode = patch.mode ?? 'gathering';
  const progress: WorldProgress = { done: patch.done ?? [], counts: [] };
  const record = { ...createPlayerRecord(mode), xp: patch.xp ?? 0 };
  const inventory = (patch.items ?? []).map((item) => ({ item, count: 1 }));
  const ctx: MapContext = {
    progress: mode === 'creative' ? null : progress,
    tables: PROGRESS_TABLES,
    record,
    tracked: patch.tracked ?? null,
    mode,
    gen: patch.gen ?? 4,
    feet: { x: 0, y: 70, z: 0 },
    playerRing: patch.ring ?? 0,
    spawn: { x: 0, z: 0 },
    inRoom: patch.inRoom ?? false,
    inventory,
    flags: patch.flags ?? NO_FLAGS,
    time: 0.25,
    areas: NO_AREAS,
    ...(patch.places ? { places: patch.places } : {}),
  };
  return ctx;
}
