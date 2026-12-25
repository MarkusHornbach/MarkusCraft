// Trial 1a: the Count Yard's data: the check, the morning count over all 512 patterns, the layout.
import { describe, expect, it } from 'vitest';
import { type Camp, SPAWN_CAMP_ID, campPlanner } from '../../creatures/camps';
import { inBox } from '../areas';
import { layoutOf } from '../baseLayout';
import { checkStory } from '../check';
import { evalCondition } from '../conditions';
import { overlayBlockAt } from '../layout';
import { mapContext } from '../../testing/mapContext';
import { Block } from '../../world/blocks';
import {
  SAFE_LIGHT_DAY_END,
  STORY3_DEATH_HISTORY_MS,
  STORY3_DEATH_MIN_HEALTH,
  STORY3_DUSK,
  STORY3_FIRE_HEAL_MS,
  STORY3_FOOD_MAX,
  STORY3_HEALTH_PER_LEVEL,
  STORY3_REGEN_INTERVAL_MS,
  STORY3_SLEEP_PART,
  STORY3_STUCK_MS,
  STORY3_TOOL_DAMAGE,
} from '../../game/config';
import { Item } from '../../items/items';
import { STORY3_SLEEP } from './rules';
import { STORY3_SEED } from './site';
import { STORY3_LESSONS } from './lessons';
import { STORY3_RULES } from './rules';
import { STORY_3_TRIAL } from './trial';
import { CLEFT_CROSSED, COUNT_PLACES, MORNING_COUNT, MORNING_COUNT_PRESSED } from './works';

const layout = layoutOf(STORY_3_TRIAL);

function cell(marker: string): readonly [number, number, number] {
  const m = layout.markers.get(marker);
  if (!m) throw new Error(marker);
  return m.from;
}

/** A pattern turned by a quarter (rows far to near). */
function turned(rows: readonly string[]): string[] {
  return [0, 1, 2].map((r) => [2, 1, 0].map((c) => rows[c][r]).join(''));
}

