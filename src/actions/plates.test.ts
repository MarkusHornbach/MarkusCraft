// Trial 1a: plates, named cells and appearing blocks in the local session over a real world.
import { describe, expect, it } from 'vitest';
import { REGEN_INTERVAL_MS, STORY3_REGEN_INTERVAL_MS } from '../game/config';
import { layoutOf } from '../story/baseLayout';
import { campBeatenFlag } from '../story/flags';
import type { Story } from '../story/story';
import { STORY_3_TRIAL } from '../story/story3/trial';
import { COUNT_PLACES } from '../story/story3/works';
import { KIT_PLATES } from '../story/testStories';
import { Block } from '../world/blocks';
import { World } from '../world/World';
import { createPlayerRecord } from './playerRecord';
import { LocalSession } from './Session';
import { sessionStoryOf } from './storyRunner';

type At = readonly [number, number, number];

function worldOf(story: Story, from?: World): World {
  const gen = { version: 5, story: story.id, base: story.base } as const;
  return new World(story.seed, gen, from && new Map(from.edits), from && new Map(from.states));
}

/** A session at a cell of the story, with the chunks around the placements loaded and lit. */
function rig(story: Story, options: { world?: World; load?: boolean; flags?: string[] } = {}) {
  const layout = layoutOf(story);
  const world = options.world ?? worldOf(story);
  const cell = (marker: string): At => {
    const m = layout.markers.get(marker);
    if (!m) throw new Error(marker);
    return m.from;
  };
  const [dx, , dz] = cell('yard.door');
  const load = (): void => {
    const [cx, cz] = [Math.floor(dx / 16), Math.floor(dz / 16)];
    for (let z = -3; z <= 3; z++) for (let x = -3; x <= 3; x++) world.generate(cx + x, cz + z);
    for (let z = -2; z <= 2; z++) for (let x = -2; x <= 2; x++) world.light(cx + x, cz + z);
  };
  if (options.load !== false) load();
  const pose = { x: 0, y: 0, z: 0 };
  const clock = { ms: 0 };
  const results: string[] = [];
  const record = createPlayerRecord('gathering');
  const slots = record.slots.map(() => null) as (typeof record.slots)[number][];
  slots[0] = { item: Block.DIRT, count: 20 };
  slots[1] = { item: Block.PLANKS, count: 20 };
  const session = new LocalSession(
    { world, mode: 'gathering', pose: () => pose, nowMs: () => clock.ms },
    { ...record, slots, health: 10 },
    {
      onBlocks: () => {},
      onPlayer: () => {},
      onResult: (_a, r) => results.push(r.ok ? 'ok' : r.reason),
    },
    undefined,
    undefined,
    sessionStoryOf(story, options.flags ?? []),
  );
  const step = (): void => session.noteStory({ feet: pose, time: story.time });
  const stand = ([x, y, z]: At, lift = 0): void => {
    Object.assign(pose, { x: x + 0.5, y: y + lift, z: z + 0.5 });
    step();
  };
  const place = ([x, y, z]: At, slot = 0): string => {
    session.submit({ kind: 'selectSlot', slot });
    session.submit({ kind: 'place', x, y, z, slot });
    return results.at(-1) ?? '';
  };
  const take = ([x, y, z]: At): string => {
    session.submit({ kind: 'startBreak', x, y, z });
    if (results.at(-1) !== 'ok') return results.at(-1) ?? '';
    clock.ms += 60_000;
    session.submit({ kind: 'break', x, y, z });
    return results.at(-1) ?? '';
  };
  const at = (c: At): number => world.getBlock(...c);
  return { world, session, cell, stand, step, place, take, at, pose, clock, load };
}

/** Trial 1b: the plates answer once the yard's camp is beaten. */
const BEATEN = [campBeatenFlag('count-yard')];

const beside = ([x, y, z]: At): At => [x - 1, y, z];

describe('named cells (Trial 1a AC1.1)', () => {
  it('a block goes onto a plate and off again; every other cell answers protected', () => {
    const r = rig(STORY_3_TRIAL);
    const on = r.cell('yard.on-5');
    r.stand(beside(on));
    expect(r.place(on)).toBe('ok');
    expect(r.at(on)).toBe(Block.DIRT);
    expect(r.take(on)).toBe('ok');
    expect(r.at(on)).toBe(Block.AIR);
    const [x, y, z] = on;
    for (const c of [
      [x + 1, y, z],
      [x, y, z + 1],
      [x, y + 1, z],
    ] as const) {
      expect(r.place(c), c.join(',')).toBe('protected');
    }
    expect(r.take([x, y - 1, z])).not.toBe('ok');
    expect(r.take([x + 1, y - 1, z])).toBe('protected');
  });

  it('a cell with a list takes only those blocks', () => {
    const r = rig(KIT_PLATES);
    const on = r.cell('yard.on-b');
    r.stand(beside(on));
    expect(r.place(on, 1)).toBe('protected');
    expect(r.place(on, 0)).toBe('ok');
    expect(r.take(on)).toBe('ok');
  });
});

