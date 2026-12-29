// What is said in the Bar Room (B5b, play section 14): the stone Merrin pushed out, the slate and the stone at the two levers. Texts only.
import type { StorySign } from '../../signs';
import { always } from '../voices';
import { END_EVENTS } from './voicesEnd';

export const BAR_SIGNS: readonly StorySign[] = [
  {
    id: 'bar-stone',
    at: 'bar-room.words',
    title: { en: 'A flat stone', de: 'Ein flacher Stein' },
    texts: always({
      en: 'Day three in here. It talks to me. It is not cruel. It is hungry for places without light, as a child is hungry. I am no longer sure I was right. I am tired. M.',
      de: 'Der dritte Tag hier drin. Es redet mit mir. Grausam ist es nicht. Es hungert nach Orten ohne Licht, wie ein Kind, das Hunger hat. Ich bin mir nicht mehr sicher, ob ich recht hatte. Ich bin müde. M.',
    }),
  },
  {
    id: 'bar-slate-right',
    at: 'bar-room.right-words',
    title: { en: 'A slate', de: 'Eine Tafel' },
    // After the choice its own words are the last ones: whoever read on found what was no longer so (B8).
    texts: [
      ...END_EVENTS,
      ...always({
        en: 'The right lever lifts the bars. She is in here with me. She does not answer any more; I do not know why. I kept her, as I keep all that is in the dark. Lift the bars and I carry her up into the sun. Then I go. I never lied to you.',
        de: 'Der rechte Hebel hebt die Riegel. Sie ist hier drin bei mir. Sie antwortet nicht mehr, und ich weiß nicht, warum. Ich habe sie behalten, wie ich alles behalte, was im Dunkeln ist. Heb die Riegel, dann trage ich sie hinauf in die Sonne. Danach gehe ich. Belogen habe ich dich nie.',
      }),
    ],
  },
  {
    id: 'bar-stone-left',
    at: 'bar-room.left-words',
    title: { en: 'A cut stone', de: 'Worte in Stein' },
    texts: always({
      en: 'The left lever drops the roof of the chamber: its side of the bars, not yours. Then nothing comes out, ever. Pull it. I know this as I go in. Do not look for me. M.',
      de: 'Der linke Hebel lässt die Decke der Kammer einstürzen: drinnen bei ihm, hinter den Riegeln, nicht bei dir. Dann kommt nichts mehr heraus, nie mehr. Zieh ihn. Das weiß ich schon jetzt, bevor ich hineingehe. Such mich nicht. M.',
    }),
  },
];
