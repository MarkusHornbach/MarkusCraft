// Trial 1c: "Give" and "Heal" of the dev tools keep a story's body rules.
import { describe, expect, it } from 'vitest';
import { type PlayerRecord, createPlayerRecord } from '../actions/playerRecord';
import { foodCount } from '../hunting/foodLimit';
import { Item } from '../items/items';
import { LEVELS } from '../progress/tables';
import { STORY3_RULES } from '../story/story3/rules';
import { HEALTH_MAX, STACK_SIZE, STORY3_FOOD_MAX } from './config';
import { labGive, labHeal } from './lab';

function door(record: PlayerRecord) {
  return {
    record,
    replaceRecord(next: PlayerRecord) {
      this.record = next;
    },
  };
}

describe('Trial 1c AC3.2: the dev tools', () => {
  it('give food only up to the limit, all of it without one', () => {
    const story = door(createPlayerRecord('gathering'));
    expect(labGive(story, Item.RAW_MEAT, STORY3_RULES)).toBe(false);
    expect(foodCount(story.record.slots)).toBe(STORY3_FOOD_MAX);
    expect(labGive(story, Item.COOKED_MEAT, STORY3_RULES)).toBe(false);
    expect(foodCount(story.record.slots)).toBe(STORY3_FOOD_MAX);
    const plain = door(createPlayerRecord('gathering'));
    expect(labGive(plain, Item.RAW_MEAT)).toBe(true);
    expect(foodCount(plain.record.slots)).toBe(STACK_SIZE);
  });

  it('heal to full health, by level where the story counts it so', () => {
    const hurt = { ...createPlayerRecord('gathering'), health: 1, xp: LEVELS[2] };
    const [story, plain] = [door(hurt), door(hurt)];
    labHeal(story, STORY3_RULES);
    labHeal(plain);
    expect([story.record.health, plain.record.health]).toEqual([24, HEALTH_MAX]);
  });
});
