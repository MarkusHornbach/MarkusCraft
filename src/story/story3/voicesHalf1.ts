// The Writer's and Merrin's words of the first half outside the Works (Story 3 H7), and the slates' newest word. Texts only.
import { Block } from '../../world/blocks';
import type { Condition } from '../conditions';
import { MIDNIGHT_COLD_FLAG } from '../flags';
import type { SignVariant, StorySign } from '../signs';
import type { HelpText } from '../../text/text';
import { NIGHT_EVENTS } from './night';
import { SKETCH_READ, WORKS_SIGNS, always, lines } from './voices';
import { HOUSE_EVENTS, HOUSE_SIGNS, LOWFIRE_HOUSE } from './voicesHouse';
import { LEVER_EVENTS, LEVER_SIGNS } from './voicesLevers';
import { YARD_OPEN } from './works';

/** The bowl at the shore got its log. */
export const BOWL_FED = 'bowl.fed';
/** The first morning after it: the Writer has written. */
export const BOWL_MORNING = 'bowl.morning';
/** Home stage 1: a workbench and a chest of the player's stand there. */
export const HOME_STAGE_1 = 'home.stage-1';
export const BROW_SEEN = 'brow.seen';
export const LOCKER_SEEN = 'locker.seen';
/** The player has carried a torch once. */
export const TORCH_SEEN = 'torch.seen';
/** The camp of the oak's yard (`oak.ts`). */
export const OAK_BEATEN: Condition = { campBeaten: 'oak-yard' };

const variant = (when: Condition, text: HelpText): SignVariant => ({
  if: when,
  lines: lines(text),
});

const WARM: HelpText = {
  en: 'Warm? I feel the bowl. I do not feel you. I cannot see at all. I feel old stones, plates, doors and lamps, and I count. Sleep. I will write in the morning.',
  de: 'Wird dir warm? Ich spüre nur die Schale, dich nicht. Sehen kann ich nichts, gar nichts. Aber ich spüre alte Steine, Platten, Türen und Lampen, und ich zähle sie, wieder und wieder. Schlaf jetzt. Am Morgen findest du neue Worte von mir.',
};

const MORNING: HelpText = {
  en: 'I am far from you and under stone. There is a door under Karn Tor that I cannot open from my side. Will you walk to it one day? Not now. You would die. First find stone: it is under the grass. Then climb the hill behind you and look.',
  de: 'Ich bin weit weg von dir, und über mir liegt nichts als Stein. Unter dem Berg Karn Tor ist eine Tür, die ich von meiner Seite aus nicht öffnen kann. Gehst du eines Tages für mich hin? Noch nicht, du würdest es nicht überleben. Such dir erst Stein, er liegt gleich unter dem Gras. Dann steig auf den Hügel hinter dir und sieh dich um.',
};

