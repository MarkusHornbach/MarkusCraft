// What is wrong with saving a Pi world, as one text (or null). Pure.
import { PiStoreError } from './piStore';
import type { KeeperState } from './piLock';

export const TEXT_SAVE_ELSEWHERE = 'Opened on another device – this world is no longer saved here.';
export const TEXT_SAVE_PI_UNREACHABLE = 'Pi not reachable – not saved yet. Retrying…';

/**
 * In this order: lost to another device; the Pi not reachable (a failed write or the
 * keeper); any other failure (`otherText`); else null.
 */
export function saveProblem(
  failure: unknown,
  keeper: KeeperState | null,
  otherText: string,
): string | null {
  const reason = failure instanceof PiStoreError ? failure.reason : null;
  if (reason === 'elsewhere' || keeper === 'elsewhere') return TEXT_SAVE_ELSEWHERE;
  if (reason === 'unreachable' || reason === 'server' || keeper === 'unreachable') {
    return TEXT_SAVE_PI_UNREACHABLE;
  }
  if (failure !== null && failure !== undefined) return otherText;
  return null;
}
