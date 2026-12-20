// Kit 1b: protected areas in `applyAction` and in the local session (plan 6.10, AC2.1).
import { describe, expect, it } from 'vitest';
import { Item } from '../items/items';
import { EMPTY_PROGRESS } from '../progress/progress';
import { layoutOf } from '../story/baseLayout';
import { AreaIndex } from '../story/areas';
import { storyTables } from '../story/story';
import { KIT_FLAGS } from '../story/testStories';
import { Block } from '../world/blocks';
import { emptyChest } from '../world/blockState';
import { createChunk } from '../world/chunk';
import { World } from '../world/World';
import { type ActionContext, type ActionResult, applyAction } from './apply';
import { type GameMode, type PlayerRecord, createPlayerRecord } from './playerRecord';
import { LocalSession } from './Session';

const pose = { x: 0.5, y: 10, z: 0.5 };
/** The protected box: x 2..4, y 0..63, z -1..1. */
const inBox = (x: number, y: number, z: number): boolean =>
  x >= 2 && x <= 4 && y >= 0 && y <= 63 && z >= -1 && z <= 1;

function makeWorld(): World {
  const world = new World(1);
  for (let cz = -1; cz <= 1; cz++) {
    for (let cx = -1; cx <= 1; cx++) world.addChunk(createChunk(cx, cz));
  }
  for (let x = -8; x <= 8; x++) for (let z = -8; z <= 8; z++) world.setBlock(x, 9, z, Block.STONE);
  world.light(0, 0);
  return world;
}

function recordOf(mode: GameMode, item: number = Block.STONE): PlayerRecord {
  const record = createPlayerRecord(mode);
  const slots = record.slots.map(() => null) as PlayerRecord['slots'][number][];
  slots[0] = { item, count: 5 };
  return { ...record, slots };
}

function ctxOf(world: World, mode: GameMode, record = recordOf(mode)): ActionContext {
  return {
    world,
    mode,
    pose,
    record,
    players: [pose],
    progress: EMPTY_PROGRESS,
    states: world,
    protectedAt: inBox,
  };
}

const reason = (r: ActionResult): string => (r.ok ? 'ok' : r.reason);

