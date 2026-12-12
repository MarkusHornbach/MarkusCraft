// Kit 1a AC1.14: the story bot plays kit-flags' book with the real story engine.
import { describe, expect, it } from 'vitest';
import { runStoryBot } from './story';

describe('Kit 1a AC1.14: the story bot', () => {
  it('completes kit-flags: every flag task, every kind of sub-goal, no refusal, light 0', () => {
    const run = runStoryBot('kit-flags');
    expect(run.error).toBeNull();
    expect(run.completed).toBe(true);
    expect([...run.done].sort((a, b) => a - b)).toEqual([1000, 1001, 1002, 1003]);
    expect(run.flags).toEqual(['a.entered', 'b.done', 'evening.seen', 'has.log', 'once.got-log']);
    for (const kind of ['flag', 'taskDone', 'hasItem', 'time', 'inArea', 'any'] as const) {
      expect(run.solved[kind], kind).toBeGreaterThanOrEqual(1);
    }
    expect(run.lightErrors).toBe(0);
  });
});
