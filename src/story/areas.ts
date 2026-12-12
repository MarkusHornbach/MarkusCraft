// Areas of a story (Kit 1a): named cell boxes, a column index to find them, protection (Kit 1b).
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
}

/** Protection of cells (Kit 1b): `holds` evaluates a condition with the current state. */
export interface ProtectionLookup {
  /** Whether any area has a `protect` condition at all. */
  readonly anyProtect: boolean;
  /** Whether cell (x, y, z) lies in an area whose `protect` condition holds now. */
  protectedAt(x: number, y: number, z: number, holds: (rule: Condition) => boolean): boolean;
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
function normal(box: CellBox): CellBox {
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

  constructor(areas: readonly Area[]) {
    this.areas = areas;
    this.anyProtect = areas.some((a) => a.protect !== undefined);
    areas.forEach((area, i) => {
      this.byId.set(area.id, i);
      for (const raw of area.boxes) {
        const box = normal(raw);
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
   * `protect` condition that `holds`. Looks at one column's list; allocates nothing.
   */
  protectedAt(x: number, y: number, z: number, holds: (rule: Condition) => boolean): boolean {
    if (!this.anyProtect) return false;
    const list = this.columns.get(columnKey(Math.floor(x / COLUMN), Math.floor(z / COLUMN)));
    if (!list) return false;
    for (const e of list) {
      const rule = this.areas[e.area].protect;
      if (rule !== undefined && inBox(e.box, x, y, z) && holds(rule)) return true;
    }
    return false;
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
