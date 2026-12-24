// The two voices of the Old Works (Trial 1f): the Writer's slates, Merrin's stones, the slates' second page. Texts only.
import { Block } from '../../world/blocks';
import { type SignVariant, type StorySign, linesOf } from '../signs';
import type { HelpLines, HelpText } from '../../text/text';
import { workCellAt } from './plan';
import { SIGN_CELLS, type SignId } from './signCells';

/** The flag of a plate pressed for the first time: the yard's slate answers it. */
export const PLATE_FELT = 'yard.plate-felt';
/** The flag of Merrin's sketch, read: three marks on the map. */
export const SKETCH_READ = 'sketch.read';

/** One text, broken into lines in each language. */
export function lines(text: HelpText): HelpLines {
  return { en: linesOf(text.en), de: linesOf(text.de) };
}

/** A sign that says the same whatever happened. */
export const always = (text: HelpText): readonly SignVariant[] => [{ lines: lines(text) }];

function sign(
  id: SignId,
  title: HelpText,
  texts: readonly SignVariant[],
  sets?: string,
): StorySign {
  return { id, at: workCellAt(SIGN_CELLS[id]), title, texts, ...(sets ? { sets: [sets] } : {}) };
}

/** The slates and stones of the Works; the full story uses them too. */
export const WORKS_SIGNS: readonly StorySign[] = [
  sign(
    'gate-slate',
    { en: 'The Old Works', de: 'Die Old Works' },
    always({
      en: 'The Old Works. Keepers kept the lamps here. The key to the Tor Gate lies in the Lever House, at the back. The yard door wants the morning count. Nine keepers, nine plates, each had their own. Some stayed in bed. I count feet, not faces: I never learned whose.',
      de: 'Die Old Works. Hier pflegten Hüter die Lampen. Der Schlüssel zum Tor Gate liegt hinten im Lever House. Die Tür im Hof will die Morgenzählung. Neun Hüter und neun Platten. Jeder hatte seine eigene. Einige blieben im Bett. Ich zähle Füße, keine Gesichter. Wessen Füße es waren, habe ich nie erfahren.',
    }),
  ),
  sign(
    'gate-stone',
    { en: 'A cut stone', de: 'Ein behauener Stein' },
    always({
      en: 'Two stumps walk the yard. A tool is no weapon. M.',
      de: 'Zwei Snarlstumps gehen im Hof um. Ein Werkzeug ist keine Waffe. M.',
    }),
  ),
  sign(
    'fire-stone',
    { en: 'A cut stone', de: 'Ein behauener Stein' },
    always({
      en: 'Stump heart burns hot. One piece closes every wound. A good blade wants two for its grip. M.',
      de: 'Das Herzholz eines Snarlstump brennt heiß. Ein Stück im Feuer schließt jede Wunde. Eine gute Klinge will zwei für ihren Griff. M.',
    }),
  ),
  sign(
    'sketch-stone',
    { en: 'An old sketch', de: 'Eine alte Skizze' },
    always({
      en: 'The valley, cut in a few lines. Three places have a mark: Lowfire, the Old Works, Karn Tor. M.',
      de: 'Das Tal, mit wenigen Linien in den Stein geschnitten. Drei Orte haben ein Zeichen: Lowfire, die Old Works und der Karn Tor. M.',
    }),
    SKETCH_READ,
  ),
  sign('yard-slate', { en: 'A slate', de: 'Eine Schiefertafel' }, [
    {
      if: { flag: PLATE_FELT },
      lines: lines({
        en: 'A foot on a plate. Or a stone. I cannot tell which. That is a secret; keep it.',
        de: 'Ein Fuß auf einer Platte. Oder ein Stein. Ich kann es nicht unterscheiden. Das ist ein Geheimnis: Behalte es für dich.',
      }),
    },
    {
      if: { campBeaten: 'count-yard' },
      lines: lines({
        en: 'Nine plates. Nobody has stood on them for a long time.',
        de: 'Neun Platten. Lange hat niemand mehr auf ihnen gestanden.',
      }),
    },
    // Trial 1h: the fresh player laid the right count under living stumps and read silence as "wrong".
    {
      lines: lines({
        en: 'Nine plates. Two stumps walk among them, and I feel only their weight. While one of them walks, no plate answers.',
        de: 'Neun Platten. Zwei Snarlstumps gehen zwischen ihnen umher. Ich spüre nur ihr Gewicht. Solange noch einer von ihnen läuft, antwortet keine Platte.',
      }),
    },
  ]),
  sign(
    'well-stone',
    { en: 'A cut stone', de: 'Ein behauener Stein' },
    always({
      en: 'For those who forget: the count lies where we all walked, each morning. Who stood had their lamp lit. M.',
      de: 'Für Vergessliche: Die Zählung liegt im Boden. Über ihn kamen wir jeden Morgen alle herein. Wer stand, dessen Lampe brannte. M.',
    }),
  ),
  sign(
    'walk-slate',
    { en: 'The Lamp Walk', de: 'Der Lamp Walk' },
    always({
      en: 'The walk over the cleft sleeps. Each span wakes when its lamp has fire. Put fire in the cup. Fire in your hand I cannot feel. The last span fell long ago. The keepers went under.',
      de: 'Der Weg über die Kluft schläft. Jedes Stück erwacht, wenn seine Lampe Feuer hat. Stell Feuer in die Schale. Feuer in deiner Hand kann ich nicht spüren. Das letzte Stück fiel vor langer Zeit. Die Hüter nahmen den Weg hinab.',
    }),
  ),
  sign(
    'window-slate',
    { en: 'A slate', de: 'Eine Schiefertafel' },
    always({
      en: 'Under this glass it is dark. They are not mine. They are what I was, before I learned to count.',
      de: 'Unter diesem Glas ist es dunkel. Die dort unten gehören nicht zu mir. Sie sind so, wie ich einmal war. Damals konnte ich noch nicht zählen.',
    }),
  ),
  sign(
    'stair-stone',
    { en: 'A cut stone', de: 'Ein behauener Stein' },
    always({
      en: 'Fire stands only in the cups down there. By day the sun stands in the old shaft like a lamp. By night there is none. Light is the only wall that holds them. It is the only wall that holds it. M.',
      de: 'Dort unten hält Feuer nur in den Schalen. Am Tag steht die Sonne wie eine Lampe im alten Schacht. In der Nacht bleibt der Schacht dunkel. Das Licht ist die einzige Mauer gegen die Wesen dort unten. Es ist auch die einzige Mauer gegen das andere. M.',
    }),
  ),
  sign(
    'bunk-stone',
    { en: 'A cut stone', de: 'Ein behauener Stein' },
    always({
      en: 'We were nine once, then six. Six slept here. One night the lamp went out. In the morning five beds were empty and nothing was broken. It does not break things. It takes what lies in the dark. I was the sixth. M.',
      de: 'Einst waren wir neun, dann sechs. Sechs schliefen hier. Eines Nachts ging die Lampe aus. Am Morgen waren fünf Betten leer und nichts war zerbrochen. Es zerbricht keine Dinge. Es nimmt, was im Dunkeln liegt. Im sechsten Bett lag ich. M.',
    }),
  ),
  sign(
    'bunk-slate',
    { en: 'A slate', de: 'Eine Schiefertafel' },
    always({
      en: 'Five keepers. I remember their feet on the stair. They came down to me in the dark, one night. I did not call them. I did not send them back. They do not answer any more.',
      de: 'Fünf Hüter. Ich erinnere mich an ihre Füße auf der Treppe. Eines Nachts kamen sie im Dunkeln zu mir herunter. Ich rief sie nicht. Ich schickte sie nicht zurück. Sie antworten nicht mehr.',
    }),
  ),
];

