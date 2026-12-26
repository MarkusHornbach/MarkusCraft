// Test data (Story 3 A5): a rehearsal of `story-3` with more chapters, to prove that a finished world goes on. It says nothing about the real second half.
import type { StoryPlacement } from '../story/layout';
import { KEY_FOUND } from '../story/story3/eightStones';
import { HALF1_BOOK, HALF1_UNLOCKS, TASK } from '../story/story3/book';
import { STORY_3 } from '../story/story3/story3';
import type { Story, StoryUnlocks } from '../story/story';
import { RECIPES } from '../items/recipes';
import { Block } from '../world/blocks';

/** The next chapter and its one task: read the slate at the wheel tower, which has a new text. */
export const NEXT_CHAPTER = 1008;
export const NEXT_TASK = 1801;
export const NEXT_READ = 'next.read';
/** Where the shaft under the wheel tower ends (its floor), and its middle. */
export const SHAFT = { x: 141, z: -28, floor: 30 } as const;
/** Where who stood on the stones is put: the paving before the wheel tower, the road before the court. */
export const FIRM = { delve: [143, 54, -23], court: [258, 50, -31] } as const;

type Box = readonly [x0: number, x1: number, y0: number, y1: number, z0: number, z1: number];

/** A placement of `WorksPlan` (drawn in world cells, rotation 90) with the stones in a box gone. */
function withoutStones(p: StoryPlacement, [x0, x1, y0, y1, z0, z1]: Box): StoryPlacement {
  const { template } = p;
  const deep = template.layers[0]?.length ?? 0;
  const layers = template.layers.map((rows, ly) =>
    rows.map((row, lz) =>
      [...row]
        .map((ch, lx) => {
          const [x, y, z] = [p.at[0] + deep - 1 - lz, p.at[1] + ly, p.at[2] + lx];
          const inside = x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1;
          return inside && template.palette[ch] === Block.STONE ? '.' : ch;
        })
        .join(''),
    ),
  );
  return { ...p, template: { ...template, id: `${template.id}-next`, layers } };
}

const { x, z, floor } = SHAFT;
const MOUTH: Box = [x - 2, x + 2, 53, 55, z - 2, z + 2];
/** The stones of the court and of its way in. */
const COURT: Box = [262, 283, 49, 57, -41, -21];

const SHAFT_PLACEMENT: StoryPlacement = {
  id: 'next-shaft',
  template: {
    id: 'next-shaft',
    palette: { S: Block.STONE, '.': 'air' },
    layers: Array.from({ length: MOUTH[2] - floor }, (_, i) =>
      Array.from({ length: 5 }, () => (i === 0 ? 'SSSSS' : '.....')),
    ),
  },
  at: [x - 2, floor, z - 2],
  rotation: 0,
};

/** Iron comes with the key. */
const UNLOCKS: StoryUnlocks = {
  ...HALF1_UNLOCKS,
  unlocks: HALF1_UNLOCKS.unlocks.map((u) => {
    const iron = RECIPES.find((r) => r.id === u.recipe)?.name.startsWith('iron_') === true;
    return iron && 'later' in u.unlock ? { ...u, unlock: { task: TASK.key } } : u;
  }),
};

const box = ([x0, x1, y0, , z0, z1]: Box) => ({ from: [x0, y0, z0], to: [x1, 63, z1] }) as const;

export const NEXT_HALF: Story = {
  ...STORY_3,
  version: 2,
  placements: [
    ...(STORY_3.placements ?? []).map((p) =>
      p.id === 'delve' ? withoutStones(p, MOUTH) : p.id === 'court' ? withoutStones(p, COURT) : p,
    ),
    SHAFT_PLACEMENT,
  ],
  areas: [
    ...STORY_3.areas,
    { id: 'next-mouth', boxes: [box(MOUTH)] },
    { id: 'next-court', boxes: [box(COURT)] },
  ],
  resettle: [
    { area: 'next-mouth', below: 2, to: FIRM.delve },
    { area: 'next-court', below: 2, to: FIRM.court },
  ],
  news: [{ version: 2, chapters: [NEXT_CHAPTER], layers: ['iron', 'chest'] }],
  mapLayers: { ...STORY_3.mapLayers, iron: { flag: KEY_FOUND }, chest: { flag: KEY_FOUND } },
  signs: (STORY_3.signs ?? []).map((sign) =>
    sign.id !== 'delve-slate'
      ? sign
      : {
          ...sign,
          sets: [NEXT_READ],
          texts: [
            {
              lines: {
                en: ['The stones are gone.', 'The shaft is open.'],
                de: ['Die Steine sind weg.', 'Der Schacht ist offen.'],
              },
            },
          ],
        },
  ),
  book: {
    chapters: [
      ...HALF1_BOOK.chapters,
      {
        id: NEXT_CHAPTER,
        title: { en: 'Test chapter: it goes on', de: 'Testkapitel: Es geht weiter' },
        intro: {
          en: 'A test of the next chapter. Look at the wheel tower.',
          de: 'Ein Test für das nächste Kapitel. Sieh dir den Turm mit dem Rad an.',
        },
      },
    ],
    tasks: [
      ...HALF1_BOOK.tasks,
      {
        id: NEXT_TASK,
        chapter: NEXT_CHAPTER,
        label: { en: 'Read the new slate', de: 'Die neue Tafel lesen' },
        type: 'flag',
        target: 0,
        count: 1,
        xp: 10,
        flag: NEXT_READ,
      },
    ],
    ending: { en: 'The test is over.', de: 'Der Test ist vorbei.' },
  },
  recipes: UNLOCKS,
};
