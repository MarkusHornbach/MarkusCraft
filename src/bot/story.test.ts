// Kit 1a AC1.14: a rule the story bot cannot fulfil fails the run naming it.
import { describe, expect, it } from 'vitest';
import type { Story } from '../story/story';
import { KIT_FLAGS } from '../story/testStories';
import { Block } from '../world/blocks';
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

describe('Story 1a: the blockAt skill', () => {
  const socket = (block: number, at: readonly [number, number, number]): Story => ({
    ...KIT_FLAGS,
    triggers: [{ id: 'enter-a', when: { blockAt: at, block }, set: ['a.entered'] }],
    book: {
      chapters: KIT_FLAGS.book.chapters,
      tasks: KIT_FLAGS.book.tasks.filter((t) => t.id === 1000),
    },
  });

  it('Story 1a AC1.7 obtains the block, walks within reach and places it', () => {
    // A cell on the ground 6 east of the start (seed 1337, flat: the surface is y 53).
    const run = runStory(socket(Block.PLANKS, [6, 54, 2]));
    expect(run.error).toBeNull();
    expect(run.completed).toBe(true);
    expect(run.solved.blockAt).toBe(1);
    expect(run.lightErrors).toBe(0);
  });

  it('Story 1a AC1.7 a cell with nothing to place against is unsolvable', () => {
    const run = runStory(socket(Block.PLANKS, [6, 90, 2]));
    expect(run.completed).toBe(false);
    expect(run.error).toContain('no face to place against');
  });
});