/** The trial's own slate, in place of the story's first sections. */
export const TRIAL_SLATE: StorySign = sign(
  'trial-slate',
  { en: 'A slate with fresh words', de: 'Eine Tafel mit frischen Worten' },
  always({
    en: 'You are awake. Good. I pulled you out of the water and carried you here; do not ask how. I am far away and under stone. I feel plates, doors and lamps. I cannot see. Behind this yard lies a key that I need you to find.',
    de: 'Du bist wach. Gut. Ich habe dich aus dem Wasser gezogen und hierher getragen. Frag nicht, wie. Ich bin weit weg und unter Stein. Ich spüre Platten, Türen und Lampen. Sehen kann ich nicht. Hinter diesem Hof liegt ein Schlüssel. Den musst du für mich finden.',
  }),
);

/** "The newest word" in the trial: the storybook's, without what speaks of places not built yet. */
export const TRIAL_NEWEST: readonly SignVariant[] = [
  {
    if: { hasItem: Block.TORCH },
    lines: lines({
      en: 'You carry fire on a stick. The lamps of the Works need it, and so will you.',
      de: 'Du trägst Feuer an einem Stock. Die Lampen der Works brauchen es. Du wirst es auch brauchen.',
    }),
  },
  {
    lines: lines({
      en: 'I am far from you and under stone. There is a door under Karn Tor that I cannot open from my side. Will you walk to it one day? Not now. You would die. First find stone: it is under the grass.',
      de: 'Ich bin weit weg von dir und unter Stein. Unter dem Karn Tor ist eine Tür, die ich von meiner Seite nicht öffnen kann. Wirst du eines Tages zu ihr gehen? Nicht jetzt. Du würdest sterben. Suche zuerst Stein: Er liegt unter dem Gras.',
    }),
  },
];
