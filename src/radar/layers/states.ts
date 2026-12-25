// Layer states (Map 1a): hidden, revealed or forced per layer from the reveal rules, the
// toggles and the dev overrides; the focus of the tracked task; the "New on the map" diff.
import { dropOf } from '../../items/hardness';
import { Item } from '../../items/items';
import type { ProgressOutcome } from '../../progress/progress';
import type { Task } from '../../progress/tables';
import { MAP_LAYERS, type LayerView, type MapLayer, layerLabel } from './catalogue';
import { evalRule, type MapContext } from './rules';
import { type Shown, type UiFn, t } from '../../text/text';

/** `hidden`: no legend row, not drawn; `revealed`: a toggle; `forced`: drawn always. */
export type LayerStateKind = 'hidden' | 'revealed' | 'forced';

export interface LayerState {
  readonly key: string;
  readonly state: LayerStateKind;
  /** The toggle (the layer's default unless the player changed it). */
  readonly on: boolean;
}

/** The dev tools' map section (plan 6.14): in memory only, never saved. */
export interface MapDev {
  readonly revealAll: boolean;
  /** Per layer key: force it or hide it (absent: automatic). */
  readonly layers: Readonly<Record<string, 'force' | 'hide'>>;
  /** Overrides the player's ring (null: automatic). */
  readonly ring: number | null;
  /** Overrides the focus: a layer key, `none`, or null (automatic). */
  readonly focus: string | null;
}

export const NO_DEV: MapDev = Object.freeze({
  revealAll: false,
  layers: {},
  ring: null,
  focus: null,
});

/** The dev tools' ring override, if any. */
function effectiveContext(ctx: MapContext, dev: MapDev): MapContext {
  return dev.ring === null ? ctx : { ...ctx, playerRing: dev.ring };
}

/** Whether the toggle of a layer is on: the stored difference, else the layer's default. */
export function toggleOf(layer: MapLayer, toggles: Readonly<Record<string, boolean>>): boolean {
  const stored = toggles[layer.key];
  return typeof stored === 'boolean' ? stored : layer.default;
}

/** Each layer's state, in catalogue order. Forced wins over hidden and revealed. */
export function layerStates(
  ctx: MapContext,
  toggles: Readonly<Record<string, boolean>>,
  dev: MapDev = NO_DEV,
  layers: readonly MapLayer[] = MAP_LAYERS,
): LayerState[] {
  const c = effectiveContext(ctx, dev);
  // A Creative world (no book) reveals every layer whose other conditions hold: it counts
  // as having every feature, chapter, task and level. This is the one place that rule lives.
  const complete = c.mode === 'creative';
  return layers.map((layer) => {
    const override = dev.layers[layer.key];
    let state: LayerStateKind;
    if (override === 'force') state = 'forced';
    else if (override === 'hide') state = 'hidden';
    else if (layer.forced && evalRule(layer.forced, c, complete)) state = 'forced';
    else if (dev.revealAll || evalRule(layer.reveal, c, complete)) state = 'revealed';
    else state = 'hidden';
    return { key: layer.key, state, on: toggleOf(layer, toggles) };
  });
}

/** Drawn: forced, or revealed with the toggle on. */
export function isDrawn(s: LayerState): boolean {
  return s.state === 'forced' || (s.state === 'revealed' && s.on);
}

/**
 * The focus of a tracked task: the key of the ore layer whose block drops a `mine` task's
 * target (through the drop table, with the best pickaxe in hand), or (Map 1b) the animal
 * camp layer of a `hunt` task's species; else null.
 */
export function focusOf(
  tracked: Task | null,
  layers: readonly MapLayer[] = MAP_LAYERS,
): string | null {
  if (!tracked) return null;
  if (tracked.type === 'hunt') {
    // Map 1b: a hunt narrows the circle's animal camps to its species.
    const camp = layers.find((l) => l.focus === 'huntSpecies' && l.species === tracked.target);
    return camp?.key ?? null;
  }
  if (tracked.type !== 'mine') return null;
  const layer = layers.find(
    (l) => l.focus === 'mineTarget' && dropOf(l.block, Item.IRON_PICKAXE)?.item === tracked.target,
  );
  return layer?.key ?? null;
}

