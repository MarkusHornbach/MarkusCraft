// Kit 1a AC1.14: a rule the story bot cannot fulfil fails the run naming it.
import { describe, expect, it } from 'vitest';
import type { Story } from '../story/story';
import { KIT_FLAGS } from '../story/testStories';
import { runStory, runStoryBot } from './story';

describe('Kit 1a AC1.14: unsolvable rules', () => {
  it('fails naming the rule', () => {
    const story: Story = {
      // The same world (generator 5 finds its story by id), another trigger.
      ...KIT_FLAGS,
      triggers: [{ id: 'enter-a', when: { mode: 'creative' }, set: ['a.entered'] }],
      book: {
        chapters: KIT_FLAGS.book.chapters,
        tasks: KIT_FLAGS.book.tasks.filter((t) => t.id === 1000),
      },
    };
    const run = runStory(story);
    expect(run.completed).toBe(false);
    expect(run.error).toBe('unsolvable: "a.entered" (enter-a: {"mode":"creative"})');
  });

  it('knows only the stories there are', () => {
    expect(() => runStoryBot('no-such-story')).toThrow(/no-such-story/);
  });
});
