// The pause screen's controls lists as plain tables, so the specs count their rows from them.
import type { GlyphName } from './padGlyphs';
import { INVENTORY, MAP, DEBUG_OVERLAY } from '../text/common';
import type { UiText } from '../text/text';

/**
 * Key, what it does, and optionally what it does in a Gathering world, where nobody
 * flies: another text, or null if the line is left out.
 */
export type ControlLine = readonly [UiText, UiText, (UiText | null)?];

export const CONTROLS: readonly ControlLine[] = [
  [
    { en: 'Mouse', de: 'Maus' },
    { en: 'Look around', de: 'Umsehen' },
  ],
  [
    { en: 'W A S D', de: 'W A S D' },
    { en: 'Move', de: 'Gehen' },
  ],
  [
    { en: 'Space', de: 'Leertaste' },
    { en: 'Jump / swim up / fly up', de: 'Springen / auftauchen / steigen' },
    { en: 'Jump / swim up', de: 'Springen / auftauchen' },
  ],
  [
    { en: 'Shift', de: 'Umschalt' },
    { en: 'Sprint', de: 'Sprinten' },
  ],
  [{ en: 'F', de: 'F' }, { en: 'Toggle fly mode', de: 'Fliegen an / aus' }, null],
  [{ en: 'C', de: 'C' }, { en: 'Fly down', de: 'Sinken' }, null],
  [
    { en: 'Left click', de: 'Linksklick' },
    { en: 'Break block', de: 'Block abbauen' },
  ],
  [
    { en: 'Right click', de: 'Rechtsklick' },
    { en: 'Place block', de: 'Block setzen' },
  ],
  [
    { en: '1–9, wheel', de: '1–9, Mausrad' },
    { en: 'Select block', de: 'Block wählen' },
  ],
  [{ en: 'E', de: 'E' }, INVENTORY],
  [{ en: 'M', de: 'M' }, MAP],
  [
    { en: 'Z', de: 'Z' },
    { en: 'Radar zoom', de: 'Radarzoom' },
  ],
  [{ en: 'F3', de: 'F3' }, DEBUG_OVERLAY],
  [
    { en: 'Esc', de: 'Esc' },
    { en: 'Pause', de: 'Pause' },
  ],
];

export const TOUCH_CONTROLS: readonly ControlLine[] = [
  [
    { en: 'Left thumb', de: 'Linker Daumen' },
    {
      en: 'Move with the stick (push far to sprint)',
      de: 'Mit dem Stick gehen (weit drücken: sprinten)',
    },
  ],
  [
    { en: 'Drag right side', de: 'Rechts wischen' },
    { en: 'Look around', de: 'Umsehen' },
  ],
  [
    { en: 'Break / Place', de: 'Abbauen / Setzen' },
    {
      en: 'Break or place a block at the crosshair',
      de: 'Block am Fadenkreuz abbauen oder setzen',
    },
  ],
  [
    { en: 'Up', de: 'Hoch' },
    { en: 'Jump / swim up / fly up', de: 'Springen / auftauchen / steigen' },
    { en: 'Jump / swim up', de: 'Springen / auftauchen' },
  ],
  [{ en: 'Down', de: 'Runter' }, { en: 'Fly down', de: 'Sinken' }, null],
  [{ en: 'Fly', de: 'Fliegen' }, { en: 'Toggle fly mode', de: 'Fliegen an / aus' }, null],
  [
    { en: 'Block bar', de: 'Blockleiste' },
    { en: 'Tap a block to select it', de: 'Block antippen, um ihn zu wählen' },
  ],
  [
    { en: 'Bag', de: 'Tasche' },
    { en: 'Open the inventory', de: 'Inventar öffnen' },
  ],
  [
    { en: 'Radar', de: 'Radar' },
    { en: 'Tap it to open the map', de: 'Antippen öffnet die Karte' },
  ],
  [
    { en: 'Menu', de: 'Menü' },
    { en: 'Pause and open this menu', de: 'Pause und dieses Menü' },
  ],
];

/** The controller's lines: glyphs, what they do, and the text in Gathering (as above). */
export type PadControlLine = readonly [readonly GlyphName[], UiText, (UiText | null)?];

export const PAD_CONTROLS: readonly PadControlLine[] = [
  [['LS'], { en: 'Move', de: 'Gehen' }],
  [
    ['LS-click'],
    { en: 'Sprint (until the stick is let go)', de: 'Sprinten (bis der Stick losgelassen wird)' },
  ],
  [['RS'], { en: 'Look around', de: 'Umsehen' }],
  [
    ['A'],
    { en: 'Jump / swim up / fly up', de: 'Springen / auftauchen / steigen' },
    { en: 'Jump / swim up', de: 'Springen / auftauchen' },
  ],
  [['B'], { en: 'Fly down', de: 'Sinken' }, null],
  [['X'], { en: 'Toggle fly mode', de: 'Fliegen an / aus' }, null],
  [['RT'], { en: 'Break block', de: 'Block abbauen' }],
  [['LT'], { en: 'Place block', de: 'Block setzen' }],
  [
    ['LB', 'RB'],
    { en: 'Select block (also the D-pad)', de: 'Block wählen (auch das Steuerkreuz)' },
  ],
  [['Y'], INVENTORY],
  [['select'], MAP],
  [['dpad-up'], { en: 'Radar zoom', de: 'Radarzoom' }],
  [['start'], { en: 'Pause', de: 'Pause' }],
];
