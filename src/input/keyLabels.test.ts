// The radar zoom's letter shortcut on QWERTY, QWERTZ, AZERTY and non-Latin layouts.
import { describe, expect, it } from 'vitest';
import { KEY_HELD } from './Input';
import { isLetterKey, POSITIONAL_PLAY_CODES } from './keyLabels';

describe('isLetterKey', () => {
  it('takes the key that types the letter (QWERTY, QWERTZ)', () => {
    expect(isLetterKey('KeyZ', 'z', 'z')).toBe(true);
    expect(isLetterKey('KeyZ', 'Z', 'z')).toBe(true);
    // German keyboard: the labelled Z sits at KeyY, the labelled Y at KeyZ.
    expect(isLetterKey('KeyY', 'z', 'z')).toBe(true);
    expect(isLetterKey('KeyZ', 'y', 'z')).toBe(false);
  });

  it('never takes a positional play key (AZERTY: Z is forward)', () => {
    expect(isLetterKey('KeyW', 'z', 'z')).toBe(false);
  });

  it('falls back to the US position for keys without a Latin letter', () => {
    expect(isLetterKey('KeyZ', 'я', 'z')).toBe(true);
    expect(isLetterKey('KeyY', 'н', 'z')).toBe(false);
  });

  it('covers every held key of play', () => {
    for (const code of Object.keys(KEY_HELD)) expect(POSITIONAL_PLAY_CODES.has(code)).toBe(true);
  });
});
