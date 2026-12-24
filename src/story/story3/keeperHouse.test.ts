// Story 3 H9: the two doors of the bunkhouse, the home's second stage and what the slates say of it.
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createPlayerRecord } from '../../actions/playerRecord';
import { maxHealthOf } from '../../health/maxHealth';
import { type Cell, landMarker, landReader, landWorld, shoreRig } from '../../testing/landSite';
import { mapContext } from '../../testing/mapContext';
import { EMPTY_PROGRESS } from '../../progress/progress';
import { Block, isSolid } from '../../world/blocks';
import { evalCondition } from '../conditions';
import type { SignVariant } from '../signs';
import { HOME_STAGE_2, HOME_WHOLE, HOUSE_PARTS, SLEPT_KEEPER, SLEPT_WHOLE } from './keeperHouse';
import { STORY_3 } from './story3';
import { HALF1_NEWEST } from './voicesHalf1';
import { CUT_KNOWN } from './voicesHouse';
import { CLEFT_CROSSED, WORKS_PLACEMENTS } from './works';

type Part = keyof typeof HOUSE_PARTS;
const PARTS = Object.keys(HOUSE_PARTS) as Part[];
const FAR_DOOR = 'Far away, in the Old Works, a door opens: the one behind the beds.';

/** All orders of a list. */
function orders<T>(list: readonly T[]): T[][] {
  if (list.length < 2) return [[...list]];
  return list.flatMap((first, i) =>
    orders([...list.slice(0, i), ...list.slice(i + 1)]).map((rest) => [first, ...rest]),
  );
}

const said = (texts: readonly SignVariant[], ctx: Parameters<typeof evalCondition>[1]): string =>
  texts.find((v) => v.if === undefined || evalCondition(v.if, ctx))?.lines.en.join(' ') ?? '';

/** A player at home with all it needs, who builds the parts of the house. */
function builder(world = landWorld(), flags: readonly string[] = []) {
  const rig = shoreRig({
    world,
    flags,
    items: [
      { item: Block.PLANKS, count: 40 },
      { item: Block.FURNACE, count: 1 },
      { item: Block.CHEST, count: 1 },
      { item: Block.KEEPERS_LAMP_LIT, count: 1 },
    ],
  });
  const { from, to } = landMarker('shore.floor');
  const placed: Cell[] = [];
  const put = (cell: Cell, slot: number): boolean => {
    Object.assign(rig.pose, { x: from[0] + 2.5, y: from[1], z: from[2] + 2.5 });
    if (rig.place(cell, slot) !== 'ok') return false;
    placed.push(cell);
    return true;
  };
  const roof = (): Cell[] => {
    const cells: Cell[] = [];
    for (let z = from[2]; z <= to[2]; z++)
      for (let x = from[0]; x <= to[0]; x++) cells.push([x, from[1] + 3, z]);
    return cells.filter((c) => world.getBlock(...c) === Block.AIR);
  };
  const build: Record<Part, () => void> = {
    // Three cells may stay open: 27 of 30 are a roof.
    roof: () => {
      for (const cell of roof().slice(0, -3)) expect(put(cell, 0), String(cell)).toBe(true);
    },
    furnace: () => expect(put([from[0], from[1], from[2]], 1)).toBe(true),
    chest: () => expect(put([from[0] + 1, from[1], from[2]], 2)).toBe(true),
    lamp: () => expect(put([from[0] + 5, from[1], from[2]], 3)).toBe(true),
  };
  const ctx = () => rig.session.conditionContext?.() ?? expect.fail('no context');
  const slate = STORY_3.signs?.find((s) => s.id === 'shore-slate')?.texts ?? [];
  return {
    ...rig,
    placed,
    context: ctx,
    build: (part: Part) => {
      build[part]();
      rig.at(0.3);
    },
    slate: () => said(slate, ctx()),
    holds: (rule: Parameters<typeof evalCondition>[0]) => evalCondition(rule, ctx()),
    /** The world as it was, for the next builder. */
    undo: () => placed.forEach((c) => world.setBlock(...c, Block.AIR)),
  };
}

