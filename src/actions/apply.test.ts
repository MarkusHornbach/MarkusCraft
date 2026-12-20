import { describe, expect, it } from 'vitest';
import { HOTBAR_SLOTS, INVENTORY_SLOTS, WORLD_HEIGHT } from '../game/config';
import { randomAction, scene } from '../testing/actionScene';
import { mulberry32 } from '../util/rng';
import { Block, HOTBAR_BLOCKS } from '../world/blocks';
import { blockIndex, chunkKey, toChunkCoord, toLocalCoord } from '../world/chunk';
import type { Action } from './actions';
import { type ActionResult, applyAction } from './apply';
import { type PlayerRecord, createPlayerRecord } from './playerRecord';
import { LocalSession, type SessionListener } from './Session';

function reasonOf(result: ActionResult): string {
  return result.ok ? 'ok' : result.reason;
}

describe('createPlayerRecord', () => {
  it('fills the bar with the nine Phase 1 blocks in Creative and nothing in Gathering', () => {
    const creative = createPlayerRecord('creative');
    expect(creative.slots.length).toBe(INVENTORY_SLOTS);
    expect(creative.slots.slice(0, HOTBAR_SLOTS).map((s) => s?.item)).toEqual([...HOTBAR_BLOCKS]);
    expect(creative.slots.slice(HOTBAR_SLOTS).every((s) => s === null)).toBe(true);
    expect(creative.selectedSlot).toBe(0);
    expect(creative.breaking).toBeNull();
    expect(createPlayerRecord('gathering').slots.every((s) => s === null)).toBe(true);
  });
});