const LAND_SIGNS: readonly StorySign[] = [
  {
    id: 'shore-slate',
    at: 'shore.slate',
    title: { en: 'A slate with fresh words', de: 'Eine Tafel, frisch beschrieben' },
    texts: [
      ...LOWFIRE_HOUSE,
      variant(
        { blockIn: 'home', block: Block.CHEST },
        {
          en: 'Something heavy stands on my stones now. A box? Good. When I pull you back, the food you carry is lost. Food in a box stays. Keepers slept here once. The house had a roof then. The old doors of this valley still know it.',
          de: 'Auf meinen Steinen steht auf einmal etwas Schweres. Eine Kiste? Gut. Muss ich dich noch einmal zurückholen, ist das Essen verloren, das du bei dir trägst. Essen in der Kiste behältst du. In dem alten Haus hier haben früher Hüter geschlafen. Damals hatte es noch ein Dach. Die alten Türen im Tal kennen das Haus bis heute.',
        },
      ),
      variant({ flag: BOWL_MORNING }, MORNING),
      variant({ flag: BOWL_FED }, WARM),
      {
        lines: lines({
          en: 'You are awake. Good. I pulled you out of the water. Do not thank me yet. Night is near. The bowl in the ground beside you burns if you feed it wood. Do not go under the trees tonight.',
          de: 'Du bist wach. Gut. Ich habe dich aus dem Wasser gezogen, aber heb dir deinen Dank noch auf. Bald ist es Nacht. Neben dir im Boden ist eine Schale. Gib ihr Holz, dann brennt sie. Und geh mir heute Nacht nicht unter die Bäume.',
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
    title: { en: 'The Brow', de: 'Die Kuppe' },
    texts: always({
      en: "You stand on the Brow; I count your steps on the top stone. Where two lamps burn on a gate: the Old Works. Mine. Where one lamp burns under a great tree: a keepers' box. Take what is in it. I do not feel what stands around a thing. Above ground I never do.",
      de: 'Du bist auf der Kuppe, ich zähle deine Schritte auf dem Stein ganz oben. Zwei Lampen auf einem Tor, das ist das Alte Werk, und es gehört mir. Unter einem großen Baum brennt noch eine Lampe, ganz allein. Dort steht eine Kiste der Hüter. Nimm, was darin ist. Ob dort etwas wartet, spüre ich nicht. Über der Erde spüre ich so etwas nie.',
    }),
  },
  {
    // H13: the climb had no end but the view.
    id: 'seat-top',
    at: 'seat.top-words',
    title: { en: 'A small stone', de: 'Ein kleiner Stein' },
    texts: always({
      en: 'From here I counted our lamps, each evening. There were fewer every year. M.',
      de: 'Abend für Abend stand ich hier oben und zählte unsere Lampen. Jedes Jahr blieben ein paar mehr dunkel. M.',
    }),
  },
  {
    id: 'seat-stone',
    at: 'seat.words',
    title: { en: 'A cut stone', de: 'Worte in Stein' },
    texts: always({
      en: 'M. camped here. If a slate speaks to you, it is not me. I cut stone, because it cannot feel what is cut in stone.',
      de: 'Hier war mein Lager. Wenn eine Tafel zu dir spricht, bin ich das nicht. Ich schneide meine Worte in Stein. Was auf die Tafeln schreibt, merkt davon nichts. M.',
    }),
  },
];

/** Merrin at the oak, and what stands for the places of the second half. */
const FAR_SIGNS: readonly StorySign[] = [
  {
    id: 'oak-stone',
    at: 'oak.words',
    title: { en: 'A cut stone', de: 'Worte in Stein' },
    texts: always({
      en: 'Three stumps keep the oak. Not with a stick. Not with a pick. While one of them stands, the roots hold the door.',
      de: 'Drei Knurrstümpfe hocken um die Eiche und lassen keinen an die Tür. Komm ihnen nicht mit einem Stock. Auch nicht mit einer Spitzhacke. Solange noch einer steht, geben die Wurzeln die Tür nicht frei.',
    }),
  },
  {
    id: 'delve-slate',
    at: 'delve.slate',
    title: { en: 'A slate', de: 'Eine Tafel' },
    texts: always({
      en: 'The Delve. Old stones fill its mouth. They are too heavy for me yet. You were lighter. Do not wait here.',
      de: 'Der Tiefschacht. Sein Mund ist voll alter Steine, und noch sind sie mir zu schwer. Du warst leichter. Warte nicht hier.',
    }),
  },
  {
    id: 'court-slate',
    at: 'court.slate',
    title: { en: 'A slate', de: 'Eine Tafel' },
    texts: always({
      en: 'My gate is under these stones. I cannot lift them yet. You have the key, or you will. I have waited longer than this.',
      de: 'Unter diesen Steinen liegt mein Tor. Noch kann ich sie nicht heben. Den Schlüssel dazu wirst du finden, wenn du ihn nicht schon hast. Warten kann ich. Darin habe ich mehr Übung als du.',
    }),
  },
  {
    id: 'bridge-stone',
    at: 'broken.words',
    title: { en: 'A cut stone', de: 'Worte in Stein' },
    texts: always({
      en: 'The bridge fell when I was young. Each of us crossed in our own way. M.',
      de: 'Als die Brücke einstürzte, war ich noch jung. Rübergekommen sind wir trotzdem, jeder auf seine Weise. M.',
    }),
  },
];

/** The same sketch a second time, for who does not pass the gate's pillar first. */
function seatSketch(): StorySign {
  const gate = WORKS_SIGNS.find((s) => s.id === 'sketch-stone');
  if (!gate) throw new Error('the Works have no sketch');
  return { ...gate, id: 'seat-sketch', at: 'seat.sketch', sets: [SKETCH_READ] };
}

/**
 * H13: the page of a place stays only as long as its riddle is unsolved (storybook, section 3): a
 * player who came to the yard from behind laid the count a second time.
 */
const SOLVED: Readonly<Record<string, HelpText>> = {
  'gate-slate': {
    en: 'The Old Works. Keepers kept the lamps here. The morning count was right, and the yard door stands open. It stays open. The Lever House is at the back, over the cleft.',
    de: 'Das Alte Werk. Hier haben Hüter die Lampen gepflegt. Die Morgenzählung hat gestimmt. Die Tür im Hof steht offen, und so bleibt es auch. Zum Hebelhaus geht es nach hinten, über die Kluft.',
  },
  'yard-slate': {
    en: 'The count was right. The door stands open. You need no more feet here. I count them all the same.',
    de: 'Die Zählung hat gestimmt, und die Tür ist auf. Auf den Platten muss niemand mehr stehen. Füße zähle ich trotzdem.',
  },
};
function whenSolved(sign: StorySign): StorySign {
  const text = SOLVED[sign.id];
  return text ? { ...sign, texts: [variant({ flag: YARD_OPEN }, text), ...sign.texts] } : sign;
}

export const HALF1_SIGNS: readonly StorySign[] = [
  ...LAND_SIGNS,
  ...FAR_SIGNS,
  ...HOUSE_SIGNS,
  ...LEVER_SIGNS,
  seatSketch(),
  ...WORKS_SIGNS.map(whenSolved),
];

/**
 * The second page of every slate: one fixed list, the first that holds wins. First what the player
 * left undone (`HALF1_REMINDERS`), then the events of the play sections, the latest section first.
 * A package adds its section's entries at the front of `EVENTS`, inside a section the later event first.
 */
export const HALF1_REMINDERS: readonly SignVariant[] = [
  variant(
    { any: [{ not: { flag: BOWL_FED } }, { flag: MIDNIGHT_COLD_FLAG }] },
    {
      en: 'The bowl at your shore is still cold. Feed it first.',
      de: 'Die Schale an deinem Ufer ist noch immer kalt. Bring ihr zuerst Holz.',
    },
  ),
  variant(
    { all: [{ flag: YARD_OPEN }, { not: { flag: BROW_SEEN } }] },
    {
      en: 'You have not looked from the hill yet. Do. I want you to know where you are.',
      de: 'Vom Hügel aus hast du dich noch nicht umgesehen. Hol das nach. Ich möchte, dass du weißt, wo du bist.',
    },
  ),
  variant(
    { not: { flag: HOME_STAGE_1 } },
    {
      en: 'Your bowl burns, but your things lie nowhere. Make a chest and a bench at the shore.',
      de: 'Deine Schale brennt, aber für deine Sachen hast du noch keinen Platz. Stell am Ufer eine Truhe und eine Werkbank auf.',
    },
  ),
];

const EVENTS: readonly SignVariant[] = [
  // Section 9, the night at home.
  ...NIGHT_EVENTS,
  // Sections 8 and 7, the ring and the Lever House.
  ...LEVER_EVENTS,
  // Section 6, a keeper's house.
  ...HOUSE_EVENTS,
  // Section 3, the oak.
  variant(
    { all: [{ flag: TORCH_SEEN }, OAK_BEATEN] },
    {
      en: 'You carry fire on a stick. The lamps of the Works need it, and so will you. Was something standing around the box? I am sorry. I told you I do not feel them.',
      de: 'Du trägst Feuer an einem Stock. Die Lampen im Alten Werk warten darauf, und auch du wirst es noch brauchen. Hat bei der Kiste etwas auf dich gewartet? Das tut mir leid. Ich habe es dir ja gesagt: So etwas spüre ich nicht.',
    },
  ),
  variant(
    { flag: TORCH_SEEN },
    {
      en: 'You carry fire on a stick. The lamps of the Works need it, and so will you.',
      de: 'Du trägst Feuer an einem Stock. Die Lampen im Alten Werk warten darauf, und auch du wirst es noch brauchen.',
    },
  ),
  // Section 1.
  variant(
    { flag: LOCKER_SEEN },
    {
      en: 'Your boat broke on old stones under the shore. I felt it. I lifted one stone, and it lifted you. I am sorry for the boat.',
      de: 'Dein Boot ist an alten Steinen zerbrochen, gleich unter dem Ufer. Ich habe es gespürt. Einen davon habe ich angehoben, und der hat dich nach oben getragen. Um das Boot tut es mir leid.',
    },
  ),
  variant({ flag: BOWL_MORNING }, MORNING),
  { lines: lines(WARM) },
];

export const HALF1_NEWEST: readonly SignVariant[] = [...HALF1_REMINDERS, ...EVENTS];
