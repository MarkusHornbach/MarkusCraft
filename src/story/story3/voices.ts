// The two voices of the Old Works (Trial 1f): the Writer's slates, Merrin's stones, the slates' second page. Texts only.
import { SIGN_LINE_CHARS, SIGN_LINES_MAX } from '../../game/config';
import { Block } from '../../world/blocks';
import type { SignVariant, StorySign } from '../signs';
import { workCellAt } from './plan';
import { SIGN_CELLS, type SignId } from './signCells';

/** The flag of a plate pressed for the first time: the yard's slate answers it. */
export const PLATE_FELT = 'yard.plate-felt';
/** The flag of Merrin's sketch, read: three marks on the map. */
export const SKETCH_READ = 'sketch.read';

/** A text broken into a sign's lines, at spaces. */
export function linesOf(text: string): readonly string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const longer = line === '' ? word : `${line} ${word}`;
    if (longer.length > SIGN_LINE_CHARS) {
      lines.push(line);
      line = word;
    } else line = longer;
  }
  lines.push(line);
  if (lines.length > SIGN_LINES_MAX) throw new Error(`too long for a sign: "${text}"`);
  return lines;
}

const always = (text: string): readonly SignVariant[] => [{ lines: linesOf(text) }];

function sign(id: SignId, title: string, texts: readonly SignVariant[], sets?: string): StorySign {
  return { id, at: workCellAt(SIGN_CELLS[id]), title, texts, ...(sets ? { sets: [sets] } : {}) };
}

/** The slates and stones of the Works; the full story uses them too. */
export const WORKS_SIGNS: readonly StorySign[] = [
  sign(
    'gate-slate',
    'The Old Works',
    always(
      'The Old Works. Keepers kept the lamps here. The key to the Tor Gate lies in the Lever House, at the back. The yard door wants the morning count. Nine keepers, nine plates, each had their own. Some stayed in bed. I count feet, not faces: I never learned whose.',
    ),
  ),
  sign('gate-stone', 'A cut stone', always('Two stumps walk the yard. A tool is no weapon. M.')),
  sign(
    'fire-stone',
    'A cut stone',
    always(
      'Stump heart burns hot. One piece closes every wound. A good blade wants two for its grip. M.',
    ),
  ),
  sign(
    'sketch-stone',
    'An old sketch',
    always(
      'The valley, cut in a few lines. Three places have a mark: Lowfire, the Old Works, Karn Tor. M.',
    ),
    SKETCH_READ,
  ),
  sign('yard-slate', 'A slate', [
    {
      if: { flag: PLATE_FELT },
      lines: linesOf(
        'A foot on a plate. Or a stone. I cannot tell which. That is a secret; keep it.',
      ),
    },
    {
      if: { campBeaten: 'count-yard' },
      lines: linesOf('Nine plates. Nobody has stood on them for a long time.'),
    },
    // Trial 1h: the fresh player laid the right count under living stumps and read silence as "wrong".
    {
      lines: linesOf(
        'Nine plates. Two stumps walk among them, and I feel only their weight. While one of them walks, no plate answers.',
      ),
    },
  ]),
  sign(
    'well-stone',
    'A cut stone',
    always(
      'For those who forget: the count lies where we all walked, each morning. Who stood had their lamp lit. M.',
    ),
  ),
  sign(
    'walk-slate',
    'The Lamp Walk',
    always(
      'The walk over the cleft sleeps. Each span wakes when its lamp has fire. Put fire in the cup. Fire in your hand I cannot feel. The last span fell long ago. The keepers went under.',
    ),
  ),
  sign(
    'window-slate',
    'A slate',
    always(
      'Under this glass it is dark. They are not mine. They are what I was, before I learned to count.',
    ),
  ),
  sign(
    'stair-stone',
    'A cut stone',
    always(
      'Fire stands only in the cups down there. By day the sun stands in the old shaft like a lamp. By night there is none. Light is the only wall that holds them. It is the only wall that holds it. M.',
    ),
  ),
  sign(
    'bunk-stone',
    'A cut stone',
    always(
      'We were nine once, then six. Six slept here. One night the lamp went out. In the morning five beds were empty and nothing was broken. It does not break things. It takes what lies in the dark. I was the sixth. M.',
    ),
  ),
  sign(
    'bunk-slate',
    'A slate',
    always(
      'Five keepers. I remember their feet on the stair. They came down to me in the dark, one night. I did not call them. I did not send them back. They do not answer any more.',
    ),
  ),
];

/** The trial's own slate, in place of the story's first sections. */
export const TRIAL_SLATE: StorySign = sign(
  'trial-slate',
  'A slate with fresh words',
  always(
    'You are awake. Good. I pulled you out of the water and carried you here; do not ask how. I am far away and under stone. I feel plates, doors and lamps. I cannot see. Behind this yard lies a key that I need you to find.',
  ),
);

/** "The newest word" in the trial: the storybook's, without what speaks of places not built yet. */
export const TRIAL_NEWEST: readonly SignVariant[] = [
  {
    if: { hasItem: Block.TORCH },
    lines: linesOf('You carry fire on a stick. The lamps of the Works need it, and so will you.'),
  },
  {
    lines: linesOf(
      'I am far from you and under stone. There is a door under Karn Tor that I cannot open from my side. Will you walk to it one day? Not now. You would die. First find stone: it is under the grass.',
    ),
  },
];
