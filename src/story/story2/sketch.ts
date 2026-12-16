// A template builder for the chapter `story-2` (Story 2b): boxes and cells drawn into text layers.
import type { Cell3 } from '../templates/template';

/**
 * A grid of palette characters (x west → east, y bottom → top, z north → south) that starts
 * filled with one character; `layers()` gives the template's text layers. Pure, and only
 * used while the chapter's templates are built at module load.
 */
export class Sketch {
  private readonly grid: string[][][];

  constructor(
    readonly sx: number,
    readonly sy: number,
    readonly sz: number,
    fill: string,
  ) {
    this.grid = Array.from({ length: sy }, () =>
      Array.from({ length: sz }, () => Array.from({ length: sx }, () => fill)),
    );
  }

  /** Sets one cell; cells outside the grid are ignored, so shapes may be clipped. */
  set(x: number, y: number, z: number, ch: string): this {
    if (x < 0 || y < 0 || z < 0 || x >= this.sx || y >= this.sy || z >= this.sz) return this;
    this.grid[y][z][x] = ch;
    return this;
  }

  get(x: number, y: number, z: number): string {
    return this.grid[y][z][x];
  }

  /** Fills the inclusive box between two cells. */
  box(from: Cell3, to: Cell3, ch: string): this {
    for (let y = Math.min(from[1], to[1]); y <= Math.max(from[1], to[1]); y++)
      for (let z = Math.min(from[2], to[2]); z <= Math.max(from[2], to[2]); z++)
        for (let x = Math.min(from[0], to[0]); x <= Math.max(from[0], to[0]); x++)
          this.set(x, y, z, ch);
    return this;
  }

  /** Sets every cell of a horizontal disc (centre column, radius) at height y. */
  disc(cx: number, cz: number, y: number, r: number, ch: string): this {
    for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++)
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
        if ((x - cx) ** 2 + (z - cz) ** 2 <= r * r) this.set(x, y, z, ch);
    return this;
  }

  /** Replaces `from` by `to` in every cell `pick` accepts. */
  replace(from: string, to: string, pick: (x: number, y: number, z: number) => boolean): this {
    for (let y = 0; y < this.sy; y++)
      for (let z = 0; z < this.sz; z++)
        for (let x = 0; x < this.sx; x++)
          if (this.grid[y][z][x] === from && pick(x, y, z)) this.grid[y][z][x] = to;
    return this;
  }

  layers(): string[][] {
    return this.grid.map((layer) => layer.map((row) => row.join('')));
  }
}
