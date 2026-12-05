// Letter shortcuts by the key's label, not its position: the keys that must work on QWERTZ.

/**
 * Keys of play that keep their place on every layout (positional WASD and friends): a
 * label on one of them is never a shortcut, so AZERTY's Z (forward, at `KeyW`) only moves.
 */
export const POSITIONAL_PLAY_CODES: ReadonlySet<string> = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyC',
  'KeyF',
  'Space',
  'ShiftLeft',
  'ShiftRight',
]);

/**
 * Whether a key event is the letter shortcut `letter` (lower case): the key that types it
 * (`KeyboardEvent.key`), so the labelled Z of a German keyboard (`KeyY`) counts. A key that
 * types no Latin letter (Cyrillic, Greek) falls back to the US position (`Key<LETTER>`).
 */
export function isLetterKey(code: string, key: string, letter: string): boolean {
  if (POSITIONAL_PLAY_CODES.has(code)) return false;
  if (/^[a-z]$/i.test(key)) return key.toLowerCase() === letter;
  return code === `Key${letter.toUpperCase()}`;
}
