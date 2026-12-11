// Work counters of the light code: plain integers that tests read (docs/test-tiers.md, "Counters").

/**
 * Module-wide, like the scratch buffers of the light code. Tests call `resetLightStats`
 * first and read the totals after. Increments happen once per chunk or per channel update
 * (the queue lengths are added up at the end), never per cell.
 */
export const lightStats = {
  /** Chunks lit from scratch (`lightChunk`). */
  chunks: 0,
  /** Queue entries those chunks processed (sky and block flood). */
  chunkQueued: 0,
  /** Edits that changed light (`updateLight` past its early exit). */
  edits: 0,
  /** Removal and add queue entries of those edits, both channels. */
  editQueued: 0,
  /** Cells whose stored light an edit touched. */
  editCells: 0,
};

export function resetLightStats(): void {
  lightStats.chunks = 0;
  lightStats.chunkQueued = 0;
  lightStats.edits = 0;
  lightStats.editQueued = 0;
  lightStats.editCells = 0;
}