describe('the Count Yard (Trial 1a)', () => {
  it('passes the story check without a warning', () => {
    expect(checkStory(STORY_3_TRIAL)).toEqual({ ok: true, errors: [], warnings: [] });
    expect(STORY_3_TRIAL.listed).toBe(false);
    expect(STORY_3_TRIAL.rules).toEqual({
      regenIntervalMs: STORY3_REGEN_INTERVAL_MS,
      toolDamage: STORY3_TOOL_DAMAGE,
      stuckMs: STORY3_STUCK_MS,
      // Story 3 H1: in rooms everyone who struck gets the heartwood.
      shareDrops: true,
      // Story 3 H3: a night by the fire gives half.
      sleep: { part: STORY3_SLEEP_PART, says: STORY3_SLEEP.says },
      // Trial 1c: the body rules.
      healthPerLevel: STORY3_HEALTH_PER_LEVEL,
      fire: {
        fuel: Item.HEARTWOOD,
        healMs: STORY3_FIRE_HEAL_MS,
        hint: {
          en: 'Heartwood burns hot: one piece heals you here.',
          de: 'Herzholz brennt heiß: Leg hier ein Stück ins Feuer, und es heilt dich.',
        },
        firstPiece: STORY3_RULES.fire?.firstPiece,
        wake: STORY3_RULES.fire?.wake,
        near: STORY3_RULES.fire?.near,
      },
      death: {
        historyMs: STORY3_DEATH_HISTORY_MS,
        minHealth: STORY3_DEATH_MIN_HEALTH,
        says: {
          food: {
            en: 'The Writer pulled you back. Your food is gone.',
            de: 'Der Schreiber hat dich zurückgeholt. Dein Essen ist weg.',
          },
          foodFirst: {
            en: 'The Writer pulled you back. Carried food is lost; in a chest it is safe.',
            de: 'Der Schreiber hat dich zurückgeholt. Dein Essen ist weg. In einer Truhe wäre es sicher gewesen.',
          },
          plain: { en: 'The Writer pulled you back.', de: 'Der Schreiber hat dich zurückgeholt.' },
          atFire: { en: 'You wake at your fire.', de: 'Du wachst an deinem Feuer auf.' },
        },
      },
      foodMax: STORY3_FOOD_MAX,
      lessons: STORY3_LESSONS,
    });
    // Story 3 H2: two may play it.
    expect(STORY_3_TRIAL.rooms ?? true).toBe(true);
    expect(STORY_3_TRIAL.version).toBe(10);
  });

  it('Trial 1h: no natural animal camp has its centre in the Works, and the check knows the area', () => {
    const planner = campPlanner(STORY3_SEED, {
      version: 5,
      story: STORY_3_TRIAL.id,
      base: STORY_3_TRIAL.base,
    });
    const zone = layout.areas.find((a) => a.id === 'yard-zone');
    const [x, , z] = layout.start;
    const camps: Camp[] = [];
    planner.campsIn(x - 200, z - 200, x + 200, z + 200, camps);
    expect(camps.some((c) => c.id === SPAWN_CAMP_ID)).toBe(true);
    for (const c of camps)
      expect(
        zone?.boxes.some((b) => inBox(b, c.x, b.from[1], c.z)),
        `${c.x}, ${c.z}`,
      ).toBe(false);
    const wrong = checkStory({ ...STORY_3_TRIAL, campsKeepOut: ['nowhere'] });
    expect(wrong.errors).toEqual(['campsKeepOut: unknown area "nowhere"']);
  });

  it('Trial 1a AC1.3: of all 512 patterns exactly one holds, the one of the lamps', () => {
    const open: number[] = [];
    for (let bits = 0; bits < 512; bits++) {
      const down = new Set(
        COUNT_PLACES.filter(({ place }) => bits & (1 << (place - 1))).map(
          ({ place }) => `yard.plate-${place}`,
        ),
      );
      const ctx = { ...mapContext({}), plates: { pressed: (m: string) => down.has(m) } };
      if (evalCondition(MORNING_COUNT_PRESSED, ctx)) open.push(bits);
    }
    const lamps = COUNT_PLACES.filter((p) => p.stood);
    expect(lamps).toHaveLength(5);
    expect(open).toEqual([lamps.reduce((sum, p) => sum | (1 << (p.place - 1)), 0)]);
  });

  it('looks different turned or mirrored, so the iron posts matter', () => {
    const seen = new Set<string>();
    let rows: string[] = [...MORNING_COUNT];
    for (let i = 0; i < 4; i++) {
      seen.add(rows.join('/'));
      seen.add(rows.map((r) => [...r].reverse().join('')).join('/'));
      rows = turned(rows);
    }
    expect(seen.size).toBe(8);
  });

  it('lays lamps, plates and stones out alike, seen on the way in (+x is ahead, +z right)', () => {
    const lamps = layout.markers.get('gate.lamps');
    if (!lamps) throw new Error('gate.lamps');
    for (const { place, row, col, stood } of COUNT_PLACES) {
      const lamp = [lamps.to[0] - row, lamps.from[1], lamps.from[2] + col] as const;
      expect(overlayBlockAt(layout, ...lamp), `lamp ${place}`).toBe(
        stood ? Block.KEEPERS_LAMP_LIT : Block.KEEPERS_LAMP,
      );
      const plate = cell(`yard.plate-${place}`);
      const near = cell('yard.plate-7');
      expect(overlayBlockAt(layout, ...plate)).toBe(Block.PLATE);
      expect([plate[0] - near[0], plate[2] - near[2]]).toEqual([(2 - row) * 3, col * 3]);
      const stone = cell(`yard.stone-${place}`);
      const low = cell('yard.stone-7');
      expect([stone[1] - low[1], stone[2] - low[2]]).toEqual([2 - row, col]);
    }
    // The posts: the near left corner of the lamps and of the plates, the panel's lower left.
    const [px, py, pz] = cell('yard.plate-7');
    expect(overlayBlockAt(layout, px - 1, py + 1, pz - 1)).toBe(Block.IRON_BLOCK);
    const [lx, ly, lz] = lamps.from;
    expect(overlayBlockAt(layout, lx - 1, ly + 1, lz - 1)).toBe(Block.IRON_BLOCK);
    const [sx, sy, sz] = cell('yard.stone-7');
    expect(overlayBlockAt(layout, sx, sy - 1, sz - 1)).toBe(Block.IRON_BLOCK);
    expect(overlayBlockAt(layout, ...cell('yard.well'))).toBe(Block.INSCRIBED_STONE);
  });
});

describe('the notice at dusk (Trial 1e)', () => {
  const dusk = STORY_3_TRIAL.triggers?.find((t) => t.id === 'dusk');
  const says = (timeOfDay: number, flags: readonly string[] = []): boolean =>
    dusk !== undefined &&
    evalCondition(dusk.when, { ...mapContext({ flags: new Set(flags) }), time: timeOfDay });

  it('comes before the sun is gone, only to who still has to cross the cleft', () => {
    expect(dusk?.once).toBe(true);
    expect(says(0.2)).toBe(false);
    expect(says(0.45)).toBe(false);
    expect(says(STORY3_DUSK)).toBe(true);
    expect(STORY3_DUSK).toBeLessThan(SAFE_LIGHT_DAY_END);
    expect(says(0.7)).toBe(true);
    expect(says(STORY3_DUSK, [CLEFT_CROSSED])).toBe(false);
  });
});
