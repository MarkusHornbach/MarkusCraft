// Locks (Story 3 A1): a cell that a carried key opens for good, and doors that say why they are shut. Pure.
import type { HelpText } from '../text/text';
import { type CellBox, inBox } from './areas';
import type { Condition } from './conditions';
import { type StoryLayout, overlayBlockAt } from './layout';

/** What a shut lock says while `if` holds for the player who used it; without `if`: always. */
export interface LockAnswer {
  readonly if?: Condition;
  readonly say: HelpText;
}

/**
 * Cells that answer the use input while they show the template's block: an appearing block that
 * covers one (a grille) hides it, one that opens it (air) ends it. A player who carries `item`
 * while `when` holds uses one piece up, and `sets` are set for good, for everybody; then the lock
 * is done. Everybody else hears the first answer whose `if` holds, at every use.
 */
export interface StoryLock {
  readonly id: string;
  /** A marker: all its cells answer. */
  readonly at: string;
  readonly item?: number;
  readonly sets?: readonly string[];
  readonly when?: Condition;
  /** The last one has no `if`. */
  readonly answers: readonly LockAnswer[];
}

/** What the use of a lock does for one player now: it opens with `item`, or it answers. */
export type LockUse =
  | { readonly lock: string; readonly item: number }
  | { readonly lock: string; readonly answer: number };

/** What a lock asks about the player who uses it. */
export interface LockUser {
  holds(rule: Condition): boolean;
  carries(item: number): boolean;
  hasFlag(flag: string): boolean;
}

/** The cells of a lock; null for an unknown marker. */
export function lockCells(lock: StoryLock, layout: StoryLayout): CellBox | null {
  return layout.markers.get(lock.at) ?? null;
}

/** Whether a lock was opened: everything it sets is set. One without a key never is. */
export function isUnlocked(lock: StoryLock, hasFlag: (flag: string) => boolean): boolean {
  return lock.sets !== undefined && lock.sets.length > 0 && lock.sets.every(hasFlag);
}

/**
 * What the use of a cell does now; null: no lock is there to use (none at all, one that is
 * opened, or another block than the template's stands there). `block` is what the cell holds.
 */
export function lockUseAt(
  locks: readonly StoryLock[],
  layout: StoryLayout,
  [x, y, z]: readonly [number, number, number],
  block: number,
  user: LockUser,
): LockUse | null {
  const lock = locks.find((l) => {
    const cells = lockCells(l, layout);
    return cells !== null && inBox(cells, x, y, z);
  });
  if (!lock || block !== overlayBlockAt(layout, x, y, z)) return null;
  if (isUnlocked(lock, (f) => user.hasFlag(f))) return null;
  const { id, item, when } = lock;
  if (item !== undefined && user.carries(item) && (!when || user.holds(when))) {
    return { lock: id, item };
  }
  const answer = lock.answers.findIndex((a) => !a.if || user.holds(a.if));
  return answer < 0 ? null : { lock: id, answer };
}

const LOCK_CODE = /^lock\.([a-z0-9-]+)\.(0|[1-9][0-9]?)$/;

/** The code an answer is told by (`tells.ts`): each screen finds the words in its own story. */
export type LockCode = `lock.${string}.${number}`;

export function lockCode(lock: string, answer: number): LockCode {
  return `lock.${lock}.${answer}`;
}

/** The lock and the answer a code names, or null. */
export function lockOfCode(code: string): { lock: string; answer: number } | null {
  const m = LOCK_CODE.exec(code);
  return m ? { lock: m[1], answer: Number(m[2]) } : null;
}
