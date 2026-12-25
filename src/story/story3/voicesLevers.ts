// The two voices of play sections 7 and 8 (Story 3 H10): the Lever House, the vault, the ring, the cellar, the newest words. Texts only.
import type { SignVariant, StorySign } from '../signs';
import type { HelpText } from '../../text/text';
import { KEY_FOUND } from './eightStones';
import { OVEN_WORDS } from './farYard';
import { VAULT_OPEN, VAULT_READ } from './leverHouse';
import { workCellAt } from './plan';
import { always, lines } from './voices';

const STONE: HelpText = { en: 'A cut stone', de: 'Worte in Stein' };
const SMALL: HelpText = { en: 'A small stone', de: 'Ein kleiner Stein' };

export const LEVER_SIGNS: readonly StorySign[] = [
  {
    id: 'oven-stone',
    at: workCellAt(OVEN_WORDS),
    title: STONE,
    texts: always({
      en: 'The chimney fell the winter before I left. The glass men worked on. M.',
      de: 'In meinem letzten Winter hier ist der Schornstein eingestürzt. Die Glasmacher haben weitergearbeitet. M.',
    }),
  },
  {
    id: 'lever-slate',
    at: 'far.slate',
    title: { en: 'A slate', de: 'Eine Tafel' },
    texts: [
      {
        if: { flag: VAULT_OPEN },
        lines: lines({
          en: 'I cannot help you look. I am sorry.',
          de: 'Beim Suchen kann ich dir nicht helfen. Das tut mir leid.',
        }),
      },
      {
        lines: lines({
          en: "Five levers for five works: wood, clay, stone, glass, iron. A lever up says: this work is still warm. When the levers tell the truth, pull the asking lever at the yard's end. It asks once, each time you pull it.",
          de: 'Fünf Hebel für fünf Werkstätten: Holz, Ton, Stein, Glas und Eisen. Steht ein Hebel oben, dann sagt er: Diese Werkstatt ist noch warm. Wenn alle Hebel die Wahrheit sagen, geh ans Ende des Hofs und zieh dort den Fragehebel. Zieh ihn, sooft du willst. Er fragt jedes Mal von vorn.',
        }),
      },
    ],
  },
  {
    id: 'vault-stone',
    at: 'far.vault-stone',
    title: STONE,
    texts: always({
      en: 'The key is not here. I took it. The Writer feels plates and levers and lamps. It does not see. So I hid the key for eyes only. My eye is in the back wall of this room. Do not open the door under the Tor. It writes well. M.',
      de: 'Der Schlüssel ist nicht hier. Ich habe ihn genommen. Was dir da schreibt, spürt Platten, Hebel und Lampen, aber es sieht nicht. Also habe ich ihn dort versteckt, wo nur Augen ihn finden. Mein Auge sitzt in der Rückwand dieser Kammer. Lass die Tür unter dem Berg Karn Tor zu. Es schreibt gut. M.',
    }),
    sets: [VAULT_READ],
  },
  {
    id: 'vault-label',
    at: 'far.vault-label',
    title: SMALL,
    texts: always({
      en: 'For whoever comes after me. Not for it.',
      de: 'Für jeden, der nach mir kommt. Nur nicht für das, was schreibt.',
    }),
  },
  {
    id: 'ring-stone',
    at: 'stones.words',
    title: SMALL,
    texts: [
      {
        if: { flag: VAULT_READ },
        lines: lines({
          en: 'My eye sees seven. The eighth I set myself. What I set, your hands may take. M.',
          de: 'Mein Auge sieht sieben. Der achte ist von mir. Den darfst du wegnehmen. M.',
        }),
      },
      {
        lines: lines({
          en: 'Eight stones. Nothing for you here. M.',
          de: 'Acht Steine. Hier gibt es nichts für dich. M.',
        }),
      },
    ],
  },
  // H13: the way down starts beside the hole, under the slab.
  {
    id: 'under-stone',
    at: 'stones.under-words',
    title: SMALL,
    texts: always({
      en: 'You counted well. Do not dig deeper. My stair starts under the slab beside this stone. M.',
      de: 'Gut gezählt. Grab nicht tiefer. Meine Treppe beginnt unter der Platte neben diesem Stein. M.',
    }),
  },
  {
    id: 'cellar-first',
    at: 'stones.cellar-first',
    title: STONE,
    texts: always({
      en: 'You have eyes, so you are not it. Here is the key. I ask you not to use it. If you must, not now. The Hall below is dark, they are quick, and stone needs two cuts.',
      de: 'Du hast Augen. Dann bist du nicht das, was schreibt. Hier ist der Schlüssel. Ich bitte dich, benutz ihn nicht. Und wenn du es doch tust, dann nicht jetzt. Die Halle da unten ist dunkel, und die darin sind schnell. Mit einer Klinge aus Stein brauchst du für jeden zwei Hiebe.',
    }),
  },
  {
    id: 'cellar-label',
    at: 'stones.cellar-label',
    title: SMALL,
    texts: always({
      en: 'My glass burns like a torch and sits in any wall. They go where people sleep. M.',
      de: 'Sie gehen dorthin, wo Menschen schlafen. Mein Glas leuchtet wie eine Fackel und passt in jede Wand. M.',
    }),
  },
  {
    id: 'cellar-last',
    at: 'stones.cellar-last',
    title: STONE,
    texts: always({
      en: 'I hid the key first, so that I could not change my mind. Then I went in and let the gate fall shut behind me. It opens from neither side without the key. M.',
      de: 'Erst habe ich den Schlüssel versteckt, damit ich es mir nicht anders überlege. Dann bin ich hineingegangen und habe das Tor hinter mir zufallen lassen. Ohne den Schlüssel geht es von keiner Seite auf. M.',
    }),
  },
];

/** The newest words of play sections 7 and 8, the later event first. */
export const LEVER_EVENTS: readonly SignVariant[] = [
  {
    if: { flag: KEY_FOUND },
    lines: lines({
      en: 'You carry a key of mine. You found it without me. I am glad you have eyes. I am a little afraid of them.',
      de: 'Du trägst einen Schlüssel, der mir gehört. Gefunden hast du ihn ohne mich. Ich bin froh, dass du Augen hast. Ein wenig fürchte ich mich vor ihnen.',
    }),
  },
  {
    if: { flag: VAULT_OPEN },
    lines: lines({
      en: 'The vault is open and I feel no key in it. She moved it. Merrin, the last keeper. She shut the door on me. I did not ask to be shut in. Did she leave words? I cannot read stone. Ask yourself who has kept you alive.',
      de: 'Das Gewölbe ist offen, und ich spüre keinen Schlüssel darin. Sie hat ihn weggebracht. Merrin, die letzte Hüterin. Sie hat auch meine Tür verschlossen, und ich war dahinter. Darum gebeten habe ich nicht. Hat sie Worte hinterlassen? Stein kann ich nicht lesen. Frag dich, wer dich bis heute am Leben gehalten hat.',
    }),
  },
];
