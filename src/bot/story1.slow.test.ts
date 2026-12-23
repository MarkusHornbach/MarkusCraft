// Story 1b AC2.2, AC2.5, AC2.6: the chapter `story-1` is walkable from its start and the bot finishes it.
import { describe, expect, it } from 'vitest';
import { BOT_MIN_HEALTH, FALL_FREE_BLOCKS, PLAYER_EYE_HEIGHT, REACH } from '../game/config';
import { ScenarioBlocks } from '../scenarios/blocks';
import { layoutOf } from '../story/baseLayout';
import { refCell } from '../story/layout';
import { STORY_1 } from '../story/story1/story1';
import { Block } from '../world/blocks';
import { runStoryBot } from './story';
import { walkTo } from './walk';

const layout = layoutOf(STORY_1);

function cellOf(marker: string): [number, number, number] {
  const c = refCell(marker, layout);
  if (!c) throw new Error(`no marker ${marker}`);
  return [c[0], c[1], c[2]];
}

/** A standing cell whose eye is within reach of the cell's centre (and above it, `above`). */
function within(target: [number, number, number], above = false) {
  const [tx, ty, tz] = target;
  return (x: number, y: number, z: number): boolean => {
    const eye = y + PLAYER_EYE_HEIGHT;
    if (above && eye <= ty) return false;
    return Math.hypot(x - tx, eye - (ty + 0.5), z - tz) <= REACH;
  };
}

describe('Story 1b AC2.2: every place of story-1 is reachable on foot', () => {
  const blocks = new ScenarioBlocks(STORY_1.seed, {
    version: 5,
    story: STORY_1.id,
    base: STORY_1.base,
  });
  const world = { block: (x: number, y: number, z: number) => blocks.get(x, y, z) };
  const [sx, sy, sz] = layout.start;
  const reach = (goal: (x: number, y: number, z: number) => boolean): number | null =>
    walkTo(world, { x: sx, y: sy, z: sz }, goal, { maxCells: 600_000, maxDrop: FALL_FREE_BLOCKS });

  it('Story 1b AC2.2: from the start, the board, the three stones, the beacon stone, the oak chest', () => {
    for (const m of ['station.board', 'shore.stone', 'wood.stone', 'ridge.stone', 'beacon.stone']) {
      expect(reach(within(cellOf(m))), m).not.toBeNull();
    }
    expect(reach(within(cellOf('oak.chest'))), 'oak.chest').not.toBeNull();
    // The seal stands: the hall is closed, but the door cell before it is reachable.
    const [dx, dy, dz] = cellOf('barrow.door');
    expect(reach((x, y, z) => x === dx && y === dy && z === dz)).not.toBeNull();
    const hall = layout.markers.get('barrow.hall');
    if (!hall) throw new Error('no hall');
    const inHall = (x: number, y: number, z: number) =>
      x >= hall.from[0] &&
      x <= hall.to[0] &&
      y >= hall.from[1] &&
      y <= hall.to[1] &&
      z >= hall.from[2] &&
      z <= hall.to[2];
    expect(reach(inHall)).toBeNull();
  });

  it('Story 1b AC2.2: once the seal is broken, the hall, the cache and the note; the cup and home', () => {
    const seal = layout.markers.get('barrow.seal');
    if (!seal) throw new Error('no seal');
    for (let x = seal.from[0]; x <= seal.to[0]; x++)
      for (let y = seal.from[1]; y <= seal.to[1]; y++)
        for (let z = seal.from[2]; z <= seal.to[2]; z++) {
          expect(blocks.get(x, y, z)).toBe(Block.PLANKS);
          blocks.set(x, y, z, Block.AIR);
        }
    const hall = layout.markers.get('barrow.hall');
    if (!hall) throw new Error('no hall');
    expect(
      reach(
        (x, y, z) =>
          x >= hall.from[0] &&
          x <= hall.to[0] &&
          y === hall.from[1] &&
          z >= hall.from[2] &&
          z <= hall.to[2],
      ),
    ).not.toBeNull();
    expect(reach(within(cellOf('barrow.chest'))), 'cache').not.toBeNull();
    expect(reach(within(cellOf('barrow.note'))), 'note').not.toBeNull();
    // The cup: from a cell whose eye is above the pillar's top face.
    expect(reach(within(cellOf('beacon.cup'), true)), 'cup').not.toBeNull();
    const [cx, cy, cz] = cellOf('beacon.cup');
    expect(blocks.get(cx, cy, cz)).toBe(Block.AIR);
    expect(blocks.get(cx, cy - 1, cz)).toBe(Block.WARDSTONE_BRICKS);
  });
});

describe('Story 1b AC2.5, AC2.6: the bot plays story-1', () => {
  it('Story 1b AC2.5: completes the book, no refusal, no death, health ≥ 8, light 0, every flag', () => {
    const run = runStoryBot('story-1');
    expect(run.error).toBeNull();
    expect(run.completed).toBe(true);
    expect(run.died).toBeNull();
    expect(run.lowestHealth).toBeGreaterThanOrEqual(BOT_MIN_HEALTH);
    expect(run.lightErrors).toBe(0);
    expect(run.done).toEqual([1000, 1001, 1002, 1003, 1004, 1005, 1006]);
    const expected = [
      'barrow.entered',
      'barrow.open',
      'beacon.lit',
      'blade.taken',
      'board.read',
      'hill.cleared',
      'stone.ridge',
      'stone.shore',
      'stone.wood',
      'stones.read',
      'tale.ended',
      ...STORY_1.triggers.map((t) => `once.${t.id}`),
    ];
    for (const f of expected) expect(run.flags, f).toContain(f);
    expect(run.said).toEqual(STORY_1.triggers.flatMap((t) => (t.say ? [t.say.en] : [])));
    expect(run.solved.blockAt).toBe(1);
    expect(run.solved.chest).toBeGreaterThanOrEqual(1);
    // AC2.6: 120–600 s of bot time for the whole book.
    expect(run.totalMs).toBeGreaterThanOrEqual(120_000);
    expect(run.totalMs).toBeLessThanOrEqual(600_000);
    expect(run.taskMs.map((t) => t.task)).toEqual(run.done);
  });
});
