// Areas of a story (Kit 1a): named cell boxes, a column index to find them, protection (Kit 1b).
import { SEEN_RANGE } from '../game/config';
import type { AreaLookup, Condition } from './conditions';

/** An inclusive cell box in world cells. */
export interface CellBox {
  readonly from: readonly [number, number, number];
  readonly to: readonly [number, number, number];
}

/**
 * A named region (plan 6.4). With `protect` (Kit 1b, plan 6.10) its cells refuse breaking
 * and placing while that condition holds.
 */
export interface Area {
  readonly id: string;
  readonly boxes: readonly CellBox[];
  readonly protect?: Condition;
  /** Story 3 H5: the map never draws its outline, whatever protects it. */
  readonly secret?: true;
  /** Story 3 H10: the map draws this block at the area's lowest height instead of what stands there, for good. */
  readonly offMap?: number;
  /** Trial 1a: cells of a protected area that take blocks all the same. */
  readonly open?: readonly OpenCell[];
}

/**
 * Trial 1a: a named cell: one of `blocks` (`'any'`: every block) may be placed there, and
 * what was placed may be taken again.
 */
export interface OpenCell {
  readonly at: readonly [number, number, number];
  readonly blocks: 'any' | readonly number[];
}

/** An edit asked of a protected cell: a block to place there, or the placed one to take. */
export interface CellEdit {
  readonly kind: 'place' | 'take';
  readonly block: number;
}

/** Protection of cells (Kit 1b): `holds` evaluates a condition with the current state. */
export interface ProtectionLookup {
  /** Whether any area has a `protect` condition at all. */
  readonly anyProtect: boolean;
  /**
   * Whether cell (x, y, z) lies in an area whose `protect` condition holds now. With `edit`,
   * an area that names the cell open for that block does not count.
   */
  protectedAt(
    x: number,
    y: number,
    z: number,
    holds: (rule: Condition) => boolean,
    edit?: CellEdit,
  ): boolean;
  /** Story 3 H5: whether an area lists the cell as open for `block`, whatever protects it now. */
  isOpen(x: number, y: number, z: number, block: number): boolean;
}

/** Side of an index column in cells: boxes are listed per 16 × 16 column they touch. */
const COLUMN = 16;

/** Whether cell (x, y, z) lies in a box (inclusive on every side). */
export function inBox(box: CellBox, x: number, y: number, z: number): boolean {
  const [x0, y0, z0] = box.from;
  const [x1, y1, z1] = box.to;
  return (
    x >= Math.min(x0, x1) &&
    x <= Math.max(x0, x1) &&
    y >= Math.min(y0, y1) &&
    y <= Math.max(y0, y1) &&
    z >= Math.min(z0, z1) &&
    z <= Math.max(z0, z1)
  );
}

/** A box with `from` ≤ `to` on every axis. */
export function normalBox(box: CellBox): CellBox {
  const [x0, y0, z0] = box.from;
  const [x1, y1, z1] = box.to;
  return {
    from: [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)],
    to: [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)],
  };
}

interface Entry {
  readonly area: number;
  readonly box: CellBox;
}

/**
 * The areas of one story with a per-column index of their boxes (plan 6.4): `areaAt` and
 * `contains` look at one column's short list and allocate nothing per call.
 */
export class AreaIndex implements AreaLookup, ProtectionLookup {
  readonly areas: readonly Area[];
  readonly anyProtect: boolean;
  private readonly byId = new Map<string, number>();
  private readonly columns = new Map<number, Entry[]>();
  private readonly scratch: Area[] = [];
  /** The open cells of each area that has some: `x,y,z` → what may be placed. */
  private readonly opened = new Map<number, Map<string, OpenCell['blocks']>>();