describe('protected areas in applyAction (Kit 1b AC2.1)', () => {
  for (const mode of ['gathering', 'creative'] as const) {
    it(`Kit 1b AC2.1: break, startBreak and place in a protected cell answer protected (${mode})`, () => {
      const world = makeWorld();
      const ctx = ctxOf(world, mode);
      expect(reason(applyAction(ctx, { kind: 'break', x: 3, y: 9, z: 0 }, 0))).toBe('protected');
      if (mode === 'gathering') {
        expect(reason(applyAction(ctx, { kind: 'startBreak', x: 3, y: 9, z: 0 }, 0))).toBe(
          'protected',
        );
      }
      expect(reason(applyAction(ctx, { kind: 'place', x: 3, y: 10, z: 0, slot: 0 }, 0))).toBe(
        'protected',
      );
      // Outside the box the same edits are accepted.
      expect(reason(applyAction(ctx, { kind: 'place', x: 1, y: 10, z: 0, slot: 0 }, 0))).toBe('ok');
      if (mode === 'creative') {
        expect(reason(applyAction(ctx, { kind: 'break', x: 1, y: 9, z: 0 }, 0))).toBe('ok');
      } else {
        expect(reason(applyAction(ctx, { kind: 'startBreak', x: 1, y: 9, z: 0 }, 0))).toBe('ok');
      }
    });
  }

  it('Kit 1b AC2.1: a break outside that would carry a protected torch away is refused', () => {
    const world = makeWorld();
    world.setBlock(5, 10, 0, Block.TORCH);
    const ctx = ctxOf(world, 'creative', recordOf('creative'));
    // The torch at (5, 10, 0) is protected by a rule that covers that one cell.
    const only = (x: number, y: number, z: number): boolean => x === 5 && y === 10 && z === 0;
    const result = applyAction(
      { ...ctx, protectedAt: only },
      { kind: 'break', x: 5, y: 9, z: 0 },
      0,
    );
    expect(reason(result)).toBe('protected');
    // Without the torch the same break is accepted.
    world.setBlock(5, 10, 0, Block.AIR);
    expect(
      reason(applyAction({ ...ctx, protectedAt: only }, { kind: 'break', x: 5, y: 9, z: 0 }, 0)),
    ).toBe('ok');
  });

  it('Kit 1b AC2.1: chest moves inside a protected area work; eat is unaffected', () => {
    const world = makeWorld();
    world.setBlock(3, 10, 0, Block.CHEST);
    const slots = emptyChest().slots.slice();
    slots[0] = { item: Block.DIRT, count: 3 };
    world.setState(3, 10, 0, { kind: 'chest', slots });
    const ctx = ctxOf(world, 'gathering');
    const take = applyAction(ctx, { kind: 'takeAll', x: 3, y: 10, z: 0 }, 0);
    expect(reason(take)).toBe('ok');
    const eat = applyAction(
      { ...ctx, record: recordOf('gathering', Item.COOKED_MEAT) },
      { kind: 'eat', slot: 0, item: Item.COOKED_MEAT },
      0,
    );
    // Full health: `healthy`, the eat rules, not protection.
    expect(reason(eat)).toBe('healthy');
  });

  it('Camp 1a AC1.3: a leaf in a protected cell stays when a log next to it is felled', () => {
    const world = makeWorld();
    world.setBlock(1, 10, 0, Block.LOG);
    world.setBlock(2, 11, 0, Block.LEAVES);
    world.setBlock(0, 11, 0, Block.LEAVES);
    // The test context has no `keepLeaf`: only the protection can keep a leaf here.
    const result = applyAction(ctxOf(world, 'creative'), { kind: 'break', x: 1, y: 10, z: 0 }, 0);
    if (!result.ok) throw new Error('refused');
    const cells = result.blocks.map((c) => `${c.x},${c.y},${c.z}`);
    expect(cells).not.toContain('2,11,0');
  });

  it('Kit 1b AC2.1: without protectedAt nothing is protected', () => {
    const world = makeWorld();
    const ctx = { ...ctxOf(world, 'creative'), protectedAt: undefined };
    expect(reason(applyAction(ctx, { kind: 'break', x: 3, y: 9, z: 0 }, 0))).toBe('ok');
  });
});

describe('protection in the session (Kit 1b AC2.1)', () => {
  it('Kit 1b AC2.1: the protection follows its condition (flag set → unprotected)', () => {
    const world = makeWorld();
    const results: string[] = [];
    const areas = new AreaIndex([
      ...layoutOf(KIT_FLAGS).areas,
      {
        id: 'yard',
        boxes: [{ from: [2, 0, -1], to: [4, 63, 1] }],
        protect: { not: { flag: 'a.entered' } },
      },
    ]);
    const session = new LocalSession(
      { world, mode: 'creative', pose: () => pose, nowMs: () => 0 },
      recordOf('creative'),
      {
        onBlocks: () => {},
        onPlayer: () => {},
        onResult: (_a, r) => results.push(reason(r)),
      },
      undefined,
      undefined,
      {
        triggers: KIT_FLAGS.triggers,
        areas,
        zones: areas,
        tables: storyTables(KIT_FLAGS),
        flags: [],
        gen: 5,
        spawn: { x: 0, z: 0 },
        time: 0.25,
      },
    );
    expect(session.protectedAt(3, 9, 0)).toBe(true);
    expect(session.protectedAt(1, 9, 0)).toBe(false);
    session.submit({ kind: 'break', x: 3, y: 9, z: 0 });
    // The flag door is the lab's; here the trigger sets the flag when the feet enter area A.
    session.noteStory({ feet: { x: 7.5, y: 54, z: 0.5 }, time: 0.25 });
    expect(session.flags.has('a.entered')).toBe(true);
    expect(session.protectedAt(3, 9, 0)).toBe(false);
    session.submit({ kind: 'break', x: 3, y: 9, z: 0 });
    expect(results).toEqual(['protected', 'ok']);
    expect(world.getBlock(3, 9, 0)).toBe(Block.AIR);
    expect(world.verifyLight()).toBe(0);
  });
});
