// The map's layer catalogue (Map 1a): one plain-data row per layer, in priority order. What a
// layer shows, how it is drawn, how far it reaches and when it is revealed all come from here.
import {
  MAP_ORE_RANGE,
  RADAR_CIRCLE_CAMPS,
  RADAR_CIRCLE_PER_KIND,
  RADAR_CIRCLE_PLACES,
  RADAR_MAP_CAMPS,
  RADAR_MAP_PER_KIND,
  RADAR_MAP_PLACES,
} from '../../game/config';
import { SPECIES, speciesById } from '../../creatures/species';
import { getItemDef } from '../../items/items';
import { FEATURES, PROGRESS_TABLES, type ProgressTables } from '../../progress/tables';
import { Block } from '../../world/blocks';
import { ORE_KINDS, type OreKind } from '../../world/generation/ores';
import { eachRule, type ElementFilter, type MapRule } from './rules';
import { isFlagName } from '../../story/flags';
import { isTimeRange } from '../../story/conditions';
import { RING_BORDERS } from '../../text/common';
import { type HelpText, type Shown, type UiFn, type UiText, t, tHelp } from '../../text/text';

/** Symbols differ by shape, so colour is never the only difference. */
export type LayerShape =
  | 'dot'
  | 'diamond'
  | 'square'
  | 'triangle'
  | 'chest'
  | 'camp'
  // Map 1b: animal camps (a Tufthop's ears, a Bramblebuck's antler, else a paw), the
  // player, the spawn's flag, the ring border's dashed line.
  | 'ears'
  | 'antler'
  | 'paw'
  | 'player'
  | 'flag'
  | 'border'
  // Map 1b: a task's target, a flag in the tracker's colour with a pulsing ring.
  | 'target'
  // Camp 1b: the bound campfire, a small flame.
  | 'flame'
  // Kit 1b: a story mark (a pennant: a triangle on a pole), a protected area's footprint.
  | 'pennant'
  | 'zone';

export type LayerCategory = 'resource' | 'place' | 'creature' | 'player' | 'marker' | 'overlay';

/**
 * Where a layer's elements come from: ores from `VeinIndex`, places from `PlaceIndex`; the
 * scan covers those. Map 1b: `self` (the player's arrow), `spawn` (the world's spawn),
 * `rings` (the ring borders, an overlay), `players` (the room's others) and `target` (a task's target)
 * come from the map context in the shell.
 */
export type LayerSource =
  | 'veins'
  | 'places'
  | 'camps'
  | 'self'
  | 'players'
  | 'spawn'
  | 'rings'
  | 'target'
  // Kit 1b: a story world's marks and protected areas, from the shell.
  | 'marks'
  | 'zones'
  // Camp 1b: the player's bound campfire, from the shell.
  | 'respawn';

/** The sources `scanRadar` looks up (the rest come from the map context). */
export const SCANNED_SOURCES: readonly LayerSource[] = ['veins', 'places', 'camps'];

export type LayerView = 'circle' | 'map';

/** How the focus (the tracked task) narrows a layer on the circle. */
export type LayerFocus = 'mineTarget' | 'huntSpecies';

export interface LayerSymbol {
  readonly shape: LayerShape;
  /** Fill and rim colour as 0xRRGGBB. */
  readonly colour: number;
  readonly rim: number;
}

export interface MapLayer {
  /** Stable key, used by the settings (toggles), the test API and the screens. */
  readonly key: string;
  readonly category: LayerCategory;
  readonly source: LayerSource;
  /** The ore block of a `veins` layer; -1 otherwise. */
  readonly block: number;
  /** The species of a `camps` layer (Map 1b); absent otherwise. */
  readonly species?: number;
  /** The legend text ("Coal"). */
  readonly label: UiText;
  /** The creature a `camps` layer names: `layerLabel` puts it in the language of signs and help. */
  readonly creature?: HelpText;
  readonly symbol: LayerSymbol;
  /** The overlap rule: lower wins (marker 0, player 1, place / camp 2, resource 3). */
  readonly priority: number;
  /** Elements per view at most. */
  readonly limits: { readonly circle: number; readonly map: number };
  /** `zoom`: the view's radius; a number: at most that far at every zoom. */
  readonly range: 'zoom' | number;
  /** On or off in the toggles before the player changes it. */
  readonly default: boolean;
  readonly reveal: MapRule;
  /** Drawn whatever the toggle says while this holds. */
  readonly forced?: MapRule;
  readonly focus?: LayerFocus;
  /** An element filter (Map 1b: task targets). */
  readonly filter?: ElementFilter;
  readonly views: readonly LayerView[];
  /** False: no legend row and no toggle (the player's own arrow). Default true. */
  readonly legend?: false;
}

