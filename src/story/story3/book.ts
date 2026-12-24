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
    {
      id: CHAPTER.levers,
      title: { en: 'The Lever House', de: 'Das Lever House' },
      intro: {
        en: 'The inner door is open. The last keepers worked behind it, and the vault is there.',
        de: 'Die innere Tür ist offen. Dahinter arbeiteten die letzten Hüter, und dort ist das Gewölbe.',
      },
    },
    {
      id: CHAPTER.eyes,
      title: { en: 'Eyes only', de: 'Nur für Augen' },
      intro: {
        en: 'The vault holds no key. Somebody moved it and hid it from the Writer. Not from you.',
        de: 'Im Gewölbe ist kein Schlüssel. Jemand hat ihn weggebracht und vor dem Writer versteckt. Nicht vor dir.',
      },
    },
    {
      id: CHAPTER.feet,
      title: { en: 'Small feet', de: 'Kleine Füße' },
      intro: {
        en: 'You have what the Writer wants. At home, something else is waking. It comes at night, and it does not like your lamp.',
        de: 'Du hast, was der Writer will. Zu Hause erwacht etwas anderes. Es kommt in der Nacht, und deine Lampe mag es nicht.',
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
        en: 'The bowl in the ground before the slate is cold. It burns if it gets wood. Lone trees stand along the shore.',
        de: 'Die Schale im Boden vor der Tafel ist kalt. Sie brennt, wenn sie Holz bekommt. Am Ufer stehen einzelne Bäume.',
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
          en: 'The bowl is the square of stone in the ground, with earth in its middle. The dark lamps on posts are not it.',
          de: 'Die Schale ist das Viereck aus Stein im Boden, mit Erde in der Mitte. Die dunklen Lampen auf den Pfosten sind es nicht.',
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
    {
      id: TASK.yardDoor,
      chapter: CHAPTER.valley,
      ...YARD_DOOR_TASK,
      // H13: that the stumps stand up whole again was said after a death only.
      about: {
        en: 'The door of the Count Yard is shut. The Writer has forgotten the morning count. Two stumps guard the plates. If you run away, both stand whole again.',
        de: 'Die Tür im Count Yard ist zu. Der Writer hat die Morgenzählung vergessen. Zwei Snarlstumps bewachen die Platten. Läufst du weg, stehen beide wieder heil da.',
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
          de: 'Zünde die beiden Lampenschalen auf dem Weg an: Stell oben auf jede eine Fackel. Nimm dann die Treppe.',
        },
        {
          en: 'The stair turns down to a way out framed in pale stone. Below, put a torch in each cup you reach. Run from light to light.',
          de: 'Die Treppe führt im Kreis hinab zu einem Ausgang aus hellem Stein. Stell unten eine Fackel in jede Schale, die du erreichst. Lauf von Licht zu Licht.',
        },
        {
          en: 'By day the old shaft gives a third light. At night, rest and wait.',
          de: 'Am Tag gibt der alte Schacht ein drittes Licht. In der Nacht raste und warte.',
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
        de: 'Hol eine Hüterlampe aus dem Old Cut, der Grube mit dem Kran. Sie liegt hinter den Works. Die innere Tür öffnet sich nur für Hüter.',
      },
      hints: [
        {
          en: 'Light the lamp by the small door in the bunkhouse. It leads outside. Look for a crane.',
          de: 'Zünde die Lampe bei der kleinen Tür im Schlafhaus an. Die Tür führt nach draußen. Such nach einem Kran.',
        },
        {
          en: 'Dig steps into the wall of the pit, or build a stair. You need it to come up again, too. Four blocks down are a safe fall.',
          de: 'Grab Stufen in die Wand der Grube oder bau eine Treppe. Nur so kommst du wieder nach oben. Vier Blöcke tief kannst du ohne Schaden fallen.',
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
          en: 'Any block makes a roof. Pile a few blocks beside the wall and climb up: from above it is easy. Where you see the floor, a block is missing.',
          de: 'Jeder Block taugt als Dach. Stapel ein paar Blöcke an die Mauer und steig hinauf: Von oben geht es leicht. Wo du den Boden siehst, fehlt ein Block.',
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
          de: 'Geh durch den Hof. Schau in jedes Feuerloch: Ein warmes leuchtet orange, ein kaltes ist grau.',
        },
        {
          en: 'The glass men worked on after their chimney fell. Walk round their oven.',
          de: 'Die Glasmacher arbeiteten weiter, als ihr Schornstein gefallen war. Geh um ihren Ofen herum.',
        },
        {
          en: 'Up: clay, glass, iron. Down: wood, stone. Then pull the asking lever.',
          de: 'Nach oben: Ton, Glas und Eisen. Nach unten: Holz und Stein. Zieh dann den Fragehebel.',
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
        en: "Merrin hid the key to the Tor Gate 'for eyes only'. Her eye is a hole in the back wall of the open vault.",
        de: 'Merrin hat den Schlüssel zum Tor Gate „nur für Augen“ versteckt. Ihr Auge ist ein Loch in der hinteren Wand des offenen Gewölbes.',
      },
      hints: [
        {
          en: "Look through the hole in the vault's back wall. Count the stones you see.",
          de: 'Schau durch das Loch in der hinteren Wand des Gewölbes. Zähl die Steine, die du siehst.',
        },
        {
          en: 'The ring has eight. Seen from the vault, one hides behind another.',
          de: 'Der Ring hat acht. Vom Gewölbe aus versteckt sich einer hinter einem anderen.',
        },
        {
          en: 'Stand on the path, the Works behind you. Break the stone that hides behind the middle one, and dig under it. A stair starts under the slab at its foot.',
          de: 'Stell dich auf den Weg, die Works im Rücken. Ein Stein versteckt sich hinter dem mittleren. Brich ihn ab und grab darunter. Eine Treppe beginnt unter der Platte an seinem Fuß.',
        },
      ],
    },
    {
      id: TASK.night,
      chapter: CHAPTER.feet,
      label: { en: 'Sleep through a night at home', de: 'Eine Nacht zu Hause schlafen' },
      type: 'flag',
      target: 0,
      count: 1,
      xp: 10,
      flag: HOME_SLEPT,
      about: {
        en: 'Take a log home and sleep at your fire until morning. Small ones came out of the Works. At night they stand in every dark corner there.',
        de: 'Nimm einen Stamm mit nach Hause und schlaf an deinem Feuer bis zum Morgen. Aus den Works kamen Kleine. Nachts stehen sie dort in jeder dunklen Ecke.',
      },
      hints: [
        {
          en: 'They fear light and cannot open a wall. Walk round your home at dusk: where is it dark?',
          de: 'Sie fürchten Licht und können keine Mauer öffnen. Geh am Abend um dein Haus: Wo ist es dunkel?',
        },
        {
          en: 'The fire keeps them nine steps away. It must be twelve, or a wall must stand between. If the bowl goes cold, feed it a log.',
          de: 'Das Feuer hält sie neun Schritte fern. Zwölf müssen es sein, oder eine Mauer steht dazwischen. Wird die Schale kalt, gib ihr einen Stamm.',
        },
        {
          en: 'Set eight torches in a ring, eight steps from the fire bowl. Set one more beside the bowl, then use it.',
          de: 'Stell acht Fackeln in einem Ring auf, acht Schritte von der Feuerschale entfernt. Stell noch eine neben die Schale, dann benutz sie.',
        },
      ],
    },
  ],
  // The first half's own: the second half has another.
  ending: {
    en: 'The night is over and your house stands. You have a key, a roof and two voices. One of them wants you to come. You will know when. Until then the valley is yours.',
    de: 'Die Nacht ist vorbei, und dein Haus steht. Du hast einen Schlüssel, ein Dach und zwei Stimmen. Eine von ihnen will, dass du kommst. Du wirst wissen, wann. Bis dahin gehört das Tal dir.',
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
