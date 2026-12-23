// Story 2b/2c AC2.3, AC2.4, AC3.1, AC3.3: the book of `story-2` is reachable from the start, every secret
// with the walk, dig or build the content file names, and the bot plays them through.
import { describe, expect, it } from 'vitest';
import { BOT_MIN_HEALTH, FALL_FREE_BLOCKS, PLAYER_EYE_HEIGHT, REACH } from '../game/config';
import { ScenarioBlocks } from '../scenarios/blocks';
import { layoutOf } from '../story/baseLayout';
import { refCell } from '../story/layout';
import { storyTables } from '../story/story';
import { STORY_2 } from '../story/story2/story2';
import { Block } from '../world/blocks';
import { pacingChecks, pacingOf } from './pacing';
import { runStoryBot } from './story';
import { walkTo } from './walk';

type Cell = [number, number, number];
type Goal = (x: number, y: number, z: number) => boolean;

const layout = layoutOf(STORY_2);

function cellOf(marker: string): Cell {
  const c = refCell(marker, layout);
  if (!c) throw new Error(`no marker ${marker}`);
  return [c[0], c[1], c[2]];
}

function boxCells(marker: string): Cell[] {
  const box = layout.markers.get(marker);
  if (!box) throw new Error(`no marker ${marker}`);
  const cells: Cell[] = [];
  for (let x = Math.min(box.from[0], box.to[0]); x <= Math.max(box.from[0], box.to[0]); x++)
    for (let y = Math.min(box.from[1], box.to[1]); y <= Math.max(box.from[1], box.to[1]); y++)
      for (let z = Math.min(box.from[2], box.to[2]); z <= Math.max(box.from[2], box.to[2]); z++)
        cells.push([x, y, z]);
  return cells;
}

/** A standing cell whose eye is within reach of the cell's centre (and above it, `above`). */
function within([tx, ty, tz]: Cell, above = false): Goal {
  return (x, y, z) => {
    const eye = y + PLAYER_EYE_HEIGHT;
    if (above && eye <= ty + 1) return false;
    return Math.hypot(x + 0.5 - (tx + 0.5), eye - (ty + 0.5), z + 0.5 - (tz + 0.5)) <= REACH;
  };
}

/** A standing cell beside the cell (a reach through a wall does not count). */
function beside([tx, ty, tz]: Cell): Goal {
  return (x, y, z) => Math.abs(x - tx) + Math.abs(z - tz) <= 2 && y >= ty - 1 && y <= ty;
}

function inBox(marker: string): Goal {
  const cells = new Set(boxCells(marker).map((c) => c.join(',')));
  return (x, y, z) => cells.has(`${x},${y},${z}`);
}