describe('applyAction (Phase 3 AC2.3)', () => {
  it('selectSlot sets the slot and cancels a running break', () => {
    const { ctx } = scene();
    const record: PlayerRecord = {
      ...ctx.record,
      breaking: { x: 1, y: 9, z: 0, startMs: 0 },
    };
    const result = applyAction({ ...ctx, record }, { kind: 'selectSlot', slot: 4 }, 0);
    expect(result).toEqual({
      ok: true,
      blocks: [],
      player: { ...record, selectedSlot: 4, breaking: null },
      notices: [],
    });
  });

  it('break removes a block in Creative at once', () => {
    const { ctx } = scene();
    expect(applyAction(ctx, { kind: 'break', x: 2, y: 9, z: 0 }, 0)).toEqual({
      ok: true,
      blocks: [{ x: 2, y: 9, z: 0, id: Block.AIR }],
      player: null,
      notices: [],
    });
  });

  it('break follows the water rule: a hole next to water fills with water', () => {
    const { world, ctx } = scene();
    world.setBlock(3, 9, 0, Block.WATER);
    const result = applyAction(ctx, { kind: 'break', x: 2, y: 9, z: 0 }, 0);
    expect(result.ok && result.blocks).toEqual([{ x: 2, y: 9, z: 0, id: Block.WATER }]);
    // Water below does not flood the hole.
    world.setBlock(-2, 8, 0, Block.WATER);
    const dry = applyAction(ctx, { kind: 'break', x: -2, y: 9, z: 0 }, 0);
    expect(dry.ok && dry.blocks[0].id).toBe(Block.AIR);
  });

  it('break is refused as unbreakable for air, water and bedrock', () => {
    const { world, ctx } = scene();
    world.setBlock(1, 10, 0, Block.WATER);
    world.setBlock(2, 10, 0, Block.BEDROCK);
    expect(reasonOf(applyAction(ctx, { kind: 'break', x: 0, y: 11, z: 2 }, 0))).toBe('unbreakable');
    expect(reasonOf(applyAction(ctx, { kind: 'break', x: 1, y: 10, z: 0 }, 0))).toBe('unbreakable');
    expect(reasonOf(applyAction(ctx, { kind: 'break', x: 2, y: 10, z: 0 }, 0))).toBe('unbreakable');
  });

  it('block actions are refused as invalid outside the height range', () => {
    const { ctx } = scene();
    const low = { ...ctx, pose: { x: 0.5, y: 0, z: 0.5 } };
    expect(reasonOf(applyAction(low, { kind: 'break', x: 0, y: -1, z: 0 }, 0))).toBe('invalid');
    expect(reasonOf(applyAction(low, { kind: 'place', x: 0, y: -1, z: 0, slot: 0 }, 0))).toBe(
      'invalid',
    );
    const high = { ...ctx, pose: { x: 0.5, y: WORLD_HEIGHT - 2, z: 0.5 } };
    expect(reasonOf(applyAction(high, { kind: 'break', x: 0, y: WORLD_HEIGHT, z: 0 }, 0))).toBe(
      'invalid',
    );
    expect(
      reasonOf(applyAction(high, { kind: 'place', x: 0, y: WORLD_HEIGHT, z: 0, slot: 0 }, 0)),
    ).toBe('invalid');
  });

  it('block actions are refused beyond reach plus tolerance, measured from the eye', () => {
    const { world, ctx } = scene();
    // Eye at (0.5, 11.62, 0.5); block centres along +x at eye height: distance = x.
    for (let x = 1; x <= 8; x++) world.setBlock(x, 11, 0, Block.STONE);
    const near = Math.hypot(6, 11.5 - 11.62);
    expect(near).toBeLessThan(6.5);
    expect(reasonOf(applyAction(ctx, { kind: 'break', x: 6, y: 11, z: 0 }, 0))).toBe('ok');
    expect(reasonOf(applyAction(ctx, { kind: 'break', x: 7, y: 11, z: 0 }, 0))).toBe('reach');
    expect(reasonOf(applyAction(ctx, { kind: 'place', x: 6, y: 12, z: 0, slot: 0 }, 0))).toBe('ok');
    expect(reasonOf(applyAction(ctx, { kind: 'place', x: 7, y: 12, z: 0, slot: 0 }, 0))).toBe(
      'reach',
    );
    expect(reasonOf(applyAction(ctx, { kind: 'break', x: 0, y: 9, z: 100 }, 0))).toBe('reach');
  });

  it('place puts the block of the given bar slot into air or water', () => {
    const { world, ctx } = scene();
    world.setBlock(2, 10, 0, Block.WATER);
    for (let slot = 0; slot < HOTBAR_SLOTS; slot++) {
      const result = applyAction(ctx, { kind: 'place', x: 2, y: 10, z: 0, slot }, 0);
      expect(result).toEqual({
        ok: true,
        blocks: [{ x: 2, y: 10, z: 0, id: HOTBAR_BLOCKS[slot] }],
        // Creative: the bar is never used up.
        player: null,
        notices: [],
      });
    }
    expect(reasonOf(applyAction(ctx, { kind: 'place', x: 3, y: 10, z: 0, slot: 2 }, 0))).toBe('ok');
  });

  it('place is refused as occupied where a block is', () => {
    const { ctx } = scene();
    expect(reasonOf(applyAction(ctx, { kind: 'place', x: 2, y: 9, z: 0, slot: 0 }, 0))).toBe(
      'occupied',
    );
  });

  it('place is refused as occupied inside any player box', () => {
    const { ctx } = scene();
    // The acting player's own feet and head cells.
    expect(reasonOf(applyAction(ctx, { kind: 'place', x: 0, y: 10, z: 0, slot: 0 }, 0))).toBe(
      'occupied',
    );
    expect(reasonOf(applyAction(ctx, { kind: 'place', x: 0, y: 11, z: 0, slot: 0 }, 0))).toBe(
      'occupied',
    );
    // Right above the head is free.
    expect(reasonOf(applyAction(ctx, { kind: 'place', x: 0, y: 12, z: 0, slot: 0 }, 0))).toBe('ok');
    // A second player (Phase 4) blocks their cell as well.
    const other = { x: 3.5, y: 10, z: 0.5 };
    const two = { ...ctx, players: [ctx.pose, other] };
    expect(reasonOf(applyAction(two, { kind: 'place', x: 3, y: 10, z: 0, slot: 0 }, 0))).toBe(
      'occupied',
    );
    expect(reasonOf(applyAction(ctx, { kind: 'place', x: 3, y: 10, z: 0, slot: 0 }, 0))).toBe('ok');
  });

  it('place is refused as missing with an empty slot and as invalid for a non-placeable item', () => {
    const { ctx } = scene();
    const slots = [...ctx.record.slots];
    slots[0] = null;
    slots[1] = { item: Block.WATER, count: 1 };
    slots[2] = { item: Block.BEDROCK, count: 1 };
    slots[3] = { item: 300, count: 1 };
    slots[4] = { item: Block.COAL_ORE, count: 1 };
    const record = { ...ctx.record, slots };
    const at = (slot: number): string =>
      reasonOf(applyAction({ ...ctx, record }, { kind: 'place', x: 2, y: 10, z: 0, slot }, 0));
    expect(at(0)).toBe('missing');
    expect(at(1)).toBe('invalid');
    expect(at(2)).toBe('invalid');
    expect(at(3)).toBe('invalid');
    // The terrain blocks of Part A are not in the bar, but the rule would allow them.
    expect(at(4)).toBe('ok');
  });
});

