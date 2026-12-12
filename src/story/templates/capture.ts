// Capture and compare (Kit 1b): a template from blocks, and the cells where blocks differ from one.
import { BLOCKS, Block } from '../../world/blocks';
import type { CellBox } from '../areas';
import { toPlaced } from './orient';
import type { PlacedTemplate } from './stamp';
import { type Cell3, KEEP, type PaletteEntry, type Template } from './template';

/** Anything that reads blocks by world cell. */
export interface CellReader {
  getBlock(x: number, y: number, z: number): number;
}

/** Characters a captured palette hands out, air first. */
const CHARS = '.#abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * A template of the blocks in a box (plan 6.11): one character per distinct block (air
 * `.`), layers bottom-up, rows north → south. Never `keep`; no markers.
 */
export function capture(reader: CellReader, box: CellBox, id: string): Template {
  const x0 = Math.min(box.from[0], box.to[0]);
  const y0 = Math.min(box.from[1], box.to[1]);
  const z0 = Math.min(box.from[2], box.to[2]);
  const x1 = Math.max(box.from[0], box.to[0]);
  const y1 = Math.max(box.from[1], box.to[1]);
  const z1 = Math.max(box.from[2], box.to[2]);
  const charOf = new Map<number, string>([[Block.AIR, '.']]);
  const palette: Record<string, PaletteEntry> = { '.': 'air' };
  const layers: string[][] = [];
  for (let y = y0; y <= y1; y++) {
    const rows: string[] = [];
    for (let z = z0; z <= z1; z++) {
      let row = '';
      for (let x = x0; x <= x1; x++) {
        const block = reader.getBlock(x, y, z);
        let ch = charOf.get(block);
        if (ch === undefined) {
          ch = CHARS[charOf.size] ?? '?';
          charOf.set(block, ch);
          palette[ch] = BLOCKS[block] ? block : Block.AIR;
        }
        row += ch;
      }
      rows.push(row);
    }
    layers.push(rows);
  }
  return { id, palette, layers };
}

/** One cell where the world differs from a placed template. */
export interface Mismatch {
  readonly at: Cell3;
  readonly want: number;
  readonly got: number;
}

export interface Comparison {
  readonly count: number;
  /** The first 8 mismatches, in template cell order. */
  readonly first: readonly Mismatch[];
}

/** The cells of a placed template (all but `keep`) whose block differs in the world. */
export function compare(reader: CellReader, p: PlacedTemplate): Comparison {
  const t = p.template;
  const out: [number, number] = [0, 0];
  const first: Mismatch[] = [];
  let count = 0;
  for (let y = 0; y < t.sy; y++) {
    for (let z = 0; z < t.sz; z++) {
      for (let x = 0; x < t.sx; x++) {
        const want = t.cells[(y * t.sz + z) * t.sx + x];
        if (want === KEEP) continue;
        toPlaced(x, z, t.sx, t.sz, p.orientation, out);
        const at: Cell3 = [p.origin[0] + out[0], p.origin[1] + y, p.origin[2] + out[1]];
        const got = reader.getBlock(at[0], at[1], at[2]);
        if (got === want) continue;
        count++;
        if (first.length < 8) first.push({ at, want, got });
      }
    }
  }
  return { count, first };
}
