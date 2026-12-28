// The fights of Story 3's Count Yard as data (Trial 1b AC2.4): what a weapon is worth there.
import { Item } from '../items/items';
import { HALF2 } from '../story/story3/half2/values';
import { STORY3_RULES } from '../story/story3/rules';
import type { BandRow } from './bands';

/** Duels per row. */
export const YARD_DUELS = 200;
/** The health the plan names for these fights (docs/trial-1-plan.md, AC2.4). */
export const YARD_HEALTH = 22;
/** Level 4, which the first keepers' lamp brings. */
const THORN_HEALTH = 26;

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

/**
 * The sharp player: its reaction (drawn per fight), and how much later at most it notices a new
 * state (ms). A range on purpose: at one fixed reaction the two stumps fall into step with the
 * player, and the same pickaxe wins 2 or 98 of 100 (docs/trial-1g-report.md).
 */
export const SKILLED = { reactionMs: [150, 300], noticeMs: 300 } as const;

/** Trial 1g: the yard's fights as the trial's players have them, beside the storybook's table. */
const players = (
  id: string,
  label: string,
  weapon: number,
  spec: Partial<BandRow['spec']>,
): BandRow => ({
  id,
  label,
  spec: { ...YARD_ROWS[0].spec, weapon, ...spec },
});

/** A player of level 2 after a defeat: half its health and no food. */
const WOKEN = { health: 11 } as const;

export const TRIAL_ROWS: readonly BandRow[] = [
  players('T1', 'pickaxe, careful, no food', Item.WOODEN_PICKAXE, {}),
  players('T2', 'pickaxe, careful, 2 cooked meat', Item.WOODEN_PICKAXE, { food: 2 }),
  players('T3', 'pickaxe, skilled, no food', Item.WOODEN_PICKAXE, { sharp: SKILLED }),
  players('T4', 'pickaxe, skilled, 2 cooked meat', Item.WOODEN_PICKAXE, {
    sharp: SKILLED,
    food: 2,
  }),
  players('T5', 'stone sword, careful, 2 cooked meat', Item.STONE_SWORD, { food: 2 }),
  players('T6', 'stone sword, never dodges', Item.STONE_SWORD, { style: 'careless' }),
  players('T7', 'stone sword, careful, woken with 11, no food', Item.STONE_SWORD, WOKEN),
  players('T8', 'stone sword, never dodges, woken with 11, no food', Item.STONE_SWORD, {
    style: 'careless',
    ...WOKEN,
  }),
  players('T9', 'spear, careful, woken with 11, no food', Item.ANTLER_SPEAR, WOKEN),
  players(
    'T10',
    "stone sword, careful, woken with 11, the shed's 2 cooked meat",
    Item.STONE_SWORD,
    {
      ...WOKEN,
      food: 2,
    },
  ),
];

/** Story 3 H8 AC8.3: the Old Oak, three stumps, careful, no food. */
const oak = (id: string, label: string, weapon: number, deaths: [number, number]): BandRow => ({
  ...row(id, label, weapon, deaths),
  label: `Old Oak, three stumps, ${label}, careful, no food`,
  spec: { ...row(id, label, weapon, deaths).spec, count: 3, site: 'oak' },
});

export const OAK_ROWS: readonly BandRow[] = [
  oak('K1', 'stone sword', Item.STONE_SWORD, [5, 25]),
  oak('K2', 'pickaxe', Item.STONE_PICKAXE, [80, 100]),
];

/** Story 3 H9 AC9.6: the Thorn Heart at level 4, three stumps of tier 2 on open ground, no food. */
const thorn = (
  id: string,
  label: string,
  style: BandRow['spec']['style'],
  deaths: [number, number],
): BandRow => ({
  id,
  label: `Thorn Heart, three strong stumps, stone sword, ${label}, no food`,
  spec: {
    ...YARD_ROWS[1].spec,
    tier: 2,
    count: 3,
    site: 'thorn',
    health: THORN_HEALTH,
    style,
  },
  deaths,
});

export const THORN_ROWS: readonly BandRow[] = [
  thorn('H1', 'careful', 'attentive', [2, 15]),
  thorn('H2', 'never dodges', 'careless', [80, 100]),
];

/** Story 3 B4 AC4.1: the Gate Court with its old walls standing, at the health of its play section. */
export const COURT_DUELS = 80;
const COURT_HEALTH = { iron: 30, stone: 28 } as const;
const court = (
  id: string,
  weapon: keyof typeof COURT_HEALTH,
  style: 'attentive' | 'careless',
  food: number,
  deaths?: [number, number],
): BandRow => ({
  id,
  label: `Gate Court, ${HALF2.court.count} strong stumps, ${weapon} sword, ${COURT_HEALTH[weapon]} health, ${style === 'careless' ? 'never dodges' : 'careful'}, ${food === 0 ? 'no food' : `${food} cooked meat`}`,
  spec: {
    ...YARD_ROWS[1].spec,
    tier: HALF2.court.tier,
    count: HALF2.court.count,
    site: 'court',
    weapon: weapon === 'iron' ? Item.IRON_SWORD : Item.STONE_SWORD,
    health: COURT_HEALTH[weapon],
    style,
    food,
  },
  ...(deaths ? { deaths } : {}),
});

/** The careful rows with stone and the careless ones with iron stand for the table alone. */
export const COURT_ROWS: readonly BandRow[] = [
  court('C1', 'iron', 'attentive', 0, [0, 5]),
  court('C2', 'iron', 'attentive', 2, [0, 5]),
  court('C3', 'iron', 'careless', 0),
  court('C4', 'stone', 'attentive', 0),
  court('C5', 'stone', 'attentive', 2),
  court('C6', 'stone', 'careless', 0, [100, 100]),
];
