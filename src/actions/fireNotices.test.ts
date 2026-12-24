// Story 3 H6, AC6.3: the first food lost, the first heartwood, the first use of each fire, a bowl nobody used.
import { describe, expect, it } from 'vitest';
import { Item } from '../items/items';
import { layoutOf } from '../story/baseLayout';
import { KIT_BODY } from '../story/testStories';
import { STORY3_RULES } from '../story/story3/rules';
import type { TellCode } from '../story/tells';
import { Block } from '../world/blocks';
import { World } from '../world/World';
import { createPlayerRecord, type ItemStack, type PlayerRecord } from './playerRecord';
import { LocalSession } from './Session';
import { sessionStoryOf } from './storyRunner';
import type { Story } from '../story/story';

const layout = layoutOf(KIT_BODY);
const at = (m: string): readonly [number, number, number] =>
  layout.markers.get(`hearth.${m}`)?.from ?? [0, 0, 0];

/** The body rules' test story with Story 3's notices, its bowl the hearth's fire. */
const STORY: Story = {
  ...KIT_BODY,
  rules: {
    ...KIT_BODY.rules,
    fire: STORY3_RULES.fire && {
      ...STORY3_RULES.fire,
      near: { at: 'hearth.fire', say: STORY3_RULES.fire.near?.say ?? STORY3_RULES.fire.hint },
    },
  },
};

function rig(stacks: Record<number, ItemStack>, extra: Partial<PlayerRecord> = {}) {
  const world = new World(STORY.seed, { version: 5, story: STORY.id, base: STORY.base });
  for (let z = -1; z <= 1; z++) for (let x = -1; x <= 2; x++) world.generate(x, z);
  const [x, y, z] = at('stand');
  const stand = { x: x + 0.5, y, z: z + 0.5 };
  const tells: TellCode[] = [];
  let now = 0;
  const base = createPlayerRecord('gathering');
  const slots = base.slots.map((_, i) => stacks[i] ?? null);
  const session: LocalSession = new LocalSession(
    { world, mode: 'gathering', pose: () => stand, nowMs: () => now },
    { ...base, slots, ...extra },
    {
      onBlocks: () => {},
      onPlayer: () => {},
      onResult: () => {},
      onTell: (codes) => tells.push(...codes),
    },
    undefined,
    undefined,
    sessionStoryOf(STORY, []),
  );
  const rest = (cell: readonly [number, number, number]): void => {
    session.submit({ kind: 'rest', x: cell[0], y: cell[1], z: cell[2] });
  };
  const step = (): void => {
    now += 50;
    session.noteStory({ feet: stand, time: 0.25 });
  };
  return { session, tells, rest, step, world, stand };
}

describe('the fire’s notices (AC6.3)', () => {
  it('a bowl near by that nobody used is told of, once', () => {
    const r = rig({});
    r.step();
    r.step();
    expect(r.tells).toEqual(['fire.near']);
  });

  it('the first use of a bowl says where one wakes; a used bowl is not told of', () => {
    const r = rig({});
    r.rest(at('fire'));
    r.step();
    r.rest(at('fire'));
    expect(r.tells).toEqual(['fire.wake']);
  });

  it('a campfire of one’s own is a second kind', () => {
    const r = rig({});
    r.rest(at('fire'));
    const [x, y, z] = at('stand');
    r.world.setBlock(x + 1, y, z, Block.CAMPFIRE);
    r.tells.length = 0;
    r.rest([x + 1, y, z]);
    expect(r.tells).toEqual(['fire.wake']);
  });

  it('the first heartwood is told, and the old hint never comes', () => {
    const r = rig({ 3: { item: Item.HEARTWOOD, count: 1 } });
    r.step();
    r.rest(at('fire'));
    r.rest(at('fire'));
    expect(r.tells).toContain('fire.first-piece');
    expect(r.tells).not.toContain('fire.hint');
    expect(r.tells.filter((c) => c === 'fire.first-piece')).toHaveLength(1);
  });

  it('three texts for a death: the first loss of food, a later one, none carried', () => {
    const r = rig({});
    const die = (food: boolean): TellCode[] => {
      r.tells.length = 0;
      const { record } = r.session;
      if (food) {
        const slots = record.slots.map((s, i) =>
          i === 0 ? { item: Item.COOKED_MEAT, count: 1 } : s,
        );
        r.session.replaceRecord({ ...record, slots });
      }
      r.session.damage({ cause: 'void', amount: 99 });
      return [...r.tells];
    };
    const later = (): void => {
      for (let i = 0; i < 400; i++) r.step();
    };
    expect(die(true)).toContain('food-lost-first');
    later();
    expect(die(true)).toContain('woke.food');
    later();
    expect(die(false)).toContain('woke.plain');
  });
});
