// A story's layout (Kit 1b): its placed templates, markers in world cells, resolved areas and start.
import { WORLD_HEIGHT } from '../game/config';
import { Block } from '../world/blocks';
import { type Area, type CellBox, type OpenCell, inBox, normalBox } from './areas';
import type { Rotation } from './templates/orient';
import { type PlacedTemplate, placeTemplate, worldMarker } from './templates/stamp';
import { type Cell3, KEEP, type Template, parseTemplate } from './templates/template';
import { toLocal } from './templates/orient';

/**
 * A template placed by a story (plan 6.11): `at` is the lowest corner of the oriented box;
 * with `onSurface` its y is an offset added to the base terrain's `heightAt` at the
 * footprint's centre column.
 */
export interface StoryPlacement {
  readonly id: string;
  readonly template: Template;
  readonly at: Cell3;
  readonly rotation: Rotation;
  readonly mirror?: boolean;
  readonly onSurface?: boolean;
}

/**
 * A box of a story area: world cells, or a template marker (`'<placement>.<marker>'`),
 * grown by `margin` cells horizontally and, with `top`, reaching up to the world top.
 */
export type AreaBox =
  CellBox | { readonly marker: string; readonly margin?: number; readonly top?: true };

/** A story area as written in story data (boxes may name markers). */
export interface StoryArea extends Omit<Area, 'boxes' | 'open'> {
  readonly boxes: readonly AreaBox[];
  /** Trial 1a: named cells of a protected area that take blocks (a marker: its lowest cell). */
  readonly open?: readonly { readonly at: StartAt; readonly blocks: OpenCell['blocks'] }[];
}

/** Where a story starts: a feet cell, or a marker whose lowest cell is the feet cell. */
export type StartAt = Cell3 | string;

/**
 * A cell named by story data (Story 1a: `blockAt`, story chests): the cell itself, or a
 * marker's lowest cell; null for an unknown marker.
 */
export function refCell(at: StartAt, layout: StoryLayout): Cell3 | null {
  if (typeof at !== 'string') return at;
  const m = layout.markers.get(at);
  return m ? m.from : null;
}

/** Trial 1c: the campfires of the placed templates, in world cells (the fixed fires). */
export function campfireCells(layout: StoryLayout): Cell3[] {
  const out: Cell3[] = [];
  for (const { box } of layout.placed) {
    for (let y = box.from[1]; y <= box.to[1]; y++) {
      for (let z = box.from[2]; z <= box.to[2]; z++) {
        for (let x = box.from[0]; x <= box.to[0]; x++) {
          if (overlayBlockAt(layout, x, y, z) === Block.CAMPFIRE) out.push([x, y, z]);
        }
      }
    }
  }
  return out;
}

/** A marker in world cells. */
export type WorldMarker = CellBox & { readonly closed: boolean };

export interface StoryLayout {
  readonly placed: readonly PlacedTemplate[];
  /** Every marker by its full name `'<placement>.<marker>'`. */
  readonly markers: ReadonlyMap<string, WorldMarker>;
  /** The story's areas with markers resolved to cell boxes. */
  readonly areas: readonly Area[];
  /** The boxes whose caves are filled (Story 3 H7, `Story.filled`). */
  readonly filled: readonly CellBox[];
  /** The start feet cell (the story's spawn). */
  readonly start: Cell3;
  /** Placements, markers or boxes that could not be resolved (`checkStory` refuses them). */
  readonly errors: readonly string[];
}

/** The parts of a story the layout reads (keeps this module free of `story.ts`). */
export interface LayoutSource {
  readonly placements?: readonly StoryPlacement[];
  readonly areas: readonly StoryArea[];
  readonly filled?: readonly string[];
  readonly start: { readonly at: StartAt };
}

/** The base terrain's surface height (the top block's y) of a column. */
export type HeightAt = (x: number, z: number) => number;