  constructor(areas: readonly Area[]) {
    this.areas = areas;
    this.anyProtect = areas.some((a) => a.protect !== undefined);
    areas.forEach((area, i) => {
      this.byId.set(area.id, i);
      if (area.open) {
        this.opened.set(i, new Map(area.open.map((o) => [o.at.join(','), o.blocks])));
      }
      for (const raw of area.boxes) {
        const box = normalBox(raw);
        const cx0 = Math.floor(box.from[0] / COLUMN);
        const cx1 = Math.floor(box.to[0] / COLUMN);
        const cz0 = Math.floor(box.from[2] / COLUMN);
        const cz1 = Math.floor(box.to[2] / COLUMN);
        for (let cz = cz0; cz <= cz1; cz++) {
          for (let cx = cx0; cx <= cx1; cx++) {
            const key = columnKey(cx, cz);
            let list = this.columns.get(key);
            if (!list) this.columns.set(key, (list = []));
            list.push({ area: i, box });
          }
        }
      }
    });
  }

  has(id: string): boolean {
    return this.byId.has(id);
  }

  contains(id: string, x: number, y: number, z: number): boolean {
    const want = this.byId.get(id);
    if (want === undefined) return false;
    const list = this.columns.get(columnKey(Math.floor(x / COLUMN), Math.floor(z / COLUMN)));
    if (!list) return false;
    for (const e of list) if (e.area === want && inBox(e.box, x, y, z)) return true;
    return false;
  }

  /**
   * Whether cell (x, y, z) is protected (plan 6.10): it lies in a box of an area with a
   * `protect` condition that `holds` and does not open the cell for `edit`. Looks at one
   * column's list; allocates nothing without `edit`.
   */
  protectedAt(
    x: number,
    y: number,
    z: number,
    holds: (rule: Condition) => boolean,
    edit?: CellEdit,
  ): boolean {
    if (!this.anyProtect) return false;
    const list = this.columns.get(columnKey(Math.floor(x / COLUMN), Math.floor(z / COLUMN)));
    if (!list) return false;
    for (const e of list) {
      const rule = this.areas[e.area].protect;
      if (rule === undefined || !inBox(e.box, x, y, z) || !holds(rule)) continue;
      if (edit && this.opens(e.area, x, y, z, edit.block)) continue;
      return true;
    }
    return false;
  }

  isOpen(x: number, y: number, z: number, block: number): boolean {
    for (const area of this.opened.keys()) if (this.opens(area, x, y, z, block)) return true;
    return false;
  }

  private opens(area: number, x: number, y: number, z: number, block: number): boolean {
    const blocks = this.opened.get(area)?.get(`${x},${y},${z}`);
    return blocks !== undefined && (blocks === 'any' || blocks.includes(block));
  }

  /**
   * The areas containing cell (x, y, z), in table order. The returned list is reused by the
   * next call: copy it to keep it.
   */
  areaAt(x: number, y: number, z: number): readonly Area[] {
    const out = this.scratch;
    out.length = 0;
    const list = this.columns.get(columnKey(Math.floor(x / COLUMN), Math.floor(z / COLUMN)));
    if (!list) return out;
    for (const e of list) {
      const area = this.areas[e.area];
      if (inBox(e.box, x, y, z) && !out.includes(area)) out.push(area);
    }
    if (out.length > 1) out.sort((a, b) => (this.byId.get(a.id) ?? 0) - (this.byId.get(b.id) ?? 0));
    return out;
  }
}

/** One number per index column (columns within ±2²⁰ of the origin). */
function columnKey(cx: number, cz: number): number {
  return (cx + 1048576) * 2097152 + (cz + 1048576);
}

/** The areas whose outline the map draws only once somebody was near them. */
export function outlinedAreas(areas: readonly Area[]): Area[] {
  return areas.filter((a) => a.protect !== undefined && a.secret !== true);
}

/** Whether feet are within `SEEN_RANGE` blocks of one of an area's boxes. */
export function nearArea(
  area: { readonly boxes: readonly CellBox[] },
  feet: { readonly x: number; readonly y: number; readonly z: number },
): boolean {
  const p = [feet.x, feet.y, feet.z];
  return area.boxes.some(({ from, to }) => {
    let sum = 0;
    for (let i = 0; i < 3; i++) {
      const lo = Math.min(from[i], to[i]);
      const hi = Math.max(from[i], to[i]) + 1;
      const d = p[i] < lo ? lo - p[i] : p[i] > hi ? p[i] - hi : 0;
      sum += d * d;
    }
    return sum <= SEEN_RANGE * SEEN_RANGE;
  });
}
