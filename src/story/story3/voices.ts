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
    { en: 'The Old Works', de: 'Das Alte Werk' },
    always({
      en: 'The Old Works. Keepers kept the lamps here. The key to the Tor Gate lies in the Lever House, at the back. The yard door wants the morning count. Nine keepers, nine plates, each had their own. Some stayed in bed. I count feet, not faces: I never learned whose.',
      de: 'Das Alte Werk. Hier haben Hüter die Lampen gepflegt. Ganz hinten, im Hebelhaus, liegt der Schlüssel zum Bergtor. Aber die Tür im Hof will erst die Morgenzählung. Neun Hüter, neun Platten, jeder hatte seine eigene. Ein paar sind im Bett geblieben. Welche, habe ich nie erfahren. Ich zähle Füße, keine Gesichter.',
    }),
  ),
  sign(
    'gate-stone',
    { en: 'A cut stone', de: 'Worte in Stein' },
    always({
      en: 'Two stumps walk the yard. A tool is no weapon. M.',
      de: 'Im Hof streifen zwei Knurrstümpfe herum. Werkzeug ist keine Waffe. M.',
    }),
  ),
  sign(
    'fire-stone',
    { en: 'A cut stone', de: 'Worte in Stein' },
    always({
      en: 'Stump heart burns hot. One piece closes every wound. A good blade wants two for its grip. M.',
      de: 'Das Herzholz der Knurrstümpfe brennt heiß. Ein Stück ins Feuer, und jede Wunde schließt sich. Für den Griff einer guten Klinge brauchst du zwei davon. M.',
    }),
  ),
  sign(
    'sketch-stone',
    { en: 'An old sketch', de: 'Eine alte Skizze' },
    always({
      en: 'The valley, cut in a few lines. Three places have a mark: Lowfire, the Old Works, Karn Tor. M.',
      de: 'Das Tal, so gut es mit ein paar Strichen geht. Drei Orte haben ein Zeichen: Lowfire, das Alte Werk und der Berg Karn Tor. M.',
    }),
    SKETCH_READ,
  ),
  sign('yard-slate', { en: 'A slate', de: 'Eine Tafel' }, [
    {
      if: { flag: PLATE_FELT },
      lines: lines({
        en: 'A foot on a plate. Or a stone. I cannot tell which. That is a secret; keep it.',
        de: 'Ein Fuß auf einer Platte. Oder ein Stein? Für mich fühlt sich beides gleich an. Das ist ein Geheimnis, also behalt es für dich.',
      }),
    },
    {
      if: { campBeaten: 'count-yard' },
      lines: lines({
        en: 'Nine plates. Nobody has stood on them for a long time.',
        de: 'Neun Platten. Es ist lange her, dass jemand darauf gestanden hat.',
      }),
    },
    // Trial 1h: the fresh player laid the right count under living stumps and read silence as "wrong".
    {
      lines: lines({
        en: 'Nine plates. Two stumps walk among them, and I feel only their weight. While one of them walks, no plate answers.',
        de: 'Neun Platten. Zwei Knurrstümpfe stapfen dazwischen herum, und ich spüre nichts als ihr Gewicht. Solange auch nur einer von ihnen läuft, antwortet keine Platte.',
      }),
    },
  ]),
  sign(
    'well-stone',
    { en: 'A cut stone', de: 'Worte in Stein' },
    always({
      en: 'For those who forget: the count lies where we all walked, each morning. Who stood had their lamp lit. M.',
      de: 'Für die Vergesslichen: Die Zählung liegt dort, wo wir alle jeden Morgen drübergelaufen sind. Wer auf seinem Platz stand, dessen Lampe brannte. M.',
    }),
  ),
  sign(
    'walk-slate',
    { en: 'The Lamp Walk', de: 'Der Lampengang' },
    always({
      en: 'The walk over the cleft sleeps. Each span wakes when its lamp has fire. Put fire in the cup. Fire in your hand I cannot feel. The last span fell long ago. The keepers went under.',
      de: 'Der Gang über die Kluft schläft. Jedes Stück wacht auf, sobald seine Lampe brennt. Das Feuer muss in die Schale der Lampe, denn in deiner Hand spüre ich es nicht. Das letzte Stück ist vor langer Zeit abgestürzt. Seitdem sind die Hüter unten herum gegangen.',
    }),
  ),
  sign(
    'window-slate',
    { en: 'A slate', de: 'Eine Tafel' },
    always({
      en: 'Under this glass it is dark. They are not mine. They are what I was, before I learned to count.',
      de: 'Unter dem Glas ist es dunkel. Die dort unten gehören nicht zu mir. Sie sind, was ich war, bevor ich zählen lernte.',
    }),
  ),
  sign(
    'stair-stone',
    { en: 'A cut stone', de: 'Worte in Stein' },
    always({
      en: 'Fire stands only in the cups down there. By day the sun stands in the old shaft like a lamp. By night there is none. Light is the only wall that holds them. It is the only wall that holds it. M.',
      de: 'Da unten hält sich Feuer nur in den Schalen. Bei Tag fällt die Sonne durch den alten Schacht, das ist so gut wie eine Lampe. Bei Nacht nicht. Licht ist die einzige Mauer, an der die da unten nicht vorbeikommen. Das andere auch nicht. M.',
    }),
  ),
  sign(
    'bunk-stone',
    { en: 'A cut stone', de: 'Worte in Stein' },
    always({
      en: 'We were nine once, then six. Six slept here. One night the lamp went out. In the morning five beds were empty and nothing was broken. It does not break things. It takes what lies in the dark. I was the sixth. M.',
      de: 'Wir waren einmal neun, dann sechs. Zu sechst haben wir hier geschlafen. Eines Nachts ging die Lampe aus. Am Morgen waren fünf Betten leer, und nichts war zerbrochen. Es macht nichts kaputt. Es nimmt sich, was im Dunkeln liegt. Das sechste Bett war meins. M.',
    }),
  ),
  sign(
    'bunk-slate',
    { en: 'A slate', de: 'Eine Tafel' },
    always({
      en: 'Five keepers. I remember their feet on the stair. They came down to me in the dark, one night. I did not call them. I did not send them back. They do not answer any more.',
      de: 'Fünf Hüter. An ihre Füße auf der Treppe erinnere ich mich gut. Eines Nachts kamen sie im Dunkeln zu mir herunter. Gerufen habe ich sie nicht. Zurückgeschickt habe ich sie auch nicht. Sie antworten nicht mehr.',
    }),
  ),
];

