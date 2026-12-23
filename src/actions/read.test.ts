// Kit 1c AC3.1: the `read` action: refusals, both modes, and the sign's flags in the session.
import { describe, expect, it } from 'vitest';
import { decodeAction } from './actions';
import { type ActionContext, applyAction } from './apply';
import { createPlayerRecord } from './playerRecord';
import { LocalSession, type SessionListener } from './Session';
import { EMPTY_PROGRESS } from '../progress/progress';
import { AreaIndex } from '../story/areas';
import { layoutOf } from '../story/baseLayout';
import { SignIndex, type SignView } from '../story/signs';
import { storyTables } from '../story/story';
import { KIT_SIGNS } from '../story/testStories';
import type { FlagChange } from '../story/triggers';
import { enOnlyLines, enOnlyText } from '../text/text';
import { Block } from '../world/blocks';

const layout = layoutOf(KIT_SIGNS);
const cellOf = (name: string): [number, number, number] => {
  const m = layout.markers.get(name);
  if (!m) throw new Error(name);
  return [m.from[0], m.from[1], m.from[2]];
};
const A = cellOf('signs.a');
const BLANK = cellOf('signs.blank');
const B = cellOf('signs.b');

/** The three sign blocks of the template; stone below y 54, air above. */
function blockAt(x: number, y: number, z: number): number {
  for (const [c, id] of [
    [A, Block.INSCRIBED_STONE],
    [BLANK, Block.SIGN_BOARD],
    [B, Block.SIGN_BOARD],
  ] as const) {
    if (c[0] === x && c[1] === y && c[2] === z) return id;
  }
  return y < A[1] ? Block.STONE : Block.AIR;
}

function context(
  mode: 'gathering' | 'creative',
  at = { x: BLANK[0] + 0.5, y: A[1], z: A[2] + 2.5 },
) {
  const ctx: ActionContext = {
    world: { getBlock: blockAt },
    mode,
    pose: at,
    record: createPlayerRecord(mode),
    players: [at],
    progress: EMPTY_PROGRESS,
  };
  return ctx;
}

describe('the read action (Kit 1c AC3.1)', () => {
  it('Kit 1c AC3.1 decodes with exactly x, y, z', () => {
    expect(decodeAction({ kind: 'read', x: 1, y: 2, z: 3 })).toEqual({
      ok: true,
      action: { kind: 'read', x: 1, y: 2, z: 3 },
    });
    expect(decodeAction({ kind: 'read', x: 1, y: 2 }).ok).toBe(false);
    expect(decodeAction({ kind: 'read', x: 1, y: 2, z: 3, extra: 1 }).ok).toBe(false);
  });

  it('Kit 1c AC3.1 accepts a sign within reach in both modes and changes nothing', () => {
    for (const mode of ['gathering', 'creative'] as const) {
      for (const [x, y, z] of [A, BLANK, B]) {
        const result = applyAction(context(mode), { kind: 'read', x, y, z }, 0);
        expect(result).toEqual({ ok: true, blocks: [], player: null, notices: [] });
      }
    }
  });

  it('Kit 1c AC3.1 refuses a cell out of reach (reach) and a cell without a sign (invalid)', () => {
    const far = context('gathering', { x: A[0] - 9.5, y: A[1], z: A[2] + 0.5 });
    expect(applyAction(far, { kind: 'read', x: A[0], y: A[1], z: A[2] }, 0)).toEqual({
      ok: false,
      reason: 'reach',
    });
    const ctx = context('gathering');
    expect(applyAction(ctx, { kind: 'read', x: A[0], y: A[1] - 1, z: A[2] }, 0)).toEqual({
      ok: false,
      reason: 'invalid',
    });
    expect(applyAction(ctx, { kind: 'read', x: A[0], y: A[1] + 1, z: A[2] }, 0)).toEqual({
      ok: false,
      reason: 'invalid',
    });
    expect(applyAction(ctx, { kind: 'read', x: A[0], y: -1, z: A[2] }, 0)).toEqual({
      ok: false,
      reason: 'invalid',
    });
  });
});

