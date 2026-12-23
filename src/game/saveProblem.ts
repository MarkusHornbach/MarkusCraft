// What is wrong with saving a Pi world, as one text (or null). Pure.
import { PiStoreError } from './piStore';
import type { KeeperState } from './piLock';
import type { UiText } from '../text/text';

export const TEXT_SAVE_ELSEWHERE: UiText = {
  en: 'Opened on another device – this world is no longer saved here.',
  de: 'Auf einem anderen Gerät geöffnet – hier wird diese Welt nicht mehr gespeichert.',
};
export const TEXT_SAVE_PI_UNREACHABLE: UiText = {
  en: 'Pi not reachable – not saved yet. Retrying…',
  de: 'Pi nicht erreichbar – noch nicht gespeichert. Neuer Versuch …',
};

/**
 * In this order: lost to another device; the Pi not reachable (a failed write or the
 * keeper); any other failure (`otherText`); else null.
 */
export function saveProblem<T>(
  failure: unknown,
  keeper: KeeperState | null,
  otherText: T,
): UiText | T | null {
  const reason = failure instanceof PiStoreError ? failure.reason : null;
  if (reason === 'elsewhere' || keeper === 'elsewhere') return TEXT_SAVE_ELSEWHERE;
  if (reason === 'unreachable' || reason === 'server' || keeper === 'unreachable') {
    return TEXT_SAVE_PI_UNREACHABLE;
  }
  if (failure !== null && failure !== undefined) return otherText;
  return null;
}