/** The trial's own slate, in place of the story's first sections. */
export const TRIAL_SLATE: StorySign = sign(
  'trial-slate',
  { en: 'A slate with fresh words', de: 'Eine Tafel, frisch beschrieben' },
  always({
    en: 'You are awake. Good. I pulled you out of the water and carried you here; do not ask how. I am far away and under stone. I feel plates, doors and lamps. I cannot see. Behind this yard lies a key that I need you to find.',
    de: 'Du bist wach. Gut. Ich habe dich aus dem Wasser gezogen und hierhergebracht. Frag lieber nicht, wie. Ich selbst bin weit weg, unter Stein. Ich spüre Platten, Türen und Lampen, aber sehen kann ich nichts. Hinter diesem Hof liegt ein Schlüssel. Den musst du für mich finden.',
  }),
);

/** "The newest word" in the trial: the storybook's, without what speaks of places not built yet. */
export const TRIAL_NEWEST: readonly SignVariant[] = [
  {
    if: { hasItem: Block.TORCH },
    lines: lines({
      en: 'You carry fire on a stick. The lamps of the Works need it, and so will you.',
      de: 'Du trägst Feuer an einem Stock. Die Lampen im Alten Werk warten darauf, und auch du wirst es noch brauchen.',
    }),
  },
  {
    lines: lines({
      en: 'I am far from you and under stone. There is a door under Karn Tor that I cannot open from my side. Will you walk to it one day? Not now. You would die. First find stone: it is under the grass.',
      de: 'Ich bin weit weg von dir, und über mir liegt nichts als Stein. Unter dem Berg Karn Tor ist eine Tür, die ich von meiner Seite aus nicht öffnen kann. Gehst du eines Tages für mich hin? Noch nicht, du würdest es nicht überleben. Such dir erst einmal Stein. Er liegt gleich unter dem Gras.',
    }),
  },
];