describe('the Works with two more doors (AC9.1)', () => {
  it("the trial's places are byte for byte what they were before the full story got its doors", () => {
    const hash = createHash('sha256').update(JSON.stringify(WORKS_PLACEMENTS)).digest('hex');
    expect(hash).toBe('05212948a63d8702109e9f077fb31286844afeb98158ff53ebd54d695fc3ea23');
  });

  it('the small door is two by two, a cup beside it takes a torch, outside it is one step down', () => {
    const read = landReader();
    const { from, to } = landMarker('works.small-door');
    expect([to[0] - from[0], to[1] - from[1], to[2] - from[2]]).toEqual([0, 1, 1]);
    for (let y = from[1]; y <= to[1]; y++)
      for (let z = from[2]; z <= to[2]; z++) {
        expect(read(from[0], y, z)).toBe(Block.PLANKS);
        expect(read(from[0] - 1, y, z)).toBe(Block.AIR);
        // Outside, the ground is one lower and free.
        expect(read(from[0] + 1, y, z)).toBe(Block.AIR);
        expect(read(from[0] + 1, from[1] - 1, z)).toBe(Block.AIR);
        expect(isSolid(read(from[0] + 1, from[1] - 2, z))).toBe(true);
      }
    const cup = landMarker('works.small-cup').from;
    expect(read(...cup)).toBe(Block.AIR);
    expect(read(...landMarker('works.small-words').from)).toBe(Block.INSCRIBED_STONE);
    const { session } = shoreRig();
    expect(session.protectedAt(...cup, { kind: 'place', block: Block.TORCH })).toBe(false);
    expect(session.protectedAt(...cup, { kind: 'place', block: Block.STONE })).toBe(true);
    expect(session.protectedAt(...from)).toBe(true);
  });

  it('a torch in the cup opens the small door for good; the word at the inner door marks the pit', () => {
    const rig = shoreRig({ items: [{ item: Block.TORCH, count: 1 }] });
    const cup = landMarker('works.small-cup').from;
    const door = landMarker('works.small-door').from;
    for (let z = 3; z <= 6; z++) for (let x = 10; x <= 12; x++) rig.world.generate(x, z);
    Object.assign(rig.pose, { x: cup[0] - 0.5, y: cup[1] - 1, z: cup[2] - 0.5 });
    expect(rig.place(cup)).toBe('ok');
    rig.at(0.3);
    expect(rig.world.getBlock(...door)).toBe(Block.AIR);
    expect(rig.submit({ kind: 'startBreak', x: cup[0], y: cup[1], z: cup[2] })).toBe('ok');
    expect(rig.submit({ kind: 'break', x: cup[0], y: cup[1], z: cup[2] })).toBe('ok');
    rig.at(0.3);
    expect(rig.world.getBlock(...door)).toBe(Block.AIR);
    const [x, y, z] = landMarker('works.inner-words').from;
    Object.assign(rig.pose, { x: x - 0.5, y: y - 1, z: z + 2.5 });
    rig.at(0.3);
    expect(rig.submit({ kind: 'read', x, y, z })).toBe('ok');
    expect(rig.has(CUT_KNOWN)).toBe(true);
    expect(rig.has('once.inner-door-shut')).toBe(true);
    expect(rig.world.getBlock(...landMarker('works.inner-door').from)).toBe(Block.PLANKS);
  });
});

