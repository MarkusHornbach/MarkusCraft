// The respawn binding of a record (Camp 1b): the one place that ends it when a campfire goes.
import type { PlayerRecord } from './playerRecord';

/** A block cell as a triple. */
export type CellTriple = readonly [number, number, number];

/**
 * The record without its respawn point if it is bound to one of `cells`; the same record
 * otherwise (so callers can compare by identity).
 */
export function withoutBinding(record: PlayerRecord, cells: readonly CellTriple[]): PlayerRecord {
  const at = record.respawn;
  if (!at || !cells.some((c) => c[0] === at[0] && c[1] === at[1] && c[2] === at[2])) return record;
  return { ...record, respawn: null };
}
