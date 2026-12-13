// The action `hurt` and health in LocalSession (Phase 9B1 AC1.2, AC1.3).
import { describe, expect, it } from 'vitest';
import {
  DROWN_DAMAGE,
  HEALTH_MAX,
  REGEN_DELAY_MS,
  REGEN_INTERVAL_MS,
  SIM_DT,
} from '../game/config';
import { EMPTY_PROGRESS } from '../progress/progress';
import { eventsOf } from '../progress/events';
import { Block } from '../world/blocks';
import { FRESH_VITALS } from '../health/vitals';
import { HURT_BLOCKS_MAX, decodeAction } from './actions';
import { type ActionContext, type ActionResult, applyAction } from './apply';
import { type GameMode, type PlayerRecord, createPlayerRecord } from './playerRecord';
import { type SessionListener, LocalSession } from './Session';

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value)) deepFreeze(inner);
  }
  return value;
}

const pose = { x: 0.5, y: 10, z: 0.5 };

function context(mode: GameMode = 'gathering', health = HEALTH_MAX): ActionContext {
  const record: PlayerRecord = { ...createPlayerRecord(mode), health };
  return deepFreeze({
    world: { getBlock: () => Block.AIR },
    mode,
    pose,
    record,
    players: [pose],
    progress: EMPTY_PROGRESS,
    vitals: FRESH_VITALS,
  });
}

function reason(result: ActionResult): string | null {
  return result.ok ? null : result.reason;
}

describe('decoding hurt (Phase 9B1 AC1.2, AC1.3)', () => {
  it('Phase 9B1 AC1.2: the three causes decode, with blocks for a fall only', () => {
    for (const action of [
      { kind: 'hurt', cause: 'fall', blocks: 7.25 },
      { kind: 'hurt', cause: 'fall', blocks: 0 },
      { kind: 'hurt', cause: 'fall', blocks: HURT_BLOCKS_MAX },
      { kind: 'hurt', cause: 'drown' },
      { kind: 'hurt', cause: 'void' },
    ]) {
      expect(decodeAction(JSON.parse(JSON.stringify(action)))).toEqual({ ok: true, action });
    }
  });

  it('Phase 9B1 AC1.2: bad numbers, missing and extra fields are refused', () => {
    for (const junk of [
      { kind: 'hurt', cause: 'fall' },
      { kind: 'hurt', cause: 'fall', blocks: -1 },
      { kind: 'hurt', cause: 'fall', blocks: HURT_BLOCKS_MAX + 0.5 },
      { kind: 'hurt', cause: 'fall', blocks: Number.NaN },
      { kind: 'hurt', cause: 'fall', blocks: Infinity },
      { kind: 'hurt', cause: 'fall', blocks: '7' },
      { kind: 'hurt', cause: 'drown', blocks: 3 },
      { kind: 'hurt', cause: 'void', extra: 1 },
      { kind: 'hurt' },
    ]) {
      expect(decodeAction(junk).ok, JSON.stringify(junk)).toBe(false);
    }
  });

  it('Phase 9D1 AC3.1: a screen cannot report a creature hit: hurt with creature is invalid', () => {
    expect(decodeAction({ kind: 'hurt', cause: 'creature' })).toEqual({
      ok: false,
      error: 'invalid field cause',
    });
  });

  it('Phase 9B1 AC1.3: an unknown cause of a newer build is refused, never thrown on', () => {
    for (const cause of ['creature', 'lava', '', 3, null, {}]) {
      expect(decodeAction({ kind: 'hurt', cause }).ok).toBe(false);
    }
    const hostile = new Proxy(
      {},
      {
        get: () => {
          throw new Error('no');
        },
        ownKeys: () => ['kind'],
      },
    );
    expect(decodeAction(hostile).ok).toBe(false);
  });
});

describe('applying hurt (Phase 9B1 AC1.2)', () => {
  it('Phase 9B1 AC1.2: Creative refuses mode', () => {
    expect(reason(applyAction(context('creative'), { kind: 'hurt', cause: 'drown' }, 0))).toBe(
      'mode',
    );
    expect(reason(applyAction(context('creative'), { kind: 'hurt', cause: 'void' }, 0))).toBe(
      'mode',
    );
  });

  it('Phase 9B1 AC1.2: amounts by the table; no change reports no record', () => {
    const fall = applyAction(context(), { kind: 'hurt', cause: 'fall', blocks: 10 }, 500);
    expect(fall.ok && fall.player?.health).toBe(14);
    expect(fall.ok && fall.vitals?.lastDamageMs).toBe(500);
    const drown = applyAction(context(), { kind: 'hurt', cause: 'drown' }, 500);
    expect(drown.ok && drown.player?.health).toBe(HEALTH_MAX - DROWN_DAMAGE);
    const short = applyAction(context(), { kind: 'hurt', cause: 'fall', blocks: 4 }, 500);
    expect(short.ok && short.player).toBeNull();
    expect(short.ok && short.death).toBeUndefined();
    const voided = applyAction(context('gathering', 17), { kind: 'hurt', cause: 'void' }, 500);
    expect(voided.ok && voided.death).toEqual({ cause: 'void' });
    expect(voided.ok && voided.player?.health).toBe(HEALTH_MAX);
  });

  it('Phase 9B1 AC1.2: a hurt produces no progress event', () => {
    const ctx = context();
    const action = { kind: 'hurt', cause: 'fall', blocks: 30 } as const;
    const result = applyAction(ctx, action, 0);
    expect(result.ok).toBe(true);
    expect(eventsOf(action, result, ctx)).toEqual([]);
  });
});

