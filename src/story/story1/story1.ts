// The chapter `story-1` (Story 1b): data only. Its content is described in `docs/story-1-content.md`.
import { SpeciesId } from '../../creatures/species';
import { Item } from '../../items/items';
import { Block } from '../../world/blocks';
import type { Story } from '../story';
import { S1_BARROW, S1_BEACON, S1_OAK, S1_STONE, S1_WAYSTATION } from './templates';
import { enOnlyLines, enOnlyText } from '../../text/text';

/** The seed `scripts/story1Site.ts` chose (balanced terrain, normal trees). */
export const STORY1_SEED = 22;

type BookTask = Story['book']['tasks'][number];

function flagTask(id: number, chapter: number, label: string, flag: string): BookTask {
  return { id, chapter, label: enOnlyText(label), type: 'flag', target: 0, count: 1, xp: 10, flag };
}

const KEEPER = enOnlyText("Keeper's stone");

/** The first chapter of the story mode (plan `docs/story-1-plan.md`). */
export const STORY_1: Story = {
  id: 'story-1',
  name: enOnlyText('Beacon of Hollin Vale'),
  blurb: enOnlyText('A short tale for one player, about half an hour to an hour.'),
  listed: false,
  version: 1,
  seed: STORY1_SEED,
  base: { version: 2, options: { terrain: 'balanced', trees: 'normal' } },
  naturalCamps: false,
  time: 0.04,
  start: { at: 'station.start', yaw: 0 },
  placements: [
    { id: 'station', template: S1_WAYSTATION, at: [-7, 0, -3], rotation: 0, onSurface: true },
    { id: 'shore', template: S1_STONE, at: [45, 1, -13], rotation: 0, onSurface: true },
    { id: 'wood', template: S1_STONE, at: [-37, 1, -1], rotation: 0, onSurface: true },
    { id: 'ridge', template: S1_STONE, at: [14, 1, 29], rotation: 0, onSurface: true },
    { id: 'barrow', template: S1_BARROW, at: [-48, -3, 31], rotation: 270, onSurface: true },
    { id: 'beacon', template: S1_BEACON, at: [-13, 0, 66], rotation: 0, onSurface: true },
    { id: 'oak', template: S1_OAK, at: [-58, 0, 5], rotation: 0, onSurface: true },
  ],
  areas: [
    { id: 'station', boxes: [{ marker: 'station.yard' }] },
    { id: 'seal', boxes: [{ marker: 'barrow.seal' }], protect: { not: { flag: 'barrow.open' } } },
    { id: 'barrow-hall', boxes: [{ marker: 'barrow.hall' }] },
    {
      id: 'beacon-cup',
      boxes: [{ marker: 'beacon.cup' }],
      protect: { not: { flag: 'hill.cleared' } },
    },
  ],
  triggers: [
    {
      id: 'stones-all',
      when: { all: [{ flag: 'stone.shore' }, { flag: 'stone.wood' }, { flag: 'stone.ridge' }] },
      set: ['stones.read'],
      once: true,
      say: enOnlyText('Far off in the vale, old stone cracks.'),
    },
    { id: 'open-barrow', when: { flag: 'stones.read' }, set: ['barrow.open'], once: true },
    {
      id: 'enter-barrow',
      when: { all: [{ flag: 'barrow.open' }, { inArea: 'barrow-hall' }] },
      set: ['barrow.entered'],
      once: true,
      say: enOnlyText('The air in the barrow is still and cold.'),
    },
    {
      id: 'take-blade',
      when: {
        all: [{ flag: 'barrow.entered' }, { inArea: 'barrow-hall' }, { hasItem: Item.IRON_SWORD }],
      },
      set: ['blade.taken'],
      once: true,
      say: enOnlyText('A harsh cry rolls down from Greyhorn Hill.'),
    },
    {
      id: 'hill-cleared',
      when: { taskDone: 1004 },
      set: ['hill.cleared'],
      once: true,
      say: enOnlyText('Greyhorn Hill falls quiet. The cup waits.'),
    },
    {
      id: 'light-beacon',
      when: { all: [{ flag: 'hill.cleared' }, { blockAt: 'beacon.cup', block: Block.TORCH }] },
      set: ['beacon.lit'],
      once: true,
      say: enOnlyText('The Greyhorn beacon burns again.'),
    },
    {
      id: 'homecoming',
      when: { all: [{ flag: 'beacon.lit' }, { inArea: 'station' }] },
      set: ['tale.ended'],
      once: true,
      say: enOnlyText('The waystation board has changed.'),
    },
  ],
  signs: [
    {
      id: 'board',
      at: 'station.board',
      title: enOnlyText('Waystation board'),
      texts: [
        {
          if: { flag: 'tale.ended' },
          lines: enOnlyLines([
            'Someone has lit the Greyhorn beacon again.',
            'Tonight the road through Hollin Vale is safe,',
            "and the vale remembers Maren's name.",
            'Rest here as long as you like, traveller.',
            'Thank you.',
          ]),
        },
        {
          if: { flag: 'blade.taken' },
          lines: enOnlyLines([
            'The beacon still waits on Greyhorn Hill.',
            'Mind the thornbacks on its slopes.',
          ]),
        },
        {
          lines: enOnlyLines([
            'Traveller, the beacon on Greyhorn Hill is dark.',
            'Keeper Maren Ashwick left three stones in the',
            'vale: by the water, in the old wood and high',
            'on the ridge. Read them all, and her barrow',
            'will open to you. Your map knows the way.',
          ]),
        },
      ],
      sets: ['board.read'],
    },
    {
      id: 'shore',
      at: 'shore.stone',
      title: KEEPER,
      texts: [
        {
          lines: enOnlyLines([
            "I counted the boats home by the beacon's glow.",
            'Where the light failed, the water kept them.',
            'One stone of three. - M.A.',
          ]),
        },
      ],
      sets: ['stone.shore'],
    },
    {
      id: 'wood',
      at: 'wood.stone',
      title: KEEPER,
      texts: [
        {
          lines: enOnlyLines([
            'The oldest oak of this wood is hollow.',
            'I left a small comfort in its heart',
            'for whoever comes after me.',
            'One stone of three. - M.A.',
          ]),
        },
      ],
      sets: ['stone.wood'],
    },
    {
      id: 'ridge',
      at: 'ridge.stone',
      title: KEEPER,
      texts: [
        {
          if: { flag: 'stones.read' },
          lines: enOnlyLines(['Three stones, one name. My door is open.', '- M.A.']),
        },
        {
          lines: enOnlyLines([
            'From here I watched the fire for forty years.',
            'Three stones, one name. Read them all.',
            'One stone of three. - M.A.',
          ]),
        },
      ],
      sets: ['stone.ridge'],
    },
    {
      id: 'note',
      at: 'barrow.note',
      title: enOnlyText("Maren's note"),
      texts: [
        { if: { flag: 'note.read' }, lines: enOnlyLines(['Take the blade. Set fire in the cup.']) },
        {
          lines: enOnlyLines([
            'My blade and my last torches are yours.',
            'When the fire died, the thornbacks came back',
            'to the hill. Drive them off, then set a torch',
            "in the beacon's cup, and the vale will see it.",
          ]),
        },
      ],
      sets: ['note.read'],
    },
    {
      id: 'beacon-stone',
      at: 'beacon.stone',
      title: enOnlyText('The Greyhorn beacon'),
      texts: [
        {
          if: { flag: 'beacon.lit' },
          lines: enOnlyLines(['The fire burns. Go back to the waystation.']),
        },
        {
          if: { flag: 'hill.cleared' },
          lines: enOnlyLines(['Set a torch in the cup on the pillar.']),
        },
        {
          if: { flag: 'beacon.stone.read' },
          lines: enOnlyLines(['The cup is empty while the beasts remain.']),
        },
        {
          lines: enOnlyLines([
            'Here burned the Greyhorn beacon.',
            'The cup is empty while the beasts remain.',
          ]),
        },
      ],
      sets: ['beacon.stone.read'],
    },
  ],
  chests: [
    {
      id: 'cache',
      at: 'barrow.chest',
      items: [
        { item: Item.IRON_SWORD, count: 1 },
        { item: Item.COOKED_MEAT, count: 6 },
        { item: Item.SALVE_MOSS, count: 2 },
        { item: Block.TORCH, count: 4 },
      ],
    },
    {
      id: 'oak-gift',
      at: 'oak.chest',
      items: [
        { item: Item.SALVE_MOSS, count: 3 },
        { item: Item.COOKED_MEAT, count: 3 },
      ],
    },
  ],
  camps: [
    {
      id: 'thornbacks',
      species: SpeciesId.SNARLSTUMP,
      count: 2,
      at: 'beacon.foot',
      tier: 1,
      while: { all: [{ flag: 'blade.taken' }, { not: { flag: 'hill.cleared' } }] },
    },
  ],
  marks: [
    { id: 'shore', at: 'shore.stone', symbol: 'flag', reveal: { flag: 'board.read' } },
    { id: 'wood', at: 'wood.stone', symbol: 'flag', reveal: { flag: 'board.read' } },
    { id: 'ridge', at: 'ridge.stone', symbol: 'flag', reveal: { flag: 'board.read' } },
    { id: 'barrow', at: 'barrow.door', symbol: 'flag', reveal: { flag: 'stones.read' } },
    { id: 'beacon', at: 'beacon.cup', symbol: 'flag', reveal: { flag: 'blade.taken' } },
    { id: 'home', at: 'station.board', symbol: 'flag', reveal: { flag: 'beacon.lit' } },
  ],
  book: {
    chapters: [
      { id: 1000, title: enOnlyText('Hollin Vale') },
      { id: 1001, title: enOnlyText('Greyhorn Hill') },
    ],
    tasks: [
      flagTask(1000, 1000, 'Read the waystation board', 'board.read'),
      flagTask(1001, 1000, "Read Maren's three stones", 'stones.read'),
      flagTask(1002, 1000, "Enter Maren's barrow", 'barrow.entered'),
      flagTask(1003, 1000, "Take the keeper's blade", 'blade.taken'),
      {
        id: 1004,
        chapter: 1001,
        label: enOnlyText('Drive off the thornbacks'),
        type: 'hunt',
        target: SpeciesId.SNARLSTUMP,
        count: 2,
        xp: 20,
      },
      flagTask(1005, 1001, 'Light the Greyhorn beacon', 'beacon.lit'),
      flagTask(1006, 1001, 'Return to the waystation', 'tale.ended'),
    ],
  },
  recipes: 'all',
};
