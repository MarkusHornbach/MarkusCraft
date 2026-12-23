// Kit 1a: the story in LocalSession: noteStory, triggers after actions, onFlags, the book.
import { describe, expect, it } from 'vitest';
import { createPlayerRecord } from './playerRecord';
import { LocalSession, type SessionListener } from './Session';
import type { ProgressOutcome } from '../progress/progress';
import { layoutOf } from '../story/baseLayout';
import { AreaIndex } from '../story/areas';
import { storyTables } from '../story/story';
import { KIT_FLAGS } from '../story/testStories';
import type { FlagChange, Trigger } from '../story/triggers';
import { Block } from '../world/blocks';
import { english, enOnlyText } from '../text/text';

function rig(flags: string[] = [], triggers: readonly Trigger[] = KIT_FLAGS.triggers) {
  const blocks = new Map<string, number>();
  const pose = { x: 0.5, y: 54, z: 0.5 };
  const seen: { flags: FlagChange[][]; outcomes: ProgressOutcome[]; said: string[] } = {
    flags: [],
    outcomes: [],
    said: [],
  };
  const listener: SessionListener = {
    onBlocks: () => {},
    onPlayer: () => {},
    onResult: () => {},
    onFlags: (_f, changes, _fired, said) => {
      seen.flags.push([...changes]);
      seen.said.push(...said.map(english));
    },
    onProgress: (_p, outcomes) => seen.outcomes.push(...outcomes),
  };
  const session = new LocalSession(
    {
      world: {
        getBlock: (x, y, z) => blocks.get(`${x},${y},${z}`) ?? (y < 54 ? Block.STONE : 0),
        setBlock: (x, y, z, id) => (blocks.set(`${x},${y},${z}`, id), true),
      },
      mode: 'gathering',
      pose: () => pose,
      nowMs: () => 0,
    },
    createPlayerRecord('gathering'),
    listener,
    undefined,
    undefined,
    {
      triggers,
      areas: new AreaIndex(layoutOf(KIT_FLAGS).areas),
      tables: storyTables(KIT_FLAGS),
      flags,
      gen: 5,
      spawn: { x: 0, z: 0 },
      time: KIT_FLAGS.time,
    },
  );
  return { session, pose, seen };
}

describe('story in the session (Kit 1a)', () => {
  it('Kit 1a noteStory fires a trigger, reports onFlags, and the flag task is done', () => {
    const { session, pose, seen } = rig();
    session.noteStory({ feet: pose, time: 0.25 });
    expect(seen.flags).toEqual([]);
    pose.x = 7.5;
    session.noteStory({ feet: pose, time: 0.25 });
    expect(seen.flags).toEqual([[{ flag: 'a.entered', set: true }]]);
    expect([...session.flags]).toEqual(['a.entered']);
    expect(session.progress.done).toEqual([1000]);
    expect(seen.outcomes).toContainEqual({ kind: 'taskDone', task: 1000, actor: 'local' });
    // Evening fires through the time; then reach-b waits for task 1002 (now done) and area B.
    session.noteStory({ feet: pose, time: 0.5 });
    expect(session.flags.has('evening.seen')).toBe(true);
    pose.x = 19.5;
    pose.z = 7.5;
    session.noteStory({ feet: pose, time: 0.5 });
    expect(session.flags.has('b.done')).toBe(true);
    expect(session.progress.done).toEqual([1000, 1002, 1003]);
  });

  it('Kit 1a an accepted action runs the triggers (hasItem through a placed and broken log)', () => {
    const { session, seen } = rig();
    session.submit({ kind: 'place', x: 1, y: 54, z: 0, slot: 0 } as never);
    expect(seen.flags).toEqual([]);
    // The test tool gives a log through the record door; the next action sees it.
    session.replaceRecord({
      ...session.record,
      slots: session.record.slots.map((s, i) => (i === 0 ? { item: Block.LOG, count: 1 } : s)),
    });
    session.submit({ kind: 'selectSlot', slot: 1 });
    expect([...session.flags].sort()).toEqual(['has.log', 'once.got-log']);
    expect(session.progress.done).toEqual([1001]);
  });

  it('Kit 1a the flag door sets and clears; the book and triggers follow', () => {
    const { session, seen } = rig(['b.done']);
    session.changeFlags(['a.entered'], ['b.done']);
    expect(seen.flags[0]).toEqual([
      { flag: 'a.entered', set: true },
      { flag: 'b.done', set: false },
    ]);
    expect(session.progress.done).toEqual([1000]);
    // Nothing changes: nothing reported.
    session.changeFlags(['a.entered'], []);
    expect(seen.flags).toHaveLength(1);
  });

  it('Kit 1a a session without a story has no flags and ignores the story step', () => {
    const { session } = rig();
    const plain = new LocalSession(
      {
        world: { getBlock: () => 0, setBlock: () => true },
        mode: 'creative',
        pose: () => ({ x: 0, y: 0, z: 0 }),
        nowMs: () => 0,
      },
      createPlayerRecord('creative'),
      { onBlocks: () => {}, onPlayer: () => {}, onResult: () => {} },
    );
    plain.noteStory({ feet: { x: 7, y: 54, z: 0 }, time: 0.25 });
    plain.changeFlags(['x'], []);
    expect(plain.flags.size).toBe(0);
    expect(session.flags.size).toBe(0);
  });

  it('Story 1a AC1.2 a say reaches onFlags once; a reloaded session says nothing', () => {
    const triggers = KIT_FLAGS.triggers.map((t) =>
      t.id === 'enter-a' ? { ...t, say: enOnlyText('Area A greets you.') } : t,
    );
    const first = rig([], triggers);
    first.pose.x = 7.5;
    first.session.noteStory({ feet: first.pose, time: 0.25 });
    first.session.noteStory({ feet: first.pose, time: 0.25 });
    expect(first.seen.said).toEqual(['Area A greets you.']);
    // The same world loaded with its saved flags, the player still in area A.
    const again = rig([...first.session.flags], triggers);
    again.pose.x = 7.5;
    again.session.noteStory({ feet: again.pose, time: 0.25 });
    expect(again.seen.said).toEqual([]);
  });

  it('Story 1a AC1.3 a blockAt trigger fires when the player places the block, not before', () => {
    const triggers: Trigger[] = [
      { id: 'socket', when: { blockAt: [1, 54, 0], block: Block.PLANKS }, set: ['a.entered'] },
    ];
    const { session, pose, seen } = rig([], triggers);
    session.replaceRecord({
      ...session.record,
      slots: session.record.slots.map((s, i) =>
        i === 0 ? { item: Block.PLANKS, count: 2 } : i === 1 ? { item: Block.LOG, count: 1 } : s,
      ),
    });
    session.noteStory({ feet: pose, time: 0.25 });
    // A block in another cell: nothing.
    session.submit({ kind: 'place', x: 1, y: 55, z: 0, slot: 1 });
    expect(seen.flags).toEqual([]);
    session.submit({ kind: 'place', x: 1, y: 54, z: 0, slot: 0 });
    expect(seen.flags).toEqual([[{ flag: 'a.entered', set: true }]]);
    expect(session.progress.done).toEqual([1000]);
  });
});
