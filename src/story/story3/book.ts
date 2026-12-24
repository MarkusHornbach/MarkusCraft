// The task book of the full Story 3 (H7): chapters and tasks of the storybook's table, and what opens when.
import { RECIPES } from '../../items/recipes';
import type { Unlock } from '../../progress/tables';
import type { StoryBook, StoryUnlocks } from '../story';
import { BOWL_FED, BROW_SEEN, HOME_STAGE_1 } from './voicesHalf1';
import { HOME_STAGE_2, LAMP_FOUND } from './keeperHouse';
import { HOUSE_CHAPTER } from './voicesHouse';
import { CLEFT_TASK, YARD_DOOR_TASK } from './worksTasks';

/** Chapter n of the storybook is 1000 + n, its k-th task 1000 + 100 n + k: later chapters move none. */
export const CHAPTER = { awake: 1001, valley: 1002, works: 1003, house: HOUSE_CHAPTER } as const;
export const TASK = {
  bowl: 1101,
  brow: 1201,
  place: 1202,
  yardDoor: 1203,
  cleft: 1301,
  lamp: 1401,
  house: 1402,
} as const;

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
    {
      id: CHAPTER.house,
      title: { en: "A keeper's house", de: 'Das Haus eines Hüters' },
      intro: {
        en: 'The door behind the five beds opens for keepers only. It asks for a roof and a lamp at the old house by the shore. The land is open: take your time.',
        de: 'Die Tür hinter den fünf Betten öffnet sich nur für Hüter. Sie will ein Dach und eine Lampe am alten Haus beim Ufer. Das Land steht dir offen: Lass dir Zeit.',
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
    {
      id: TASK.lamp,
      chapter: CHAPTER.house,
      label: { en: "Find a keeper's lamp", de: 'Eine Hüterlampe finden' },
      type: 'flag',
      target: 0,
      count: 1,
      xp: 10,
      flag: LAMP_FOUND,
      about: {
        en: "Get a keeper's lamp from the Old Cut, the pit with the crane. It is behind the Works. The inner door opens for keepers only.",
        de: 'Hol eine Hüterlampe aus dem Old Cut, der Grube mit dem Kran. Sie liegt hinter den Works. Die innere Tür öffnet sich nur für Hüter.',
      },
      hints: [
        {
          en: 'Light the lamp by the small door in the bunkhouse. It leads outside. Look for a crane.',
          de: 'Zünde die Lampe bei der kleinen Tür im Schlafhaus an. Die Tür führt nach draußen. Such nach einem Kran.',
        },
        {
          en: 'Dig steps into the wall of the pit, or build a stair. Four blocks down are a safe fall.',
          de: 'Grab Stufen in die Wand der Grube oder bau eine Treppe. Vier Blöcke tief kannst du ohne Schaden fallen.',
        },
        {
          en: 'Something glows between the fallen stones at the bottom. Dig there.',
          de: 'Ganz unten leuchtet etwas zwischen den gestürzten Steinen. Grab dort.',
        },
      ],
    },
    {
      id: TASK.house,
      chapter: CHAPTER.house,
      label: { en: 'Make the ruin a home', de: 'Aus der Ruine ein Zuhause machen' },
      type: 'flag',
      target: 0,
      count: 1,
      xp: 15,
      flag: HOME_STAGE_2,
      about: {
        en: "Close the roof of the old house at the shore. Set a furnace, a chest and a keeper's lamp in it or near the bowl. Then a night's sleep there heals you fully.",
        de: 'Schließ das Dach des alten Hauses am Ufer. Stell einen Ofen, eine Truhe und eine Hüterlampe hinein oder nahe an die Schale. Dann heilt dich eine Nacht Schlaf dort ganz.',
      },
      hints: [
        {
          en: 'Any block makes a roof. Look up inside the old house: where you see the sky, a block is missing.',
          de: 'Jeder Block taugt als Dach. Schau im alten Haus nach oben: Wo du den Himmel siehst, fehlt ein Block.',
        },
        {
          en: 'Furnace, chest and lamp may stand in the house or near the fire bowl.',
          de: 'Ofen, Truhe und Lampe dürfen im Haus oder nahe bei der Feuerschale stehen.',
        },
        {
          en: 'The door in the Works opens by itself. Go back through the small door of the bunkhouse.',
          de: 'Die Tür in den Works öffnet sich von selbst. Geh durch die kleine Tür des Schlafhauses zurück.',
        },
      ],
    },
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
