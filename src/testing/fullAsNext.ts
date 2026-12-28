// Test data (Story 3, second half, B1): the full story as the next version of `story-3`, as B10 will make it, for saved worlds.
import { STORY_3_FULL } from '../story/story3/half2/full';
import { openingNews, openingResettle } from '../story/story3/half2/opening';
import { STORY_3 } from '../story/story3/story3';
import type { Story } from '../story/story';

const VERSION = STORY_3.version + 1;

/** `rehearse` it before a world of `story-3` is made. */
export const FULL_AS_NEXT: Story = {
  ...STORY_3_FULL,
  id: STORY_3.id,
  name: STORY_3.name,
  listed: true,
  version: VERSION,
  resettle: openingResettle(VERSION),
  news: openingNews(VERSION),
};
