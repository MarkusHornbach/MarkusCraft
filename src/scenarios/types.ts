// Lab scenarios (Lab 1a): the plain data a scenario is made of and what it resolves to.
import type { PlayerRecord } from '../actions/playerRecord';
import type { WorldProgress } from '../progress/progress';
import type { WorldStates } from '../world/blockState';
import type { WorldOptions } from '../world/generation/worldOptions';

/**
 * Where a scenario's set-up is built: a place the world code computes (generators are
 * frozen, so an anchor never moves). The anchor cell is a feet cell.
 */
export type NamedAnchor =
  'spawn' | 'lootChest' | 'caveMouth' | 'ravine' | 'shaftChamber' | 'guardedChamber' | 'mapView';

/**
 * A named place, or (Kit 1b, story scenarios only) a story marker `'<placement>.<marker>'`
 * whose lowest cell is the anchor.
 */
export type Anchor = NamedAnchor | { readonly marker: string };

/** An anchor's name for messages: the place, or the marker's full name. */
export function anchorName(anchor: Anchor): string {
  return typeof anchor === 'string' ? anchor : `marker ${anchor.marker}`;
}

export const ANCHORS: readonly NamedAnchor[] = [
  'spawn',
  'lootChest',
  'caveMouth',
  'ravine',
  'shaftChamber',
  'guardedChamber',
  'mapView',
];

/** A cell relative to another one, in blocks. */
export interface Offset {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** One block, or a box of blocks (both corners included), relative to the anchor. */
export type BlockPlacement =
  | { readonly at: Offset; readonly block: number }
  | { readonly from: Offset; readonly to: Offset; readonly block: number };

/** A camp of one species, its centre relative to the stand cell. */
export interface ScenarioCamp {
  readonly species: number;
  readonly at: Offset;
  readonly count: number;
  /** A hostile species' strength (Phase 9 part D), 1 or 2; default 1. */
  readonly tier?: 1 | 2;
}

/** A ready-made situation of the test lab: plain data, an entry of `SCENARIOS`. */
export interface Scenario {
  /** Stable, kebab-case, at most 24 characters; used in URLs and device tests, never reused. */
  readonly id: string;
  /** Card title, at most 24 characters. */
  readonly name: string;
  /** "What to try", at most 70 characters. */
  readonly line: string;
  /** Absent with `story` (the story's seed). */
  readonly seed?: number;
  /** The generator version (only versions that exist); absent with `story`. */
  readonly gen?: 2 | 3 | 4;
  /** Terrain and trees; default Balanced, Few; absent with `story`. */
  readonly options?: WorldOptions;
  /**
   * Kit 1a: the world is a generator 5 world of this story (its seed, base, start time and
   * book); `seed`, `gen`, `options` and `book` are then absent.
   */
  readonly story?: string;
  readonly anchor: Anchor;
  /** The player's feet cell relative to the anchor (default 0, 0, 0). */
  readonly stand?: Offset;
  /** Stand on the surface at the anchor + stand's x and z (stand's y is added to it). */
  readonly onSurface?: boolean;
  /** A cell to face (relative to the anchor), or the loot chest; default: north (yaw 0). */
  readonly look?: Offset | 'chest';
  /** Placed in order, later ones over earlier ones. */
  readonly blocks?: readonly BlockPlacement[];
  /** Language 1a: what a placed chest holds, from its first slot on (relative to the anchor). */
  readonly chests?: readonly {
    readonly at: Offset;
    readonly stacks: readonly { readonly item: number; readonly count: number }[];
  }[];
  /** Every task of chapters 1 to n − 1 done; default a fresh book. */
  readonly book?: {
    readonly openChapter: number;
    /** Guide 1c: every task of the book done but the last (the point just before the ending). */
    readonly leaveLast?: boolean;
  };
  /** The bar first, then the inventory. */
  readonly inventory?: readonly { readonly item: number; readonly count: number }[];
  /** 1 to full health, default full (20; Trial 1c: a story may count more by level). */
  readonly health?: number;
  /** Camp 1b: the record's respawn point, a cell relative to the anchor (a campfire stands there). */
  readonly respawn?: Offset;
  readonly camps?: readonly ScenarioCamp[];
  /** Time of day 0..1 (0 sunrise, 0.25 noon, 0.5 sunset), default 0.25. */
  readonly time?: number;
  /**
   * Story 1a (story scenarios only): flags set through the lab's flag door when the world
   * loads, so the scenario starts at that point of the story; each must be settable.
   */
  readonly flags?: readonly string[];
  /**
   * Trial 1f (story scenarios only): the story as its menu entry starts it: the start's look,
   * points, items and crafts, and the first chapter's page. `look`, `book`, `inventory` and
   * `health` are then absent.
   */
  readonly asNew?: boolean;
}

/** A camp in world columns. */
export interface ResolvedCamp {
  readonly species: number;
  readonly x: number;
  readonly z: number;
  readonly count: number;
  readonly tier: 1 | 2;
}

/** The inputs of a world load, worked out from a scenario. */
export interface ResolvedScenario {
  readonly seed: number;
  /** 2–4, or 5 for a story scenario. */
  readonly gen: 2 | 3 | 4 | 5;
  /** A story scenario's: its base's options. */
  readonly options: WorldOptions;
  /** The story of a story scenario (Kit 1a), else null. */
  readonly story: string | null;
  readonly time: number;
  readonly pose: {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly yaw: number;
    readonly pitch: number;
  };
  /** The feet cell of the pose. */
  readonly stand: Offset;
  readonly record: PlayerRecord;
  readonly progress: WorldProgress;
  /** The placed blocks as the edit map `World` and `loadWorld` take (chunk key → index → id). */
  readonly edits: Map<string, Map<number, number>>;
  /** Language 1a: the contents of the scenario's chests, as `World` and `loadWorld` take them. */
  readonly states: WorldStates;
  readonly camps: readonly ResolvedCamp[];
}
