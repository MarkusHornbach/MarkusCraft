// What is said at the Dusk Door (B5b, puzzle 4): the plate, the slate, the door's answers and notices, the task and its hints. Texts and their flag only.
import type { Task } from '../../../progress/tables';
import type { HelpText } from '../../../text/text';
import type { StorySign } from '../../signs';
import { always } from '../voices';

/** Somebody stood in the Bar Room. */
export const BAR_SEEN = 'bar.seen';

export const DOOR_SIGNS: readonly StorySign[] = [
  {
    id: 'eye-plate',
    at: 'hall-2.eye-plate',
    title: { en: "A keepers' plate", de: 'Ein Schild der Hüter' },
    texts: always({
      en: 'The eye of the Hall. Shut at dusk.',
      de: 'Das Auge der Halle. Bei Dämmerung schließen.',
    }),
  },
  {
    id: 'door-slate',
    at: 'hall-2.door-slate',
    title: { en: 'A slate', de: 'Eine Tafel' },
    texts: always({
      en: 'You are close. I can feel your feet on the last stones. Please.',
      de: 'Du bist ganz nah. Ich spüre deine Schritte auf den letzten Steinen. Bitte.',
    }),
  },
];

export const DOOR_ANSWERS: { readonly light: HelpText; readonly shut: HelpText } = {
  light: { en: 'There is still light on this door.', de: 'Auf diese Tür fällt noch Licht.' },
  // Only where its light is not known yet.
  shut: { en: 'The door does not move.', de: 'Die Tür rührt sich nicht.' },
};

export const DOOR_NOTICES: Readonly<Record<'eyeShuts' | 'eyeOpens' | 'opens' | 'shuts', HelpText>> =
  {
    eyeShuts: { en: 'Above you, something slides shut.', de: 'Über dir schiebt sich etwas zu.' },
    eyeOpens: { en: 'Above you, something slides open.', de: 'Über dir schiebt sich etwas auf.' },
    opens: { en: 'Stone moves, ahead of you.', de: 'Vor dir bewegt sich der Stein.' },
    shuts: {
      en: 'Stone moves. The door is shut again.',
      de: 'Der Stein bewegt sich. Die Tür ist wieder zu.',
    },
  };

export const DOOR_WORDS: Required<Pick<Task, 'label' | 'about' | 'hints'>> = {
  label: { en: 'Pass the Dusk Door', de: 'Durch die Dämmertür gehen' },
  about: {
    en: 'The last door of the Hall is shut. It does not run away: if you are hurt and have no food, go home first. The bowl carries you.',
    de: 'Die letzte Tür der Halle ist zu. Sie läuft dir nicht weg: Bist du verletzt und hast nichts zu essen, geh erst nach Hause. Die Feuerschale bringt dich hin.',
  },
  hints: [
    {
      en: "Remember what Merrin's stone in the fire room said about this door.",
      de: 'Denk an Merrins Stein bei der Feuerschale unter dem Bergtor. Was steht dort über die Dämmertür?',
    },
    {
      en: "Two lights fall on the door: yours and the sun's. The lever shuts the sun out.",
      de: 'Auf die Tür fällt dein Licht, und dazu das Licht der Sonne. Mit dem Hebel sperrst du die Sonne aus.',
    },
    {
      en: 'Shut the shaft. Take your torch out of the last cup. Run to the door.',
      de: 'Mach den Schacht zu. Nimm deine Fackel aus der letzten Lampenschale. Dann lauf zur Tür.',
    },
  ],
};
