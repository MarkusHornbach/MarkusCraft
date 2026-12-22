// Save format 9: the respawn point of player records (Camp 1b AC2.1).
import { describe, expect, it } from 'vitest';
import { SAVE_FORMAT_VERSION, WORLD_HEIGHT } from '../game/config';
import { sampleMeta } from '../testing/sampleWorld';
import { type WorldMeta, decodeMeta, decodePlayer, encodeMeta, encodePlayer } from './saveFormat';

function throughJson<T>(value: T): unknown {
  return JSON.parse(JSON.stringify(value)) as unknown;
}

const GUEST_KEY = 'b'.repeat(32);

function bound(): WorldMeta {
  const meta = sampleMeta({ mode: 'gathering' });
  return {
    ...meta,
    player: { ...meta.player, respawn: [12, 70, -5] },
    guests: [
      {
        key: GUEST_KEY,
        name: 'Anna',
        record: { ...meta.player, respawn: [-3, 64, 9] },
        pose: { ...meta.pose },
        moveMode: 'walk',
        lastSeenMs: 1_700_000_000_000,
      },
    ],
  };
}

/** The stored form as format 8 wrote it: no `respawn` anywhere. */
function asFormat8(): Record<string, unknown> {
  const record = encodeMeta(bound());
  const strip = (player: unknown) => {
    const { respawn: _r, ...rest } = player as Record<string, unknown>;
    return rest;
  };
  const guests = (record.guests as Record<string, unknown>[]).map((g) => ({
    ...g,
    record: strip(g.record),
  }));
  return { ...record, formatVersion: 8, player: strip(record.player), guests };
}

describe('format 9 (Camp 1b AC2.1)', () => {
  it('round trip of respawn: world player, guest entry and network record', () => {
    const meta = bound();
    const record = encodeMeta(meta);
    expect(SAVE_FORMAT_VERSION).toBe(10);
    expect(record.formatVersion).toBe(10);
    expect((record.player as { respawn: unknown }).respawn).toEqual([12, 70, -5]);
    expect(decodeMeta(throughJson(record))).toEqual({ ok: true, value: meta });
    expect(decodePlayer(throughJson(encodePlayer(meta.player)))).toEqual(meta.player);
    const unbound = { ...meta.player, respawn: null };
    expect(decodePlayer(throughJson(encodePlayer(unbound)))).toEqual(unbound);
  });

  it('a format 8 world loads with respawn null and is written back as 9', () => {
    const decoded = decodeMeta(throughJson(asFormat8()));
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.value.player.respawn).toBeNull();
    expect(decoded.value.guests.map((g) => g.record.respawn)).toEqual([null]);
    const written = encodeMeta(decoded.value);
    expect(written.formatVersion).toBe(10);
    expect((written.player as { respawn: unknown }).respawn).toBeNull();
  });

  it('an invalid format 9 value makes the world damaged and drops a guest entry', () => {
    const bad: unknown[] = [
      undefined,
      [1, 2],
      [1, 2, 3, 4],
      [1.5, 2, 3],
      [1, -1, 3],
      [1, WORLD_HEIGHT, 3],
      ['1', 2, 3],
      { x: 1 },
    ];
    for (const respawn of bad) {
      const record = throughJson(encodeMeta(bound())) as Record<string, unknown>;
      const player = { ...(record.player as object), respawn };
      expect(decodeMeta({ ...record, player }), JSON.stringify(respawn)).toEqual({
        ok: false,
        error: 'damaged',
      });
      const guests = (record.guests as { record: object }[]).map((g) => ({
        ...g,
        record: { ...g.record, respawn },
      }));
      const dropped = decodeMeta({ ...record, guests });
      expect(dropped.ok).toBe(true);
      if (dropped.ok) expect(dropped.value.guests).toEqual([]);
    }
  });

  it('a format 11 meta is newer', () => {
    const record = encodeMeta(bound());
    expect(decodeMeta({ ...record, formatVersion: 11 })).toEqual({ ok: false, error: 'newer' });
  });
});
