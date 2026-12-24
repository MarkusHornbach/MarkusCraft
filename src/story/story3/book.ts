// The task book of the full Story 3 (H7): chapters and tasks of the storybook's table, and what opens when.
import { RECIPES } from '../../items/recipes';
import type { Unlock } from '../../progress/tables';
import type { StoryBook, StoryUnlocks } from '../story';
import { BOWL_FED, BROW_SEEN, HOME_STAGE_1 } from './voicesHalf1';
import { CLEFT_TASK, YARD_DOOR_TASK } from './worksTasks';

/** Chapter n of the storybook is 1000 + n, its k-th task 1000 + 100 n + k: later chapters move none. */
export const CHAPTER = { awake: 1001, valley: 1002, works: 1003 } as const;
export const TASK = { bowl: 1101, brow: 1201, place: 1202, yardDoor: 1203, cleft: 1301 } as const;

export const HALF1_BOOK: StoryBook = {
  chapters: [
    {
      id: CHAPTER.awake,
      title: { en: 'Awake', de: 'Wach' },
      intro: {
        en: 'Sand, a cold fire bowl, a slate with fresh words. Somebody knows you are here.',
        de: 'Sand und eine kalte Feuerschale, daneben eine Tafel mit frischen Worten. Jemand weiß, dass du hier bist.',
      },
    },
    {
      id: CHAPTER.valley,
      title: { en: 'The valley', de: 'Das Tal' },
      intro: {
        en: 'The Writer cannot come to you. It asks you to come to it, when you are strong enough. Look around first.',
        de: 'Der Writer kann nicht zu dir kommen. Du sollst zu ihm kommen, wenn du stark genug bist. Sieh dich zuerst um.',
      },
    },
    {
      id: CHAPTER.works,
      title: { en: 'The Old Works', de: 'Die Old Works' },
      intro: {
        en: "The keepers' yard. The Writer knows every plate and lamp of it. It does not know what else is written here.",
        de: 'Der Hof der Hüter. Der Writer kennt hier jede Platte und jede Lampe. Was sonst hier geschrieben steht, weiß er nicht.',
      },
    },
  ],
  tasks: [
    {
      id: TASK.bowl,
      chapter: CHAPTER.awake,
      label: { en: 'Feed the fire bowl', de: 'Die Feuerschale füttern' },
      type: 'flag',
      target: 0,
      count: 1,
      xp: 30,
      flag: BOWL_FED,
      about: {
        en: 'The bowl at the slate is cold. It burns if it gets wood.',
        de: 'Die Schale bei der Tafel ist kalt. Sie brennt, wenn sie Holz bekommt.',
      },
      hints: [
        {
          en: 'Any tree gives logs. Your hands are enough.',
          de: 'Jeder Baum gibt Stämme. Deine Hände reichen dafür.',
        },
        {
          en: 'Hold a log and use it on the bowl.',
          de: 'Nimm einen Stamm in die Hand und benutz ihn an der Schale.',
        },
        {
          en: 'Lone trees stand along the shore. You need not go into the wood.',
          de: 'Am Ufer stehen einzelne Bäume. Du musst nicht in den Wald gehen.',
        },
      ],
    },
    {
      id: TASK.brow,
      chapter: CHAPTER.valley,
      label: { en: 'Look over the valley', de: 'Über das Tal schauen' },
      type: 'flag',
      target: 0,
      count: 1,
      xp: 10,
      flag: BROW_SEEN,
      about: {
        en: 'The Writer says: climb the hill behind Lowfire and look.',
        de: 'Der Writer sagt: Steig auf den Hügel hinter Lowfire und sieh dich um.',
      },
      hints: [
        {
          en: 'The slate on top names two of the things you see.',
          de: 'Die Tafel oben nennt zwei der Dinge, die du siehst.',
        },
        {
          en: 'The third, the thin tower, nobody names. Go and look.',
          de: 'Das dritte Ding ist der dünne Turm. Niemand nennt ihn. Geh hin und sieh nach.',
        },
        {
          en: "Lights mean old keepers' places.",
          de: 'Wo Lichter sind, da sind alte Orte der Hüter.',
        },
      ],
    },
    {
      id: TASK.place,
      chapter: CHAPTER.valley,
      label: { en: 'Make a place for your things', de: 'Einen Platz für Sachen bauen' },
      type: 'flag',
      target: 0,
      count: 1,
      xp: 5,
      flag: HOME_STAGE_1,
      about: {
        en: 'Set up a workbench and a chest near the bowl. Food in a chest stays safe when you die. This old house is the one that counts as your home.',
        de: 'Stell eine Werkbank und eine Truhe nahe bei der Schale auf. Essen in einer Truhe bleibt sicher, wenn du stirbst. Nur dieses alte Haus zählt als dein Zuhause.',
      },
      hints: [
        {
          en: 'Four planks make a workbench, eight planks make a chest.',
          de: 'Vier Bretter ergeben eine Werkbank, acht Bretter eine Truhe.',
        },
        {
          en: 'One log gives four planks. Three logs are enough.',
          de: 'Ein Stamm gibt vier Bretter. Drei Stämme reichen.',
        },
        {
          en: 'Put both down near the fire bowl at the shore, not farther than twelve steps.',
          de: 'Stell beides nahe bei der Feuerschale am Ufer auf, höchstens zwölf Schritte entfernt.',
        },
      ],
    },
    { id: TASK.yardDoor, chapter: CHAPTER.valley, ...YARD_DOOR_TASK },
    { id: TASK.cleft, chapter: CHAPTER.works, ...CLEFT_TASK },
  ],
};

/** The storybook's table (its section 7). */
const OPENS: readonly (readonly [readonly string[], Unlock])[] = [
  [
    [
      ...['planks', 'sticks', 'workbench', 'wooden_pickaxe', 'wooden_axe', 'wooden_shovel'],
      ...['chest', 'antler_spear', 'tuft_block', 'heartwood_block'],
    ],
    { level: 1 },
  ],
  [
    ['stone_pickaxe', 'stone_axe', 'stone_shovel', 'stone_sword', 'furnace', 'cooked_meat'],
    { level: 2 },
  ],
  [['coal', 'torch'], { task: TASK.yardDoor }],
  [['campfire'], { level: 4 }],
  [['glass', 'bricks', 'stone_bricks'], { task: TASK.cleft }],
  // With the key; this half ends with it.
  [['iron_ingot', 'iron_pickaxe', 'iron_axe', 'iron_shovel', 'iron_sword'], { later: true }],
  [['emberglass', 'iron_block'], { level: 6 }],
];

export const HALF1_UNLOCKS: StoryUnlocks = {
  unlocks: OPENS.flatMap(([names, unlock]) =>
    RECIPES.filter((r) => names.includes(r.name)).map((r) => ({ recipe: r.id, unlock })),
  ),
  // The map from the start; what it shows comes with the story (`mapLayers`).
  features: [{ feature: 'radar', unlock: { level: 1 } }],
};
