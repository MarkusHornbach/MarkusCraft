// Placed templates (Kit 1b): world boxes, markers in world cells, and stamping into a chunk.
import { CHUNK_SIZE, WORLD_HEIGHT } from '../../game/config';
import { BLOCK_SOLID, Block } from '../../world/blocks';
import type { CellBox } from '../areas';
import { type Orientation, orientedSize, toLocal, toPlaced } from './orient';
import { type Cell3, KEEP, type MarkerBox, type ParsedTemplate } from './template';

/** A template placed in the world: `origin` is the box's lowest corner (x, y, z). */
export interface PlacedTemplate {
  readonly id: string;
  readonly template: ParsedTemplate;
  readonly orientation: Orientation;
  readonly origin: Cell3;
  /** The oriented footprint's x and z size. */
  readonly sx: number;
  readonly sz: number;
  /** The placed box, inclusive. */
  readonly box: CellBox;
}

/** Places a parsed template with its lowest corner at `origin` in an orientation. */
export function placeTemplate(
  id: string,
  template: ParsedTemplate,
  origin: Cell3,
  orientation: Orientation,
): PlacedTemplate {
  const [sx, sz] = orientedSize(template.sx, template.sz, orientation);
  return {
    id,
    template,
    orientation,
    origin,
    sx,
    sz,
    box: {
      from: origin,
      to: [origin[0] + sx - 1, origin[1] + template.sy - 1, origin[2] + sz - 1],
    },
  };
}

/** A template cell (x, y, z) of a placement in world cells. */
export function worldCell(p: PlacedTemplate, x: number, y: number, z: number): Cell3 {
  const out: [number, number] = [0, 0];
  toPlaced(x, z, p.template.sx, p.template.sz, p.orientation, out);
  return [p.origin[0] + out[0], p.origin[1] + y, p.origin[2] + out[1]];
}

/** A template marker of a placement as a world box (inclusive, lowest corner first). */
export function worldMarker(p: PlacedTemplate, marker: MarkerBox): CellBox & { closed: boolean } {
  const a = worldCell(p, marker.from[0], marker.from[1], marker.from[2]);
  const b = worldCell(p, marker.to[0], marker.to[1], marker.to[2]);
  return {
    from: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2])],
    to: [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[2], b[2])],
    closed: marker.closed,
  };
}

/** Whether a placement's footprint (with what clears above and fills below) touches a chunk. */
export function touchesChunk(p: PlacedTemplate, cx: number, cz: number): boolean {
  const x0 = cx * CHUNK_SIZE;
  const z0 = cz * CHUNK_SIZE;
  return (
    p.box.to[0] >= x0 &&
    p.box.from[0] < x0 + CHUNK_SIZE &&
    p.box.to[2] >= z0 &&
    p.box.from[2] < z0 + CHUNK_SIZE
  );
}

const scratch: [number, number] = [0, 0];

/**
 * Writes the placements' cells into a chunk's block data (plan 6.11), before lighting: per
 * column, `clearAbove` empties the cells above the box, the template's cells (all but
 * `keep`) are written, and `foundation` fills the non-solid cells under the box down to the
 * first solid base block. Each column reads only its own cells, so chunk borders agree in
 * any generation order. No allocation per cell.
 */
export function stampChunk(
  placed: readonly PlacedTemplate[],
  cx: number,
  cz: number,
  blocks: Uint8Array,
): void {
  const x0 = cx * CHUNK_SIZE;
  const z0 = cz * CHUNK_SIZE;
  const layer = CHUNK_SIZE * CHUNK_SIZE;
  for (const p of placed) {
    if (!touchesChunk(p, cx, cz)) continue;
    const t = p.template;
    const fromX = Math.max(p.box.from[0], x0);
    const toX = Math.min(p.box.to[0], x0 + CHUNK_SIZE - 1);
    const fromZ = Math.max(p.box.from[2], z0);
    const toZ = Math.min(p.box.to[2], z0 + CHUNK_SIZE - 1);
    const y0 = p.box.from[1];
    const y1 = p.box.to[1];
    for (let wz = fromZ; wz <= toZ; wz++) {
      for (let wx = fromX; wx <= toX; wx++) {
        const column = wx - x0 + (wz - z0) * CHUNK_SIZE;
        toLocal(wx - p.origin[0], wz - p.origin[2], t.sx, t.sz, p.orientation, scratch);
        const lx = scratch[0];
        const lz = scratch[1];
        if (t.clearAbove) {
          for (let y = Math.max(0, y1 + 1); y < WORLD_HEIGHT; y++) blocks[column + y * layer] = 0;
        }
        for (let ty = 0; ty < t.sy; ty++) {
          const y = y0 + ty;
          if (y < 0 || y >= WORLD_HEIGHT) continue;
          const code = t.cells[(ty * t.sz + lz) * t.sx + lx];
          if (code !== KEEP) blocks[column + y * layer] = code;
        }
        if (t.foundation !== null) {
          for (let y = Math.min(y0, WORLD_HEIGHT) - 1; y >= 0; y--) {
            const at = column + y * layer;
            if (BLOCK_SOLID[blocks[at]] === 1 && blocks[at] !== Block.LEAVES) break;
            blocks[at] = t.foundation;
          }
        }
      }
    }
  }
}
