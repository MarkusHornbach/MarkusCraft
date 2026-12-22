// What a story gives a new player (Trial 1f): the record of a story world's start.
import { type ItemStack, type PlayerRecord, createPlayerRecord } from './playerRecord';
import { maxHealthOf } from '../health/maxHealth';
import type { Story } from '../story/story';

/**
 * The record a new world of the story opens with, from the menu, a link, the lab and for the
 * bot: its start's points, items and crafts, at the full health of that level.
 */
export function storyStartRecord(story: Story): PlayerRecord {
  const fresh = createPlayerRecord('gathering');
  const { xp = 0, items = [], crafted = [] } = story.start;
  const slots: (ItemStack | null)[] = [...fresh.slots];
  items.forEach(({ item, count }, i) => {
    slots[i] = { item, count };
  });
  return { ...fresh, slots, xp, crafted: [...crafted], health: maxHealthOf({ xp }, story.rules) };
}
