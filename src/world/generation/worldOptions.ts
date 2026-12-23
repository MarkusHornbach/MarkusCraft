// World options (Phase 7 part A): terrain shape and tree level of a world, and its generator.
import { type UiText, t } from '../../text/text';

/**
 * The strings are written into saves and room messages. Like block ids they are
 * append-only: never rename or remove one (`worldOptions.test.ts` pins them).
 */
export const TERRAIN_SHAPES = ['flat', 'balanced', 'hilly'] as const;
export const TREE_DENSITIES = ['none', 'few', 'normal', 'many'] as const;

export type TerrainShape = (typeof TERRAIN_SHAPES)[number];
export type TreeDensity = (typeof TREE_DENSITIES)[number];

export interface WorldOptions {
  terrain: TerrainShape;
  trees: TreeDensity;
}

/**
 * The generator of a world: version 1 has no options, versions 2, 3 (caves, Phase 8 part
 * B2a) and 4 (loot chests, Phase 8 part B3b) take them.
 */
export type WorldGen =
  | { version: 1 }
  | { version: 2 | 3 | 4; options: WorldOptions }
  // Kit 1a: a story world, the story's frozen base plus its overlay (`src/story/overlay.ts`).
  | { version: 5; story: string; base: BaseGen };

/** A frozen generator a story may build on (Kit 1a): 2, 3 or 4 with options. */
export type BaseGen = { version: 2 | 3 | 4; options: WorldOptions };

export const DEFAULT_WORLD_OPTIONS: WorldOptions = { terrain: 'balanced', trees: 'few' };
export const CLASSIC_GEN: WorldGen = { version: 1 };

export const TERRAIN_LABELS: Record<TerrainShape, UiText> = {
  flat: { en: 'Flat', de: 'Flach' },
  balanced: { en: 'Balanced', de: 'Mittel' },
  hilly: { en: 'Hilly', de: 'Hügelig' },
};
export const TREE_LABELS: Record<TreeDensity, UiText> = {
  none: { en: 'No trees', de: 'Keine Bäume' },
  few: { en: 'Few trees', de: 'Wenig Bäume' },
  normal: { en: 'Normal trees', de: 'Normal viele Bäume' },
  many: { en: 'Many trees', de: 'Viele Bäume' },
};
/** Short labels of the form's buttons. */
export const TREE_BUTTON_LABELS: Record<TreeDensity, UiText> = {
  none: { en: 'None', de: 'Keine' },
  few: { en: 'Few', de: 'Wenig' },
  normal: { en: 'Normal', de: 'Normal' },
  many: { en: 'Many', de: 'Viele' },
};
/** How the world list names a generator 1 world. */
export const CLASSIC_LABEL: UiText = { en: 'Classic', de: 'Klassisch' };
/** Added to the world list's text of a generator 3 and 4 world. */
export const CAVES_LABEL: UiText = { en: 'Caves', de: 'Höhlen' };
/** Added after "Caves" to the world list's text of a generator 4 world. */
export const LOOT_LABEL: UiText = { en: 'Loot', de: 'Beute' };

export function isTerrainShape(value: unknown): value is TerrainShape {
  return typeof value === 'string' && (TERRAIN_SHAPES as readonly string[]).includes(value);
}

export function isTreeDensity(value: unknown): value is TreeDensity {
  return typeof value === 'string' && (TREE_DENSITIES as readonly string[]).includes(value);
}

/**
 * Result of reading stored or received options: `damaged` for anything malformed,
 * `newer` for well-formed strings this build does not know (written by a later build).
 */
export type OptionsCheck =
  { ok: true; options: WorldOptions } | { ok: false; error: 'damaged' | 'newer' };

/** Validates options from a save or a message. Never throws, never fills in a default. */
export function decodeWorldOptions(value: unknown): OptionsCheck {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { ok: false, error: 'damaged' };
  }
  const record = value as Record<string, unknown>;
  const { terrain, trees } = record;
  if (typeof terrain !== 'string' || typeof trees !== 'string') {
    return { ok: false, error: 'damaged' };
  }
  if (terrain.length === 0 || terrain.length > 32 || trees.length === 0 || trees.length > 32) {
    return { ok: false, error: 'damaged' };
  }
  if (!isTerrainShape(terrain) || !isTreeDensity(trees)) return { ok: false, error: 'newer' };
  return { ok: true, options: { terrain, trees } };
}

/** Generator versions this build can generate. */
export function isKnownGeneratorVersion(version: number): boolean {
  return version >= 1 && version <= 5;
}

/**
 * The generator of a stored world or a room's welcome: version 1 without options, a
 * known later version with them. Null if the pair does not fit together.
 */
export function worldGenOf(version: number, options: WorldOptions | null): WorldGen | null {
  if (version === 1) return options === null ? CLASSIC_GEN : null;
  if ((version === 2 || version === 3 || version === 4) && options !== null) {
    return { version, options };
  }
  return null;
}

/** The options of a generator, null for version 1. */
export function optionsOf(gen: WorldGen): WorldOptions | null {
  if (gen.version === 5) return gen.base.options;
  return gen.version === 1 ? null : gen.options;
}

/** The generator whose terrain a world has: a story world's base, otherwise itself. */
export function terrainGenOf(gen: WorldGen): Exclude<WorldGen, { version: 5 }> {
  return gen.version === 5 ? gen.base : gen;
}

export function sameWorldGen(a: WorldGen, b: WorldGen): boolean {
  if (a.version !== b.version) return false;
  if (a.version === 1 || b.version === 1) return true;
  if (a.version === 5 || b.version === 5) {
    return (
      a.version === 5 && b.version === 5 && a.story === b.story && sameWorldGen(a.base, b.base)
    );
  }
  return a.options.terrain === b.options.terrain && a.options.trees === b.options.trees;
}

/** A stable key of a generator, for caches. */
export function worldGenKey(gen: WorldGen): string {
  if (gen.version === 5) return `5:${gen.story}:${worldGenKey(gen.base)}`;
  return gen.version === 1 ? '1' : `${gen.version}:${gen.options.terrain}:${gen.options.trees}`;
}

/**
 * What the world list shows: "Balanced · Few trees", "Balanced · Few trees · Caves" for
 * version 3, "… · Caves · Loot" for version 4, or "Classic" for version 1.
 */
export function describeWorldGen(gen: WorldGen): string {
  if (gen.version === 1) return t(CLASSIC_LABEL);
  // A story world's line names its story (the world menu); this is its base's text.
  if (gen.version === 5) return describeWorldGen(gen.base);
  const text = `${t(TERRAIN_LABELS[gen.options.terrain])} · ${t(TREE_LABELS[gen.options.trees])}`;
  if (gen.version === 3) return `${text} · ${t(CAVES_LABEL)}`;
  if (gen.version === 4) return `${text} · ${t(CAVES_LABEL)} · ${t(LOOT_LABEL)}`;
  return text;
}

/** The F3 overlay's row: "Generator 2 · balanced · few", or "Generator 1". */
export function debugWorldGen(gen: WorldGen): string {
  if (gen.version === 1) return 'Generator 1';
  if (gen.version === 5) return `Generator 5 · ${gen.story} · on ${debugWorldGen(gen.base)}`;
  return `Generator ${gen.version} · ${gen.options.terrain} · ${gen.options.trees}`;
}
