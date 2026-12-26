// Story 3 A1: a lock's data: its cells, what a use does, the codes of its answers, and the story check.
import { describe, expect, it } from 'vitest';
import { STORY_LOCK_ANSWERS_MAX, STORY_LOCKS_MAX } from '../game/config';
import { Item } from '../items/items';
import { enOnlyText } from '../text/text';
import { Block } from '../world/blocks';
import { layoutOf } from './baseLayout';
import { checkStory } from './check';
import type { Condition } from './conditions';
import { type LockUser, type StoryLock, lockCode, lockOfCode, lockUseAt } from './locks';
import type { Story } from './story';
import { KIT_LOCK } from './testStories';
import { plainTextIssues } from './plainText';
import { germanProblems, storyTexts } from './texts';

const layout = layoutOf(KIT_LOCK);
const cell = (name: string) => {
  const m = layout.markers.get(`yard.${name}`);
  if (!m) throw new Error(name);
  return m.from;
};
const [door, shut] = KIT_LOCK.locks ?? [];
const say = enOnlyText('Shut.');

const user = (o: Partial<LockUser> = {}): LockUser => ({
  holds: () => false,
  carries: () => false,
  hasFlag: () => false,
  ...o,
});
const use = (
  at: string,
  who: LockUser,
  block: number = Block.KEYHOLE,
  locks: readonly StoryLock[] = [door, shut],
) => lockUseAt(locks, layout, cell(at), block, who);

describe('what the use of a lock does (A1)', () => {
  it('opens for the one who carries the key, and answers everybody else', () => {
    expect(use('lock', user({ carries: (i) => i === Item.TOR_KEY }))).toEqual({
      lock: 'door',
      item: Item.TOR_KEY,
    });
    expect(use('lock', user())).toEqual({ lock: 'door', answer: 0 });
    const waits = { ...door, when: { flag: 'x' } };
    const carries = (): boolean => true;
    expect(use('lock', user({ carries }), Block.KEYHOLE, [waits])).toHaveProperty('answer');
    expect(
      use('lock', user({ carries, holds: () => true }), Block.KEYHOLE, [waits]),
    ).toHaveProperty('item');
  });

  it('is nothing once it is open, under another block and beside it', () => {
    expect(use('lock', user({ hasFlag: () => true }))).toBeNull();
    expect(use('lock', user(), Block.WARDSTONE_BRICKS)).toBeNull();
    expect(use('stand', user(), Block.AIR)).toBeNull();
  });

  it('gives the first answer whose condition holds, at every cell of its marker', () => {
    const W = Block.WARDSTONE_BRICKS;
    expect(use('shut', user(), W)).toEqual({ lock: 'shut', answer: 1 });
    expect(use('shut', user({ holds: () => true }), W)).toEqual({ lock: 'shut', answer: 0 });
    const [x, y, z] = cell('shut');
    expect(lockUseAt([shut], layout, [x, y + 1, z], W, user())).toEqual({
      lock: 'shut',
      answer: 1,
    });
  });

  it('names an answer by a code and finds it again', () => {
    expect(lockCode('door', 0)).toBe('lock.door.0');
    expect(lockOfCode('lock.far-gate.12')).toEqual({ lock: 'far-gate', answer: 12 });
    for (const bad of ['lock.door', 'lock.door.01', 'lock.a.b.1', 'lock..1', 'lock.door.x']) {
      expect(lockOfCode(bad), bad).toBeNull();
    }
  });

  it('shows its answers to the text check', () => {
    const where = storyTexts(KIT_LOCK).map((t) => t.where);
    expect(where.filter((w) => w.startsWith('lock '))).toEqual([
      'lock door answer 0',
      'lock shut answer 0',
      'lock shut answer 1',
    ]);
    // The test story is unlisted, so its German is checked here.
    expect(germanProblems(KIT_LOCK)).toEqual([]);
    expect(storyTexts(KIT_LOCK).flatMap(({ text }) => plainTextIssues(text.de, 'de'))).toEqual([]);
  });
});