describe('applyAction purity and speed', () => {
  it('never changes its inputs over 1 000 seeded random actions (Phase 3 AC2.4)', () => {
    const { world, ctx } = scene();
    const frozen = JSON.stringify([...world.cells]);
    const record = JSON.stringify(ctx.record);
    const pose = JSON.stringify(ctx.pose);
    const rng = mulberry32(7);
    const outcomes = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      const action = randomAction(rng);
      const copy = JSON.stringify(action);
      outcomes.add(reasonOf(applyAction(ctx, action, i * 16)));
      expect(JSON.stringify(action)).toBe(copy);
    }
    expect(world.sets).toBe(0);
    expect(JSON.stringify([...world.cells])).toBe(frozen);
    expect(JSON.stringify(ctx.record)).toBe(record);
    expect(JSON.stringify(ctx.pose)).toBe(pose);
    // The mix exercised accepted and refused actions.
    expect(outcomes.has('ok')).toBe(true);
    expect(outcomes.has('occupied')).toBe(true);
    expect(outcomes.has('unbreakable')).toBe(true);
  });
});

describe('LocalSession (Phase 3 AC2.5)', () => {
  function setup() {
    const { world, ctx } = scene();
    const log: string[] = [];
    const results: ActionResult[] = [];
    let now = 0;
    const listener: SessionListener = {
      onBlocks: (changes) =>
        log.push(`blocks ${changes.map((c) => `${c.x},${c.y},${c.z}=${c.id}`)}`),
      onPlayer: (record) => log.push(`player ${record.selectedSlot}`),
      onResult: (action, result) => {
        log.push(`result ${action.kind} ${reasonOf(result)}`);
        results.push(result);
      },
    };
    const session = new LocalSession(
      { world, mode: 'creative', pose: () => ctx.pose, nowMs: () => now++ },
      ctx.record,
      listener,
    );
    return { world, session, log, results, record: ctx.record };
  }

  it('applies a valid action and reports blocks, then the result', () => {
    const { world, session, log } = setup();
    session.submit({ kind: 'break', x: 2, y: 9, z: 0 });
    expect(world.getBlock(2, 9, 0)).toBe(Block.AIR);
    expect(log).toEqual(['blocks 2,9,0=0', 'result break ok']);
    log.length = 0;
    session.submit({ kind: 'place', x: 2, y: 9, z: 0, slot: 7 });
    expect(world.getBlock(2, 9, 0)).toBe(Block.BRICKS);
    expect(log).toEqual([`blocks 2,9,0=${Block.BRICKS}`, 'result place ok']);
  });

  it('keeps the confirmed record and reports its changes', () => {
    const { session, log, record } = setup();
    expect(session.record).toBe(record);
    session.submit({ kind: 'selectSlot', slot: 5 });
    expect(session.record.selectedSlot).toBe(5);
    expect(session.record).not.toBe(record);
    expect(record.selectedSlot).toBe(0);
    expect(log).toEqual(['player 5', 'result selectSlot ok']);
  });

  it('reports a rejected action and changes nothing', () => {
    const { world, session, log, record } = setup();
    const before = JSON.stringify([...world.cells]);
    session.submit({ kind: 'break', x: 0, y: 9, z: 100 });
    session.submit({ kind: 'place', x: 0, y: 10, z: 0, slot: 0 });
    // Not an action at all: the session decodes whatever it is given.
    session.submit({ kind: 'break', x: 0.5, y: 9, z: 0 });
    session.submit({ kind: 'explode' } as unknown as Action);
    expect(log).toEqual([
      'result break reach',
      'result place occupied',
      'result break invalid',
      'result explode invalid',
    ]);
    expect(world.sets).toBe(0);
    expect(JSON.stringify([...world.cells])).toBe(before);
    expect(session.record).toBe(record);
  });
});

