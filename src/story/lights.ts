// Story 3 A2: how bright a marker is, for `lightAt` conditions: from the first world that knows all of it. Pure.
import { isDay } from '../enemies/safeLight';
import { blockOf, skyOf } from '../world/light/lightRules';
import type { LightLookup } from './conditions';
import type { StoryLayout } from './layout';
import type { Cell3 } from './templates/template';

/** A world with stored light: packed light of a cell, null where it is not lit or out of date. */
export interface LightSource {
  getLight(x: number, y: number, z: number): number | null;
}

/** The cells of a marker (y, z, x ascending); none for an unknown one. */
export function markerCells(marker: string, layout: StoryLayout): readonly Cell3[] {
  const box = layout.markers.get(marker);
  const out: Cell3[] = [];
  if (!box) return out;
  for (let y = box.from[1]; y <= box.to[1]; y++)
    for (let z = box.from[2]; z <= box.to[2]; z++)
      for (let x = box.from[0]; x <= box.to[0]; x++) out.push([x, y, z]);
  return out;
}

/** The brightest of `cells` in one world: block light, by day sky light too; null: not all known. */
function brightestIn(source: LightSource, cells: readonly Cell3[], day: boolean): number | null {
  let most = 0;
  for (const [x, y, z] of cells) {
    const light = source.getLight(x, y, z);
    if (light === null) return null;
    most = Math.max(most, blockOf(light), day ? skyOf(light) : 0);
  }
  return most;
}

/**
 * The light of a story's markers at the time of day `time()`. `sources` are asked in order: the
 * first that knows every cell of the marker answers alone, two are never mixed. A torch in a hand
 * is no light of the world, so it never counts.
 */
export class StoryLights implements LightLookup {
  private readonly cells = new Map<string, readonly Cell3[]>();
  private readonly seen = new Map<string, number | null>();
  private holding = false;

  constructor(
    private readonly layout: StoryLayout,
    private readonly sources: readonly LightSource[],
    private readonly time: () => number,
  ) {}

  /** Runs `look` with every marker read once: no block changes while the triggers settle. */
  during(look: () => void): void {
    this.seen.clear();
    this.holding = true;
    try {
      look();
    } finally {
      this.holding = false;
    }
  }

  brightest(marker: string): number | null {
    const seen = this.holding ? this.seen.get(marker) : undefined;
    if (seen !== undefined) return seen;
    const light = this.read(marker);
    if (this.holding) this.seen.set(marker, light);
    return light;
  }

  private read(marker: string): number | null {
    let cells = this.cells.get(marker);
    if (!cells) this.cells.set(marker, (cells = markerCells(marker, this.layout)));
    if (cells.length === 0) return null;
    const day = isDay(this.time());
    for (const source of this.sources) {
      const light = brightestIn(source, cells, day);
      if (light !== null) return light;
    }
    return null;
  }
}