describe('Story 2b AC2.3: chapters 1–3 and every secret of story-2 are reachable', () => {
  const blocks = new ScenarioBlocks(STORY_2.seed, {
    version: 5,
    story: STORY_2.id,
    base: STORY_2.base,
  });
  const world = { block: (x: number, y: number, z: number) => blocks.get(x, y, z) };
  const [sx, sy, sz] = layout.start;
  const reach = (goal: Goal): number | null =>
    walkTo(world, { x: sx, y: sy, z: sz }, goal, {
      maxCells: 2_000_000,
      maxDrop: FALL_FREE_BLOCKS,
    });
  const dig = (cells: Cell[], expected: number): void => {
    for (const [x, y, z] of cells) {
      expect(blocks.get(x, y, z), `${x},${y},${z}`).toBe(expected);
      blocks.set(x, y, z, Block.AIR);
    }
  };

  it('Story 2b AC2.3: the hold, its ledger, bench and hearth; the meadow and its stone', () => {
    for (const m of ['hold.ledger', 'hold.bench', 'hold.hearth', 'meadow.stone']) {
      expect(reach(within(cellOf(m))), m).not.toBeNull();
    }
    expect(reach(inBox('meadow.ring')), 'meadow.ring').not.toBeNull();
    // The stair is built from the ground, bottom-up; the cup only from its top.
    expect(reach(within(cellOf('meadow.stair-1'))), 'stair-1').not.toBeNull();
    expect(reach(within(cellOf('meadow.cup'), true)), 'cup before').toBeNull();
    for (let i = 1; i <= 6; i++) {
      const [x, y, z] = cellOf(`meadow.stair-${i}`);
      expect(blocks.get(x, y, z)).toBe(Block.AIR);
      blocks.set(x, y, z, Block.STONE);
    }
    expect(reach(within(cellOf('meadow.cup'), true)), 'cup').not.toBeNull();
  });

  it('Story 2b AC2.3: the adit on foot: its mouth, hall, slate and ore', () => {
    expect(reach(within(cellOf('adit.mouth'))), 'mouth').not.toBeNull();
    expect(reach(inBox('adit.hall')), 'hall').not.toBeNull();
    expect(reach(within(cellOf('adit.note'))), 'note').not.toBeNull();
    // The hall's walls (its box grown by one) hold the eight ore cells.
    const hall = boxCells('adit.hall');
    const lo = [0, 1, 2].map((a) => Math.min(...hall.map((c) => c[a])) - 1);
    const hi = [0, 1, 2].map((a) => Math.max(...hall.map((c) => c[a])) + 1);
    let ore = 0;
    for (let x = lo[0]; x <= hi[0]; x++)
      for (let y = lo[1]; y <= hi[1]; y++)
        for (let z = lo[2]; z <= hi[2]; z++) if (blocks.get(x, y, z) === Block.IRON_ORE) ore++;
    expect(ore).toBeGreaterThanOrEqual(8);
  });

  it('Story 2b AC2.3: the secrets on foot: the tree, the cairn, the cleft, the grove', () => {
    for (const m of ['tree.s1', 'cairn.s2', 'cleft.s6', 'grove.s7']) {
      expect(reach(within(cellOf(m))), m).not.toBeNull();
    }
  });

  it('Story 2b AC2.3: the secrets behind a dig or a build', () => {
    // S3: the drift's three stone cells.
    expect(reach(beside(cellOf('adit.s3'))), 's3 sealed').toBeNull();
    dig(boxCells('adit.drift'), Block.STONE);
    expect(reach(beside(cellOf('adit.s3'))), 's3').not.toBeNull();
    // S4: two sand cells over the buried chest.
    const [kx, ky, kz] = cellOf('skiff.s4');
    expect(blocks.get(kx, ky, kz)).toBe(Block.CHEST);
    dig(
      [
        [kx, ky + 2, kz],
        [kx, ky + 1, kz],
      ],
      Block.SAND,
    );
    expect(reach(within(cellOf('skiff.s4'), true)), 's4').not.toBeNull();
    // S5: three blocks up the hatch column from the inner stair's top.
    const [hx, hy, hz] = cellOf('lookout.hatch');
    expect(
      reach((x, y, z) => x === hx && y === hy - 2 && z === hz),
      'stair top',
    ).not.toBeNull();
    // A pillar (the walk check does not build): the column is free, and its top stands in
    // the top room with the chest in reach.
    for (let y = hy - 2; y <= hy + 2; y++) expect(blocks.get(hx, y, hz)).toBe(Block.AIR);
    expect(blocks.get(hx, hy - 3, hz)).not.toBe(Block.AIR);
    expect(within(cellOf('lookout.s5'))(hx, hy + 1, hz), 's5').toBe(true);
    // S8: the undercroft's gap of stone bricks.
    expect(reach(beside(cellOf('far.s8'))), 's8 sealed').toBeNull();
    dig(boxCells('far.gap'), Block.STONE_BRICKS);
    expect(reach(beside(cellOf('far.s8'))), 's8').not.toBeNull();
    // S9: three cells down from the ring's centre.
    const [rx, ry, rz] = cellOf('ring.centre');
    expect(
      reach((x, y, z) => x === rx && y === ry + 1 && z === rz),
      'ring centre',
    ).not.toBeNull();
    for (let i = 0; i < 3; i++) blocks.set(rx, ry - i, rz, Block.AIR);
    expect(reach(within(cellOf('ring.s9'))), 's9').not.toBeNull();
  });
});

