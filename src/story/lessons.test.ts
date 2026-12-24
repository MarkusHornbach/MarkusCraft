// Story 3 H6, AC6.1: the whole table of "After a death", each line twice, then silence.
import { describe, expect, it } from 'vitest';
import { SpeciesId } from '../creatures/species';
import { createPlayerRecord, type ItemStack } from '../actions/playerRecord';
import { Item } from '../items/items';
import { deathRecord, lessonDue, type DeathRecord, type LessonId } from './lessons';
import { STORY3_LESSONS } from './story3/lessons';
import { isTellCode, tellOf, tellsOfDeath } from './tells';
import { STORY3_RULES } from './story3/rules';

const death = (over: Partial<DeathRecord>): DeathRecord => ({
  killer: 'snarlstump',
  weapon: 'held',
  closedFallen: false,
  night: false,
  area: null,
  ...over,
});

/** The lines said at deaths like `d`, one after another, until the game is silent. */
function walk(d: DeathRecord): LessonId[] {
  const flags = new Set<string>();
  const out: LessonId[] = [];
  for (let i = 0; i < 20; i++) {
    const due = lessonDue(STORY3_LESSONS, d, flags);
    if (!due) return out;
    flags.add(due.flag);
    out.push(due.id);
  }
  throw new Error('never silent');
}

describe('lessons after a death (AC6.1)', () => {
  it.each<[string, Partial<DeathRecord>, LessonId[]]>([
    ['a Murkling', { killer: 'murkling' }, ['murkling', 'murkling']],
    [
      'a Murkling in the Undercroft at night',
      { killer: 'murkling', night: true, area: 'undercroft' },
      ['undercroft-night', 'undercroft-night'],
    ],
    [
      'a Murkling in the Undercroft by day',
      { killer: 'murkling', area: 'undercroft' },
      ['murkling', 'murkling'],
    ],
    ['a Snarlstump, no weapon', { weapon: 'none' }, ['no-weapon', 'no-weapon']],
    ['a Snarlstump, weapon not held', { weapon: 'carried' }, ['weapon-away', 'weapon-away']],
    ['a Snarlstump, weapon in hand', {}, ['rear-up', 'eat', 'rear-up', 'eat']],
    ['a Snarlstump on closed ground', { closedFallen: true }, ['ground', 'ground']],
    ['a fall', { killer: 'fall' }, ['fall', 'fall']],
    ['water', { killer: 'water' }, ['water', 'water']],
  ])('%s', (_name, over, lines) => {
    expect(walk(death(over))).toEqual(lines);
  });

  it('says nothing for the void or a creature without a row', () => {
    expect(lessonDue(STORY3_LESSONS, death({ killer: null }), new Set())).toBeNull();
  });

  it('every line has its code and words, and at most one lesson follows the waking', () => {
    for (const row of STORY3_LESSONS) {
      for (const line of row.lines) {
        const code = `lesson.${line.id}`;
        expect(isTellCode(code)).toBe(true);
        if (isTellCode(code)) expect(tellOf(code).text(STORY3_RULES)).toBe(line.text);
      }
    }
    expect(tellsOfDeath(STORY3_RULES, true, true, true)).toEqual(['food-lost-first', 'woke.fire']);
    expect(tellsOfDeath(STORY3_RULES, true, false)).toEqual(['woke.food']);
  });

  it('remembers weapon, night, area, closed ground and what killed', () => {
    const base = createPlayerRecord('gathering');
    const slots: (ItemStack | null)[] = [...base.slots];
    slots[2] = { item: Item.STONE_SWORD, count: 1 };
    const record = { ...base, slots };
    const by = { species: SpeciesId.SNARLSTUMP, area: null, closedFallen: true };
    expect(deathRecord(record, 'creature', by, true)).toEqual({
      killer: 'snarlstump',
      weapon: 'carried',
      closedFallen: true,
      night: true,
      area: null,
    });
    expect(deathRecord({ ...record, selectedSlot: 2 }, 'fall', undefined, false).weapon).toBe(
      'held',
    );
    expect(deathRecord({ ...record, slots: base.slots }, 'drown', undefined, false)).toMatchObject({
      killer: 'water',
      weapon: 'none',
    });
  });
});
