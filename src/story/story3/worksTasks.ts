// The tasks of the Old Works (Trial 1): the trial's book and the full story's have them, each with its own ids.
import type { Task } from '../../progress/tables';
import { CLEFT_CROSSED, YARD_OPEN } from './works';

type TaskWords = Omit<Task, 'id' | 'chapter'>;

export const YARD_DOOR_TASK: TaskWords = {
  label: { en: 'Open the yard door', de: 'Die Tür im Hof öffnen' },
  type: 'flag',
  target: 0,
  count: 1,
  xp: 50,
  flag: YARD_OPEN,
  about: {
    en: 'The door of the Count Yard is shut. The Writer has forgotten the morning count.',
    de: 'Die Tür im Count Yard ist zu. Der Writer hat die Morgenzählung vergessen.',
  },
  hints: [
    {
      en: 'A stone at the well speaks of a place everybody walked over.',
      de: 'Ein Stein am Brunnen erzählt von einer Stelle, über die jeder ging.',
    },
    {
      en: "Look at the floor under the Waygate. Its iron post stands at the same corner as the yard's.",
      de: 'Sieh dir den Boden unter dem Waygate an. Dort steht an einer Ecke ein Eisenpfosten, wie im Hof. Beide Pfosten zeigen dieselbe Ecke des Musters.',
    },
    {
      en: "Press each plate whose lamp glows in the gate's floor, and no other. Beat both stumps first. A block on a plate is enough.",
      de: 'Besiege zuerst beide Snarlstumps. Drücke dann jede Platte, deren Lampe im Boden unter dem Waygate leuchtet. Drücke keine andere. Ein Block auf einer Platte genügt.',
    },
  ],
};

export const CLEFT_TASK: TaskWords = {
  label: { en: 'Cross the cleft', de: 'Die Kluft überqueren' },
  type: 'flag',
  target: 0,
  count: 1,
  xp: 40,
  flag: CLEFT_CROSSED,
  about: {
    en: 'The bridge is broken. The keepers went under the cleft.',
    de: 'Die Brücke ist zerbrochen. Die Hüter gingen unten durch die Kluft.',
  },
  hints: [
    {
      en: 'Light the two lamp cups on the walk, then take the stair.',
      de: 'Zünde die beiden Lampenschalen auf dem Weg an. Nimm dann die Treppe.',
    },
    {
      en: 'Below, put a torch in each cup you reach. Run from light to light.',
      de: 'Stell unten eine Fackel in jede Schale, die du erreichst. Lauf von Licht zu Licht.',
    },
    {
      en: 'By day the old shaft gives a third light. At night, rest and wait.',
      de: 'Am Tag gibt der alte Schacht ein drittes Licht. In der Nacht raste und warte.',
    },
  ],
};
