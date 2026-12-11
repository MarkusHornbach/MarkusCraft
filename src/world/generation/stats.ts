// Work counters of a terrain generator: plain integers that tests read (docs/test-tiers.md, "Counters").

/**
 * What a generator has done since it was made. Increments happen once per column, per
 * chunk phase or per shaft, never per cell of an inner loop, so the counting costs nothing
 * measurable; tests pin the values for seed 1337 and compare ratios between generators.
 */
export interface GenStats {
  /** Chunks generated. */
  chunks: number;
  /** Columns whose height was worked out with the noise (the dominant cost of generation). */
  heightColumns: number;
  /** Chunks whose carve mask was applied (generator 3 and 4). */
  carvedChunks: number;
  /** Columns of shafts written into chunks (generator 3 and 4). */
  shaftColumns: number;
}

export function newGenStats(): GenStats {
  return { chunks: 0, heightColumns: 0, carvedChunks: 0, shaftColumns: 0 };
}

/** Counters of the cave carver: regions and masks computed (cache misses), spans rasterised. */
export interface CaveStats {
  regions: number;
  masks: number;
  spans: number;
}
