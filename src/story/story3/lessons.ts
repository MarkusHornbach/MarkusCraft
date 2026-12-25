// Story 3's lessons after a death (storybook section 1): each a rule of the world, never a riddle's answer.
import type { LessonRow } from '../lessons';

/** The rows are tried in order: the special deaths stand before the plain ones. */
export const STORY3_LESSONS: readonly LessonRow[] = [
  {
    killer: 'murkling',
    night: true,
    area: 'undercroft',
    lines: [
      {
        id: 'undercroft-night',
        text: {
          en: 'By night the old shaft gives no light. Sleep first, cross by day.',
          de: 'Nachts fällt durch den alten Schacht kein Licht. Schlaf erst und geh bei Tag hinüber.',
        },
      },
    ],
  },
  {
    killer: 'murkling',
    lines: [
      {
        id: 'murkling',
        text: {
          en: 'They cannot bite in the light. Go from light to light.',
          de: 'Im Licht können sie dir nichts tun. Geh von Licht zu Licht.',
        },
      },
    ],
  },
  {
    killer: 'snarlstump',
    weapon: 'none',
    lines: [
      {
        id: 'no-weapon',
        text: {
          en: 'A tool is no weapon. Make a sword or a spear at the workbench.',
          de: 'Mit Werkzeug gewinnst du keinen Kampf. Bau dir an der Werkbank ein Schwert oder einen Speer.',
        },
      },
    ],
  },
  {
    killer: 'snarlstump',
    weapon: 'carried',
    lines: [
      {
        id: 'weapon-away',
        text: {
          en: 'You carry a weapon. Take it into your hand before you fight.',
          de: 'Du hast eine Waffe dabei. Nimm sie in die Hand, bevor du kämpfst.',
        },
      },
    ],
  },
  {
    killer: 'snarlstump',
    closedFallen: true,
    lines: [
      {
        id: 'ground',
        text: {
          en: 'If you leave, they all stand again. Beat them in one go.',
          de: 'Gehst du weg, stehen alle wieder auf. Besiege sie in einem Anlauf.',
        },
      },
    ],
  },
  {
    killer: 'snarlstump',
    lines: [
      {
        id: 'rear-up',
        text: {
          en: 'When they rear up, step back. Then strike.',
          de: 'Wenn sie sich aufbäumen, weich zurück. Dann schlag zu.',
        },
      },
      {
        id: 'eat',
        text: {
          en: 'Take cooked meat into a fight. Eat before it is too late.',
          de: 'Nimm gebratenes Fleisch mit in den Kampf und iss, bevor es zu spät ist.',
        },
      },
    ],
  },
  {
    killer: 'fall',
    lines: [
      {
        id: 'fall',
        text: {
          en: 'That was too deep. Four blocks down are safe, more will hurt.',
          de: 'Das war zu tief. Bis vier Blöcke geht es gut, danach tut es weh.',
        },
      },
    ],
  },
  {
    killer: 'water',
    lines: [
      {
        id: 'water',
        text: {
          en: 'You ran out of air. Come up sooner.',
          de: 'Dir ist die Luft ausgegangen. Tauch früher auf.',
        },
      },
    ],
  },
];
