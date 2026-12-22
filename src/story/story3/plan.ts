// A drawing board for the Old Works (Trial 1e): cells named as seen on the way in, by steps ahead of the gate and to the right.
import { STORY3_ROTATION, WORKS_CENTRE_Z, WORKS_GATE_X } from './site';
import type { StoryPlacement } from '../layout';
import { Sketch } from '../story2/sketch';
import type { Cell3, PaletteEntry, Template, TemplateMarker } from '../templates/template';

/** A cell of the Works: steps ahead of the gate's front row, the world's y, steps right of its middle. */
export type WorkCell = readonly [ahead: number, y: number, right: number];

/** The feet's height on the Works' floor; the floor blocks lie one below. */
export const FEET_Y = 52;

/** One template drawn in `WorkCell`s; its box is inclusive. */
export class WorksPlan {
  private readonly sketch: Sketch;
  readonly markers: Record<string, TemplateMarker> = {};

  constructor(
    readonly id: string,
    readonly from: WorkCell,
    readonly to: WorkCell,
    fill: string,
  ) {
    this.sketch = new Sketch(to[2] - from[2] + 1, to[1] - from[1] + 1, to[0] - from[0] + 1, fill);
  }

  /** The template's own cell: drawn with the gate in the south (`STORY3_ROTATION`). */
  local([a, y, r]: WorkCell): Cell3 {
    return [r - this.from[2], y - this.from[1], this.to[0] - a];
  }

  set(cell: WorkCell, ch: string): this {
    this.sketch.set(...this.local(cell), ch);
    return this;
  }

  box(from: WorkCell, to: WorkCell, ch: string): this {
    this.sketch.box(this.local(from), this.local(to), ch);
    return this;
  }

  /** A room: its shell of `wall` one block thick, air inside; `from` and `to` are inside. */
  room(from: WorkCell, to: WorkCell, wall: string): this {
    const lo = from.map((v, i) => Math.min(v, to[i]));
    const hi = from.map((v, i) => Math.max(v, to[i]));
    this.box([lo[0] - 1, lo[1] - 1, lo[2] - 1], [hi[0] + 1, hi[1] + 1, hi[2] + 1], wall);
    return this.box(from, to, '.');
  }

  mark(name: string, from: WorkCell, to: WorkCell = from, closed = false): this {
    this.markers[name] = {
      from: this.local(from),
      to: this.local(to),
      ...(closed ? { closed: true as const } : {}),
    };
    return this;
  }

  template(palette: Readonly<Record<string, PaletteEntry>>, foundation?: number): Template {
    return {
      id: `s3-${this.id}`,
      palette,
      layers: this.sketch.layers(),
      ...(foundation === undefined ? {} : { foundation }),
      clearAbove: true,
      markers: this.markers,
    };
  }

  placement(template: Template): StoryPlacement {
    return {
      id: this.id,
      template,
      at: [WORKS_GATE_X + this.from[0], this.from[1], WORKS_CENTRE_Z + this.from[2]],
      rotation: STORY3_ROTATION,
    };
  }
}
