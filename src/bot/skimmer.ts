// What a player knows who reads no sign (Story 3 H12): notices, a task's name and its first sentence, then a hint each ten minutes.
import { TASK } from '../story/story3/book';

/** Everything a test player of the first half sets out to do; the open ones are nobody's task. */
export type HalfGoal =
  | 'locker'
  | 'bowl'
  | 'tools'
  | 'evening'
  | 'brow'
  | 'seat'
  | 'place'
  | 'oak'
  | 'yard'
  | 'cleft'
  | 'roof'
  | 'door'
  | 'lamp'
  | 'tower'
  | 'court'
  | 'house'
  | 'thorn'
  | 'vault'
  | 'key'
  | 'night';

/** Player time without progress until the next hint is opened (s). */
export const SKIM_HINT_S = 600;

/** Where a player who reads no sign learns a fact. */
export type FactSource =
  'name' | 'about' | 'notice' | 'eyes' | 'hint-1' | 'hint-2' | 'hint-3' | 'sign';

export interface SkimFact {
  readonly goal: HalfGoal;
  readonly task: number;
  readonly fact: string;
  readonly source: FactSource;
  /** Words of the source that say it (tested against the text). */
  readonly words: string;
}

export const SKIM_FACTS: readonly SkimFact[] = [
  {
    goal: 'bowl',
    task: TASK.bowl,
    fact: 'the bowl wants something',
    source: 'name',
    words: 'Feed the fire bowl',
  },
  {
    goal: 'bowl',
    task: TASK.bowl,
    fact: 'it is wood',
    source: 'hint-1',
    words: 'Any tree gives logs',
  },
  {
    goal: 'brow',
    task: TASK.brow,
    fact: 'the hill behind Lowfire',
    source: 'about',
    words: 'climb the hill behind Lowfire',
  },
  {
    goal: 'place',
    task: TASK.place,
    fact: 'a workbench and a chest near the bowl',
    source: 'about',
    words: 'Set up a workbench and a chest near the bowl',
  },
  {
    goal: 'yard',
    task: TASK.yardDoor,
    fact: 'the pattern lies in the floor under the gate',
    source: 'hint-2',
    words: 'Look at the floor under the Waygate',
  },
  {
    goal: 'yard',
    task: TASK.yardDoor,
    fact: 'a tool is no weapon',
    source: 'notice',
    words: 'A tool is no weapon',
  },
  {
    goal: 'yard',
    task: TASK.yardDoor,
    fact: 'the plates wait for the stumps',
    source: 'notice',
    words: 'The plate does not answer while the stumps walk',
  },
  {
    goal: 'cleft',
    task: TASK.cleft,
    fact: 'a torch in each cup of the walk',
    source: 'hint-1',
    words: 'Light the two lamp cups on the walk',
  },
  {
    goal: 'door',
    task: TASK.lamp,
    fact: 'the lamp by the small door opens it',
    source: 'hint-1',
    words: 'Light the lamp by the small door',
  },
  {
    goal: 'lamp',
    task: TASK.lamp,
    fact: 'the pit with the crane',
    source: 'about',
    words: 'the pit with the crane',
  },
  {
    goal: 'lamp',
    task: TASK.lamp,
    fact: 'something glows between the fallen stones',
    source: 'hint-3',
    words: 'Something glows between the fallen stones',
  },
  {
    goal: 'house',
    task: TASK.house,
    fact: 'the roof of the old house',
    source: 'about',
    words: 'Close the roof of the old house',
  },
  {
    goal: 'house',
    task: TASK.house,
    fact: 'furnace, chest and lamp',
    source: 'hint-2',
    words: 'Furnace, chest and lamp',
  },
  {
    goal: 'vault',
    task: TASK.vault,
    fact: 'which levers stand up, and the asking lever',
    source: 'hint-3',
    words: 'Then pull the asking lever',
  },
  {
    goal: 'key',
    task: TASK.key,
    fact: "the vault's stone is no longer closed (`vault.read`): the hole is there to look through",
    source: 'notice',
    words: 'Somebody cut this hole to look through it',
  },
  {
    goal: 'key',
    task: TASK.key,
    fact: 'which stone, and to dig under it',
    source: 'hint-3',
    words: 'dig under it',
  },
  {
    goal: 'night',
    task: TASK.night,
    fact: 'light round the fire: which side, and how far',
    source: 'notice',
    words: 'steps north-east of the fire. Set a torch there',
  },
  {
    goal: 'night',
    task: TASK.night,
    fact: 'a log for the cold bowl',
    source: 'notice',
    words: 'It wants a log',
  },
];

/** How many hints a goal needs from one who reads no sign; null: a fact stands on a sign alone. */
export function hintsNeeded(goal: HalfGoal): number | null {
  const facts = SKIM_FACTS.filter((f) => f.goal === goal);
  if (facts.some((f) => f.source === 'sign')) return null;
  const hint = (f: SkimFact): number =>
    f.source.startsWith('hint-') ? Number(f.source.slice(5)) : 0;
  // The small door and the pit are one task: its first hint is open already.
  const opened = goal === 'lamp' ? 1 : 0;
  return Math.max(0, ...facts.map(hint)) - Math.min(opened, Math.max(0, ...facts.map(hint)));
}
