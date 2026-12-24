// The Writer's and Merrin's words of the first half outside the Works (Story 3 H7), and the slates' newest word. Texts only.
import { Block } from '../../world/blocks';
import type { Condition } from '../conditions';
import { MIDNIGHT_COLD_FLAG } from '../flags';
import type { SignVariant, StorySign } from '../signs';
import type { HelpText } from '../../text/text';
import { SKETCH_READ, WORKS_SIGNS, always, lines } from './voices';
import { YARD_OPEN } from './works';

/** The bowl at the shore got its log. */
export const BOWL_FED = 'bowl.fed';
/** The first morning after it: the Writer has written. */
export const BOWL_MORNING = 'bowl.morning';
/** Home stage 1: a workbench and a chest of the player's stand there. */
export const HOME_STAGE_1 = 'home.stage-1';
export const BROW_SEEN = 'brow.seen';
export const LOCKER_SEEN = 'locker.seen';

const variant = (when: Condition, text: HelpText): SignVariant => ({
  if: when,
  lines: lines(text),
});

const WARM: HelpText = {
  en: 'Warm? I feel the bowl. I do not feel you. I cannot see at all. I feel old stones, plates, doors and lamps, and I count. Sleep. I will write in the morning.',
  de: 'Warm? Ich spüre die Schale. Dich spüre ich nicht. Sehen kann ich gar nicht. Ich spüre alte Steine und Platten, Türen und Lampen. Und ich zähle. Schlaf. Am Morgen schreibe ich wieder.',
};

const MORNING: HelpText = {
  en: 'I am far from you and under stone. There is a door under Karn Tor that I cannot open from my side. Will you walk to it one day? Not now. You would die. First find stone: it is under the grass. Then climb the hill behind you and look.',
  de: 'Ich bin weit weg von dir und unter Stein. Unter dem Karn Tor ist eine Tür, die ich von meiner Seite nicht öffnen kann. Gehst du eines Tages zu ihr? Nicht jetzt. Du würdest sterben. Suche zuerst Stein: Er liegt unter dem Gras. Steig dann auf den Hügel hinter dir und sieh dich um.',
};

const LAND_SIGNS: readonly StorySign[] = [
  {
    id: 'shore-slate',
    at: 'shore.slate',
    title: { en: 'A slate with fresh words', de: 'Eine Tafel mit frischen Worten' },
    texts: [
      variant(
        { blockIn: 'home', block: Block.CHEST },
        {
          en: 'Something heavy stands on my stones now. A box? Good. When I pull you back, the food you carry is lost. Food in a box stays. Keepers slept here once. The house had a roof then. The old doors of this valley still know it.',
          de: 'Etwas Schweres steht jetzt auf meinen Steinen. Eine Kiste? Gut. Wenn ich dich zurückhole, ist das Essen in deiner Tasche weg. Essen in einer Kiste bleibt. Einst schliefen hier Hüter. Damals hatte das Haus ein Dach. Die alten Türen in diesem Tal kennen es noch.',
        },
      ),
      variant({ flag: BOWL_MORNING }, MORNING),
      variant({ flag: BOWL_FED }, WARM),
      {
        lines: lines({
          en: 'You are awake. Good. I pulled you out of the water. Do not thank me yet. Night is near. The bowl beside you burns if you feed it wood. Do not go under the trees tonight.',
          de: 'Du bist wach. Gut. Ich habe dich aus dem Wasser gezogen. Danke mir noch nicht. Bald wird es Nacht. Die Schale neben dir brennt, wenn du ihr Holz gibst. Geh heute Nacht nicht unter die Bäume.',
        }),
      },
    ],
  },
  {
    id: 'boat-name',
    at: 'shore.name',
    title: { en: 'A name board', de: 'Ein Namensschild' },
    texts: always({ en: 'LARK', de: 'LARK' }),
  },
  {
    id: 'brow-slate',
    at: 'brow.slate',
    title: { en: 'The Brow', de: 'Der Brow' },
    texts: always({
      en: "You stand on the Brow; I count your steps on the top stone. Where two lamps burn on a gate: the Old Works. Mine. Where one lamp burns under a great tree: a keepers' box. Take what is in it. I do not feel what stands around a thing. Above ground I never do.",
      de: 'Du stehst auf dem Brow. Ich zähle deine Schritte auf dem Gipfelstein. Wo zwei Lampen auf einem Tor brennen: die Old Works. Sie sind mein. Wo eine Lampe unter einem großen Baum brennt: eine Kiste der Hüter. Nimm, was darin ist. Was um ein Ding herum steht, spüre ich nicht. Über der Erde nie.',
    }),
  },
  {
    id: 'seat-stone',
    at: 'seat.words',
    title: { en: 'A cut stone', de: 'Ein behauener Stein' },
    texts: always({
      en: 'M. camped here. If a slate speaks to you, it is not me. I cut stone, because it cannot feel what is cut in stone.',
      de: 'Hier hatte M. ihr Lager. Wenn eine Tafel zu dir spricht, bin ich es nicht. Ich schneide meine Worte in Stein. Was in Stein geschnitten ist, kann es nicht spüren.',
    }),
  },
];

/** The same sketch a second time, for who does not pass the gate's pillar first. */
function seatSketch(): StorySign {
  const gate = WORKS_SIGNS.find((s) => s.id === 'sketch-stone');
  if (!gate) throw new Error('the Works have no sketch');
  return { ...gate, id: 'seat-sketch', at: 'seat.sketch', sets: [SKETCH_READ] };
}

export const HALF1_SIGNS: readonly StorySign[] = [...LAND_SIGNS, seatSketch(), ...WORKS_SIGNS];

/**
 * The second page of every slate: one fixed list, the first that holds wins. First what the player
 * left undone (`REMINDERS`), then the events of the play sections, the latest section first.
 * A package adds its section's entries at the front of `EVENTS`, inside a section the later event first.
 */
const REMINDERS: readonly SignVariant[] = [
  variant(
    { any: [{ not: { flag: BOWL_FED } }, { flag: MIDNIGHT_COLD_FLAG }] },
    {
      en: 'The bowl at your shore is still cold. Feed it first.',
      de: 'Die Schale an deinem Ufer ist noch kalt. Gib ihr zuerst Holz.',
    },
  ),
  variant(
    { all: [{ flag: YARD_OPEN }, { not: { flag: BROW_SEEN } }] },
    {
      en: 'You have not looked from the hill yet. Do. I want you to know where you are.',
      de: 'Du hast noch nicht vom Hügel aus geschaut. Tu es. Du sollst wissen, wo du bist.',
    },
  ),
  variant(
    { not: { flag: HOME_STAGE_1 } },
    {
      en: 'Your bowl burns, but your things lie nowhere. Make a chest and a bench at the shore.',
      de: 'Deine Schale brennt, aber deine Sachen liegen nirgends. Bau eine Truhe und eine Werkbank am Ufer.',
    },
  ),
];

const EVENTS: readonly SignVariant[] = [
  // Section 1.
  variant(
    { flag: LOCKER_SEEN },
    {
      en: 'Your boat broke on old stones under the shore. I felt it. I lifted one stone, and it lifted you. I am sorry for the boat.',
      de: 'Dein Boot zerbrach an alten Steinen unter dem Ufer. Ich habe es gespürt. Ich hob einen Stein, und der Stein hob dich. Um das Boot tut es mir leid.',
    },
  ),
  variant({ flag: BOWL_MORNING }, MORNING),
  { lines: lines(WARM) },
];

export const HALF1_NEWEST: readonly SignVariant[] = [...REMINDERS, ...EVENTS];
