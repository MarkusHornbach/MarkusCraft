// Save format 7: the health of player records (Phase 9 part B1 AC7.1).
import { describe, expect, it } from 'vitest';
import { HEALTH_MAX, SAVE_FORMAT_VERSION } from '../game/config';
import { sampleMeta } from '../testing/sampleWorld';
import { type WorldMeta, decodeMeta, decodePlayer, encodeMeta } from './saveFormat';

function throughJson<T>(value: T): unknown {
  return JSON.parse(JSON.stringify(value)) as unknown;
}

function hurt(): WorldMeta {
  const meta = sampleMeta({ mode: 'gathering' });
  return {
    ...meta,
    player: { ...meta.player, health: 13 },
    guests: [
      {
        key: 'a'.repeat(32),
        name: 'Anna',
        record: { ...meta.player, health: 4 },
        pose: { ...meta.pose },
        moveMode: 'walk',
        lastSeenMs: 1_700_000_000_000,
      },
    ],
  };
}

/** The stored form of `hurt()` as format `format` wrote it: no `health` anywhere. */
function asOlder(format: number): Record<string, unknown> {
  const record = encodeMeta(hurt());
  const strip = (player: unknown) => {
    const { health: _h, ...rest } = player as Record<string, unknown>;
    return rest;
  };
  const guests = (record.guests as Record<string, unknown>[]).map((g) => ({
    ...g,
    record: strip(g.record),
  }));
  return { ...record, formatVersion: format, player: strip(record.player), guests };
}

describe('format 7 (Phase 9B1 AC7.1)', () => {
  it('Phase 9B1 AC7.1: round trip of health, the guests too', () => {
    const meta = hurt();
    const record = encodeMeta(meta);
    expect(SAVE_FORMAT_VERSION).toBe(8);
    expect(record.formatVersion).toBe(8);
    expect((record.player as { health: number }).health).toBe(13);
    expect(decodeMeta(throughJson(record))).toEqual({ ok: true, value: meta });
  });

  it('Phase 9B1 AC7.1: worlds of formats 5 and 6 load at full health and are written as 7', () => {
    for (const format of [5, 6]) {
      const decoded = decodeMeta(throughJson(asOlder(format)));
      expect(decoded.ok, String(format)).toBe(true);
      if (!decoded.ok) return;
      expect(decoded.value.player.health).toBe(HEALTH_MAX);
      expect(decoded.value.guests.map((g) => g.record.health)).toEqual([HEALTH_MAX]);
      const written = encodeMeta(decoded.value);
      expect(written.formatVersion).toBe(8);
      expect((written.player as { health: number }).health).toBe(HEALTH_MAX);
    }
  });

  it('Phase 9B1 AC7.1: older player records of formats 1–4 load at full health', () => {
    const player = encodeMeta(hurt()).player as Record<string, unknown>;
    const { health: _h, track: _t, xp: _x, found: _f, crafted: _c, ...old } = player;
    for (const format of [1, 2, 3]) {
      expect(decodePlayer(throughJson(old), format)?.health).toBe(HEALTH_MAX);
    }
    const { health: _g, track: _u, ...four } = player;
    expect(decodePlayer(throughJson(four), 4)?.health).toBe(HEALTH_MAX);
  });

  const good = encodeMeta(hurt());
  const bad: [string, unknown][] = [
    ['0', 0],
    ['21', 21],
    ['a fraction', 12.5],
    ['−1', -1],
    ['a string', '13'],
    ['missing', undefined],
  ];
  for (const [label, health] of bad) {
    it(`Phase 9B1 AC7.1: damaged: health ${label}`, () => {
      const record = { ...good, player: { ...(good.player as object), health } };
      expect(decodeMeta(throughJson(record))).toEqual({ ok: false, error: 'damaged' });
      // A network record is refused the same way.
      expect(decodePlayer(throughJson({ ...(good.player as object), health }))).toBeNull();
    });
  }

  it('Phase 9B1 AC7.1: a guest entry with a bad health is dropped; the world stays whole', () => {
    const guests = (good.guests as Record<string, unknown>[]).map((g) => ({
      ...g,
      record: { ...(g.record as object), health: 0 },
    }));
    const decoded = decodeMeta(throughJson({ ...good, guests }));
    expect(decoded.ok && decoded.value.guests).toEqual([]);
  });

  it('Phase 9B1 AC7.1: a format 9 record is newer (format 8: Kit 1a)', () => {
    expect(decodeMeta({ ...good, formatVersion: 9 })).toEqual({ ok: false, error: 'newer' });
  });
});
