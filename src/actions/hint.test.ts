// Guide 1a AC4.3: the `hint` action: decoder, refusals, the story runner writes the flag.
import { describe, expect, it } from 'vitest';
import { decodeAction } from './actions';
import { type ActionContext, applyAction } from './apply';
import { createPlayerRecord } from './playerRecord';
import { LocalSession, type SessionListener } from './Session';
import { sessionStoryOf } from './storyRunner';
import { EMPTY_PROGRESS } from '../progress/progress';
import { hintFlag } from '../progress/guide';
import { storyTables } from '../story/story';
import { KIT_GUIDE } from '../story/testStories';
import { Block } from '../world/blocks';

const tables = storyTables(KIT_GUIDE);
const pose = { x: 0.5, y: 56, z: 0.5 };

function ctx(over: Partial<ActionContext> = {}): ActionContext {
  return {
    world: { getBlock: () => Block.AIR },
    mode: 'gathering',
    pose,
    record: createPlayerRecord('gathering'),
    players: [pose],
    progress: EMPTY_PROGRESS,
    tables,
    storyFlags: new Set(),
    ...over,
  };
}

describe('the hint action (Guide 1a AC4.3)', () => {
  it('decodes with exactly a task id', () => {
    expect(decodeAction({ kind: 'hint', task: 1000 })).toEqual({
      ok: true,
      action: { kind: 'hint', task: 1000 },
    });
    for (const bad of [{ kind: 'hint' }, { kind: 'hint', task: 0 }, { kind: 'hint', task: 1.5 }]) {
      expect(decodeAction(bad).ok).toBe(false);
    }
    expect(decodeAction({ kind: 'hint', task: 1000, extra: 1 }).ok).toBe(false);
    expect(decodeAction({ kind: 'hint', task: '1000' }).ok).toBe(false);
  });

  it('is accepted for a reached task with a level left, and changes nothing', () => {
    expect(applyAction(ctx(), { kind: 'hint', task: 1000 }, 0)).toEqual({
      ok: true,
      blocks: [],
      player: null,
      notices: [],
    });
  });

  it('refuses invalid: no story world, no hints, a task outside the book', () => {
    expect(applyAction(ctx({ storyFlags: undefined }), { kind: 'hint', task: 1000 }, 0)).toEqual({
      ok: false,
      reason: 'invalid',
    });
    expect(applyAction(ctx(), { kind: 'hint', task: 5 }, 0)).toEqual({
      ok: false,
      reason: 'invalid',
    });
    const noHints = { ...tables, tasks: tables.tasks.map((t) => ({ ...t, hints: undefined })) };
    expect(applyAction(ctx({ tables: noHints }), { kind: 'hint', task: 1000 }, 0)).toEqual({
      ok: false,
      reason: 'invalid',
    });
  });

  it('refuses locked for a chapter not reached', () => {
    expect(applyAction(ctx(), { kind: 'hint', task: 1002 }, 0)).toEqual({
      ok: false,
      reason: 'locked',
    });
    const reached = { done: [1000, 1001], counts: [] };
    expect(applyAction(ctx({ progress: reached }), { kind: 'hint', task: 1002 }, 0).ok).toBe(true);
  });

  it('refuses done once all three levels are open; applyAction never mutates its inputs', () => {
    const flags = new Set([1, 2, 3].map((l) => hintFlag(1000, l)));
    const before = [...flags];
    expect(applyAction(ctx({ storyFlags: flags }), { kind: 'hint', task: 1000 }, 0)).toEqual({
      ok: false,
      reason: 'done',
    });
    expect([...flags]).toEqual(before);
  });
});

function rig() {
  const flags: string[][] = [];
  const results: boolean[] = [];
  const listener: SessionListener = {
    onBlocks: () => {},
    onPlayer: () => {},
    onResult: (_a, r) => results.push(r.ok),
    onFlags: (f) => flags.push([...f].sort()),
  };
  const session = new LocalSession(
    {
      world: { getBlock: () => Block.AIR, setBlock: () => true },
      mode: 'gathering',
      pose: () => pose,
      nowMs: () => 0,
    },
    createPlayerRecord('gathering'),
    listener,
    undefined,
    undefined,
    sessionStoryOf(KIT_GUIDE),
  );
  return { session, flags, results };
}

describe('the session opens hint levels (Guide 1a AC4.3)', () => {
  it('writes guide.hint.<task>.<level> in order and then refuses', () => {
    const { session, flags, results } = rig();
    for (let i = 0; i < 4; i++) session.submit({ kind: 'hint', task: 1000 });
    expect(results).toEqual([true, true, true, false]);
    expect(flags.map((f) => f.filter((x) => x.startsWith('guide.')))).toEqual([
      ['guide.hint.1000.1'],
      ['guide.hint.1000.1', 'guide.hint.1000.2'],
      ['guide.hint.1000.1', 'guide.hint.1000.2', 'guide.hint.1000.3'],
    ]);
  });

  it('is refused invalid in a world without a story', () => {
    const results: string[] = [];
    const session = new LocalSession(
      {
        world: { getBlock: () => Block.AIR, setBlock: () => true },
        mode: 'gathering',
        pose: () => pose,
        nowMs: () => 0,
      },
      createPlayerRecord('gathering'),
      {
        onBlocks: () => {},
        onPlayer: () => {},
        onResult: (_a, r) => results.push(r.ok ? 'ok' : r.reason),
      },
    );
    session.submit({ kind: 'hint', task: 1000 });
    expect(results).toEqual(['invalid']);
  });
});
