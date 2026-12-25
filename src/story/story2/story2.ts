// The chapter `story-2` (Story 2b/2c: every place, the whole book): data only. Content: `docs/story-2-content.md`.
import { SpeciesId } from '../../creatures/species';
import { Item } from '../../items/items';
import { Block } from '../../world/blocks';
import type { Condition } from '../conditions';
import type { Story } from '../story';
import { withGuide } from './guide';
import {
  CLEFT_SPAN,
  HOLD_CROWN,
  HOLD_WALL,
  HOLD_WINDOWS,
  MEADOW_STAIR,
  S2_ADIT,
  S2_CAIRN,
  S2_CLEFT,
  S2_FAR_LIGHT,
  S2_GROVE,
  S2_HOLD,
  S2_LONE_TREE,
  S2_LOOKOUT,
  S2_MEADOW_LIGHT,
  S2_RIDGE_LIGHT,
  S2_SKIFF,
  S2_STONE_RING,
} from './templates';
import type { HelpText } from '../../text/text';
import { linesOf } from '../signs';

/** The seed `scripts/story2Site.ts` chose (generator 4, balanced terrain, normal trees). */
export const STORY2_SEED = 14;

/** The ledger's last line in German. */
const HINT_LINE_DE = 'Hinweise stehen im Aufgabenbuch.';

type BookTask = Story['book']['tasks'][number];

function flagTask(
  id: number,
  chapter: number,
  label: HelpText,
  flag: string,
  xp: number,
): BookTask {
  return { id, chapter, label, type: 'flag', target: 0, count: 1, xp, flag };
}

function task(
  id: number,
  chapter: number,
  label: HelpText,
  type: 'mine' | 'craft' | 'hunt' | 'store' | 'place',
  target: number,
  count: number,
  xp: number,
): BookTask {
  return { id, chapter, label, type, target, count, xp };
}

/** Every socket of a build under one `all`, in the order the bot fills them. */
function built(placement: string, name: string, count: number, block: number): Condition {
  return {
    all: Array.from({ length: count }, (_, i) => ({
      blockAt: `${placement}.${name}-${i + 1}`,
      block,
    })),
  };
}

const notYet = (flag: string): Condition => ({ not: { flag } });