const CAMP_OF: UiFn<[creature: string]> = {
  en: (creature) => `${creature} camp`,
  de: (creature) => `${creature}-Lager`,
};

/** The legend text: a label of the interface, the creature in it named as signs and help do. */
export function layerLabel(layer: MapLayer): Shown {
  return layer.creature ? t(CAMP_OF, tHelp(layer.creature)) : t(layer.label);
}

const BOTH: readonly LayerView[] = ['circle', 'map'];
const RADAR: MapRule = { feature: 'radar' };
const ORE_LIMITS = { circle: RADAR_CIRCLE_PER_KIND, map: RADAR_MAP_PER_KIND } as const;
const PLACE_LIMITS = { circle: RADAR_CIRCLE_PLACES, map: RADAR_MAP_PLACES } as const;

/**
 * The symbols of the animal camp layers by species id (Map 1b): a shape of its own each, so
 * colour is never the only difference. A future species without a row gets a paw.
 */
const ANIMAL_SYMBOLS: Readonly<Record<number, LayerSymbol>> = {
  1: { shape: 'ears', colour: 0xf2e6c8, rim: 0x4a3420 },
  2: { shape: 'antler', colour: 0xc89058, rim: 0x24140a },
};
const PAW: LayerSymbol = { shape: 'paw', colour: 0xa8d080, rim: 0x1c2a10 };

/**
 * One layer per animal species of `SPECIES` (decision 8), generated from the table so a
 * future species is one row there: key `animal<id>`, "<Name> camp", revealed with the radar
 * from chapter 6 on or (Polish 5, any book) from the chapter of a hunt task of its species on,
 * narrowed on the circle by a tracked `hunt` task of its species.
 */
function animalLayers(): MapLayer[] {
  return SPECIES.filter((s) => !s.hostile).map((s) => ({
    key: `animal${s.id}`,
    category: 'creature' as const,
    source: 'camps' as const,
    block: -1,
    species: s.id,
    label: { en: CAMP_OF.en(s.label.en), de: CAMP_OF.de(s.label.de) },
    creature: s.label,
    symbol: ANIMAL_SYMBOLS[s.id] ?? PAW,
    priority: 2,
    limits: { circle: RADAR_CIRCLE_CAMPS, map: RADAR_MAP_CAMPS },
    range: 'zoom' as const,
    default: true,
    reveal: { all: [RADAR, { any: [{ chapterReached: 6 }, { huntReached: s.id }] }] },
    focus: 'huntSpecies' as const,
    views: BOTH,
  }));
}

