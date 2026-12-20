// The `rest` action and the single-player time skip (Camp 1b AC2.2, AC2.3, AC2.4, AC2.6).
import { describe, expect, it } from 'vitest';
import { REST_MORNING_TIME, REST_SAFE_MS } from '../game/config';
import { FRESH_VITALS } from '../health/vitals';
import { EMPTY_PROGRESS } from '../progress/progress';
import { Block } from '../world/blocks';
import { decodeAction } from './actions';
import { type ActionContext, type ActionResult, applyAction } from './apply';
import { createPlayerRecord } from './playerRecord';
import { LocalSession, type SessionListener } from './Session';

class Cells {
  readonly cells = new Map<string, number>();
  getBlock(x: number, y: number, z: number): number {
    return this.cells.get(`${x},${y},${z}`) ?? (y <= 9 ? Block.STONE : Block.AIR);
  }
  setBlock(x: number, y: number, z: number, id: number): boolean {
    this.cells.set(`${x},${y},${z}`, id);
    return true;
  }
}

const pose = { x: 0.5, y: 10, z: 0.5 };
const FIRE: [number, number, number] = [2, 10, 0];
const reasonOf = (r: ActionResult): string => (r.ok ? 'ok' : r.reason);

function context(mode: 'gathering' | 'creative', extra: Partial<ActionContext> = {}) {
  const world = new Cells();
  world.setBlock(...FIRE, Block.CAMPFIRE);
  const ctx: ActionContext = {
    world,
    mode,
    pose,
    record: createPlayerRecord(mode),
    players: [pose],
    progress: EMPTY_PROGRESS,
    ...extra,
  };
  return { world, ctx };
}

const REST = { kind: 'rest', x: FIRE[0], y: FIRE[1], z: FIRE[2] } as const;

describe('rest: refusals and binding (AC2.2)', () => {
  it('decodes strictly', () => {
    expect(decodeAction(REST).ok).toBe(true);
    expect(decodeAction({ kind: 'rest', x: 1, y: 2 }).ok).toBe(false);
    expect(decodeAction({ ...REST, extra: 1 }).ok).toBe(false);
  });

  it('binds in both modes, by day and by night, and never mutates', () => {
    for (const mode of ['gathering', 'creative'] as const) {
      for (const time of [undefined, 0.2, 0.7]) {
        const { ctx } = context(mode, time === undefined ? {} : { time });
        const before = JSON.stringify(ctx.record);
        const result = applyAction(ctx, REST, 0);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.player?.respawn).toEqual(FIRE);
        expect(JSON.stringify(ctx.record)).toBe(before);
        expect(result.rest).toBe(time === 0.7 ? 'resting' : 'day');
      }
    }
  });

  it('answers no change when the point is already bound', () => {
    const { ctx } = context('gathering', {
      record: { ...createPlayerRecord('gathering'), respawn: FIRE },
    });
    const result = applyAction(ctx, REST, 0);
    expect(result.ok && result.player).toBeNull();
  });

  it('refuses reach, invalid and locked', () => {
    const { ctx } = context('gathering');
    const far = { ...ctx, pose: { x: 40, y: 10, z: 0 } };
    expect(reasonOf(applyAction(far, REST, 0))).toBe('reach');
    expect(reasonOf(applyAction(ctx, { ...REST, x: 3 }, 0))).toBe('invalid');
    expect(reasonOf(applyAction({ ...ctx, campfires: false }, REST, 0))).toBe('locked');
    expect(reasonOf(applyAction({ ...ctx, campfires: true }, REST, 0))).toBe('ok');
  });
});

describe('rest: danger (AC2.3)', () => {
  const night = { time: 0.7 };
  it('is refused into danger within REST_SAFE_MS of a hit and while a hostile targets', () => {
    const hurt = { ...FRESH_VITALS, lastDamageMs: 5000 };
    const { ctx } = context('gathering', { ...night, vitals: hurt });
    const early = applyAction(ctx, REST, 5000 + REST_SAFE_MS - 1);
    expect(early.ok && early.rest).toBe('danger');
    // The point is bound all the same.
    expect(early.ok && early.player?.respawn).toEqual(FIRE);
    const late = applyAction(ctx, REST, 5000 + REST_SAFE_MS);
    expect(late.ok && late.rest).toBe('resting');
    const targeted = applyAction({ ...ctx, vitals: FRESH_VITALS, targeted: true }, REST, 0);
    expect(targeted.ok && targeted.rest).toBe('danger');
  });

  it('Creative has no danger', () => {
    const { ctx } = context('creative', { ...night, targeted: true });
    const result = applyAction(ctx, REST, 0);
    expect(result.ok && result.rest).toBe('resting');
  });
});

describe('breaking a campfire (AC2.6)', () => {
  it('reports the cell that went, itself or carried', () => {
    const { world, ctx } = context('creative');
    const result = applyAction(ctx, { kind: 'break', x: FIRE[0], y: FIRE[1], z: FIRE[2] }, 0);
    expect(result.ok && result.campfires).toEqual([FIRE]);
    world.setBlock(FIRE[0], FIRE[1], FIRE[2], Block.DIRT);
    world.setBlock(FIRE[0], FIRE[1] + 1, FIRE[2], Block.CAMPFIRE);
    const carried = applyAction(ctx, { kind: 'break', x: FIRE[0], y: FIRE[1], z: FIRE[2] }, 0);
    expect(carried.ok && carried.campfires).toEqual([[FIRE[0], FIRE[1] + 1, FIRE[2]]]);
  });
});

describe('LocalSession: the time skip (AC2.4, AC2.6)', () => {
  function local(mode: 'gathering' | 'creative') {
    const { world } = context(mode);
    const log: string[] = [];
    const times: number[] = [];
    let record = createPlayerRecord(mode);
    const listener: SessionListener = {
      onBlocks: () => log.push('blocks'),
      onPlayer: (r) => {
        record = r;
        log.push(`player:${r.respawn ? 'bound' : 'none'}`);
      },
      onResult: () => undefined,
      onTime: (t) => times.push(t),
    };
    world.setBlock(...FIRE, Block.CAMPFIRE);
    const session = new LocalSession(
      { world, mode, pose: () => pose, nowMs: () => 0 },
      record,
      listener,
    );
    return { session, times, log, world };
  }

  it('skips to morning at night, in the same step', () => {
    const { session, times } = local('gathering');
    session.noteStory({ feet: pose, time: 0.7 });
    session.submit(REST);
    expect(times).toEqual([REST_MORNING_TIME]);
    expect(session.record.respawn).toEqual(FIRE);
    // Morning now: another rest only binds.
    session.submit(REST);
    expect(times).toEqual([REST_MORNING_TIME]);
  });

  it('changes no time by day, or before the screen told the time', () => {
    const a = local('gathering');
    a.session.submit(REST);
    a.session.noteStory({ feet: pose, time: 0.2 });
    a.session.submit(REST);
    expect(a.times).toEqual([]);
  });

  it('breaking the bound campfire ends the binding at once', () => {
    const { session, log } = local('creative');
    session.submit(REST);
    expect(session.record.respawn).toEqual(FIRE);
    session.submit({ kind: 'break', x: FIRE[0], y: FIRE[1], z: FIRE[2] });
    expect(session.record.respawn).toBeNull();
    expect(log).toContain('player:none');
  });
});