function rig(withStory = true) {
  const pose = { x: A[0] + 1.5, y: A[1], z: A[2] + 1.5 };
  const seen = {
    signs: [] as (SignView | null)[],
    flags: [] as FlagChange[][],
    order: [] as string[],
  };
  const listener: SessionListener = {
    onBlocks: () => {},
    onPlayer: () => {},
    onResult: (action) => seen.order.push(`result:${action.kind}`),
    onFlags: (_f, changes) => {
      seen.flags.push([...changes]);
      seen.order.push('flags');
    },
    onSign: (_cell, view) => {
      seen.signs.push(view);
      seen.order.push('sign');
    },
  };
  const session = new LocalSession(
    {
      world: { getBlock: blockAt, setBlock: () => true },
      mode: 'gathering',
      pose: () => pose,
      nowMs: () => 0,
    },
    createPlayerRecord('gathering'),
    listener,
    undefined,
    undefined,
    withStory
      ? {
          triggers: KIT_SIGNS.triggers,
          areas: new AreaIndex(layout.areas),
          tables: storyTables(KIT_SIGNS),
          flags: [],
          gen: 5,
          spawn: { x: 0, z: 0 },
          time: KIT_SIGNS.time,
          signs: new SignIndex(KIT_SIGNS.signs ?? [], layout),
        }
      : null,
  );
  return { session, seen };
}

describe('reading in the session (Kit 1c AC3.1, AC3.4)', () => {
  it("Kit 1c AC3.1 an accepted read sets the sign's flags; the text is chosen before them", () => {
    const { session, seen } = rig();
    session.submit({ kind: 'read', x: B[0], y: B[1], z: B[2] });
    expect(seen.signs[0]?.lines.en).toEqual(['Test text: read sign A first.']);
    session.submit({ kind: 'read', x: A[0], y: A[1], z: A[2] });
    expect(seen.signs[1]).toEqual({
      id: 'sign-a',
      title: enOnlyText('Test sign A'),
      lines: enOnlyLines(['Test text: this is sign A.', 'Reading it sets a flag.']),
    });
    expect(seen.flags).toEqual([[{ flag: 'b.read', set: true }], [{ flag: 'a.read', set: true }]]);
    expect([...session.flags].sort()).toEqual(['a.read', 'b.read']);
    // Kit 1c AC3.4: reading A changed B's text.
    session.submit({ kind: 'read', x: B[0], y: B[1], z: B[2] });
    expect(seen.signs[2]?.lines.en).toEqual(['Test text: sign A was read.']);
    // The sign's text comes before the answer; a flag set again changes nothing.
    expect(seen.order.slice(-2)).toEqual(['sign', 'result:read']);
    expect(seen.flags.length).toBe(2);
    // The flag tasks follow (the book's flag event): B's flag was set first.
    expect(session.progress.done).toEqual([1001, 1000]);
  });

  it('Kit 1c the book takes the flags: task 1001 is done once its chapter has it', () => {
    const { session } = rig();
    session.submit({ kind: 'read', x: A[0], y: A[1], z: A[2] });
    session.submit({ kind: 'read', x: B[0], y: B[1], z: B[2] });
    expect(session.progress.done).toEqual([1000, 1001]);
  });

  it('Kit 1c AC3.2 a sign without an entry, and any sign outside a story, reports null', () => {
    const { session, seen } = rig();
    session.submit({ kind: 'read', x: BLANK[0], y: BLANK[1], z: BLANK[2] });
    expect(seen.signs).toEqual([null]);
    expect(seen.flags).toEqual([]);
    const plain = rig(false);
    plain.session.submit({ kind: 'read', x: A[0], y: A[1], z: A[2] });
    expect(plain.seen.signs).toEqual([null]);
  });

  it('Kit 1c a refused read reports no sign and sets nothing', () => {
    const { session, seen } = rig();
    session.submit({ kind: 'read', x: A[0], y: A[1] + 1, z: A[2] });
    expect(seen.signs).toEqual([]);
    expect(seen.flags).toEqual([]);
    expect(seen.order).toEqual(['result:read']);
  });
});
