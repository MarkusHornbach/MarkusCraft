// The tasks of the Old Works (Trial 1): the trial's book and the full story's have them, each with its own ids.
import type { Task } from '../../progress/tables';
import { CLEFT_CROSSED, YARD_OPEN } from './works';

type TaskWords = Omit<Task, 'id' | 'chapter'>;

export const YARD_DOOR_TASK: TaskWords = {
  label: { en: 'Open the yard door', de: 'Die Tür im Zählhof öffnen' },
  type: 'flag',
  target: 0,
  count: 1,
  xp: 50,
  flag: YARD_OPEN,
  about: {
    en: 'The door of the Count Yard is shut. The Writer has forgotten the morning count.',
    de: 'Die Tür im Zählhof ist zu, und der Schreiber hat vergessen, wie die Morgenzählung ging.',
  },
  hints: [
    {
      en: 'A stone at the well speaks of a place everybody walked over.',
      de: 'Am Brunnen steht ein Stein. Er erzählt von einer Stelle, über die jeder gelaufen ist.',
    },
    {
      en: "Look at the floor under the Waygate. Its iron post stands at the same corner as the yard's.",
      de: 'Sieh dir den Boden unter dem Wegtor an. Der Eisenpfosten dort steht an derselben Ecke wie der im Hof.',
    },
    {
      en: "Press each plate whose lamp glows in the gate's floor, and no other. Beat both stumps first. A block on a plate is enough.",
      de: 'Besiege zuerst beide Knurrstümpfe. Im Boden unter dem Wegtor leuchten einige Lampen: Drück im Hof die Platten an denselben Stellen und keine anderen. Ein Block auf der Platte genügt.',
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
    de: 'Die Brücke ist kaputt. Die Hüter sind damals unten herum gegangen.',
  },
  hints: [
    {
      en: 'Light the two lamp cups on the walk, then take the stair.',
      de: 'Zünde im Lampengang die beiden Lampenschalen an und nimm dann die Treppe.',
    },
    {
      en: 'Below, put a torch in each cup you reach. Run from light to light.',
      de: 'Stell unten in jede Schale, die du erreichst, eine Fackel. Lauf von Licht zu Licht.',
    },
    {
      en: 'By day the old shaft gives a third light. At night, rest and wait.',
      de: 'Bei Tag kommt durch den alten Schacht ein drittes Licht. Ist es Nacht, dann ruh dich aus und warte.',
    },
  ],
};
