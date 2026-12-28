import { describe, expect, it } from 'vitest';
import { endSummaries, formatEnd, hasEnded, rowsBalanced } from './endReport';
import type { EndRun, HalfDeath, HalfRun, RowTry, TorState } from './halfPlayer';

const MINUTE = 60_000;
const state = (over: Partial<TorState> = {}): TorState => ({
  ...{ ms: 0, health: 32, full: 32, food: 1, foodHeals: 12, heartwood: 2 },
  ...{ torches: 10, foodAtHome: 6, ...over },
});
const row = (kind: RowTry['row'], lost: number, over: Partial<RowTry> = {}): RowTry => ({
  ...{ part: 1, row: kind, health: 32, food: 0, lost, died: false, ...over },
});
const death = (at: HalfDeath['at']): HalfDeath => ({
  ...{ place: 'elsewhere', cause: 'creature', at, wokeWith: 16, backS: null, againS: null },
  ...{ goal: 'hall', section: 13, night: false, home: true, hunted: false },
});

function run(player: HalfRun['player'], end: Partial<EndRun> = {}, over = {}): HalfRun {
  return {
    ...{ player, index: 0, completed: true, reason: null, totalMs: 40 * MINUTE, factor: 2 },
    ...{ segments: [], tries: [], starts: [], stages: [], slept: 0, hunts: 0, stumbles: 0 },
    sections: [{ section: 13, ms: 5 * MINUTE }],
    ...{ deaths: [], left: { torches: 0, food: 0, heartwood: 0 }, night: null, level: 7 },
    lightErrors: 0,
    tor: { morning: state({ ms: 10 * MINUTE }), sword: null, way: 'gallery', door: state() },
    end: {
      ...{ side: 'right', ended: true, hall: state(), bar: state(), end: state(), rows: [] },
      ...{ fuel: [], slept: 1, journeys: [], gap: null },
      stops: { stores: 20 * MINUTE, gate: 25 * MINUTE },
      ...end,
    },
    ...over,
  };
}

describe('the readout up to an ending (Story 3 B7)', () => {
  it('counts an ending for the pair only when both screens have the same one', () => {
    const guest = (end: 'right' | 'left' | null) => ({
      guest: { deaths: [], darkLost: null, door: null, bar: null, end },
    });
    expect(hasEnded(run('careful'))).toBe(true);
    expect(hasEnded(run('careful', { ended: false }))).toBe(false);
    expect(hasEnded(run('pair', {}, guest('right')))).toBe(true);
    expect(hasEnded(run('pair', {}, guest('left')))).toBe(false);
    expect(hasEnded(run('pair', {}, guest(null)))).toBe(false);
  });

  it('a row that everybody loses less by is the better one, unless by two points at most', () => {
    const sums = (losses: readonly (readonly [number, number])[]) =>
      endSummaries(
        losses.map(([middle, aisle], i) =>
          run(i === 0 ? 'careful' : 'hasty', {
            rows: [row('middle', middle), row('aisle', aisle)],
          }),
        ),
      );
    expect(
      rowsBalanced(
        sums([
          [12, 9],
          [15, 9],
        ]),
      ),
    ).toBe(false);
    expect(
      rowsBalanced(
        sums([
          [12, 9],
          [9, 12],
        ]),
      ),
    ).toBe(true);
    expect(
      rowsBalanced(
        sums([
          [12, 10],
          [12, 11],
        ]),
      ),
    ).toBe(true);
    // Who dies with five points left has not found the cheap row.
    const dead = row('aisle', 5, { died: true });
    const [sum] = endSummaries([run('careful', { rows: [row('aisle', 12), dead] })]);
    expect(sum.loss.aisle).toBe(12);
    // A row one kind never took says nothing.
    const [never] = endSummaries([run('careful', { rows: [row('middle', 12)] })]);
    expect(never.loss.aisle).toBeNaN();
  });

  it('names the cause with the most deaths by the place, whatever the time of day', () => {
    const dead = { deaths: [death([315, 39, -34]), { ...death([315, 39, -34]), night: true }] };
    const [sum] = endSummaries([run('careful', {}, dead), run('careful')]);
    expect(sum.worst).toEqual({ cause: 'the Hall, first half', pct: 100 });
    expect([sum.runs, sum.ended]).toEqual([2, 2]);
  });

  it('prints the heartwood, the stops in player minutes and a run without an ending', () => {
    const text = formatEnd([
      run('careful', {
        fuel: [
          { kind: 'won', pieces: 4, goal: 'yard' },
          { kind: 'burned', pieces: 1, goal: 'hall' },
        ],
      }),
      run('careful', {}, { index: 1, completed: false, reason: 'gives up' }),
    ]);
    expect(text).toContain('| careful | 1 of 2 | 1 / 0 |');
    expect(text).toContain('No ending: careful 1: gives up');
    expect(text).toContain('| careful | yard 2.0 | hall 0.5 | – |');
    // The morning at 10, the stores at 20, the gate at 25, the end at 40, the player twice as slow.
    expect(text).toContain('| careful | 20 (20 to 20) | 10 (10 to 10) | 30 (30 to 30) |');
  });
});