/** The second chapter of the story mode (plan `docs/story-2-plan.md`); 2b: chapters 1–3, 2c: 4–6. */
const STORY_2_BASE: Story = {
  id: 'story-2',
  name: { en: 'The Lights of Wenmoor', de: 'Die Lichter von Wenmoor' },
  blurb: {
    en: 'A longer tale full of exploring, building and a few fights.',
    de: 'Eine längere Geschichte mit viel Entdecken, Bauen und ein paar Kämpfen.',
  },
  listed: true,
  version: 2,
  // Guide 1c: the hold and its windows changed, so a world of version 1 must restart.
  resetBelow: 2,
  seed: STORY2_SEED,
  base: { version: 4, options: { terrain: 'balanced', trees: 'normal' } },
  naturalCamps: true,
  time: 0.02,
  start: { at: 'hold.start', yaw: Math.PI },
  placements: [
    { id: 'hold', template: S2_HOLD, at: [-8, 0, -10], rotation: 0, onSurface: true },
    { id: 'meadow', template: S2_MEADOW_LIGHT, at: [50, 0, -164], rotation: 0, onSurface: true },
    { id: 'adit', template: S2_ADIT, at: [67, 34, 131], rotation: 180 },
    { id: 'cleft', template: S2_CLEFT, at: [-256, -9, 167], rotation: 180, onSurface: true },
    { id: 'ridge', template: S2_RIDGE_LIGHT, at: [-270, 0, 226], rotation: 0, onSurface: true },
    { id: 'grove', template: S2_GROVE, at: [-328, 0, -258], rotation: 0, onSurface: true },
    { id: 'far', template: S2_FAR_LIGHT, at: [219, -3, -461], rotation: 0, onSurface: true },
    { id: 'tree', template: S2_LONE_TREE, at: [37, 0, -149], rotation: 0, onSurface: true },
    { id: 'cairn', template: S2_CAIRN, at: [70, 0, 150], rotation: 0, onSurface: true },
    { id: 'skiff', template: S2_SKIFF, at: [-315, -1, -314], rotation: 0, onSurface: true },
    { id: 'lookout', template: S2_LOOKOUT, at: [-238, 0, 189], rotation: 0, onSurface: true },
    { id: 'ring', template: S2_STONE_RING, at: [82, -4, 180], rotation: 0, onSurface: true },
  ],
  areas: [
    { id: 'hold-yard', boxes: [{ marker: 'hold.yard' }] },
    { id: 'meadow-ring', boxes: [{ marker: 'meadow.ring' }] },
    { id: 'meadow-cup', boxes: [{ marker: 'meadow.cup' }], protect: notYet('meadow.stair') },
    { id: 'adit-hall', boxes: [{ marker: 'adit.hall' }] },
    { id: 'ridge-cup', boxes: [{ marker: 'ridge.cup' }], protect: notYet('ridge.cleared') },
    { id: 'far-cup', boxes: [{ marker: 'far.cup' }], protect: notYet('far.cleared') },
  ],
  camps: [
    {
      id: 'ridge-pack',
      species: SpeciesId.SNARLSTUMP,
      count: 3,
      at: 'ridge.foot',
      tier: 1,
      while: notYet('ridge.cleared'),
    },
    {
      id: 'grove-wardens',
      species: SpeciesId.SNARLSTUMP,
      count: 2,
      at: 'grove.heart',
      tier: 2,
      while: notYet('grove.cleared'),
    },
    {
      id: 'far-pack',
      species: SpeciesId.SNARLSTUMP,
      count: 2,
      at: 'far.foot',
      tier: 2,
      while: notYet('far.cleared'),
    },
  ],
  triggers: [
    {
      id: 'bench',
      when: { blockAt: 'hold.bench', block: Block.WORKBENCH },
      set: ['hold.bench'],
      once: true,
      say: { en: 'Fernhold has a working bench again.', de: 'Fernhold hat wieder eine Werkbank.' },
    },
    {
      id: 'meadow-found',
      when: { inArea: 'meadow-ring' },
      set: ['meadow.found'],
      once: true,
      say: {
        en: 'The Meadow Light stands cold and broken.',
        de: 'Das Wiesenlicht steht kalt und zerbrochen da.',
      },
    },
    {
      id: 'meadow-stair',
      when: built('meadow', 'stair', MEADOW_STAIR.length, Block.STONE),
      set: ['meadow.stair'],
      once: true,
      say: {
        en: 'The stair holds. The hearth-stone waits.',
        de: 'Die Treppe hält. Der Herdstein wartet.',
      },
    },
    {
      id: 'meadow-lit',
      when: { all: [{ flag: 'meadow.stair' }, { blockAt: 'meadow.cup', block: Block.LOG }] },
      set: ['meadow.lit'],
      once: true,
      say: {
        en: 'The Meadow Light burns. One of three.',
        de: 'Das Wiesenlicht brennt. Eins von drei.',
      },
    },
    {
      id: 'hearth',
      when: { blockAt: 'hold.hearth', block: Block.FURNACE },
      set: ['hold.hearth'],
      once: true,
      say: {
        en: "Warmth returns to Fernhold's hearth.",
        de: 'In den Herd von Fernhold kehrt Wärme zurück.',
      },
    },
    {
      id: 'adit-found',
      when: { inArea: 'adit-hall' },
      set: ['adit.found'],
      once: true,
      say: {
        en: 'Old picks lie rusting beside the ore.',
        de: 'Alte Spitzhacken rosten neben dem Erz.',
      },
    },
    {
      id: 'cleft-bridge',
      when: built('cleft', 'span', CLEFT_SPAN.length, Block.PLANKS),
      set: ['cleft.bridged'],
      once: true,
      say: {
        en: 'The planks hold. The ridge path is open.',
        de: 'Die Bretter halten. Der Weg zum Bergrücken ist frei.',
      },
    },
    {
      id: 'ridge-clear',
      when: { taskDone: 1020 },
      set: ['ridge.cleared'],
      once: true,
      say: { en: 'The ridge falls quiet.', de: 'Auf dem Bergrücken wird es still.' },
    },
    {
      id: 'ridge-lit',
      when: { all: [{ flag: 'ridge.cleared' }, { blockAt: 'ridge.cup', block: Block.TORCH }] },
      set: ['ridge.lit'],
      once: true,
      say: {
        en: 'The Ridge Light burns. Two of three.',
        de: 'Das Gratlicht brennt. Zwei von drei.',
      },
    },
    {
      id: 'wall',
      when: built('hold', 'wall', HOLD_WALL.length, Block.STONE_BRICKS),
      set: ['hold.wall'],
      once: true,
      say: {
        en: "Fernhold's south wall stands again.",
        de: 'Die Südwand von Fernhold steht wieder.',
      },
    },
    {
      id: 'windows',
      when: built('hold', 'win', HOLD_WINDOWS.length, Block.GLASS),
      set: ['hold.windows'],
      once: true,
      say: {
        en: "Light falls through Fernhold's windows.",
        de: 'Licht fällt durch die Fenster von Fernhold.',
      },
    },
    {
      id: 'grove-clear',
      when: { taskDone: 1026 },
      set: ['grove.cleared'],
      once: true,
      say: { en: 'The Thorn Grove is still at last.', de: 'Im Dornenhain ist es endlich still.' },
    },
    {
      id: 'far-clear',
      when: { taskDone: 1032 },
      set: ['far.cleared'],
      once: true,
      say: { en: 'The road to the Far Light is clear.', de: 'Der Weg zum Fernen Licht ist frei.' },
    },
    {
      id: 'crown',
      when: built('hold', 'crown', HOLD_CROWN.length, Block.EMBERGLASS),
      set: ['hold.crown'],
      once: true,
      say: {
        en: "Fernhold's crown glows over the moor.",
        de: 'Die Krone von Fernhold leuchtet über dem Moor.',
      },
    },
    {
      id: 'far-lit',
      when: { all: [{ flag: 'far.cleared' }, { blockAt: 'far.cup', block: Block.EMBERGLASS }] },
      set: ['far.lit'],
      once: true,
      say: {
        en: 'The Far Light burns. The road is lit.',
        de: 'Das Ferne Licht brennt. Die Straße ist hell.',
      },
    },
    {
      id: 'road-open',
      when: { all: [{ flag: 'far.lit' }, { inArea: 'hold-yard' }] },
      set: ['road.open'],
      once: true,
    },
  ],
  signs: [
    {
      id: 'ledger',
      at: 'hold.ledger',
      title: { en: "Warden's ledger", de: 'Die Chronik des Burgwarts' },
      texts: [
        {
          if: { flag: 'road.open' },
          lines: {
            en: [
              'Every Light of Wenmoor burns again,',
              'and the road runs lit from end to end.',
              'Travellers will rest at Fernhold tonight.',
              'The Road Council thanks you, Warden.',
              'The moor is yours to roam as you like.',
            ],
            de: linesOf(
              'Alle Lichter von Wenmoor brennen wieder. Die Straße ist von einem Ende zum anderen hell. Reisende werden heute Nacht in Fernhold ruhen. Der Straßenrat dankt dir, Burgwart. Das Moor gehört dir: Streif umher, wie du willst.',
            ),
          },
        },
        {
          if: { chapterReached: 1005 },
          lines: {
            en: [
              'Last, the Far Light on the high crag.',
              'It will burn only with emberglass.',
              'A Cragkeeper sits in a shaft near the road;',
              'your map knows where. Crown Fernhold with',
              'emberglass, then kindle the Far Light.',
              'Open the quest book for hints.',
            ],
            de: [
              ...linesOf(
                'Zuletzt das Ferne Licht auf dem hohen Felsen. Es brennt nur mit Glutglas. In einem Schacht nahe der Straße sitzt ein Felswächter. Deine Karte weiß, wo. Kröne Fernhold mit Glutglas, dann entzünde das Ferne Licht.',
              ),
              HINT_LINE_DE,
            ],
          },
        },
        {
          if: { chapterReached: 1004 },
          lines: {
            en: [
              'Glass for the windows: sand lies by water.',
              'Bramblebucks roam the edges of the woods.',
              'The Thorn Grove hides heartwood, but its',
              'wardens are old and strong. Heartwood and',
              "iron make a warden's sword.",
              'Open the quest book for hints.',
            ],
            de: [
              ...linesOf(
                'Glas für die Fenster: Sand liegt am Wasser. Dornböcke streifen an den Waldrändern umher. Der Dornenhain birgt Herzholz, aber seine Wächter sind alt und stark. Aus Herzholz und Eisen wird das Schwert eines Burgwarts.',
              ),
              HINT_LINE_DE,
            ],
          },
        },
        {
          if: { chapterReached: 1003 },
          lines: {
            en: [
              'The Ridge Light stands past the Cleft.',
              'Lay planks across it; the old bridge fell.',
              'A pack holds the ridge: go armed.',
              "Iron tools first, and wall in the hold's",
              'south side while you are at it.',
              'Open the quest book for hints.',
            ],
            de: [
              ...linesOf(
                'Das Gratlicht steht hinter der Kluft. Leg Bretter darüber, denn die alte Brücke ist gefallen. Ein Rudel hält den Bergrücken: Geh bewaffnet. Mach zuerst Eisenwerkzeuge. Schließ dabei auch die Südmauer der Burg.',
              ),
              HINT_LINE_DE,
            ],
          },
        },
        {
          if: { chapterReached: 1002 },
          lines: {
            en: [
              'A Light wants fire, and fire a furnace.',
              "Set one in the hold's hearth, then make",
              'coal and torches. The old adit in the hills',
              'still holds iron, if you dare the dark.',
              'Open the quest book for hints.',
            ],
            de: [
              ...linesOf(
                'Ein Licht will Feuer und Feuer will einen Ofen. Setz einen in die Herdnische der Burg. Mach dann Kohle und Fackeln. Im alten Stollen in den Hügeln liegt noch Eisen, wenn du das Dunkel wagst.',
              ),
              HINT_LINE_DE,
            ],
          },
        },
        {
          if: { chapterReached: 1001 },
          lines: {
            en: [
              'The Meadow Light needs its stair mended',
              'and a log laid on its hearth-stone.',
              'Tufthops graze the meadow. A shepherd once',
              'hid his things in the roots of a lone tree',
              'not far from the Light.',
              'Open the quest book for hints.',
            ],
            de: [
              ...linesOf(
                'Das Wiesenlicht braucht eine heile Treppe und einen Stamm auf seinem Herdstein. Auf der Wiese grasen Flaumhopser. Ein Schäfer versteckte einst seine Sachen in den Wurzeln eines einsamen Baums. Der Baum steht nicht weit vom Licht.',
              ),
              HINT_LINE_DE,
            ],
          },
        },
        {
          lines: {
            en: [
              'Warden, Fernhold is yours, such as it is.',
              'The Lights of Wenmoor have been cold for',
              'years, and the old road with them.',
              'Make the hold fit to work in: a bench first.',
              'Then go out to the Meadow Light; your map',
              'shows where it stands. - The Road Council',
              'Open the quest book for hints.',
            ],
            de: [
              ...linesOf(
                'Burgwart, Fernhold gehört nun dir. Viel ist davon nicht übrig. Die Lichter von Wenmoor sind seit Jahren kalt und mit ihnen die alte Straße. Mach die Burg bereit zum Arbeiten: zuerst eine Werkbank. Geh dann zum Wiesenlicht. Deine Karte zeigt es.',
              ),
              '- Der Straßenrat',
              HINT_LINE_DE,
            ],
          },
        },
      ],
      sets: ['ledger.read'],
    },
    {
      id: 'meadow-stone',
      at: 'meadow.stone',
      title: { en: 'The Meadow Light', de: 'Das Wiesenlicht' },
      texts: [
        {
          if: { flag: 'meadow.lit' },
          lines: {
            en: ['The Meadow Light burns. One of three.'],
            de: linesOf('Das Wiesenlicht brennt. Eins von drei.'),
          },
        },
        {
          if: { flag: 'meadow.stair' },
          lines: {
            en: ['Lay a log on the hearth-stone above.'],
            de: linesOf('Leg oben einen Stamm auf den Herdstein.'),
          },
        },
        {
          lines: {
            en: [
              'Here the road began, and here the first',
              'Light was lit. Its stair has fallen:',
              'mend it with stone, then lay a log on',
              'the hearth-stone at the top.',
            ],
            de: linesOf(
              'Hier begann die Straße und hier brannte das erste Licht. Seine Treppe ist eingestürzt: Repariere sie mit Stein. Leg dann oben einen Stamm auf den Herdstein.',
            ),
          },
        },
      ],
    },
    {
      id: 'adit-note',
      at: 'adit.note',
      title: { en: "Miner's slate", de: 'Tafel eines Bergmanns' },
      texts: [
        {
          lines: {
            en: [
              'Good iron in these walls. Mind the side',
              'drift: it fell in on us. Our coal and a',
              'spear are still behind it. Dig, if you',
              'have the light.',
            ],
            de: linesOf(
              'Gutes Eisen in diesen Wänden. Vorsicht im Seitengang: Seine Decke fiel auf uns. Unsere Kohle und ein Speer liegen noch dahinter. Grabe, wenn du Licht hast.',
            ),
          },
        },
      ],
    },
    {
      id: 'cleft-post',
      at: 'cleft.post',
      title: { en: 'Cleft marker', de: 'Wegpfosten an der Kluft' },
      texts: [
        {
          if: { flag: 'cleft.bridged' },
          lines: {
            en: ['The bridge holds. The Ridge Light is near.'],
            de: linesOf('Die Brücke hält. Das Gratlicht ist nah.'),
          },
        },
        {
          lines: {
            en: [
              'The old bridge fell into the Cleft.',
              'Seven planks will span it again.',
              'A stair climbs out at the far end,',
              'and the fallen left things at the bottom.',
            ],
            de: linesOf(
              'Die alte Brücke fiel in die Kluft. Sieben Bretter überspannen sie wieder. Wer hinunterfällt, findet am anderen Ende eine Treppe hinaus. Unten liegt noch, was Abgestürzte verloren haben.',
            ),
          },
        },
      ],
    },
    {
      id: 'ridge-stone',
      at: 'ridge.stone',
      title: { en: 'The Ridge Light', de: 'Das Gratlicht' },
      texts: [
        {
          if: { flag: 'ridge.lit' },
          lines: {
            en: ['Two Lights burn. The Far Light remains.'],
            de: linesOf('Zwei Lichter brennen. Das Ferne Licht fehlt noch.'),
          },
        },
        {
          if: { flag: 'ridge.cleared' },
          lines: {
            en: ['Set a torch in the cup on the pillar.'],
            de: linesOf('Stell eine Fackel in die Schale auf der Säule.'),
          },
        },
        {
          lines: {
            en: [
              'The pack will not let fire burn here.',
              'Drive them off, then set a torch in the cup.',
            ],
            de: linesOf(
              'Das Rudel duldet hier kein Feuer. Vertreibe es, dann stell eine Fackel in die Schale.',
            ),
          },
        },
      ],
    },
    {
      id: 'grove-stone',
      at: 'grove.stone',
      title: { en: 'Thorn Grove', de: 'Dornenhain' },
      texts: [
        {
          if: { flag: 'grove.cleared' },
          lines: {
            en: ["The wardens are gone. The heart-tree's", 'hollow keeps what they guarded.'],
            de: linesOf(
              'Die Wächter sind fort. Der hohle Herzbaum bewahrt, was sie gehütet haben.',
            ),
          },
        },
        {
          lines: {
            en: ['The old wardens keep this grove.', 'Come with a good blade and a full belly.'],
            de: linesOf(
              'Die alten Wächter hüten diesen Hain. Komm mit guter Klinge und vollem Bauch.',
            ),
          },
        },
      ],
    },
    {
      id: 'far-stone',
      at: 'far.stone',
      title: { en: 'The Far Light', de: 'Das Ferne Licht' },
      texts: [
        {
          if: { flag: 'far.lit' },
          lines: {
            en: ['Go home, Warden. The road is lit.'],
            de: linesOf('Geh heim, Burgwart. Die Straße ist hell.'),
          },
        },
        {
          if: { flag: 'far.cleared' },
          lines: {
            en: ['Emberglass in the cup, and it will burn.'],
            de: linesOf('Setz Glutglas in die Schale und es wird brennen.'),
          },
        },
        {
          lines: {
            en: [
              "The road's last Light. A pack still roams",
              'its slopes; the cup stays cold till they go.',
              'Under this crag the wardens kept a store.',
            ],
            de: linesOf(
              'Das letzte Licht der Straße. An den Hängen streift noch ein Rudel. Die Schale bleibt kalt, bis es fort ist. Unter diesem Felsen legten frühere Burgwarte einen Vorrat an.',
            ),
          },
        },
      ],
    },
    {
      id: 'ring-stone',
      at: 'ring.stone',
      title: { en: 'Standing stones', de: 'Stehende Steine' },
      texts: [
        {
          lines: {
            en: ["We buried the road's toll beneath the ring.", '- the old roadmen'],
            de: [
              ...linesOf('Wir vergruben das Wegegeld der Straße unter dem Ring.'),
              '- die alten Straßenleute',
            ],
          },
        },
      ],
    },
  ],
  chests: [
    {
      id: 's1',
      at: 'tree.s1',
      items: [
        { item: Block.TORCH, count: 16 },
        { item: Item.COOKED_MEAT, count: 4 },
      ],
    },
    {
      id: 's2',
      at: 'cairn.s2',
      items: [
        { item: Item.IRON_INGOT, count: 4 },
        { item: Item.SALVE_MOSS, count: 1 },
      ],
    },
    {
      id: 's3',
      at: 'adit.s3',
      items: [
        { item: Item.COAL, count: 12 },
        { item: Item.ANTLER_SPEAR, count: 1 },
      ],
    },
    {
      id: 's4',
      at: 'skiff.s4',
      items: [
        { item: Block.GLASS, count: 8 },
        { item: Item.SALVE_MOSS, count: 2 },
      ],
    },
    {
      id: 's5',
      at: 'lookout.s5',
      items: [
        { item: Item.HEARTWOOD, count: 2 },
        { item: Item.COOKED_MEAT, count: 4 },
      ],
    },
    {
      id: 's6',
      at: 'cleft.s6',
      items: [
        { item: Item.COOKED_MEAT, count: 6 },
        { item: Block.TORCH, count: 12 },
      ],
    },
    {
      id: 's7',
      at: 'grove.s7',
      items: [
        { item: Item.SALVE_MOSS, count: 4 },
        { item: Item.COOKED_MEAT, count: 8 },
      ],
    },
    {
      id: 's8',
      at: 'far.s8',
      items: [
        { item: Block.EMBERGLASS, count: 4 },
        { item: Item.SALVE_MOSS, count: 2 },
      ],
    },
    {
      id: 's9',
      at: 'ring.s9',
      items: [
        { item: Item.IRON_INGOT, count: 9 },
        { item: Item.COAL, count: 4 },
      ],
    },
  ],
  marks: [
    {
      id: 'meadow',
      at: 'meadow.cup',
      symbol: 'flag',
      tasks: [1006, 1008, 1010],
    },
    {
      id: 'hearth',
      at: 'hold.hearth',
      symbol: 'flag',
      tasks: [1012],
    },
    {
      id: 'adit',
      at: 'adit.mouth',
      symbol: 'flag',
      tasks: [1014, 1016],
    },
    {
      id: 'cleft',
      at: 'cleft.post',
      symbol: 'flag',
      tasks: [1019],
    },
    {
      id: 'ridge',
      at: 'ridge.cup',
      symbol: 'flag',
      tasks: [1020, 1021],
    },
    {
      id: 'grove',
      at: 'grove.heart',
      symbol: 'flag',
      tasks: [1026],
    },
    {
      id: 'far',
      at: 'far.cup',
      symbol: 'flag',
      tasks: [1032, 1033],
    },
    {
      id: 'home',
      at: 'hold.start',
      symbol: 'flag',
      tasks: [1034],
    },
  ],
  book: {
    chapters: [
      { id: 1000, title: { en: 'Fernhold', de: 'Fernhold' } },
      { id: 1001, title: { en: 'Meadow Light', de: 'Wiesenlicht' } },
      { id: 1002, title: { en: 'Fire and iron', de: 'Feuer und Eisen' } },
      { id: 1003, title: { en: 'Ridge Light', de: 'Gratlicht' } },
      { id: 1004, title: { en: 'Thorn Grove', de: 'Dornenhain' } },
      { id: 1005, title: { en: 'The Far Light', de: 'Das Ferne Licht' } },
    ],
    tasks: [
      flagTask(
        1000,
        1000,
        { en: "Read the warden's ledger", de: 'Die Chronik des Burgwarts lesen' },
        'ledger.read',
        5,
      ),
      task(1001, 1000, { en: 'Mine 32 logs', de: '32 Stämme abbauen' }, 'mine', Block.LOG, 32, 5),
      flagTask(
        1002,
        1000,
        { en: 'Set a bench in the hold', de: 'Werkbank in die Burg setzen' },
        'hold.bench',
        10,
      ),
      task(
        1003,
        1000,
        { en: 'Make a wooden pickaxe', de: 'Eine Holzspitzhacke herstellen' },
        'craft',
        Item.WOODEN_PICKAXE,
        1,
        5,
      ),
      task(
        1004,
        1000,
        { en: 'Mine 48 stone', de: '48 Stein abbauen' },
        'mine',
        Block.STONE,
        48,
        10,
      ),
      // Story 2b tuning (content section 12, step 3): the sixth task of chapter 1000.
      task(
        1035,
        1000,
        { en: 'Store 16 stone', de: '16 Stein in eine Truhe legen' },
        'store',
        Block.STONE,
        16,
        5,
      ),
      task(
        1005,
        1001,
        { en: 'Make a stone pickaxe', de: 'Eine Steinspitzhacke herstellen' },
        'craft',
        Item.STONE_PICKAXE,
        1,
        8,
      ),
      flagTask(
        1006,
        1001,
        { en: 'Find the Meadow Light', de: 'Das Wiesenlicht finden' },
        'meadow.found',
        12,
      ),
      task(
        1007,
        1001,
        { en: 'Hunt 3 Tufthops', de: '3 Flaumhopser jagen' },
        'hunt',
        SpeciesId.TUFTHOP,
        3,
        8,
      ),
      flagTask(
        1008,
        1001,
        { en: "Mend the Light's stair", de: 'Treppe des Lichts reparieren' },
        'meadow.stair',
        14,
      ),
      task(
        1009,
        1001,
        { en: 'Make a stone sword', de: 'Ein Steinschwert herstellen' },
        'craft',
        Item.STONE_SWORD,
        1,
        8,
      ),
      flagTask(
        1010,
        1001,
        { en: 'Kindle the Meadow Light', de: 'Das Wiesenlicht entzünden' },
        'meadow.lit',
        12,
      ),
      task(
        1011,
        1002,
        { en: 'Make a furnace', de: 'Einen Ofen herstellen' },
        'craft',
        Block.FURNACE,
        1,
        15,
      ),
      flagTask(
        1012,
        1002,
        { en: 'Set a furnace in the hold', de: 'Einen Ofen in die Burg setzen' },
        'hold.hearth',
        15,
      ),
      task(
        1013,
        1002,
        { en: 'Make 16 coal', de: '16 Kohle herstellen' },
        'craft',
        Item.COAL,
        16,
        15,
      ),
      flagTask(
        1014,
        1002,
        { en: 'Find the old adit', de: 'Den alten Stollen finden' },
        'adit.found',
        15,
      ),
      task(
        1015,
        1002,
        { en: 'Make 24 torches', de: '24 Fackeln herstellen' },
        'craft',
        Block.TORCH,
        24,
        15,
      ),
      task(
        1016,
        1002,
        { en: 'Mine 20 iron ore', de: '20 Eisenerz abbauen' },
        'mine',
        Block.IRON_ORE,
        20,
        17,
      ),
      task(
        1017,
        1003,
        { en: 'Make 12 iron ingots', de: '12 Eisenbarren herstellen' },
        'craft',
        Item.IRON_INGOT,
        12,
        10,
      ),
      task(
        1018,
        1003,
        { en: 'Make an iron pickaxe', de: 'Eine Eisenspitzhacke herstellen' },
        'craft',
        Item.IRON_PICKAXE,
        1,
        10,
      ),
      flagTask(
        1019,
        1003,
        { en: 'Bridge the Cleft', de: 'Die Kluft überbrücken' },
        'cleft.bridged',
        12,
      ),
      task(
        1020,
        1003,
        { en: 'Drive off the ridge pack', de: 'Das Rudel vertreiben' },
        'hunt',
        SpeciesId.SNARLSTUMP,
        3,
        15,
      ),
      flagTask(
        1021,
        1003,
        { en: 'Kindle the Ridge Light', de: 'Das Gratlicht entzünden' },
        'ridge.lit',
        12,
      ),
      flagTask(
        1022,
        1003,
        { en: 'Wall in the hold', de: 'Die Burgmauer schließen' },
        'hold.wall',
        12,
      ),
      task(
        1023,
        1004,
        { en: 'Hunt 2 Bramblebucks', de: '2 Dornböcke jagen' },
        'hunt',
        SpeciesId.BRAMBLEBUCK,
        2,
        10,
      ),
      task(
        1024,
        1004,
        { en: 'Make 16 glass', de: '16 Glas herstellen' },
        'craft',
        Block.GLASS,
        16,
        10,
      ),
      flagTask(
        1025,
        1004,
        { en: "Glaze the hold's windows", de: 'Die Burgfenster verglasen' },
        'hold.windows',
        12,
      ),
      task(
        1026,
        1004,
        { en: 'Clear the Thorn Grove', de: 'Den Dornenhain räumen' },
        'hunt',
        SpeciesId.SNARLSTUMP,
        2,
        20,
      ),
      task(
        1027,
        1004,
        { en: 'Make an iron sword', de: 'Ein Eisenschwert herstellen' },
        'craft',
        Item.IRON_SWORD,
        1,
        12,
      ),
      task(
        1028,
        1004,
        { en: 'Store 6 cooked meat', de: '6 gebratenes Fleisch einlagern' },
        'store',
        Item.COOKED_MEAT,
        6,
        10,
      ),
      {
        ...task(
          1029,
          1005,
          { en: 'Defeat a Cragkeeper', de: 'Einen Felswächter besiegen' },
          'hunt',
          SpeciesId.CRAGKEEPER,
          1,
          25,
        ),
        mapTarget: { kind: 'guardCamp' },
      },
      task(
        1030,
        1005,
        { en: 'Make 8 emberglass', de: '8 Glutglas herstellen' },
        'craft',
        Block.EMBERGLASS,
        8,
        12,
      ),
      flagTask(1031, 1005, { en: 'Crown the hold', de: 'Die Burg krönen' }, 'hold.crown', 15),
      task(
        1032,
        1005,
        { en: 'Clear the Far Light road', de: 'Den Weg zum Fernen Licht räumen' },
        'hunt',
        SpeciesId.SNARLSTUMP,
        2,
        20,
      ),
      flagTask(
        1033,
        1005,
        { en: 'Kindle the Far Light', de: 'Das Ferne Licht entzünden' },
        'far.lit',
        20,
      ),
      flagTask(
        1034,
        1005,
        { en: 'Return to Fernhold', de: 'Nach Fernhold zurückkehren' },
        'road.open',
        10,
      ),
    ],
  },
  recipes: {
    unlocks: [
      ...[1, 2, 3, 4, 5, 24].map((recipe) => ({ recipe, unlock: { level: 1 } })),
      ...[6, 7, 8, 26, 21].map((recipe) => ({ recipe, unlock: { level: 2 } })),
      ...[9, 10, 11, 20, 23, 22, 29].map((recipe) => ({ recipe, unlock: { level: 3 } })),
      ...[16, 17, 18].map((recipe) => ({ recipe, unlock: { level: 4 } })),
      ...[12, 13].map((recipe) => ({ recipe, unlock: { level: 5 } })),
      ...[14, 15, 27, 25].map((recipe) => ({ recipe, unlock: { level: 6 } })),
      ...[19, 28].map((recipe) => ({ recipe, unlock: { level: 7 } })),
    ],
    features: [{ feature: 'radar', unlock: { level: 1 } }],
  },
};

/** The story with its guidance texts (Guide 1c, `guide.ts`). */
export const STORY_2: Story = {
  ...STORY_2_BASE,
  book: withGuide(STORY_2_BASE.book),
};