describe('plates and stones (Trial 1a AC1.2)', () => {
  it('a stone glows while its plate is pressed by a foot or a block, in the same story step', () => {
    const r = rig(STORY_3_TRIAL, { flags: BEATEN });
    for (const { place } of COUNT_PLACES) {
      const on = r.cell(`yard.on-${place}`);
      const stone = r.cell(`yard.stone-${place}`);
      r.stand(beside(on));
      expect(r.at(stone)).toBe(Block.WARDSTONE);
      r.stand(on);
      expect(r.at(stone)).toBe(Block.GLOWING_WARDSTONE);
      // In a jump over it the plate is free.
      r.stand(on, 0.5);
      expect(r.at(stone)).toBe(Block.WARDSTONE);
      r.stand(beside(on));
      r.place(on);
      expect(r.at(stone)).toBe(Block.GLOWING_WARDSTONE);
      r.take(on);
      expect(r.at(stone)).toBe(Block.WARDSTONE);
    }
    expect(r.world.verifyLight()).toBe(0);
  });
});

describe('the yard door (Trial 1a AC1.3)', () => {
  it('opens on the count, stays open after stepping off and after saving and loading', () => {
    const r = rig(STORY_3_TRIAL, { flags: BEATEN });
    const door = r.cell('yard.door');
    for (const { place } of COUNT_PLACES) {
      const on = r.cell(`yard.on-${place}`);
      r.stand(beside(on));
      expect(r.place(on)).toBe('ok');
    }
    // All nine: shut. Without the four who stayed in bed: open.
    expect(r.at(door)).toBe(Block.WARDSTONE_BRICKS);
    for (const { place, stood } of COUNT_PLACES) {
      if (stood) continue;
      const on = r.cell(`yard.on-${place}`);
      r.stand(beside(on));
      expect(r.take(on)).toBe('ok');
    }
    expect(r.session.flags.has('yard.open')).toBe(true);
    expect(r.at(door)).toBe(Block.AIR);
    for (const { place, stood } of COUNT_PLACES) {
      if (!stood) continue;
      const on = r.cell(`yard.on-${place}`);
      r.stand(beside(on));
      expect(r.take(on)).toBe('ok');
    }
    expect(r.at(door)).toBe(Block.AIR);
    expect(r.world.verifyLight()).toBe(0);
    const again = rig(STORY_3_TRIAL, {
      world: worldOf(STORY_3_TRIAL, r.world),
      flags: [...r.session.flags],
    });
    again.stand(again.cell('gate.start'));
    expect(again.at(door)).toBe(Block.AIR);
    expect(again.world.verifyLight()).toBe(0);
  });
});

describe('appearing blocks (Trial 1a AC1.4)', () => {
  it('come right in a chunk that is not loaded, and the light with it once it loads', () => {
    const r = rig(KIT_PLATES, { load: false, flags: ['b.pressed', 'door.open'] });
    // The first look after a load opens the door, far away and without a chunk.
    r.stand([0, 54, 0]);
    expect(r.world.edits.size).toBeGreaterThan(0);
    r.load();
    expect(r.at(r.cell('yard.door'))).toBe(Block.AIR);
    expect(r.world.verifyLight()).toBe(0);
  });

  it('a plate reads a block in a chunk that is not loaded', () => {
    const first = rig(KIT_PLATES);
    const on = first.cell('yard.on-b');
    first.stand(beside(on));
    first.place(on);
    const r = rig(KIT_PLATES, { world: worldOf(KIT_PLATES, first.world), load: false });
    r.stand([500, 80, 500]);
    expect(r.session.flags.has('b.pressed')).toBe(true);
    r.load();
    expect(r.at(r.cell('yard.stone-b'))).toBe(Block.GLOWING_WARDSTONE);
    expect(r.world.verifyLight()).toBe(0);
  });

  it('a solid block waits while a player stands in its cell', () => {
    const r = rig(KIT_PLATES);
    const on = r.cell('yard.on-b');
    const block = r.cell('yard.block');
    // Within reach of the plate from the block's own cell.
    r.stand(block);
    expect(r.place(on)).toBe('ok');
    r.step();
    expect(r.at(r.cell('yard.stone-b'))).toBe(Block.GLOWING_WARDSTONE);
    expect(r.at(block)).toBe(Block.AIR);
    r.stand(r.cell('yard.gate'));
    expect(r.at(block)).toBe(Block.STONE);
    expect(r.world.verifyLight()).toBe(0);
  });
});

describe('story rules (Trial 1a)', () => {
  it('Story 3 heals a point in two minutes, a story without rules as before', () => {
    const healed = (story: Story, ms: number): number => {
      const r = rig(story, { load: false });
      r.session.noteTime(0);
      for (let t = 0; t <= ms; t += 1000) r.session.noteTime(t);
      return r.session.record.health - 10;
    };
    const before = REGEN_INTERVAL_MS * 3;
    expect(healed(KIT_PLATES, before)).toBeGreaterThan(0);
    expect(healed(STORY_3_TRIAL, before)).toBe(0);
    expect(healed(STORY_3_TRIAL, STORY3_REGEN_INTERVAL_MS * 2)).toBeGreaterThan(0);
  });
});
