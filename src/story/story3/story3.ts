// Story 3, "The Second Hand" (`story-3`): the whole story, from the first log to both endings (docs/story-3-half-2b-plan.md, B10).
import type { Story } from '../story';
import { fullStory } from './half2/full';

export const STORY_3: Story = fullStory();

/** What only a world of the first half needs; `story-3-full` was never one. */
const { resettle: _moved, news: _told, ...whole } = STORY_3;

/**
 * The name the whole story had while it was built beside the first half. In no list a player sees, but a
 * world saved under it still opens. It had the second half from its first version on, so it stays there.
 */
export const STORY_3_FULL: Story = { ...whole, id: 'story-3-full', listed: false, version: 1 };
