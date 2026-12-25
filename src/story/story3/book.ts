// The task book of the full Story 3 (H7): chapters and tasks of the storybook's table, and what opens when.
import { RECIPES } from '../../items/recipes';
import type { Unlock } from '../../progress/tables';
import type { StoryBook, StoryUnlocks } from '../story';
import { BOWL_FED, BROW_SEEN, HOME_STAGE_1 } from './voicesHalf1';
import { KEY_FOUND } from './eightStones';
import { HOME_STAGE_2, LAMP_FOUND } from './keeperHouse';
import { VAULT_OPEN } from './leverHouse';
import { HOME_SLEPT } from './night';
import { HOUSE_CHAPTER } from './voicesHouse';
import { CLEFT_TASK, YARD_DOOR_TASK } from './worksTasks';

/** Chapter n of the storybook is 1000 + n, its k-th task 1000 + 100 n + k: later chapters move none. */
export const CHAPTER = {
  awake: 1001,
  valley: 1002,
  works: 1003,
  house: HOUSE_CHAPTER,
  levers: 1005,
  eyes: 1006,
  feet: 1007,
} as const;
export const TASK = {
  bowl: 1101,
  brow: 1201,
  place: 1202,
  yardDoor: 1203,
  cleft: 1301,
  lamp: 1401,
  house: 1402,
  vault: 1501,
  key: 1601,
  night: 1701,
} as const;

