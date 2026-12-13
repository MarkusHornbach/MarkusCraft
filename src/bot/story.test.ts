// Kit 1a AC1.14: a rule the story bot cannot fulfil fails the run naming it.
import { describe, expect, it } from 'vitest';
import type { Story } from '../story/story';
import { KIT_EXTRAS, KIT_FLAGS } from '../story/testStories';
import { checkStory } from '../story/check';
import { SpeciesId } from '../creatures/species';
import { hostileCampsNear } from './fight';
import { Block } from '../world/blocks';
import { StoryBot, runStory, runStoryBot } from './story';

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

describe('Story 1a AC1.5: story camps in the bot', () => {
  it('the sim holds the camp while its condition holds, and not after', () => {
    const runner = new StoryBot(KIT_EXTRAS);
    const sim = runner.bot.startCreatures();
    expect(sim.placedStoryCamps()).toEqual([]);
    runner.bot.session.changeFlags(['socket.lit'], []);
    expect(sim.placedStoryCamps().map((c) => c.species)).toEqual([SpeciesId.SNARLSTUMP]);
    const [camp] = sim.placedStoryCamps();
    // The fight's camp search lists it; no natural hostile camp is listed (natural camps off).
    expect(hostileCampsNear(runner.bot, -64, -64, 64, 64)).toEqual([camp]);
    runner.bot.session.changeFlags(['den.cleared'], []);
    expect(sim.placedStoryCamps()).toEqual([]);
  });

  it('checkStory refuses a hunt task without a story camp of its species', () => {
    const story: Story = { ...KIT_EXTRAS, camps: [] };
    expect(checkStory(story).errors.join('\n')).toContain(
      `task 1002: no story camp of species ${SpeciesId.SNARLSTUMP} to hunt`,
    );
  });
});
