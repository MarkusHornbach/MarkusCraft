// What is said at the last choice and after it (B6a, play section 14): chapter 11, each lever's notice, the Writer's last words on every slate, the end of the fire road (B6b), the book's ending. Texts and their flags only.
import type { Task } from '../../../progress/tables';
import type { HelpText } from '../../../text/text';
import type { SignVariant, StorySign } from '../../signs';
import { lines } from '../voices';

/** One of the two levers was pulled: which one is a flag of its own. */
export const CHOSEN = 'end.chosen';
/** The right lever: the bars are up, the Writer is gone, the valley has nights. */
export const END_OPEN = 'end.open';
/** The left lever: the chamber is stone, the lamps burn, no Murkling is left (`sealed.ts`). */
export const END_SEALED = 'end.sealed';

export const LEVERS_WORDS: { readonly title: HelpText; readonly intro: HelpText } = {
  title: { en: 'Two levers', de: 'Zwei Hebel' },
  intro: {
    en: 'Two voices have told you what to do. Now nobody says anything.',
    de: 'Zwei Stimmen haben dir gesagt, was du tun sollst. Jetzt schweigen beide.',
  },
};
/** No hints: there is nothing to solve. */
export const DECIDE_WORDS: Required<Pick<Task, 'label' | 'about'>> = {
  label: { en: 'Pull one of the two levers', de: 'Einen der zwei Hebel ziehen' },
  about: {
    en: 'One left, one right. Nobody will choose for you.',
    de: 'Einer links, einer rechts. Die Wahl nimmt dir niemand ab.',
  },
};

/** The last door cannot be seen from the lever, nor the stair. */
export const BARS_LIFT: HelpText = {
  en: 'The bars lift: the last door is open. A way up is open in the south wall.',
  de: 'Riegel und letzte Tür sind offen. In der Südwand ist ein Weg nach oben frei.',
};

/** The lamps burn where one comes out; from the lever one sees only the window. */
export const CHAMBER_FILLS: HelpText = {
  en: 'Stone falls and fills the chamber. A way up is open in the south wall.',
  de: 'Gestein füllt die Kammer. In der Südwand ist jetzt ein Weg nach oben frei.',
};
/** Outside, on the Tor's crown (B8): what one stands beside, and where it goes down. */
export const CROWN_NOTICES: Readonly<Record<'open' | 'sealed', HelpText>> = {
  open: {
    en: "Fresh stones lie on the Tor's top, as on a grave. Westward it goes down.",
    de: 'Auf dem Gipfel liegt ein Steinhaufen wie ein Grab. Nach Westen geht es hinab.',
  },
  sealed: {
    en: 'Westward it goes down from the Tor. The old lamps burn there, all the way home.',
    de: 'Im Westen geht es vom Berg hinab. Dort brennen die alten Lampen bis nach Hause.',
  },
};
/** At the first use of an old bowl after that. */
export const ONLY_WARMS: HelpText = {
  en: 'The fire only warms you now. You walk.',
  de: 'Die Feuer bringen dich nirgends mehr hin, sie wärmen nur noch. Ab jetzt gehst du zu Fuß.',
};

/** The same words, not a copy: a slate that shows them has no second page. */
const GONE = lines({
  en: 'I carried her up, stone by stone, as I promised. She is in the light now. Thank you. I will not write again. Outside I have no need of words.',
  de: 'Ich habe sie hinaufgetragen, Stein für Stein, wie versprochen. Jetzt ist sie im Licht. Danke. Schreiben werde ich nicht mehr. Draußen brauche ich keine Worte.',
});

const DARK_HERE = lines({
  en: 'You chose her. I do not hate you. It is dark here. Sit by the slate sometimes.',
  de: 'Du hast dich für sie entschieden, und ich hasse dich nicht dafür. Es ist dunkel hier. Setz dich manchmal zu einer meiner Tafeln.',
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
export const END_EVENTS: readonly SignVariant[] = [
  { if: { flag: END_OPEN }, lines: GONE },
  { if: { flag: END_SEALED }, lines: DARK_HERE },
];

/** The page after the choice, whichever it was. */
export const ENDING: HelpText = {
  en: 'You stood at the last door and chose. Nobody could do it for you. The valley is now what you made of it. Walk it, and read what is written.',
  de: 'Du hast vor der letzten Tür gestanden und dich entschieden. Abgenommen hat dir das niemand. Jetzt ist das Tal so, wie du es gemacht hast. Geh hindurch, sieh es dir an und lies, was dort steht.',
};
