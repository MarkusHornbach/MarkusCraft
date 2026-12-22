// Save format 10: health above 20, for stories that count it by level (Trial 1c AC3.4).
import { describe, expect, it } from 'vitest';
import { HEALTH_CAP, HEALTH_MAX } from '../game/config';
import { sampleMeta } from '../testing/sampleWorld';
import { decodeMeta, encodeMeta } from './saveFormat';

/** A world whose player has `health`, as `format` stored it. */
function stored(health: number, format: number): Record<string, unknown> {
  const meta = sampleMeta({ mode: 'gathering' });
  const record = encodeMeta({ ...meta, player: { ...meta.player, health } });
  return JSON.parse(JSON.stringify({ ...record, formatVersion: format })) as Record<
    string,
    unknown
  >;
}

describe('format 10 (Trial 1c AC3.4)', () => {
  it('holds health up to the cap, and no more', () => {
    for (const health of [1, HEALTH_MAX, HEALTH_MAX + 1, HEALTH_CAP]) {
      const decoded = decodeMeta(stored(health, 10));
      expect(decoded.ok && decoded.value.player.health, String(health)).toBe(health);
    }
    expect(decodeMeta(stored(HEALTH_CAP + 1, 10))).toEqual({ ok: false, error: 'damaged' });
  });

  it('a format 9 world loads as it was and is written back as 10', () => {
    const decoded = decodeMeta(stored(13, 9));
    if (!decoded.ok) throw new Error(decoded.error);
    expect(decoded.value.player.health).toBe(13);
    expect(encodeMeta(decoded.value)).toEqual(stored(13, 10));
  });

  it('formats 7 to 9 never held more than 20', () => {
    for (const format of [8, 9]) {
      expect(decodeMeta(stored(HEALTH_MAX, format)).ok).toBe(true);
      expect(decodeMeta(stored(HEALTH_MAX + 1, format))).toEqual({ ok: false, error: 'damaged' });
    }
  });
});