describe('home stage 2 (AC9.4)', () => {
  it('roof, furnace, chest and lamp in every order; the last one opens the inner door', () => {
    const world = landWorld();
    for (const order of orders(PARTS)) {
      const home = builder(world);
      order.forEach((part, i) => {
        expect(home.has(HOME_STAGE_2), order.join(' ')).toBe(false);
        home.build(part);
        expect(home.has(HOME_STAGE_2), order.join(' ')).toBe(i === 3);
      });
      expect(home.holds(HOME_WHOLE)).toBe(true);
      home.undo();
    }
  });

  it('a hole in the roof: the door stays open, but sleep gives only half again', () => {
    const home = builder();
    PARTS.forEach(home.build);
    expect(home.has(HOME_STAGE_2)).toBe(true);
    /** Health after a night at the bowl of somebody who was badly hurt before it. */
    const night = (): { after: number; marks: boolean[] } => {
      const flags = [...home.session.flags].filter((f) => f !== SLEPT_WHOLE && f !== SLEPT_KEEPER);
      const record = { ...createPlayerRecord('gathering'), health: 4 };
      const items = [{ item: Block.LOG, count: 1 }];
      const rig = shoreRig({ world: home.world, flags, items, record });
      const [x, y, z] = landMarker('shore.fire').from;
      Object.assign(rig.pose, { x: x + 0.5, y, z: z + 2.5 });
      rig.at(0.6);
      if (home.world.getBlock(x, y, z) !== Block.CAMPFIRE) expect(rig.place([x, y, z])).toBe('ok');
      expect(rig.submit({ kind: 'rest', x, y, z })).toBe('ok');
      return {
        after: rig.session.record.health,
        marks: [rig.has(SLEPT_WHOLE), rig.has(SLEPT_KEEPER)],
      };
    };
    const full = maxHealthOf(createPlayerRecord('gathering'), STORY_3.rules);
    expect(night()).toEqual({ after: full, marks: [true, true] });
    // One row of six is open again.
    const { from, to } = landMarker('shore.floor');
    for (let x = from[0]; x <= to[0]; x++) home.world.setBlock(x, from[1] + 3, to[2] - 1, 0);
    const later = shoreRig({ world: home.world, flags: [...home.session.flags] });
    expect(later.has(HOME_STAGE_2)).toBe(true);
    expect(night()).toEqual({ after: 4 + full / 2, marks: [false, false] });
  });

  it('the slate at Lowfire lists what is missing only while the house is the task', () => {
    const home = builder();
    expect(home.slate()).toContain('You are awake.');
    home.build('roof');
    expect(home.slate()).toContain('It is darker in the old house now.');
    const slate = STORY_3.signs?.find((s) => s.id === 'shore-slate')?.texts ?? [];
    const done = STORY_3.book.tasks.filter((t) => t.chapter < 1004).map((t) => t.id);
    const inChapter = () => ({ ...home.context(), progress: { ...EMPTY_PROGRESS, done } });
    expect(said(slate, inChapter())).toBe('I miss: a furnace. A chest. A lamp.');
    home.build('furnace');
    home.build('lamp');
    expect(said(slate, inChapter())).toBe('I miss: a chest.');
    home.build('chest');
    expect(home.slate()).not.toContain('I miss');
  });

  it('says so far away once', () => {
    const say = STORY_3.triggers.find((t) => t.id === 'home-stage-2')?.say;
    expect(say).toMatchObject({ en: FAR_DOOR });
  });
});

describe('the newest words of section 6', () => {
  const HOME = ['bowl.fed', 'home.stage-1', 'brow.seen'];
  const word = (flags: string[]): string =>
    said(HALF1_NEWEST, mapContext({ flags: new Set([...HOME, ...flags]) }));
  const BEHIND = 'You are behind my cleft.';
  const ROOF = 'It is darker in the old house now.';
  const WOOD = 'Deep in the wood something';
  const HOUSE = ['home.roof', 'home.slept-whole'];

  it.each([
    [[CLEFT_CROSSED], BEHIND],
    [[CLEFT_CROSSED, 'home.roof'], ROOF],
    [[CLEFT_CROSSED, ...HOUSE], WOOD],
    [[CLEFT_CROSSED, ...HOUSE, 'thorn.seen'], ROOF],
    [[CLEFT_CROSSED, ...HOUSE, HOME_STAGE_2], 'The door behind the beds is open.'],
    [[CLEFT_CROSSED, 'home.roof', HOME_STAGE_2], 'The door behind the beds is open.'],
    // The book's own order: the door first, then the night.
    [[CLEFT_CROSSED, ...HOUSE, HOME_STAGE_2, SLEPT_KEEPER], WOOD],
    [[CLEFT_CROSSED, ...HOUSE, HOME_STAGE_2, SLEPT_KEEPER, 'thorn.seen'], 'behind the beds'],
    // The house first: the bunkhouse is the later event then.
    [['home.roof', 'home.roof-first'], ROOF],
    [[...HOUSE, 'home.roof-first'], WOOD],
    [[...HOUSE, 'home.roof-first', CLEFT_CROSSED], BEHIND],
    [[...HOUSE, 'home.roof-first', HOME_STAGE_2], 'Behind my cleft a door is open now.'],
  ])('%j', (flags, expected) => {
    expect(word(flags)).toContain(expected);
  });
});