export const MAP_LAYERS: readonly MapLayer[] = [
  {
    key: 'coal',
    category: 'resource',
    source: 'veins',
    block: Block.COAL_ORE,
    label: { en: 'Coal', de: 'Kohle' },
    symbol: { shape: 'dot', colour: 0x2a2a2a, rim: 0xe0e0e0 },
    priority: 3,
    limits: ORE_LIMITS,
    range: MAP_ORE_RANGE,
    default: true,
    reveal: RADAR,
    focus: 'mineTarget',
    views: BOTH,
  },
  {
    key: 'iron',
    category: 'resource',
    source: 'veins',
    block: Block.IRON_ORE,
    label: { en: 'Iron', de: 'Eisen' },
    symbol: { shape: 'diamond', colour: 0xd9a46c, rim: 0x3b2614 },
    priority: 3,
    limits: ORE_LIMITS,
    range: MAP_ORE_RANGE,
    default: true,
    reveal: RADAR,
    focus: 'mineTarget',
    views: BOTH,
  },
  {
    key: 'shaft',
    category: 'place',
    source: 'places',
    block: -1,
    label: { en: 'Shaft', de: 'Schacht' },
    symbol: { shape: 'square', colour: 0xc8a070, rim: 0x2a1a0c },
    priority: 2,
    limits: PLACE_LIMITS,
    range: 'zoom',
    default: true,
    reveal: { all: [RADAR, { generator: 3 }] },
    views: BOTH,
  },
  {
    key: 'cave',
    category: 'place',
    source: 'places',
    block: -1,
    label: { en: 'Cave', de: 'Höhle' },
    symbol: { shape: 'triangle', colour: 0xd0d4da, rim: 0x1c2026 },
    priority: 2,
    limits: PLACE_LIMITS,
    range: 'zoom',
    default: true,
    reveal: { all: [RADAR, { generator: 3 }] },
    views: BOTH,
  },
  {
    // Generator 4's loot chests while they hold items: a filled amber square with a dark
    // band, unlike the shaft's hollow square; a guarded one has a red frame.
    key: 'chest',
    category: 'place',
    source: 'places',
    block: -1,
    label: { en: 'Chest', de: 'Truhe' },
    symbol: { shape: 'chest', colour: 0xf0a020, rim: 0x2a1600 },
    priority: 2,
    limits: PLACE_LIMITS,
    range: 'zoom',
    default: true,
    reveal: { all: [RADAR, { generator: 4 }] },
    views: BOTH,
  },
  {
    // Generator 4's Snarlstump camps: three red claw strokes on a dark disc.
    key: 'camp',
    category: 'place',
    source: 'places',
    block: -1,
    label: { en: 'Camp', de: 'Lager' },
    symbol: { shape: 'camp', colour: 0xd83a2a, rim: 0x1a0806 },
    priority: 2,
    limits: PLACE_LIMITS,
    range: 'zoom',
    default: true,
    reveal: { all: [RADAR, { generator: 4 }] },
    views: BOTH,
  },
  ...animalLayers(),
  {
    // Map 1b: the other members of a room at their drawn poses, an arrow in each one's
    // look colour (the symbol's colour is the rim arrows' fallback).
    key: 'players',
    category: 'player',
    source: 'players',
    block: -1,
    label: { en: 'Players', de: 'Spieler' },
    symbol: { shape: 'player', colour: 0xf0f0f0, rim: 0x101010 },
    priority: 1,
    limits: { circle: 3, map: 3 },
    range: 'zoom',
    default: true,
    reveal: { inRoom: true },
    views: BOTH,
  },
  {
    // Map 1b: the world's spawn, a flag on a pole; the map only.
    key: 'spawn',
    category: 'marker',
    source: 'spawn',
    block: -1,
    label: { en: 'Spawn', de: 'Startpunkt' },
    symbol: { shape: 'flag', colour: 0xf4f4f4, rim: 0x1a1a1a },
    priority: 2,
    limits: { circle: 1, map: 1 },
    range: 'zoom',
    default: true,
    reveal: RADAR,
    views: ['map'],
  },
  {
    // Camp 1b: the player's bound campfire ("Your campfire"), a small flame; nothing while unbound.
    key: 'respawn',
    category: 'marker',
    source: 'respawn',
    block: -1,
    label: { en: 'Your campfire', de: 'Dein Lagerfeuer' },
    symbol: { shape: 'flame', colour: 0xff9a2a, rim: 0x3a1500 },
    priority: 1,
    limits: { circle: 1, map: 1 },
    range: 'zoom',
    default: true,
    reveal: RADAR,
    views: BOTH,
  },
  {
    // Map 1b: the ring borders around the spawn, bold dashed lines (an overlay): amber for
    // the safe zone's edge, red further out (owner, 2026-12-05).
    key: 'borders',
    category: 'overlay',
    source: 'rings',
    block: -1,
    label: RING_BORDERS,
    symbol: { shape: 'border', colour: 0xf0b030, rim: 0xe0402a },
    priority: 9,
    limits: { circle: 0, map: 0 },
    range: 'zoom',
    default: true,
    reveal: RADAR,
    views: BOTH,
  },
  {
    // Map 1b: the tracked task's target (tasks 27 and 30), forced while one was found.
    key: 'target',
    category: 'marker',
    source: 'target',
    block: -1,
    label: { en: 'Target', de: 'Ziel' },
    symbol: { shape: 'target', colour: 0xffd27f, rim: 0x2a1c00 },
    priority: 0,
    limits: { circle: 1, map: 1 },
    range: 'zoom',
    default: true,
    reveal: { hasTarget: true },
    forced: { hasTarget: true },
    views: BOTH,
  },
  {
    // Kit 1b: the footprints of the protected areas whose protection holds, outlined
    // translucent regions on the map (not the circle).
    key: 'zones',
    category: 'overlay',
    source: 'zones',
    block: -1,
    label: { en: 'Protected areas', de: 'Schutzgebiete' },
    symbol: { shape: 'zone', colour: 0xe0402a, rim: 0x2a0806 },
    priority: 9,
    limits: { circle: 0, map: 0 },
    range: 'zoom',
    default: true,
    reveal: { storyWorld: true },
    views: ['map'],
  },
  {
    // Kit 1b: the story's marks whose reveal holds, a violet pennant on a pole.
    key: 'marks',
    category: 'marker',
    source: 'marks',
    block: -1,
    label: { en: 'Story marks', de: 'Orte der Geschichte' },
    symbol: { shape: 'pennant', colour: 0xb070f0, rim: 0x1c0830 },
    priority: 2,
    limits: { circle: RADAR_CIRCLE_CAMPS, map: RADAR_MAP_CAMPS },
    range: 'zoom',
    default: true,
    reveal: { storyWorld: true },
    views: BOTH,
  },
  {
    // Map 1b: the player's own arrow, always drawn on top; no legend row.
    key: 'self',
    category: 'player',
    source: 'self',
    block: -1,
    label: { en: 'You', de: 'Du' },
    symbol: { shape: 'player', colour: 0xffffff, rim: 0x000000 },
    priority: 1,
    limits: { circle: 0, map: 0 },
    range: 'zoom',
    default: true,
    reveal: { always: true },
    forced: { always: true },
    views: BOTH,
    legend: false,
  },
];