describe('Story 2c AC3.1, AC3.3: the later places of story-2 are reachable', () => {
  const blocks = new ScenarioBlocks(STORY_2.seed, {
    version: 5,
    story: STORY_2.id,
    base: STORY_2.base,
  });
  const world = { block: (x: number, y: number, z: number) => blocks.get(x, y, z) };
  const [sx, sy, sz] = layout.start;
  const reach = (goal: Goal): number | null =>
    walkTo(world, { x: sx, y: sy, z: sz }, goal, {
      maxCells: 4_000_000,
      maxDrop: FALL_FREE_BLOCKS,
    });

  it('Story 2c AC3.3: the stones and the Far Light on foot; the Cleft and the Ridge Light only past the span', () => {
    for (const m of ['grove.stone', 'far.stone', 'cleft.post']) {
      expect(reach(within(cellOf(m))), m).not.toBeNull();
    }
    // The Far Light's stair is intact: its cup is reached from the top step.
    expect(reach(within(cellOf('far.cup'), true)), 'far.cup').not.toBeNull();
    // The Cleft is no wall: a fall into it is survivable and its stair climbs out (secret S6),
    // so the bridge is the book's task and the clean way, not the only one. With the seven
    // planks laid the Ridge Light is reached too.
    for (let i = 1; i <= 7; i++) {
      const [x, y, z] = cellOf(`cleft.span-${i}`);
      blocks.set(x, y, z, Block.PLANKS);
    }
    expect(reach(within(cellOf('ridge.stone'))), 'ridge after the bridge').not.toBeNull();
  });
});

describe('Story 2c AC3.1: the bot plays the whole book of story-2', () => {
  it('Story 2c AC3.1: completes it, no refusal, no death, health ≥ 8, light 0; P3–P7, P10, P12', () => {
    const run = runStoryBot('story-2');
    expect(run.error).toBeNull();
    expect(run.completed).toBe(true);
    expect(run.died).toBeNull();
    expect(run.lowestHealth).toBeGreaterThanOrEqual(BOT_MIN_HEALTH);
    expect(run.lightErrors).toBe(0);
    expect(run.done).toEqual(STORY_2.book.tasks.map((t) => t.id));
    // The hint chain (Polish 4b) is the player's to ask for; the bot never reads for hints.
    for (const t of STORY_2.triggers.filter((x) => !x.id.startsWith('hint-')))
      expect(run.flags, t.id).toContain(`once.${t.id}`);
    expect(run.flags).toContain('road.open');
    // Every notice once; their order follows the book's task order (the crown comes before
    // the Far Light road is cleared), not the trigger table's.
    expect([...run.said].sort()).toEqual(
      STORY_2.triggers.flatMap((t) => (t.say ? [t.say.en] : [])).sort(),
    );
    expect(run.taskMs.map((t) => t.task)).toEqual(run.done);
    expect(run.zoneVisits).toBe(0);
    // The measured length (docs/story-2c-report.md): 2 580 s, P1 asks 3 860–4 560 s. The
    // owner decides the length target after 2c, so P1, P2, P4 and P8 are reported, not
    // asserted; this band only catches a change of the book that moves the total widely.
    expect(run.totalMs).toBeGreaterThanOrEqual(2_000_000);
    expect(run.totalMs).toBeLessThanOrEqual(3_200_000);
    const checks = pacingChecks(pacingOf(run, storyTables(STORY_2)), run);
    for (const id of ['P3', 'P5', 'P6', 'P7', 'P10', 'P12']) {
      const check = checks.find((c) => c.id === id);
      expect(check?.ok, check?.text).toBe(true);
    }
  }, 300_000); // about 55 s here, 150 to 215 s on CI under coverage (the limit of 180 s was too tight, Polish 4b report); the pass default is 60 s
});
