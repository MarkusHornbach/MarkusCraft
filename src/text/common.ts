// Words that several screens share. Pure.
import type { Text, TextFn } from './text';

export const BACK: Text = { en: 'Back', de: 'Zurück' };
export const CLOSE: Text = { en: 'Close', de: 'Schließen' };
export const KEEP: Text = { en: 'Keep', de: 'Behalten' };
export const NAME: Text = { en: 'Name', de: 'Name' };
export const YOUR_NAME: Text = { en: 'Your name', de: 'Dein Name' };
export const SETTINGS: Text = { en: 'Settings', de: 'Einstellungen' };
export const INVENTORY: Text = { en: 'Inventory', de: 'Inventar' };
export const INVENTORY_FULL: Text = { en: 'Inventory full', de: 'Inventar voll' };
export const CRAFT: Text = { en: 'Craft', de: 'Herstellen' };
export const MAP: Text = { en: 'Map', de: 'Karte' };
export const TASKS: Text = { en: 'Tasks', de: 'Aufgaben' };
export const DEBUG_OVERLAY: Text = { en: 'Debug overlay', de: 'Debug-Anzeige' };
export const NO_MULTIPLAYER: Text = {
  en: 'Multiplayer is not available in this build.',
  de: 'Mehrspieler gibt es in dieser Version nicht.',
};
/** The game modes; the id `gathering` is shown as "Adventure" (Phase 8). */
export const MODE_LABELS: Readonly<Record<'creative' | 'gathering', Text>> = {
  creative: { en: 'Creative', de: 'Kreativ' },
  gathering: { en: 'Adventure', de: 'Abenteuer' },
};
export const RING_BORDERS: Text = { en: 'Ring borders', de: 'Ringgrenzen' };
export const LEVEL: TextFn<[level: number]> = {
  en: (level) => `Level ${level}`,
  de: (level) => `Stufe ${level}`,
};
/** What unlocks something: a task by its label. */
export const UNLOCK_TASK: TextFn<[task: string]> = {
  en: (task) => `Task: ${task}`,
  de: (task) => `Aufgabe: ${task}`,
};