/** The red frame of a guarded chest's symbol (Phase 9 part E1). */
export const GUARDED_FRAME = 0xe0302a;

/** The keys a catalogue may use (Map 1b adds its own). */
export const LAYER_KEYS: readonly string[] = [
  'coal',
  'iron',
  'shaft',
  'cave',
  'chest',
  'camp',
  ...SPECIES.filter((s) => !s.hostile).map((s) => `animal${s.id}`),
  'players',
  'spawn',
  'respawn',
  'borders',
  'target',
  'zones',
  'marks',
  'self',
];

export const ORE_LAYERS: readonly MapLayer[] = MAP_LAYERS.filter((l) => l.source === 'veins');
export const PLACE_LAYERS: readonly MapLayer[] = MAP_LAYERS.filter((l) => l.source === 'places');
export const CAMP_LAYERS: readonly MapLayer[] = MAP_LAYERS.filter((l) => l.source === 'camps');

export function layerByKey(key: string): MapLayer | undefined {
  return MAP_LAYERS.find((l) => l.key === key);
}

/** The generator's row of an ore layer (its veins, height range and order). */
export function oreKindOf(layer: MapLayer): OreKind {
  const ore = ORE_KINDS.find((o) => o.block === layer.block);
  if (!ore) throw new Error(`No ore kind for layer ${layer.key}`);
  return ore;
}

/** A layer's reach in a view of radius `zoom`. */
export function rangeOf(layer: MapLayer, zoom: number): number {
  return layer.range === 'zoom' ? zoom : Math.min(zoom, layer.range);
}

/**
 * The static check of a catalogue (like `checkTables`): unknown or duplicate keys, and
 * unknown tasks, chapters, items and features in its rules. Empty: valid.
 */
export function checkLayers(
  layers: readonly MapLayer[],
  tables: ProgressTables = PROGRESS_TABLES,
  keys: readonly string[] = LAYER_KEYS,
): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const layer of layers) {
    if (!keys.includes(layer.key)) errors.push(`unknown layer key "${layer.key}"`);
    if (seen.has(layer.key)) errors.push(`duplicate layer key "${layer.key}"`);
    seen.add(layer.key);
    if (layer.views.length === 0) errors.push(`layer "${layer.key}" has no view`);
    const check = (rule: MapRule) =>
      eachRule(rule, (r) => {
        if ('feature' in r && !FEATURES.includes(r.feature))
          errors.push(`layer "${layer.key}": unknown feature "${String(r.feature)}"`);
        if ('taskDone' in r && !tables.tasks.some((t) => t.id === r.taskDone))
          errors.push(`layer "${layer.key}": unknown task ${r.taskDone}`);
        if ('chapterReached' in r && !tables.chapters.some((c) => c.id === r.chapterReached))
          errors.push(`layer "${layer.key}": unknown chapter ${r.chapterReached}`);
        if ('huntReached' in r && !speciesById(r.huntReached))
          errors.push(`layer "${layer.key}": unknown species ${r.huntReached}`);
        if ('hasItem' in r && !getItemDef(r.hasItem))
          errors.push(`layer "${layer.key}": unknown item ${r.hasItem}`);
        // Kit 1a: the story kinds (a flag name, a time range within the day).
        if ('flag' in r && !isFlagName(r.flag))
          errors.push(`layer "${layer.key}": bad flag name "${r.flag}"`);
        if ('time' in r && !isTimeRange(r.time))
          errors.push(`layer "${layer.key}": bad time range ${JSON.stringify(r.time)}`);
        if ('inArea' in r && !isFlagName(r.inArea))
          errors.push(`layer "${layer.key}": bad area id "${r.inArea}"`);
        // Story 1a: the map has no block reader.
        if ('blockAt' in r) errors.push(`layer "${layer.key}": blockAt is not for map rules`);
        // Trial 1a: nor any plates.
        if ('campBeaten' in r) errors.push(`layer "${layer.key}": campBeaten is not for map rules`);
        // Story 3 H3, A2: nor what was built, the light, or where the others are.
        for (const kind of ['covered', 'blockIn', 'foodIn', 'lightAt', 'anyIn'])
          if (kind in r) errors.push(`layer "${layer.key}": ${kind} is not for map rules`);
        if ('pressed' in r) errors.push(`layer "${layer.key}": pressed is not for map rules`);
        if ('pulled' in r) errors.push(`layer "${layer.key}": pulled is not for map rules`);
      });
    check(layer.reveal);
    if (layer.forced) check(layer.forced);
  }
  return errors;
}
