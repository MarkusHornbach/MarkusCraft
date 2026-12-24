// Words that several screens share. Pure.
import type { HelpFn, HelpText, UiText } from './text';

export const BACK: UiText = { en: 'Back', de: 'Zurück' };
export const CLOSE: UiText = { en: 'Close', de: 'Schließen' };
export const KEEP: UiText = { en: 'Keep', de: 'Behalten' };
export const NAME: UiText = { en: 'Name', de: 'Name' };
export const YOUR_NAME: UiText = { en: 'Your name', de: 'Dein Name' };
export const SETTINGS: UiText = { en: 'Settings', de: 'Einstellungen' };
export const INVENTORY: UiText = { en: 'Inventory', de: 'Inventar' };
export const INVENTORY_FULL: HelpText = { en: 'Inventory full', de: 'Inventar voll' };
export const CRAFT: UiText = { en: 'Craft', de: 'Herstellen' };
export const MAP: UiText = { en: 'Map', de: 'Karte' };
export const TASKS: UiText = { en: 'Tasks', de: 'Aufgaben' };
export const DEBUG_OVERLAY: UiText = { en: 'Debug overlay', de: 'Debug-Anzeige' };
export const NO_MULTIPLAYER: UiText = {
  en: 'Multiplayer is not available in this build.',
  de: 'Mehrspieler gibt es in dieser Version nicht.',
};
/** The game modes; the id `gathering` is shown as "Adventure" (Phase 8). */
export const MODE_LABELS: Readonly<Record<'creative' | 'gathering', UiText>> = {
  creative: { en: 'Creative', de: 'Kreativ' },
  gathering: { en: 'Adventure', de: 'Abenteuer' },
};
export const RING_BORDERS: UiText = { en: 'Ring borders', de: 'Ringgrenzen' };
export const LEVEL: HelpFn<[level: number]> = {
  en: (level) => `Level ${level}`,
  de: (level) => `Stufe ${level}`,
};
/** Story 3 H5: what a story keeps for its later part. */
export const UNLOCK_LATER: HelpText = {
  en: 'In the second half of the story',
  de: 'In der zweiten Hälfte der Geschichte',
};
/** What unlocks something: a task by its label. */
export const UNLOCK_TASK: HelpFn<[task: string]> = {
  en: (task) => `Task: ${task}`,
  de: (task) => `Aufgabe: ${task}`,
};
