// Templates (Kit 1b): hand-built structures as text layers, their parse and validation.
import {
  TEMPLATE_MARKERS_MAX,
  TEMPLATE_MAX_X,
  TEMPLATE_MAX_Y,
  TEMPLATE_MAX_Z,
  TEMPLATE_PALETTE_MAX,
} from '../../game/config';
import { BLOCKS, Block } from '../../world/blocks';

/** A cell in template coordinates: x west → east, y bottom → top, z north → south. */
export type Cell3 = readonly [number, number, number];

/** What a palette character writes: a block id, `'air'` (clears) or `'keep'` (the base). */
export type PaletteEntry = number | 'air' | 'keep';

/** A named cell (`at`) or box (`from`, `to`, inclusive); `closed` marks a wall region. */
export interface TemplateMarker {
  readonly at?: Cell3;
  readonly from?: Cell3;
  readonly to?: Cell3;
  readonly closed?: true;
}

/**
 * A template (plan 6.11): `layers` bottom-up, each layer rows north → south (z), each row
 * characters west → east (x). `foundation` fills under the bottom layer down to the base
 * terrain; `clearAbove` removes the base above the template's box in its footprint.
 */
export interface Template {
  readonly id: string;
  readonly palette: Readonly<Record<string, PaletteEntry>>;
  readonly layers: readonly (readonly string[])[];
  readonly foundation?: number;
  readonly clearAbove?: boolean;
  readonly markers?: Readonly<Record<string, TemplateMarker>>;
}

/** The cell code of `'keep'` in `ParsedTemplate.cells`; block ids are 0–255. */
export const KEEP = -1;

/** A marker in template cells: always a box (`at` is a box of one cell). */
export interface MarkerBox {
  readonly from: Cell3;
  readonly to: Cell3;
  readonly closed: boolean;
}

/** A validated template: sizes, one code per cell (`KEEP` or a block id), markers as boxes. */
export interface ParsedTemplate {
  readonly id: string;
  readonly sx: number;
  readonly sy: number;
  readonly sz: number;
  /** Index `(y * sz + z) * sx + x`. */
  readonly cells: Int16Array;
  readonly foundation: number | null;
  readonly clearAbove: boolean;
  readonly markers: ReadonlyMap<string, MarkerBox>;
}

export type TemplateParse =
  | { readonly ok: true; readonly template: ParsedTemplate }
  | { readonly ok: false; readonly errors: readonly string[] };

/** Template and marker names: kebab-case (a marker is named `<placement>.<marker>`). */
export const TEMPLATE_NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** The index of template cell (x, y, z) in `cells`. */
export function cellIndex(t: ParsedTemplate, x: number, y: number, z: number): number {
  return (y * t.sz + z) * t.sx + x;
}

function isBlockId(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && BLOCKS[value] !== undefined;
}

function isCell(value: unknown): value is Cell3 {
  return Array.isArray(value) && value.length === 3 && value.every(Number.isInteger);
}

/** Parses and validates a template (plan 6.11): refuses unknown characters, ragged rows, limits. */
export function parseTemplate(t: Template): TemplateParse {
  const errors: string[] = [];
  if (!TEMPLATE_NAME.test(t.id)) errors.push(`bad template id "${t.id}"`);
  const codes = new Map<string, number>();
  const keys = Object.keys(t.palette);
  if (keys.length > TEMPLATE_PALETTE_MAX) {
    errors.push(`more than ${TEMPLATE_PALETTE_MAX} palette entries`);
  }
  for (const key of keys) {
    const entry = t.palette[key];
    if ([...key].length !== 1) errors.push(`palette key "${key}" is not one character`);
    if (entry === 'air') codes.set(key, Block.AIR);
    else if (entry === 'keep') codes.set(key, KEEP);
    else if (isBlockId(entry) && entry !== Block.WATER) codes.set(key, entry);
    else errors.push(`palette "${key}": unknown block ${String(entry)}`);
  }
  const sy = t.layers.length;
  const sz = t.layers[0]?.length ?? 0;
  const sx = t.layers[0]?.[0]?.length ?? 0;
  if (sy === 0 || sz === 0 || sx === 0) errors.push('empty template');
  if (sx > TEMPLATE_MAX_X || sy > TEMPLATE_MAX_Y || sz > TEMPLATE_MAX_Z) {
    errors.push(`larger than ${TEMPLATE_MAX_X} × ${TEMPLATE_MAX_Y} × ${TEMPLATE_MAX_Z}`);
  }
  if (t.foundation !== undefined && (!isBlockId(t.foundation) || t.foundation === Block.AIR)) {
    errors.push(`bad foundation ${String(t.foundation)}`);
  }
  const big = errors.length > 0 && sx * sy * sz > TEMPLATE_MAX_X * TEMPLATE_MAX_Y * TEMPLATE_MAX_Z;
  const cells = new Int16Array(big ? 0 : sx * sy * sz);
  if (!big) {
    t.layers.forEach((layer, y) => {
      if (layer.length !== sz) errors.push(`layer ${y} has ${layer.length} rows, not ${sz}`);
      layer.forEach((row, z) => {
        if (row.length !== sx) {
          errors.push(`layer ${y} row ${z} has ${row.length} characters, not ${sx}`);
          return;
        }
        if (z >= sz) return;
        for (let x = 0; x < sx; x++) {
          const code = codes.get(row[x]);
          if (code === undefined) {
            errors.push(`layer ${y} row ${z}: unknown character "${row[x]}"`);
            continue;
          }
          cells[(y * sz + z) * sx + x] = code;
        }
      });
    });
  }
  const markers = new Map<string, MarkerBox>();
  const names = Object.keys(t.markers ?? {});
  if (names.length > TEMPLATE_MARKERS_MAX) errors.push(`more than ${TEMPLATE_MARKERS_MAX} markers`);
  const inside = (c: Cell3): boolean =>
    c[0] >= 0 && c[0] < sx && c[1] >= 0 && c[1] < sy && c[2] >= 0 && c[2] < sz;
  for (const name of names) {
    const m = t.markers?.[name];
    if (!m) continue;
    if (!TEMPLATE_NAME.test(name)) errors.push(`bad marker name "${name}"`);
    const from = m.at ?? m.from;
    const to = m.at ?? m.to;
    if (!isCell(from) || !isCell(to) || (m.at !== undefined) === (m.from !== undefined)) {
      errors.push(`marker "${name}" needs either at or from and to`);
      continue;
    }
    if (!inside(from) || !inside(to)) {
      errors.push(`marker "${name}" lies outside the template`);
      continue;
    }
    markers.set(name, {
      from: [Math.min(from[0], to[0]), Math.min(from[1], to[1]), Math.min(from[2], to[2])],
      to: [Math.max(from[0], to[0]), Math.max(from[1], to[1]), Math.max(from[2], to[2])],
      closed: m.closed === true,
    });
  }
  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    template: {
      id: t.id,
      sx,
      sy,
      sz,
      cells,
      foundation: t.foundation ?? null,
      clearAbove: t.clearAbove === true,
      markers,
    },
  };
}

const parsed = new WeakMap<Template, ParsedTemplate>();

/** A template's parse, cached; throws for an invalid one (`checkStory` refuses those first). */
export function templateOf(t: Template): ParsedTemplate {
  const known = parsed.get(t);
  if (known) return known;
  const result = parseTemplate(t);
  if (!result.ok) throw new Error(`Template ${t.id}: ${result.errors.join('; ')}`);
  parsed.set(t, result.template);
  return result.template;
}
