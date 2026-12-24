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
          de: 'Nachts gibt der alte Schacht kein Licht. Schlaf erst und geh am Tag.',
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
          de: 'Im Licht können sie nicht beißen. Geh von Licht zu Licht.',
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
          de: 'Werkzeug ist keine Waffe. Mach dir an der Werkbank ein Schwert oder einen Speer.',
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
          de: 'Du hast eine Waffe dabei. Nimm sie vor dem Kampf in die Hand.',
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
          de: 'Gehst du weg, stehen alle wieder auf. Besiege sie in einem Zug.',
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
          de: 'Wenn sie sich aufbäumen, geh zurück. Dann schlag zu.',
        },
      },
      {
        id: 'eat',
        text: {
          en: 'Take cooked meat into a fight. Eat before it is too late.',
          de: 'Nimm gebratenes Fleisch in den Kampf mit. Iss, bevor es zu spät ist.',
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
          de: 'Das war zu tief. Vier Blöcke sind sicher, mehr tun weh.',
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
          de: 'Dir ging die Luft aus. Tauch früher auf.',
        },
      },
    ],
  },
];
