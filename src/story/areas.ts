// Areas of a story (Kit 1a): named sets of inclusive cell boxes and a column index to find them.
import type { AreaLookup } from './conditions';

/** An inclusive cell box in world cells. */
export interface CellBox {
  readonly from: readonly [number, number, number];
  readonly to: readonly [number, number, number];
}

/** A named region (plan 6.4). Protection (`protect`) comes with Kit 1b. */
export interface Area {
  readonly id: string;
  readonly boxes: readonly CellBox[];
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
export class AreaIndex implements AreaLookup {
  readonly areas: readonly Area[];
  private readonly byId = new Map<string, number>();
  private readonly columns = new Map<number, Entry[]>();
  private readonly scratch: Area[] = [];

  constructor(areas: readonly Area[]) {
    this.areas = areas;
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