/** Builds a story's layout; never throws (problems go into `errors`). */
export function buildLayout(story: LayoutSource, heightAt: HeightAt): StoryLayout {
  const errors: string[] = [];
  const placed: PlacedTemplate[] = [];
  const markers = new Map<string, WorldMarker>();
  for (const p of story.placements ?? []) {
    const parse = parseTemplate(p.template);
    if (!parse.ok) {
      errors.push(`placement "${p.id}": ${parse.errors.join('; ')}`);
      continue;
    }
    const t = parse.template;
    const orientation = { rotation: p.rotation, mirror: p.mirror === true };
    let origin: Cell3 = p.at;
    if (p.onSurface) {
      // The footprint's centre column of the oriented box.
      const turned = p.rotation === 90 || p.rotation === 270;
      const sx = turned ? t.sz : t.sx;
      const sz = turned ? t.sx : t.sz;
      const cx = p.at[0] + Math.floor((sx - 1) / 2);
      const cz = p.at[2] + Math.floor((sz - 1) / 2);
      origin = [p.at[0], heightAt(cx, cz) + p.at[1], p.at[2]];
    }
    const placement = placeTemplate(p.id, t, origin, orientation);
    placed.push(placement);
    for (const [name, box] of t.markers)
      markers.set(`${p.id}.${name}`, worldMarker(placement, box));
  }
  const areas: Area[] = story.areas.map((area) => {
    const boxes: CellBox[] = [];
    for (const box of area.boxes) {
      if (!('marker' in box)) {
        boxes.push(box);
        continue;
      }
      const m = markers.get(box.marker);
      if (!m) {
        errors.push(`area "${area.id}": unknown marker "${box.marker}"`);
        continue;
      }
      const grow = box.margin ?? 0;
      boxes.push({
        from: [m.from[0] - grow, m.from[1], m.from[2] - grow],
        to: [m.to[0] + grow, box.top ? WORLD_HEIGHT - 1 : m.to[1], m.to[2] + grow],
      });
    }
    const { open: named, ...rest } = area;
    if (!named) return { ...rest, boxes };
    const open: OpenCell[] = [];
    for (const o of named) {
      const cell = typeof o.at === 'string' ? markers.get(o.at)?.from : o.at;
      if (cell) open.push({ at: cell, blocks: o.blocks });
      else errors.push(`area "${area.id}": unknown open cell "${String(o.at)}"`);
    }
    return { ...rest, boxes, open };
  });
  let start: Cell3 = [0, 0, 0];
  const at = story.start.at;
  if (typeof at === 'string') {
    const m = markers.get(at);
    if (m) start = m.from;
    else errors.push(`start: unknown marker "${at}"`);
  } else {
    start = at;
  }
  const filled: CellBox[] = [];
  for (const id of story.filled ?? []) {
    const area = areas.find((a) => a.id === id);
    if (area) filled.push(...area.boxes.map(normalBox));
    else errors.push(`filled: unknown area "${id}"`);
  }
  return { placed, markers, areas, filled, start, errors };
}

const layouts = new WeakMap<LayoutSource, StoryLayout>();

/**
 * A story's layout, cached per story object. `heightAt` must be the story's base terrain's
 * (the same for every caller, so whichever call builds it first is right for all).
 */
export function storyLayout(story: LayoutSource, heightAt: HeightAt): StoryLayout {
  const known = layouts.get(story);
  if (known) return known;
  const layout = buildLayout(story, heightAt);
  layouts.set(story, layout);
  return layout;
}

const local: [number, number] = [0, 0];

/**
 * Whether the overlay writes cell (x, y, z) over the base's ores (plan 6.8, the radar on
 * generator 5): a template cell other than `keep`, or a cell above a `clearAbove` box. The
 * foundation fills only non-solid cells, so it never covers an ore.
 */
export function overlayWrites(layout: StoryLayout, x: number, y: number, z: number): boolean {
  for (const p of layout.placed) {
    const b = p.box;
    if (x < b.from[0] || x > b.to[0] || z < b.from[2] || z > b.to[2]) continue;
    if (y > b.to[1]) {
      if (p.template.clearAbove) return true;
      continue;
    }
    if (y < b.from[1]) continue;
    const t = p.template;
    toLocal(x - p.origin[0], z - p.origin[2], t.sx, t.sz, p.orientation, local);
    if (t.cells[((y - b.from[1]) * t.sz + local[1]) * t.sx + local[0]] !== KEEP) return true;
  }
  return false;
}

/**
 * The block a placed template writes into cell (x, y, z) (Kit 1c: a sign's cell must hold a
 * sign block), or null where no template cell other than `keep` lies.
 */
export function overlayBlockAt(
  layout: StoryLayout,
  x: number,
  y: number,
  z: number,
): number | null {
  for (const p of layout.placed) {
    const b = p.box;
    if (x < b.from[0] || x > b.to[0] || z < b.from[2] || z > b.to[2]) continue;
    if (y < b.from[1] || y > b.to[1]) continue;
    const t = p.template;
    toLocal(x - p.origin[0], z - p.origin[2], t.sx, t.sz, p.orientation, local);
    const id = t.cells[((y - b.from[1]) * t.sz + local[1]) * t.sx + local[0]];
    if (id !== KEEP) return id;
  }
  return null;
}

/** Whether a natural place there is gone: under a placement's box or in ground that was filled. */
export function noPlaceAt(layout: StoryLayout, x: number, y: number, z: number): boolean {
  return inPlacement(layout, x, y, z) || layout.filled.some((b) => inBox(b, x, y, z));
}

/** Whether cell (x, y, z) lies in a placement's box (radar places there are left out). */
export function inPlacement(layout: StoryLayout, x: number, y: number, z: number): boolean {
  for (const p of layout.placed) {
    const b = p.box;
    if (
      x >= b.from[0] &&
      x <= b.to[0] &&
      y >= b.from[1] &&
      y <= b.to[1] &&
      z >= b.from[2] &&
      z <= b.to[2]
    )
      return true;
  }
  return false;
}
