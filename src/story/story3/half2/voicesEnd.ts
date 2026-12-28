// What is said at the last choice and after it (B6a, play section 14): chapter 11, the right lever's notice, the Writer's last words on the crown and on every slate, the book's ending. Texts and their flags only.
import type { Task } from '../../../progress/tables';
import type { HelpText } from '../../../text/text';
import type { SignVariant, StorySign } from '../../signs';
import { lines } from '../voices';

/** One of the two levers was pulled: which one is a flag of its own. */
export const CHOSEN = 'end.chosen';
/** The right lever: the bars are up, the Writer is gone, the valley has nights. */
export const END_OPEN = 'end.open';
/** The left lever: the chamber is stone (what it changes: B6b). */
export const END_SEALED = 'end.sealed';

export const LEVERS_WORDS: { readonly title: HelpText; readonly intro: HelpText } = {
  title: { en: 'Two levers', de: 'Zwei Hebel' },
  intro: {
    en: 'Two voices have told you what to do. Now nobody says anything.',
    de: 'Zwei Stimmen haben dir gesagt, was du tun sollst. Jetzt sagt keine mehr etwas.',
  },
};
/** No hints: there is nothing to solve. */
export const DECIDE_WORDS: Required<Pick<Task, 'label' | 'about'>> = {
  label: { en: 'Decide', de: 'Dich entscheiden' },
  about: {
    en: 'Two levers. Nobody will tell you which.',
    de: 'Zwei Hebel. Welchen du ziehst, sagt dir niemand.',
  },
};

/** The last door cannot be seen from the lever, nor the stair. */
export const BARS_LIFT: HelpText = {
  en: 'The bars lift. The last door is open, and so is a way up.',
  de: 'Die Riegel heben sich. Die letzte Tür ist offen, und ein Weg nach oben auch.',
};

/** The same words, not a copy: a slate that shows them has no second page. */
const GONE = lines({
  en: 'I carried her up, stone by stone, as I promised. She is in the light now. Thank you. I will not write again. Outside I have no need of words.',
  de: 'Ich habe sie hinaufgetragen, Stein für Stein, wie ich es versprochen habe. Jetzt ist sie im Licht. Danke. Ich werde nicht mehr schreiben. Hier draußen brauche ich keine Worte.',
});

/** Beside the cairn; nobody sees it before the bars are up. */
export const CROWN_SIGNS: readonly StorySign[] = [
  {
    id: 'crown-slate',
    at: 'tor-crown.slate',
    title: { en: 'A slate', de: 'Eine Tafel' },
    texts: [{ lines: GONE }],
  },
];

/** The newest word on every slate from then on, before every other. */
export const END_EVENTS: readonly SignVariant[] = [{ if: { flag: END_OPEN }, lines: GONE }];

/** The page after the choice, whichever it was. */
export const ENDING: HelpText = {
  en: 'You stood at the last door and chose. Nobody told you how. The valley is now what you made of it. Walk it, and read what is written.',
  de: 'Du hast vor der letzten Tür gestanden und dich entschieden. Niemand hat dir gesagt, wie. Jetzt ist das Tal so, wie du es gemacht hast. Geh hinaus, sieh es dir an und lies, was geschrieben steht.',
};
