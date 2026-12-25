// Play section 9 of Story 3 (H11), "Small feet": when the home is haunted, its Murklings, the words of the night and the morning.
import { HOME_FIRST_MURKLINGS, HOME_MURKLINGS, STORY3_DUSK, STORY3_NIGHT } from '../../game/config';
import type { Condition } from '../conditions';
import type { StoryDark } from '../dark';
import { MIDNIGHT_DONE_FLAG } from '../flags';
import type { SignVariant } from '../signs';
import type { Trigger } from '../triggers';
import { KEY_FOUND } from './eightStones';
import { lines } from './voices';

/** Murklings come home by night, for good. */
export const HOME_HAUNTED = 'home.haunted';
/** Home stage 3: a night slept at home till morning after that; the first half is done. */
export const HOME_SLEPT = 'home.slept';

/** From the first dusk with the key found: about a minute before the first of them is awake, less for a key found at dusk. */
export const NIGHT_TRIGGERS: readonly Trigger[] = [
  {
    id: 'home-haunted',
    when: { all: [{ flag: KEY_FOUND }, { time: [STORY3_DUSK, STORY3_NIGHT] }] },
    set: [HOME_HAUNTED],
    once: true,
    say: {
      en: 'It gets dark. Something small is moving near your home.',
      de: 'Es wird dunkel. Bei deinem Haus bewegt sich etwas Kleines.',
    },
  },
];

const HOME_AREA = { area: 'home-night', night: true, onFoot: true } as const;

/** The first sleep at home is over, till midnight or (without a midnight) till morning. */
const SLEPT_ONCE: Condition = { any: [{ flag: MIDNIGHT_DONE_FLAG }, { flag: HOME_SLEPT }] };

/** The first evenings are gentle: the two never hold at once. */
export const HOME_DARK: readonly StoryDark[] = [
  {
    ...HOME_AREA,
    id: 'home-first',
    count: HOME_FIRST_MURKLINGS,
    when: { all: [{ flag: HOME_HAUNTED }, { not: SLEPT_ONCE }] },
  },
  {
    ...HOME_AREA,
    id: 'home-night',
    count: HOME_MURKLINGS,
    when: { all: [{ flag: HOME_HAUNTED }, SLEPT_ONCE] },
  },
];

/** The newest words of play section 9, the later event first. */
export const NIGHT_EVENTS: readonly SignVariant[] = [
  {
    if: { flag: HOME_SLEPT },
    lines: lines({
      en: 'I counted small feet all night. None of them stayed in your light. Merrin lit her lamps like that, every evening, for years. Then she took my key and went away. Now you have it. You have a roof, too. So had she.',
      de: 'Die ganze Nacht habe ich kleine Füße gezählt. In deinem Licht ist keiner stehen geblieben. Auch Merrin hat jeden Abend ihre Lampen angezündet, jahrelang. Dann nahm sie meinen Schlüssel und ging fort. Jetzt hast du ihn. Und du hast ein Dach. Das hatte sie auch.',
    }),
  },
  {
    if: { flag: HOME_HAUNTED },
    lines: lines({
      en: 'Small feet run over your house stones tonight. They came through my back door. I cannot shut it, and I cannot call them. They stand where it is dark.',
      de: 'Heute Nacht laufen kleine Füße über die Steine deines Hauses. Sie sind durch meine Hintertür gekommen. Die Tür kann ich nicht schließen, und rufen kann ich die Kleinen auch nicht. Sie stehen dort, wo es dunkel ist.',
    }),
  },
];
