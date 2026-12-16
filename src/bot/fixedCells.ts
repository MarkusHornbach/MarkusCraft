// Story 2b: the unbreakable cells a story's templates put into the world, for the bot's straight ways.
import { Block, getBlockDef } from '../world/blocks';
import type { CellBox } from '../story/areas';
import { type StoryLayout, overlayBlockAt } from '../story/layout';

type Cell = readonly [number, number, number];

/**
 * The cells of a story's placements that hold an unbreakable block (wardstones, signs): the
 * bot breaks everything on its straight way, so such a cell there ends the run. Built once
 * per layout; `crosses` follows `Bot.goTo`'s way (the longer axis first, one column at a
 * time) through the band from the lower height minus one to the higher plus two.
 */
export class FixedCells {
  /** Column key → the heights of its unbreakable cells. */
  private readonly columns = new Map<number, number[]>();
  /** The boxes of the placements that hold any, for a quick test. */
  readonly boxes: CellBox[] = [];

  constructor(layout: StoryLayout) {
    for (const p of layout.placed) {
      const b = p.box;
      let any = false;
      for (let x = b.from[0]; x <= b.to[0]; x++)
        for (let z = b.from[2]; z <= b.to[2]; z++)
          for (let y = b.from[1]; y <= b.to[1]; y++) {
            const id = overlayBlockAt(layout, x, y, z);
            if (id === null || id === Block.AIR || getBlockDef(id).breakable) continue;
            const key = columnKey(x, z);
            const ys = this.columns.get(key);
            if (ys) ys.push(y);
            else this.columns.set(key, [y]);
            any = true;
          }
      if (any) this.boxes.push(b);
    }
  }

  get size(): number {
    return this.columns.size;
  }

  /** Whether an unbreakable cell lies in the column between `lo` and `hi` (inclusive). */
  inColumn(x: number, z: number, lo: number, hi: number): boolean {
    const ys = this.columns.get(columnKey(x, z));
    return ys !== undefined && ys.some((y) => y >= lo && y <= hi);
  }

  /** Whether the column's unbreakable cells in the band are only the target cell itself. */
  private onlyAt(x: number, z: number, y: number): boolean {
    const ys = this.columns.get(columnKey(x, z)) ?? [];
    return ys.every((v) => v === y || v < y - 1 || v > y + 2);
  }

  /** Whether `goTo`'s straight way from `from` to `to` meets an unbreakable cell. */
  crosses(from: Cell, to: Cell): boolean {
    if (this.columns.size === 0) return false;
    let [x, , z] = from;
    const [tx, ty, tz] = to;
    const minX = Math.min(x, tx);
    const maxX = Math.max(x, tx);
    const minZ = Math.min(z, tz);
    const maxZ = Math.max(z, tz);
    const near = this.boxes.some(
      (b) => b.from[0] <= maxX && minX <= b.to[0] && b.from[2] <= maxZ && minZ <= b.to[2],
    );
    if (!near) return false;
    // Level and up, the way breaks the feet and head cells (a step up one more); down, the
    // staircase breaks one below as well. The floor of a level way stays.
    const lo = ty < from[1] ? ty - 1 : Math.min(from[1], ty);
    const hi = Math.max(from[1], ty) + 2;
    for (let guard = 0; guard < 4096 && (x !== tx || z !== tz); guard++) {
      if (Math.abs(tx - x) >= Math.abs(tz - z)) x += Math.sign(tx - x);
      else z += Math.sign(tz - z);
      const last = x === tx && z === tz;
      if (
        last ? this.inColumn(x, z, lo, hi) && !this.onlyAt(x, z, ty) : this.inColumn(x, z, lo, hi)
      )
        return true;
    }
    return false;
  }

  /** The first box of a placement with unbreakable cells the straight way enters, or null. */
  firstBox(from: Cell, to: Cell): { box: CellBox; before: [number, number] } | null {
    let [x, , z] = from;
    const [tx, , tz] = to;
    for (let guard = 0; guard < 4096 && (x !== tx || z !== tz); guard++) {
      const px = x;
      const pz = z;
      if (Math.abs(tx - x) >= Math.abs(tz - z)) x += Math.sign(tx - x);
      else z += Math.sign(tz - z);
      for (const b of this.boxes) {
        if (x >= b.from[0] - 2 && x <= b.to[0] + 2 && z >= b.from[2] - 2 && z <= b.to[2] + 2)
          return { box: b, before: [px, pz] };
      }
    }
    return null;
  }
}

function columnKey(x: number, z: number): number {
  return (x + 0x8000) * 0x10000 + (z + 0x8000);
}
