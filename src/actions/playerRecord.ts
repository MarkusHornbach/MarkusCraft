// Player record: the per-player state that actions read and change, and that is saved.
import { HEALTH_MAX, INVENTORY_SLOTS } from '../game/config';
import { HOTBAR_BLOCKS } from '../world/blocks';

/** Creative as in Phase 1, or Gathering (limited items, timed breaking; from Part B). */
export type GameMode = 'creative' | 'gathering';
export const GAME_MODES: readonly GameMode[] = ['creative', 'gathering'];

/** Items of one kind in a slot. A block is the item with the same id. */
export interface ItemStack {
  item: number;
  count: number;
}

/** A break in progress (Gathering): the cell and the simulation time it started. */
export interface BreakingState {
  x: number;
  y: number;
  z: number;
  startMs: number;
}

/**
 * Everything about a player that actions validate against. Records are immutable:
 * `applyAction` returns a new one instead of changing the old.
 */
export interface PlayerRecord {
  /** `INVENTORY_SLOTS` entries; the first nine are the bar. */
  readonly slots: readonly (ItemStack | null)[];
  /** Selected bar slot, 0-based. */
  readonly selectedSlot: number;
  readonly breaking: BreakingState | null;
  /** Experience points (Adventure, Phase 8); 0 in Creative. Built only by `src/progress/`. */
  readonly xp: number;
  /** Block ids of the ores this player has found (first finds), no duplicates. */
  readonly found: readonly number[];
  /** Recipe ids this player has crafted at least once, no duplicates. */
  readonly crafted: readonly number[];
  /**
   * The task the HUD tracker follows (Polish 2): `TRACK_AUTO` (0) nothing chosen,
   * `TRACK_HIDDEN` (-1) hidden, or a chosen task id. Built only by `src/actions/`.
   */
  readonly track: number;
  /**
   * Health points, 1–`HEALTH_MAX` (Phase 9 part B); never 0, a death refills it in the
   * same step. Creative records stay full. Built only by `src/health/` and `src/actions/`.
   */
  readonly health: number;
  /**
   * The campfire cell this player respawns at (Camp 1b), or null for the world start.
   * Given a value only in `src/actions/`, the save format and the test tools.
   */
  readonly respawn: readonly [x: number, y: number, z: number] | null;
}

/** `PlayerRecord.track`: nothing chosen, the tracker shows the first open task. */
export const TRACK_AUTO = 0;
/** `PlayerRecord.track`: the player hid the tracker. */
export const TRACK_HIDDEN = -1;

/** The record of a new player: in Creative the bar holds the nine Phase 1 blocks. */
export function createPlayerRecord(mode: GameMode): PlayerRecord {
  const slots: (ItemStack | null)[] = new Array<ItemStack | null>(INVENTORY_SLOTS).fill(null);
  if (mode === 'creative') {
    HOTBAR_BLOCKS.forEach((item, slot) => {
      slots[slot] = { item, count: 1 };
    });
  }
  return {
    slots,
    selectedSlot: 0,
    breaking: null,
    xp: 0,
    found: [],
    crafted: [],
    track: TRACK_AUTO,
    health: HEALTH_MAX,
    respawn: null,
  };
}