describe('checkStory: locks (A1)', () => {
  const check = (patch: Partial<Story>) => checkStory({ ...KIT_LOCK, ...patch });
  const errors = (...locks: readonly StoryLock[]): string => check({ locks }).errors.join('\n');
  const never: Condition = { flag: 'never.set' };

  it('takes the test story as it is', () => {
    expect(checkStory(KIT_LOCK)).toEqual({ ok: true, errors: [], warnings: [] });
  });

  it('wants known cells with a block to use, protected, one lock each', () => {
    expect(errors({ ...door, at: 'yard.no' }, shut)).toContain('unknown marker "yard.no"');
    expect(errors({ ...door, at: 'yard.stand' }, shut)).toContain('shows no block to use');
    expect(errors({ ...door, at: 'yard.store' }, shut)).toContain('shows no block to use');
    expect(errors(door, { ...shut, at: 'yard.lock' })).toContain('belongs to another lock');
    const zone = KIT_LOCK.areas.filter((a) => a.id !== 'yard-zone');
    expect(check({ areas: zone }).errors.join()).toContain('lock "door": not all in a protected');
    const open = KIT_LOCK.areas.map((a) =>
      a.id === 'yard-zone' ? { ...a, open: [{ at: 'yard.lock', blocks: [Block.DIRT] }] } : a,
    );
    expect(check({ areas: open }).errors.join()).toContain('is an open cell');
  });

  it('wants ids that fit a code, once each, and not too many locks', () => {
    expect(errors({ ...door, id: 'a.b' }, shut)).toContain('lock "a.b": bad id');
    expect(errors({ ...door, id: 'x'.repeat(40) }, shut)).toContain('bad id');
    expect(errors(door, { ...shut, id: 'door' })).toContain('is listed twice');
    const many = Array.from({ length: STORY_LOCKS_MAX + 1 }, (_, i) => ({ ...shut, id: `l${i}` }));
    expect(errors(...many)).toContain(`more than ${STORY_LOCKS_MAX} locks`);
  });

  it('wants a key and flags that only this lock changes', () => {
    expect(errors({ ...door, item: 9999 }, shut)).toContain('unknown item 9999');
    expect(errors({ ...door, item: undefined }, shut)).toContain('need an item');
    expect(errors(door, { ...shut, when: { always: true } })).toContain('need an item');
    expect(errors({ ...door, sets: [] }, shut)).toContain('its item changes no flag');
    expect(errors({ ...door, sets: ['guide.x'] }, shut)).toContain('bad flag "guide.x"');
    expect(errors({ ...door, sets: ['room.seen'] }, shut)).toContain('also changed elsewhere');
    expect(errors(door, { ...shut, item: Item.TOR_KEY, sets: ['door.open'] })).toContain(
      'lock "shut": flag "door.open" is also changed elsewhere',
    );
    const clears = { id: 'x', when: { flag: 'room.seen' }, clear: ['door.open'] };
    expect(check({ triggers: [...KIT_LOCK.triggers, clears] }).errors.join()).toContain(
      'lock "door": flag "door.open" is also changed elsewhere',
    );
    expect(check({ keepsakes: [] }).warnings.join()).toContain('no keepsake');
  });

  it('wants a cover one can tell from the lock, and no block that breaks while the protection is off', () => {
    const appearing = (KIT_LOCK.appearing ?? []).map((a) =>
      a.id === 'grille' ? { ...a, block: Block.KEYHOLE } : a,
    );
    expect(check({ appearing }).errors.join()).toContain('is covered by its own block');
    const sometimes = (at: string): string => {
      const areas = KIT_LOCK.areas.map((a) =>
        a.id === 'yard-zone' ? { ...a, protect: { flag: 'room.seen' } } : a,
      );
      return check({ areas, locks: [door, { ...shut, at }] }).errors.join();
    };
    // The door's wardstone never breaks; the floor of the room does.
    expect(sometimes('yard.shut')).not.toContain('can be broken');
    expect(sometimes('yard.walls')).toContain('can be broken while the protection is off');
  });

  it('wants a `when` the screen can judge too', () => {
    const blockAt: Condition = { blockAt: 'yard.store', block: Block.STONE };
    for (const when of [blockAt, { not: blockAt }])
      expect(errors({ ...door, when }, shut)).toContain('blockAt only in triggers');
    expect(errors({ ...door, when: { flag: 'room.seen' } }, shut)).toBe('');
  });

  it('wants answers one can read, the last one always', () => {
    expect(errors({ ...door, answers: [] }, shut)).toContain('the last answer must always hold');
    expect(errors(door, { ...shut, answers: [{ if: { always: true }, say }] })).toContain(
      'the last answer must always hold',
    );
    expect(errors(door, { ...shut, answers: [{ say: enOnlyText(' ') }] })).toContain(
      'bad answer 0',
    );
    const answers = Array.from({ length: STORY_LOCK_ANSWERS_MAX + 1 }, () => ({ say }));
    expect(errors(door, { ...shut, answers })).toContain('answers');
    expect(errors(door, { ...shut, answers: [{ if: never, say }, { say }] })).toContain(
      'lock "shut" answer 0: unknown flag "never.set"',
    );
    expect(errors({ ...door, when: never }, shut)).toContain('lock "door": unknown flag');
  });
});
