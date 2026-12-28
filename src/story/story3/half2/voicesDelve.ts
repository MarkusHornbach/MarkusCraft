// The two voices at the Delve and the court (B1), in the gallery and the ore hall (B2), and what Merrin's cellar stone says once iron can be had. Texts only.
import type { StorySign } from '../../signs';
import type { HelpText } from '../../../text/text';
import { always } from '../voices';

const SLATE: HelpText = { en: 'A slate', de: 'Eine Tafel' };
const STONE: HelpText = { en: 'A cut stone', de: 'Worte in Stein' };

/** By the ids of the first half where a sign says something else now. */
export const DELVE_SIGNS: readonly StorySign[] = [
  {
    id: 'delve-slate',
    at: 'delve.slate',
    title: SLATE,
    texts: always({
      en: 'The Delve. My small ones are in it. No. Not mine. I said that already. Take fire.',
      de: 'Der Tiefschacht. Meine Kleinen sind darin. Nein. Nicht meine. Das habe ich schon einmal gesagt. Nimm Feuer mit.',
    }),
  },
  {
    id: 'court-slate',
    at: 'court.slate',
    title: SLATE,
    texts: always({
      en: 'My gate. Six feet stand on its stones, and they are not yours. I cannot lift the grille while one of them lives. You have the key; I feel it near.',
      de: 'Mein Tor. Sechs Füße stehen auf seinen Steinen, und deine sind nicht dabei. Solange noch einer von denen lebt, kann ich das Gitter nicht heben. Du hast den Schlüssel. Ich spüre ihn, er ist nah.',
    }),
  },
  {
    id: 'cellar-first',
    at: 'stones.cellar-first',
    title: STONE,
    texts: always({
      en: "You have eyes, so you are not it. Here is the key. I ask you not to use it. If you must: the Hall below is dark and they are quick. Stone needs two cuts, iron one. Iron lies under the wheel tower. A sword's grip is heartwood: the stumps carry it.",
      de: 'Du hast Augen. Dann bist du nicht das, was schreibt. Hier ist der Schlüssel. Ich bitte dich, benutz ihn nicht. Und wenn es sein muss: Die Halle da unten ist dunkel, und die darin sind schnell. Stein braucht zwei Hiebe, Eisen einen. Eisen liegt unter dem Turm mit dem Rad. Der Griff vom Schwert ist Herzholz, das tragen die Knurrstümpfe.',
    }),
  },
  {
    id: 'delve-stone',
    at: 'delve-bowl.words',
    title: STONE,
    texts: always({
      en: 'All bowls are one fire. It carries you from one to the next, if you ask. I asked once. Since then I walk. M.',
      de: 'Alle Schalen sind ein Feuer. Es trägt dich von einer zur nächsten, wenn du es darum bittest. Ich habe es einmal getan. Seitdem gehe ich zu Fuß. M.',
    }),
  },
  {
    id: 'gallery-stone',
    at: 'shaft.words',
    title: STONE,
    texts: always({
      en: 'Fire stands only in the cups from here. Fire in the hand shows them to you and does not stop them. Three cups. I lit them once. M.',
      de: 'Ab hier hält sich Feuer nur in den Lampenschalen. In der Hand zeigt es sie dir, aber aufhalten wird es sie nicht. Es sind drei Schalen. Einmal habe ich sie angezündet. M.',
    }),
  },
  {
    id: 'ore-hall-stone',
    at: 'ore-hall.words',
    title: STONE,
    texts: always({
      en: 'I tried to drive it out of the Delve with lamps. Forty lamps. It waited in the Tor. It has time. I have not.',
      de: 'Mit Lampen wollte ich es aus dem Tiefschacht treiben. Vierzig Lampen. Es hat so lange unter Karn Tor gewartet. Es hat Zeit. Ich habe keine.',
    }),
  },
];
