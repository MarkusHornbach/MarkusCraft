// Language 1b: German sentences that are put together: numbers, names, plurals, directions.
import { describe, expect, it } from 'vitest';
import { BLOCKS } from '../world/blocks';
import { ITEMS, Item, itemLabel } from '../items/items';
import { itemLine } from '../items/itemFacts';
import { CHAPTERS, TASKS } from '../progress/tables';
import { hintButtonText } from '../progress/guide';
import { directionText } from '../progress/guideMap';
import { lockedText, noticeTexts } from '../progress/view';
import { hintText } from '../radar/map';
import { MAP_LAYERS } from '../radar/layers/catalogue';
import { inGerman } from '../testing/language';
import type { Text } from './text';

describe('German texts', () => {
  it('names an item with its facts, with a decimal comma', () => {
    inGerman(() => {
      expect(itemLine(Item.STONE_PICKAXE)).toMatch(/^Steinspitzhacke · 4× schneller · Baut .* ab/);
      expect(itemLine(Item.ANTLER_SPEAR)).toMatch(
        /^Geweihspeer · Schaden \d+ · Reichweite [\d,]+$/,
      );
      expect(itemLabel(9999)).toBe('Unbekannter Gegenstand');
    });
  });

  it('says what happened in the task book', () => {
    inGerman(() => {
      expect(noticeTexts([{ kind: 'taskDone', task: 1, actor: 'ben', by: 'Anna' }], 'me')).toEqual([
        expect.stringMatching(/^Aufgabe erledigt: 32 Stämme abbauen \(Anna\) · \+10 EP$/),
      ]);
      expect(lockedText(5)).toBe('Gesperrt: Stufe 2');
      expect(hintButtonText(0)).toBe('Hinweis (1 von 3)');
    });
  });

  it('says where something is', () => {
    inGerman(() => {
      expect(hintText({ exact: -2 })).toBe('2 tiefer');
      expect(hintText({ exact: 0 })).toBe('gleiche Höhe');
      expect(directionText({ x: 0, z: 0 }, { x: 100, z: 0 })).toBe('O 100');
    });
  });

  it('has two languages in every table, and no half-filled text', () => {
    const texts: (Text | string)[] = [
      ...BLOCKS.map((block) => block.label),
      ...ITEMS.map((item) => item.label),
      ...MAP_LAYERS.map((layer) => layer.label),
      ...CHAPTERS.map((chapter) => chapter.title),
      ...TASKS.map((task) => task.label),
    ];
    for (const text of texts) {
      if (typeof text === 'string') throw new Error(`"${text}" has one language`);
      expect(text.en).not.toBe('');
      expect(text.de).not.toBe('');
    }
  });
});
