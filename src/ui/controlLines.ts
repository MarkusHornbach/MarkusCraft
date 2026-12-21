// The pause screen's controls lists as plain tables, so the specs count their rows from them.
import type { GlyphName } from './padGlyphs';

/**
 * Key, what it does, and optionally what it does in a Gathering world, where nobody
 * flies: another text, or null if the line is left out.
 */
export type ControlLine = readonly [string, string, (string | null)?];

export const CONTROLS: readonly ControlLine[] = [
  ['Mouse', 'Look around'],
  ['W A S D', 'Move'],
  ['Space', 'Jump / swim up / fly up', 'Jump / swim up'],
  ['Shift', 'Sprint'],
  ['F', 'Toggle fly mode', null],
  ['C', 'Fly down', null],
  ['Left click', 'Break block'],
  ['Right click', 'Place block'],
  ['1–9, wheel', 'Select block'],
  ['E', 'Inventory'],
  ['M', 'Map'],
  ['Z', 'Radar zoom'],
  ['F3', 'Debug overlay'],
  ['Esc', 'Pause'],
];

export const TOUCH_CONTROLS: readonly ControlLine[] = [
  ['Left thumb', 'Move with the stick (push far to sprint)'],
  ['Drag right side', 'Look around'],
  ['Break / Place', 'Break or place a block at the crosshair'],
  ['Up', 'Jump / swim up / fly up', 'Jump / swim up'],
  ['Down', 'Fly down', null],
  ['Fly', 'Toggle fly mode', null],
  ['Block bar', 'Tap a block to select it'],
  ['Bag', 'Open the inventory'],
  ['Radar', 'Tap it to open the map'],
  ['Menu', 'Pause and open this menu'],
];

/** The controller's lines: glyphs, what they do, and the text in Gathering (as above). */
export type PadControlLine = readonly [readonly GlyphName[], string, (string | null)?];

export const PAD_CONTROLS: readonly PadControlLine[] = [
  [['LS'], 'Move'],
  [['LS-click'], 'Sprint (until the stick is let go)'],
  [['RS'], 'Look around'],
  [['A'], 'Jump / swim up / fly up', 'Jump / swim up'],
  [['B'], 'Fly down', null],
  [['X'], 'Toggle fly mode', null],
  [['RT'], 'Break block'],
  [['LT'], 'Place block'],
  [['LB', 'RB'], 'Select block (also the D-pad)'],
  [['Y'], 'Inventory'],
  [['select'], 'Map'],
  [['dpad-up'], 'Radar zoom'],
  [['start'], 'Pause'],
];
