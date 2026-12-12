// Kit 1a AC1.14 and Kit 1b AC2.12: the story bot plays the test stories' books with the real
// story engine.
import { describe, expect, it } from 'vitest';
import { layoutOf } from '../story/baseLayout';
import { compare } from '../story/templates/capture';
import { KIT_ZONES } from '../story/testStories';
import { StoryBot, runStoryBot } from './story';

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

describe('Kit 1b AC2.12: the story bot in a protected yard', () => {
  it('completes kit-zones through the gate, without a refusal or a protected edit, light 0', () => {
    const run = runStoryBot('kit-zones');
    expect(run.error).toBeNull();
    expect(run.completed).toBe(true);
    expect(run.done).toEqual([1000, 1001]);
    expect(run.flags).toEqual(['has.stone', 'yard.entered']);
    expect(run.lightErrors).toBe(0);
  });

  it('leaves every block of the yard as the template stamped it', () => {
    const runner = new StoryBot(KIT_ZONES);
    runner.play();
    expect(runner.bot.session.progress.done).toEqual([1000, 1001]);
    const yard = layoutOf(KIT_ZONES).placed[0];
    expect(compare(runner.bot, yard).count).toBe(0);
    // It mined: the stone came from outside the protected zone.
    expect(runner.bot.broken).toBeGreaterThan(0);
  });
});