describe('leaf decay in a log break (Camp 1a AC1.4)', () => {
  /** A one-log tree at (0, 10..12, 2) with a 3 × 3 leaf layer at y 12 and 13. */
  function tree(): ReturnType<typeof scene> {
    const s = scene();
    for (let y = 10; y <= 12; y++) s.world.setBlock(0, y, 2, Block.LOG);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx !== 0 || dz !== 0) s.world.setBlock(dx, 12, 2 + dz, Block.LEAVES);
        s.world.setBlock(dx, 13, 2 + dz, Block.LEAVES);
      }
    }
    return s;
  }

  it('Creative: the broken log, then the leaves it held, ordered by y, z, x', () => {
    const { ctx } = tree();
    // The two lower logs go first: the top log still holds the canopy.
    const lower = applyAction(ctx, { kind: 'break', x: 0, y: 10, z: 2 }, 0);
    expect(lower.ok && lower.blocks).toEqual([{ x: 0, y: 10, z: 2, id: Block.AIR }]);
    const top = applyAction(ctx, { kind: 'break', x: 0, y: 12, z: 2 }, 0);
    // The log below still holds the leaves next to it; only leaves out of its reach go.
    expect(top.ok && top.blocks[0]).toEqual({ x: 0, y: 12, z: 2, id: Block.AIR });
    expect(top.ok && top.blocks.slice(1).every((c) => c.id === Block.AIR)).toBe(true);
  });

  it('removes the whole canopy with the last log, and does not mutate the inputs', () => {
    const { world, ctx } = tree();
    world.setBlock(0, 10, 2, Block.AIR);
    world.setBlock(0, 11, 2, Block.AIR);
    const snapshot = JSON.stringify([...world.cells]);
    const record = JSON.stringify(ctx.record);
    const result = applyAction(ctx, { kind: 'break', x: 0, y: 12, z: 2 }, 0);
    expect(JSON.stringify([...world.cells])).toBe(snapshot);
    expect(JSON.stringify(ctx.record)).toBe(record);
    if (!result.ok) throw new Error('refused');
    // The log, then 8 leaves at y 12 and 9 at y 13.
    expect(result.blocks.length).toBe(1 + 8 + 9);
    const leaves = result.blocks.slice(1);
    const sorted = [...leaves].sort((p, q) => p.y - q.y || p.z - q.z || p.x - q.x);
    expect(leaves).toEqual(sorted);
    expect(result.notices).toEqual([]);
    expect(result.player).toBeNull();
  });

  it('Adventure: the inventory changes only by the log, with no notice for leaves', () => {
    const { world, ctx } = tree();
    world.setBlock(0, 10, 2, Block.AIR);
    world.setBlock(0, 11, 2, Block.AIR);
    const record = createPlayerRecord('gathering');
    const gathering = { ...ctx, mode: 'gathering' as const, record };
    const started = applyAction(gathering, { kind: 'startBreak', x: 0, y: 12, z: 2 }, 0);
    if (!started.ok || !started.player) throw new Error('startBreak refused');
    const result = applyAction(
      { ...gathering, record: started.player },
      { kind: 'break', x: 0, y: 12, z: 2 },
      60_000,
    );
    if (!result.ok || !result.player) throw new Error('refused');
    expect(result.blocks.length).toBe(18);
    expect(result.notices).toEqual([{ item: Block.LOG, count: 1 }]);
    const items = result.player.slots.filter((s) => s !== null);
    expect(items).toEqual([{ item: Block.LOG, count: 1 }]);
  });

  it('keeps a leaf the sessions or the story protect, and breaking leaves decays nothing', () => {
    const { world, ctx } = tree();
    world.setBlock(0, 10, 2, Block.AIR);
    world.setBlock(0, 11, 2, Block.AIR);
    const kept = applyAction(
      {
        ...ctx,
        keepLeaf: (x, y, z) => x === 1 && y === 12 && z === 2,
        protectedAt: (x, y) => x === -1 && y === 13,
      },
      { kind: 'break', x: 0, y: 12, z: 2 },
      0,
    );
    if (!kept.ok) throw new Error('refused');
    const cells = kept.blocks.map((c) => `${c.x},${c.y},${c.z}`);
    expect(cells).not.toContain('1,12,2');
    expect(cells).not.toContain('-1,13,1');
    expect(kept.blocks.length).toBe(18 - 1 - 3);
    const leaf = applyAction(ctx, { kind: 'break', x: 1, y: 12, z: 2 }, 0);
    expect(leaf.ok && leaf.blocks).toEqual([{ x: 1, y: 12, z: 2, id: Block.AIR }]);
  });
});