/** A LocalSession on an empty world with a listener that records what it hears. */
function session(mode: GameMode = 'gathering') {
  let now = 0;
  const heard = {
    records: [] as PlayerRecord[],
    results: [] as ActionResult[],
    progress: 0,
    deaths: [] as string[],
  };
  const listener: SessionListener = {
    onDeath: (cause) => heard.deaths.push(cause),
    onBlocks: () => {},
    onPlayer: (r) => heard.records.push(r),
    onResult: (_a, r) => heard.results.push(r),
    onProgress: () => heard.progress++,
  };
  const s = new LocalSession(
    {
      world: { getBlock: () => Block.AIR, setBlock: () => true },
      mode,
      pose: () => pose,
      nowMs: () => now,
    },
    { ...createPlayerRecord(mode), xp: 30, track: 2 },
    listener,
  );
  return { s, heard, at: (ms: number) => (now = ms) };
}

describe('health in LocalSession (Phase 9B1 AC1.2, AC3.2)', () => {
  it('Phase 9B1 AC3.2: a death keeps every field but health and breaking', () => {
    const { s, heard, at } = session();
    const before = s.record;
    at(1000);
    s.submit({ kind: 'hurt', cause: 'fall', blocks: 30 });
    const result = heard.results[0];
    expect(result.ok && result.death).toEqual({ cause: 'fall' });
    expect({ ...s.record, breaking: before.breaking }).toEqual(before);
    // Protection: a late tick changes nothing.
    at(2000);
    s.submit({ kind: 'hurt', cause: 'drown' });
    expect(s.record.health).toBe(HEALTH_MAX);
    expect(heard.progress).toBe(0);
  });

  it('Phase 9B1 AC1.2: noteTime regenerates on the simulation clock and reports the record', () => {
    const { s, heard, at } = session();
    at(0);
    s.submit({ kind: 'hurt', cause: 'fall', blocks: 10 });
    expect(s.record.health).toBe(14);
    const reports = heard.records.length;
    const step = SIM_DT * 1000;
    let ms = 0;
    for (; s.record.health < HEALTH_MAX && ms < 60_000; ms += step) s.noteTime(ms);
    expect(Math.abs(ms - step - (REGEN_DELAY_MS + 6 * REGEN_INTERVAL_MS))).toBeLessThanOrEqual(
      step,
    );
    expect(heard.records.length - reports).toBe(6);
    // At full health nothing more is reported.
    for (let i = 0; i < 600; i++) s.noteTime(ms + i * step);
    expect(heard.records.length - reports).toBe(6);
  });

  it('Phase 9B1 AC3.3: Creative refuses every hurt and never regenerates', () => {
    const { s, heard } = session('creative');
    s.submit({ kind: 'hurt', cause: 'void' });
    expect(reason(heard.results[0])).toBe('mode');
    s.noteTime(100_000);
    expect(heard.records).toEqual([]);
    expect(s.vitals).toBe(FRESH_VITALS);
  });
});

describe('the damage entry of LocalSession (Phase 9B2 AC9.4)', () => {
  it('Phase 9B2 AC9.4: damage goes through applyDamage; a death is reported by onDeath', () => {
    const { s, heard, at } = session();
    at(500);
    expect(s.damage({ cause: 'fall', amount: 7 })).toBe(false);
    expect(s.record.health).toBe(13);
    expect(heard.records.at(-1)?.health).toBe(13);
    expect(s.damage({ cause: 'drown', amount: 20 })).toBe(true);
    expect(s.record.health).toBe(HEALTH_MAX);
    expect(heard.deaths).toEqual(['drown']);
    // Protected now; Creative takes nothing.
    expect(s.damage({ cause: 'fall', amount: 7 })).toBe(false);
    expect(s.record.health).toBe(HEALTH_MAX);
    const creative = session('creative');
    expect(creative.s.damage({ cause: 'fall', amount: 30 })).toBe(false);
    expect(creative.heard.records).toEqual([]);
  });

  it('Phase 9B2 AC9.5: vitals handed to a new session are kept (closing a room)', () => {
    const vitals = {
      lastDamageMs: 0,
      protectedUntilMs: 10_000,
      regenDueMs: 7000,
      hitReadyMs: -Infinity,
    };
    const s = new LocalSession(
      {
        world: { getBlock: () => Block.AIR, setBlock: () => true },
        mode: 'gathering',
        pose: () => pose,
        nowMs: () => 1000,
      },
      createPlayerRecord('gathering'),
      { onBlocks: () => {}, onPlayer: () => {}, onResult: () => {} },
      EMPTY_PROGRESS,
      vitals,
    );
    expect(s.vitals).toBe(vitals);
    expect(s.damage({ cause: 'fall', amount: 5 })).toBe(false);
    expect(s.record.health).toBe(HEALTH_MAX);
  });
});