export const HALF1_BOOK: StoryBook = {
  chapters: [
    {
      id: CHAPTER.awake,
      title: { en: 'Awake', de: 'Aufgewacht' },
      intro: {
        en: 'Sand, a cold fire bowl, a slate with fresh words. Somebody knows you are here.',
        de: 'Sand unter dir, daneben eine kalte Feuerschale und eine Tafel mit frischer Schrift. Jemand weiß, dass du hier bist.',
      },
    },
    {
      id: CHAPTER.valley,
      title: { en: 'The valley', de: 'Das Tal' },
      intro: {
        en: 'The Writer cannot come to you. It asks you to come to it, when you are strong enough. Look around first.',
        de: 'Der Schreiber kann nicht zu dir kommen. Also sollst du zu ihm, sobald du stark genug bist. Aber erst einmal liegt ein ganzes Tal vor dir. Sieh dich um.',
      },
    },
    {
      id: CHAPTER.works,
      title: { en: 'The Old Works', de: 'Das Alte Werk' },
      intro: {
        en: "The keepers' yard. The Writer knows every plate and lamp of it. It does not know what else is written here.",
        de: 'Der Hof der Hüter. Der Schreiber kennt hier jede Platte und jede Lampe. Was hier sonst noch geschrieben steht, weiß er nicht.',
      },
    },
    {
      id: CHAPTER.house,
      title: { en: "A keeper's house", de: 'Ein Haus für einen Hüter' },
      intro: {
        en: 'The door behind the five beds opens for keepers only. It asks for a roof and a lamp at the old house by the shore. The land is open: take your time.',
        de: 'Hinter den fünf Betten ist eine Tür, die nur Hüter durchlässt. Zeig ihr, dass du einer bist: mit einem Dach und einer Lampe für das alte Haus am Ufer. Du kannst gehen, wohin du willst. Lass dir Zeit.',
      },
    },
    {
      id: CHAPTER.levers,
      title: { en: 'The Lever House', de: 'Das Hebelhaus' },
      intro: {
        en: 'The inner door is open. The last keepers worked behind it, and the vault is there.',
        de: 'Die innere Tür ist offen. Dahinter haben die letzten Hüter gearbeitet, und dort wartet auch das Gewölbe.',
      },
    },
    {
      id: CHAPTER.eyes,
      title: { en: 'Eyes only', de: 'Was nur Augen finden' },
      intro: {
        en: 'The vault holds no key. Somebody moved it and hid it from the Writer. Not from you.',
        de: 'Im Gewölbe liegt kein Schlüssel. Jemand hat ihn fortgebracht und vor dem Schreiber versteckt. Aber nicht vor dir.',
      },
    },
    {
      id: CHAPTER.feet,
      title: { en: 'Small feet', de: 'Kleine Füße' },
      intro: {
        en: 'You have what the Writer wants. At home, something else is waking. It comes at night, and it does not like your lamp.',
        de: 'Du hast, was der Schreiber will. Aber bei dir zu Hause regt sich jetzt etwas anderes. Es kommt bei Nacht, und es mag deine Lampe nicht.',
      },
    },
  ],
  tasks: [
    {
      id: TASK.bowl,
      chapter: CHAPTER.awake,
      label: { en: 'Feed the fire bowl', de: 'Holz in die Feuerschale legen' },
      type: 'flag',
      target: 0,
      count: 1,
      xp: 30,
      flag: BOWL_FED,
      about: {
        en: 'The bowl in the ground before the slate is cold. It burns if it gets wood. Lone trees stand along the shore.',
        de: 'Die Schale im Boden vor der Tafel ist kalt. Leg Holz hinein, dann brennt sie. Am Ufer stehen ein paar einzelne Bäume.',
      },
      hints: [
        {
          en: 'Any tree gives logs. Your hands are enough.',
          de: 'Jeder Baum gibt Stämme. Dafür genügen deine bloßen Hände.',
        },
        {
          en: 'Hold a log and use it on the bowl.',
          de: 'Nimm einen Stamm in die Hand und leg ihn in die Schale.',
        },
        {
          en: 'The bowl is the square of stone in the ground, with earth in its middle. The dark lamps on posts are not it.',
          de: 'Die Schale ist das Viereck aus Stein im Boden, mit Erde in der Mitte. Die dunklen Lampen auf den Pfosten sind es nicht.',
        },
      ],
    },
    {
      id: TASK.brow,
      chapter: CHAPTER.valley,
      label: { en: 'Look over the valley', de: 'Das Tal von oben ansehen' },
      type: 'flag',
      target: 0,
      count: 1,
      xp: 10,
      flag: BROW_SEEN,
      about: {
        en: 'The Writer says: climb the hill behind Lowfire and look.',
        de: 'Der Schreiber sagt: Steig auf den Hügel hinter Lowfire und sieh dich um.',
      },
      hints: [
        {
          en: 'The slate on top names two of the things you see.',
          de: 'Die Tafel oben auf dem Hügel erklärt dir zwei von den Orten, die du von dort siehst.',
        },
        {
          en: 'The third, the thin tower, nobody names. Go and look.',
          de: 'Und der dünne Turm? Den erklärt dir niemand. Geh hin und schau nach.',
        },
        {
          en: "Lights mean old keepers' places.",
          de: 'Wo ein Licht brennt, waren früher Hüter.',
        },
      ],
    },
    {
      id: TASK.place,
      chapter: CHAPTER.valley,
      label: { en: 'Make a place for your things', de: 'Platz für deine Sachen schaffen' },
      type: 'flag',
      target: 0,
      count: 1,
      xp: 5,
      flag: HOME_STAGE_1,
      about: {
        en: 'Set up a workbench and a chest near the bowl. Food in a chest stays safe when you die. This old house is the one that counts as your home.',
        de: 'Stell bei der Feuerschale eine Werkbank und eine Truhe auf. Was du an Essen in die Truhe legst, behältst du, auch wenn du stirbst. Und merk dir das alte Haus: Nur hier bist du zu Hause.',
      },
      hints: [
        {
          en: 'Four planks make a workbench, eight planks make a chest.',
          de: 'Aus vier Brettern wird eine Werkbank, aus acht eine Truhe.',
        },
        {
          en: 'One log gives four planks. Three logs are enough.',
          de: 'Ein Stamm gibt vier Bretter. Drei Stämme reichen also.',
        },
        {
          en: 'Put both down near the fire bowl at the shore, not farther than twelve steps.',
          de: 'Stell beides in die Nähe der Feuerschale am Ufer, höchstens zwölf Schritte entfernt.',
        },
      ],
    },
    {
      id: TASK.yardDoor,
      chapter: CHAPTER.valley,
      ...YARD_DOOR_TASK,
      // H13: that the stumps stand up whole again was said after a death only.
      about: {
        en: 'The door of the Count Yard is shut. The Writer has forgotten the morning count. Two stumps guard the plates. If you run away, both stand whole again.',
        de: 'Die Tür im Zählhof ist zu, und der Schreiber hat vergessen, wie die Morgenzählung ging. Zwei Knurrstümpfe bewachen die Platten. Läufst du vor ihnen weg, stehen beide wieder heil da.',
      },
    },
    {
      id: TASK.cleft,
      chapter: CHAPTER.works,
      ...CLEFT_TASK,
      // H13: a torch at a cup's side is refused, and the stair was taken for a dead end.
      hints: [
        {
          en: 'Light the two lamp cups on the walk: a torch on top of each. Then take the stair.',
          de: 'Zünde im Lampengang die beiden Lampenschalen an: Oben auf jede kommt eine Fackel. Nimm dann die Treppe.',
        },
        {
          en: 'The stair turns down to a way out framed in pale stone. Below, put a torch in each cup you reach. Run from light to light.',
          de: 'Die Treppe führt im Kreis nach unten. An ihrem Fuß ist ein Ausgang mit einem Rahmen aus hellem Stein. Stell unten in jede Schale, die du erreichst, eine Fackel. Lauf von Licht zu Licht.',
        },
        {
          en: 'By day the old shaft gives a third light. At night, rest and wait.',
          de: 'Bei Tag kommt durch den alten Schacht ein drittes Licht. Ist es Nacht, dann ruh dich aus und warte.',
        },
      ],
    },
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
        de: 'Hol dir eine Hüterlampe aus der Alten Grube. Das ist das tiefe Loch mit dem Kran, hinter dem Alten Werk. Die innere Tür geht nur für Hüter auf.',
      },
      hints: [
        {
          en: 'Light the lamp by the small door in the bunkhouse. It leads outside. Look for a crane.',
          de: 'Zünde im Schlafhaus die Lampe bei der kleinen Tür an. Dort geht es ins Freie. Such draußen nach einem Kran.',
        },
        {
          en: 'The steps of planks lead down, and up again. They are on the side of the Works. Four blocks down are a safe fall.',
          de: 'Auf der Seite zum Alten Werk führen Stufen aus Brettern in die Grube hinunter und wieder hinauf. Vier Blöcke tief kannst du fallen, ohne dir wehzutun.',
        },
        {
          en: 'Something glows between the fallen stones at the bottom. Dig there.',
          de: 'Ganz unten leuchtet etwas zwischen den Trümmern. Grab dort.',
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
        de: 'Das alte Haus am Ufer braucht wieder ein Dach. Stell einen Ofen, eine Truhe und eine Hüterlampe hinein oder nahe an die Feuerschale. Wenn du danach eine Nacht dort schläfst, bist du am Morgen ganz gesund.',
      },
      hints: [
        {
          en: 'Any block makes a roof. Pile a few blocks beside the wall and climb up: from above it is easy. Where you see the floor, a block is missing.',
          de: 'Als Dach taugt jeder Block. Staple neben der Mauer ein paar Blöcke auf und klettere hinauf. Von oben geht es leicht. Wo du dann noch den Fußboden siehst, fehlt ein Block.',
        },
        {
          en: 'Furnace, chest and lamp may stand in the house or near the fire bowl.',
          de: 'Ofen, Truhe und Lampe dürfen im Haus stehen oder nahe bei der Feuerschale.',
        },
        {
          en: 'The door in the Works opens by itself. Go back through the small door of the bunkhouse.',
          de: 'Die Tür im Alten Werk geht von selbst auf. Geh durch die kleine Tür des Schlafhauses zurück.',
        },
      ],
    },
    {
      id: TASK.vault,
      chapter: CHAPTER.levers,
      label: { en: 'Open the vault', de: 'Das Gewölbe öffnen' },
      type: 'flag',
      target: 0,
      count: 1,
      xp: 35,
      flag: VAULT_OPEN,
      about: {
        en: 'Five levers, five works. The vault wants the truth.',
        de: 'Fünf Hebel, fünf Werkstätten. Das Gewölbe will die Wahrheit.',
      },
      hints: [
        {
          en: 'Walk the yard. Look into each fire mouth: a warm one glows orange, a cold one is grey.',
          de: 'Geh durch den Hof und schau in jedes Feuerloch. Ein warmes leuchtet orange, ein kaltes ist grau.',
        },
        {
          en: 'The glass men worked on after their chimney fell. Walk round their oven.',
          de: 'Die Glasmacher haben weitergearbeitet, als ihr Schornstein schon eingestürzt war. Geh um ihren Ofen herum.',
        },
        {
          en: 'Up: clay, glass, iron. Down: wood, stone. Then pull the asking lever.',
          de: 'Nach oben: Ton, Glas und Eisen. Nach unten: Holz und Stein. Dann zieh den Fragehebel.',
        },
      ],
    },
    {
      id: TASK.key,
      chapter: CHAPTER.eyes,
      label: { en: 'Find the key', de: 'Den Schlüssel finden' },
      type: 'flag',
      target: 0,
      count: 1,
      xp: 45,
      flag: KEY_FOUND,
      about: {
        en: "Merrin hid the key to the Tor Gate 'for eyes only'.",
        de: 'Merrin hat den Schlüssel zum Bergtor dort versteckt, „wo nur Augen ihn finden“.',
      },
      hints: [
        {
          en: "Look through the hole in the vault's back wall. Count the stones you see.",
          de: 'Schau durch das Loch in der Rückwand des Gewölbes und zähl die Steine, die du siehst.',
        },
        {
          en: 'The ring has eight. Seen from the vault, one hides behind another.',
          de: 'Im Ring stehen acht. Vom Gewölbe aus gesehen versteckt sich einer hinter einem anderen.',
        },
        {
          en: 'Stand on the path, the Works behind you. Break the stone that hides behind the middle one, and dig under it. A stair starts under the slab at its foot.',
          de: 'Stell dich auf den Weg, mit dem Alten Werk im Rücken. Hinter dem mittleren Stein versteckt sich noch einer. Bau den versteckten Stein ab und grab darunter: Unter der Platte an seinem Fuß beginnt eine Treppe.',
        },
      ],
    },
    {
      id: TASK.night,
      chapter: CHAPTER.feet,
      label: { en: 'Sleep through a night at home', de: 'Zu Hause durchschlafen' },
      type: 'flag',
      target: 0,
      count: 1,
      xp: 10,
      flag: HOME_SLEPT,
      about: {
        en: 'Take a log home and sleep at your fire until morning. Small ones came out of the Works. At night they stand in the dark there. Use the fire at night: it tells you where it needs a light.',
        de: 'Nimm einen Stamm mit nach Hause und schlaf an deinem Feuer bis zum Morgen. Kleine Wesen sind aus dem Alten Werk gekommen. Nachts stehen sie bei dir im Dunkeln. Benutz dann die Feuerschale: Sie sagt dir, wo noch Licht fehlt.',
      },
      hints: [
        {
          en: 'They fear light and cannot open a wall. Walk round your home at dusk: where is it dark?',
          de: 'Die kleinen Wesen haben Angst vor Licht und kommen durch keine Mauer. Geh in der Dämmerung einmal um dein Haus: Wo ist es dunkel?',
        },
        {
          en: 'The fire keeps them nine steps away. It must be twelve, or a wall must stand between. If the bowl goes cold, feed it a log.',
          de: 'Das Feuer hält die kleinen Wesen nur auf neun Schritte Abstand. Du brauchst aber zwölf, oder eine Mauer dazwischen. Wird die Schale kalt, leg einen Stamm hinein.',
        },
        {
          en: 'Set eight torches in a ring, eight steps from the bowl. Then use the bowl: it tells you where one is missing.',
          de: 'Stell acht Fackeln im Kreis auf, acht Schritte von der Feuerschale entfernt. Benutz dann die Schale: Sie sagt dir, wo noch eine fehlt.',
        },
      ],
    },
  ],
  // The first half's own: the second half has another.
  ending: {
    en: 'The night is over and your house stands. You have a key, a roof and two voices. One of them wants you to come. You will know when. Until then the valley is yours.',
    de: 'Die Nacht ist vorbei, und dein Haus steht noch. Du hast einen Schlüssel, ein Dach über dem Kopf und zwei Stimmen im Ohr. Eine davon will, dass du kommst. Du wirst schon merken, wann es so weit ist. Bis dahin gehört das Tal dir.',
  },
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