describe('LocalSession keeps placed leaves (Camp 1a AC1.3)', () => {
  it('a leaf in the world edits stays when the log goes; the others decay', () => {
    const { world } = scene();
    const edits = new Map<string, Map<number, number>>();
    const host = {
      world: {
        getBlock: (x: number, y: number, z: number) => world.getBlock(x, y, z),
        setBlock: (x: number, y: number, z: number, id: number) => {
          world.setBlock(x, y, z, id);
          const key = chunkKey(toChunkCoord(x), toChunkCoord(z));
          const chunk = edits.get(key) ?? new Map<number, number>();
          chunk.set(blockIndex(toLocalCoord(x), y, toLocalCoord(z)), id);
          edits.set(key, chunk);
          return true;
        },
        edits,
      },
      mode: 'creative' as const,
      pose: () => ({ x: 0.5, y: 10, z: 0.5 }),
      nowMs: () => 0,
    };
    // Generated: a log with leaves around it (written past the edits). Placed: one more leaf.
    world.cells.set('0,10,2', Block.LOG);
    for (const x of [-1, 1]) world.cells.set(`${x},10,2`, Block.LEAVES);
    world.cells.set('0,11,2', Block.LEAVES);
    host.world.setBlock(1, 11, 2, Block.LEAVES);
    const session = new LocalSession(host, createPlayerRecord('creative'), {
      onBlocks: () => undefined,
      onPlayer: () => undefined,
      onResult: () => undefined,
    });
    session.submit({ kind: 'break', x: 0, y: 10, z: 2 });
    expect(world.getBlock(0, 10, 2)).toBe(Block.AIR);
    expect(world.getBlock(-1, 10, 2)).toBe(Block.AIR);
    expect(world.getBlock(1, 10, 2)).toBe(Block.AIR);
    expect(world.getBlock(0, 11, 2)).toBe(Block.AIR);
    expect(world.getBlock(1, 11, 2)).toBe(Block.LEAVES);
  });
});
