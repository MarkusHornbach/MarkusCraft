// Story 3 A2: which cups go out when one is lit, and what the story check wants of `oneFlame`.
import { describe, expect, it } from 'vitest';
import { Item } from '../items/items';
import { Block } from '../world/blocks';
import { layoutOf } from './baseLayout';
import { checkStory } from './check';
import { type StoryOneFlame, cupCells, cupsGoingOut } from './flames';
import type { Story } from './story';
import type { Cell3 } from './templates/template';
import { KIT_DUSK } from './testStories';
import { plainTextIssues } from './plainText';
import { germanProblems, storyTexts } from './texts';

const layout = layoutOf(KIT_DUSK);
const [flame] = KIT_DUSK.oneFlame ?? [];
const cells = cupCells(flame, layout);

describe('one flame for several cups (A2)', () => {
  const out = (cell: Cell3, block: number, ...burning: Cell3[]): readonly Cell3[] =>
    cupsGoingOut([flame], layout, cell, block, (x, y, z) =>
      burning.some((b) => b.join() === `${x},${y},${z}`) ? Block.TORCH : Block.AIR,
    );

  it('empties every other cup that burns, never the one just lit', () => {
    expect(cells).toHaveLength(3);
    expect(out(cells[1], Block.TORCH, cells[0])).toEqual([cells[0]]);
    expect(out(cells[1], Block.TORCH, ...cells)).toEqual([cells[0], cells[2]]);
    expect(out(cells[1], Block.TORCH, cells[1])).toEqual([]);
  });

  it('is about its own block and its own cells', () => {
    expect(out(cells[1], Block.DIRT, cells[0])).toEqual([]);
    const [x, y, z] = cells[1];
    expect(out([x + 1, y, z], Block.TORCH, cells[0])).toEqual([]);
  });
});

describe('checkStory: oneFlame (A2)', () => {
  const errors = (patch: Partial<StoryOneFlame>, story: Partial<Story> = {}): string =>
    checkStory({ ...KIT_DUSK, oneFlame: [{ ...flame, ...patch }], ...story }).errors.join('\n');

  it('takes the test story as it is, in both languages', () => {
    expect(checkStory(KIT_DUSK)).toEqual({ ok: true, errors: [], warnings: [] });
    expect(germanProblems(KIT_DUSK)).toEqual([]);
    expect(storyTexts(KIT_DUSK).flatMap(({ text }) => plainTextIssues(text.de, 'de'))).toEqual([]);
  });

  it('wants two cups or more, each a marker of one open cell for the block', () => {
    expect(errors({ cups: ['dusk.cup-1'] })).toContain('needs two cups or more');
    expect(errors({ cups: ['dusk.cup-1', 'dusk.no'] })).toContain('"dusk.no" is no marker of one');
    expect(errors({ cups: ['dusk.cup-1', 'dusk.door'] })).toContain('is no marker of one cell');
    expect(errors({ cups: ['dusk.cup-1', 'dusk.start'] })).toContain('is no open cell');
    expect(errors({ block: Block.DIRT })).toContain('is no open cell for its block');
  });

  it('wants no cup twice, nor one that another part of the story fills', () => {
    const cups = ['dusk.cup-1', 'dusk.cup-1'];
    expect(errors({ cups })).toContain('the cell of "dusk.cup-1" is taken');
    expect(errors({}, { oneFlame: [flame, flame] })).toContain('one flame 1: the cell of');
    const appearing = [
      { id: 'x', at: 'dusk.cup-1', block: Block.STONE, when: { flag: 'last.lit' } },
    ];
    expect(errors({}, { appearing })).toContain('the cell of "dusk.cup-1" is taken');
  });

  it('wants a block that may be used up', () => {
    expect(errors({ block: Block.WATER })).toContain('cannot burn block');
    expect(errors({ block: Block.CHEST })).toContain('cannot burn block');
    const keepsakes = [
      { item: Block.TORCH, chest: 'supply' },
      { item: Item.TOR_KEY, chest: 'supply' },
    ];
    expect(errors({}, { keepsakes })).toContain('its block is a keepsake');
  });

  it('wants at most one that burns in a new world', () => {
    const placements = (KIT_DUSK.placements ?? []).map((p) => {
      const layers = p.template.layers.map((layer, y) =>
        y !== 1
          ? layer
          : layer.map((row, z) => (z === 4 ? row.replace(/^(.{8}).(.{8})./, '$1T$2T') : row)),
      );
      return { ...p, template: { ...p.template, layers } };
    });
    expect(errors({}, { placements })).toContain('more than one burns in a new world');
  });
});
