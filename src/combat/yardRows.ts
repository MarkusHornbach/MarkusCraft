// The fights of Story 3's Count Yard as data (Trial 1b AC2.4): what a weapon is worth there.
import { Item } from '../items/items';
import { STORY3_RULES } from '../story/story3/rules';
import type { BandRow } from './bands';

/** Duels per row. */
export const YARD_DUELS = 200;
/** The health the plan names for these fights (docs/trial-1-plan.md, AC2.4). */
export const YARD_HEALTH = 22;

const row = (id: string, label: string, weapon: number, deaths: [number, number]): BandRow => ({
  id,
  label: `Count Yard, two stumps, ${label}, careful, no food`,
  spec: {
    foe: 'snarl',
    tier: 1,
    count: 2,
    weapon,
    style: 'attentive',
    food: 0,
    site: 'yard',
    health: YARD_HEALTH,
    rules: STORY3_RULES,
  },
  deaths,
});

/** A pickaxe loses, a weapon wins. */
export const YARD_ROWS: readonly BandRow[] = [
  row('Y1', 'pickaxe', Item.STONE_PICKAXE, [80, 100]),
  row('Y2', 'stone sword', Item.STONE_SWORD, [0, 5]),
  row('Y3', 'antler spear', Item.ANTLER_SPEAR, [0, 5]),
];
