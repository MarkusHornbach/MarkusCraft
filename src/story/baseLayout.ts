// A story's layout over its base terrain (Kit 1b), for code outside generator 5 (checks, shell, bot).
import { getTerrain } from '../world/generation/terrain';
import { type StoryLayout, storyLayout } from './layout';
import type { Story } from './story';

/** The story's layout, built over its frozen base terrain's surface heights (cached). */
export function layoutOf(story: Story): StoryLayout {
  const base = getTerrain(story.seed, story.base);
  return storyLayout(story, (x, z) => base.heightAt(x, z));
}
