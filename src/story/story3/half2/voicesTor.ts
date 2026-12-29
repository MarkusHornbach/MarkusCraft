// What is said at the Gate Court, in the fire room and on the Tor's top (B4): the slates, Merrin's stones, the gate's answers, the hints of chapter 10. Texts and their flag only.
import type { Task } from '../../../progress/tables';
import type { HelpText } from '../../../text/text';
import type { SignVariant, StorySign } from '../../signs';
import { always, lines } from '../voices';
import { countWord } from './voicesRoad';

/** The Tor Gate stands open: the lock sets it. */
export const GATE_OPEN = 'tor-gate.open';
/** The camp in the court. */
export const GATE_COURT = 'gate-court';

const SLATE: HelpText = { en: 'A slate', de: 'Eine Tafel' };
const STONE: HelpText = { en: 'A cut stone', de: 'Worte in Stein' };

const capital = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);

/** What the slate before the gate says while they stand, and once they are beaten (B8). */
const slateTexts = (standing: HelpText): StorySign['texts'] => [
  {
    if: { any: [{ campBeaten: GATE_COURT }, { flag: GATE_OPEN }] },
    lines: lines({
      en: 'The stones before my gate are quiet now. Only your feet stand on them.',
      de: 'Auf den Steinen vor meinem Tor ist es still geworden. Nur noch deine Füße stehen darauf.',
    }),
  },
  { lines: lines(standing) },
];

/** The signs from the last lamp post to the Tor's top; `stumps` stand in the court. */
export function torSigns(stumps: number): readonly StorySign[] {
  const many = countWord(stumps);
  const feet = countWord(stumps * 2);
  return [
    {
      id: 'court-slate',
      at: 'court.slate',
      title: SLATE,
      texts: slateTexts({
        en: `My gate. ${capital(feet.en)} feet stand on its stones, and they are not yours. I cannot lift the grille while one of them lives. You have the key; I feel it near.`,
        de: `Mein Tor. ${capital(feet.de)} Füße stehen auf seinen Steinen, und deine sind nicht dabei. Solange auch nur einer dieser ${many.de} lebt, kann ich das Gitter nicht heben. Du hast den Schlüssel. Ich spüre ihn, er ist nah.`,
      }),
    },
    {
      id: 'court-stone',
      at: 'court-stone.words',
      title: STONE,
      texts: always({
        en: `${capital(many.en)} old ones in the court. Harder than any before. The gate does not show its lock while they stand. M.`,
        de: `${capital(many.de)} Alte im Vorhof, zäher als alle bisher. Solange noch einer steht, zeigt das Bergtor sein Schloss nicht. M.`,
      }),
    },
    {
      id: 'hall-slate',
      at: 'fire-room.slate',
      title: { en: 'The Quiet Hall', de: 'Die Stille Halle' },
      texts: always({
        en: 'The Quiet Hall. Fire stands only in the cups; the floor takes none. Go from cup to cup. Between the cups it is theirs. In the middle the keepers had a room with light. At the far end is the Dusk Door. Behind it I wait.',
        de: 'Die Stille Halle. Feuer hält sich darin nur in den Lampenschalen, der Boden nimmt keines an. Geh von einer Schale zur nächsten. Dazwischen gehört die Halle ihnen. In der Mitte hatten die Hüter einen Raum mit Licht. Ganz am Ende ist die Dämmertür. Dahinter warte ich.',
      }),
    },
    {
      id: 'hall-stone',
      at: 'fire-room.words',
      title: STONE,
      texts: always({
        en: 'I lit the cups of the long aisle and took my torches out behind me. It must not follow my road. The Dusk Door opens for the dark only. The first keepers made it so. Who would speak with it must first stand where it stands. M.',
        de: 'Im langen Seitengang habe ich die Lampenschalen angezündet und meine Fackeln hinter mir wieder eingesammelt. Es darf meinem Weg nicht folgen. Die Dämmertür geht nur für die Dunkelheit auf. So haben die ersten Hüter sie gebaut. Wer mit ihm reden will, muss erst dort stehen, wo es steht. M.',
      }),
    },
    {
      id: 'tor-top-stone',
      at: 'tor-top.words',
      title: STONE,
      texts: always({
        en: 'Tomorrow I go in and drop the bars from inside. Then it cannot open the last door, and neither can I. Somebody must sit with it. If the bars are down when you come, I did it. Do not look for me.',
        de: 'Morgen gehe ich hinein und lasse von innen die Riegel fallen. Dann bekommt es die letzte Tür nicht auf, und ich auch nicht. Jemand muss bei ihm sitzen. Sind die Riegel unten, wenn du kommst, dann habe ich es getan. Such mich nicht.',
      }),
    },
  ];
}

/** The newest word once the gate is open: a place to stop for the evening. */
export const GATE_EVENTS: readonly SignVariant[] = [
  {
    if: { flag: GATE_OPEN },
    lines: lines({
      en: 'My gate is open. I have waited for so long that I can wait one evening more. Go home. Sleep. Fill your bag. Then come down to me.',
      de: 'Mein Tor ist offen. Ich warte schon so lange, da kommt es auf einen Abend mehr nicht an. Geh nach Hause. Schlaf. Pack deine Tasche voll. Und dann komm zu mir herunter.',
    }),
  },
];

/** What the shut leaf says, before and after the fight. */
export const GATE_ANSWERS: { readonly shut: HelpText; readonly beaten: HelpText } = {
  shut: {
    en: 'The gate is shut. A grille covers the keyhole while a stump in the court lives.',
    de: 'Das Tor ist zu. Solange im Vorhof ein Knurrstumpf lebt, liegt ein Gitter über dem Schlüsselloch.',
  },
  beaten: {
    en: 'The gate is shut. The keyhole is in its frame, on the right.',
    de: 'Das Tor ist zu. Das Schlüsselloch ist rechts daneben im Rahmen.',
  },
};
/** What the keyhole says to empty hands. */
export const LOCK_ANSWER: HelpText = {
  en: 'It takes the key to the Tor Gate.',
  de: 'Hier fehlt der Schlüssel zum Bergtor.',
};
export const GRILLE_LIFTS: HelpText = {
  en: 'The grille over the keyhole lifts.',
  de: 'Das Gitter über dem Schlüsselloch hebt sich.',
};

/** The hints of "Open the Tor Gate": the way, the rule, the fight. */
export function gateHints(stumps: number): Required<Pick<Task, 'hints'>> {
  const many = countWord(stumps);
  return {
    hints: [
      {
        en: 'Dead lamp posts lead from the back of the Works up to it. On the map its court is a grey square. One goes in from the west.',
        de: 'Hinter dem Alten Werk stehen Pfosten mit dunklen Lampen. Geh an ihnen entlang, sie führen zum Tor hinauf. Auf der Karte ist sein Vorhof ein graues Viereck, der Eingang liegt im Westen.',
      },
      {
        en: `The lock shows only when all ${many.en} are dead at once.`,
        de: `Alle ${many.de} Knurrstümpfe müssen in einem Kampf fallen. Erst dann siehst du das Schloss.`,
      },
      {
        en: 'Go by day. Take iron and food. Step back when they rear. Use the walls to eat.',
        de: 'Geh bei Tag. Nimm das Eisenschwert und Essen mit. Weich zurück, wenn sie sich aufbäumen. Iss hinter den Mauern.',
      },
    ],
  };
}