/** The focus after the dev override (`none` turns it off). */
export function effectiveFocus(focus: string | null, dev: MapDev): string | null {
  if (dev.focus === null) return focus;
  return dev.focus === 'none' ? null : dev.focus;
}

/**
 * The layers a view draws, in catalogue order: not hidden, toggled on (or forced), of that
 * view. On the circle the focus narrows the layers with a `focus` rule to the focused one;
 * a forced layer is never narrowed away. The map ignores the focus.
 */
export function viewLayers(
  states: readonly LayerState[],
  view: LayerView,
  focus: string | null,
  layers: readonly MapLayer[] = MAP_LAYERS,
): MapLayer[] {
  const out: MapLayer[] = [];
  const focusLayer = focus === null ? undefined : layers.find((l) => l.key === focus);
  states.forEach((s, i) => {
    const layer = layers[i];
    if (!isDrawn(s) || !layer.views.includes(view)) return;
    if (
      view === 'circle' &&
      focusLayer?.focus !== undefined &&
      layer.focus === focusLayer.focus &&
      layer.key !== focus &&
      s.state !== 'forced'
    )
      return;
    out.push(layer);
  });
  return out;
}

/** The layers that are not hidden (the legend's rows and the scan's kinds). */
export function shownLayers(
  states: readonly LayerState[],
  layers: readonly MapLayer[] = MAP_LAYERS,
): MapLayer[] {
  return layers.filter((_, i) => states[i].state !== 'hidden');
}

/** The keys that went from hidden to revealed or forced, in catalogue order. */
export function newlyRevealed(
  before: readonly LayerState[],
  after: readonly LayerState[],
): string[] {
  const was = new Map(before.map((s) => [s.key, s.state]));
  return after
    .filter((s) => s.state !== 'hidden' && (was.get(s.key) ?? 'hidden') === 'hidden')
    .map((s) => s.key);
}

/** The notice line: "New on the map: Tufthop camp, Bramblebuck camp", or null. */
export function newOnMapText(
  keys: readonly string[],
  layers: readonly MapLayer[] = MAP_LAYERS,
): Shown | null {
  if (keys.length === 0) return null;
  const labels = keys.map((k) => {
    const layer = layers.find((l) => l.key === k);
    return layer ? layerLabel(layer) : k;
  });
  return t(NEW_ON_MAP, labels.join(', '));
}

const NEW_ON_MAP: UiFn<[names: string]> = {
  en: (names) => `New on the map: ${names}`,
  de: (names) => `Neu auf der Karte: ${names}`,
};

/**
 * The "New on the map" line of changed flags (Story 3 H5, a story's own layer rules), or null.
 * What a finished task reveals comes with the task (`progressMapLine`).
 */
export function flagsMapLine(
  before: MapContext,
  after: MapContext,
  layers: readonly MapLayer[],
): Shown | null {
  const was = layerStates(before, {}, NO_DEV, layers);
  return newOnMapText(newlyRevealed(was, layerStates(after, {}, NO_DEV, layers)), layers);
}

/** The outcomes that may reveal a layer by progress (plan 6.4). */
const PROGRESS_OUTCOMES: ReadonlySet<ProgressOutcome['kind']> = new Set([
  'taskDone',
  'chapterDone',
  'levelUp',
  'unlocked',
]);

/**
 * The "New on the map" line of a progress step, or null: the layers that the outcomes
 * revealed (states before and after the step, without toggles or dev overrides). Nothing
 * without a progress outcome (a load, a ring change, a change of the tracked task), and
 * nothing for the radar's own unlock, which says "Unlocked: Radar" already.
 */
export function progressMapLine(
  outcomes: readonly ProgressOutcome[],
  before: MapContext,
  after: MapContext,
  layers: readonly MapLayer[] = MAP_LAYERS,
): Shown | null {
  if (!outcomes.some((o) => PROGRESS_OUTCOMES.has(o.kind))) return null;
  const radar = outcomes.some(
    (o) => (o.kind === 'unlocked' || o.kind === 'levelUp') && o.features?.includes('radar'),
  );
  if (radar) return null;
  const was = layerStates(before, {}, NO_DEV, layers);
  const now = layerStates(after, {}, NO_DEV, layers);
  return newOnMapText(newlyRevealed(was, now), layers);
}
