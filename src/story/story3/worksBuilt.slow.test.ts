// Trial 1e: the Old Works as built: light by day and night, the ways in and out, the walls against jumps.
import { describe, expect, it } from 'vitest';
import { type WalkWorld, isStanding, walkTo } from '../../bot/walk';
import { stretchReadout } from '../../combat/darkRun';
import {
  FALL_FREE_BLOCKS,
  HEALTH_CAP,
  MURKLING_BITE,
  SAFE_LIGHT,
  SIM_DT,
  STORY_MARGIN,
} from '../../game/config';
import { fallDamage } from '../../health/health';
import { safeLight } from '../../enemies/safeLight';
import { stepPlayer } from '../../player/physics';
import { createPlayer } from '../../player/player';
import { Block } from '../../world/blocks';
import { blockOf } from '../../world/light/lightRules';
import type { World } from '../../world/World';
import { inBox } from '../areas';
import { layoutOf } from '../baseLayout';
import { checkSockets } from '../sockets';
import { STORY3_SEED } from './site';
import { STORY_3_TRIAL } from './trial';
import {
  type Cell,
  type WorksState,
  undercroftSite,
  worksMarker,
  worksWorld,
} from '../../testing/worksSite';

const OPEN: WorksState = { on: ['yard-door', 'span-1', 'span-2'] };
const UNDER_LIT = ['works.under-cup-1', 'works.under-cup-2'] as const;
const layout = layoutOf(STORY_3_TRIAL);
const walkOf = (world: World): WalkWorld => ({ block: (x, y, z) => world.getBlock(x, y, z) });
const at = ([x, y, z]: Cell) => ({ x, y, z });
const start = at(worksMarker('gate.start').from);

/** The Undercroft's straight way: the first run's middle line, then the second's. */
function straightWay(): Cell[] {
  const one = worksMarker('works.run-1');
  const two = worksMarker('works.run-2');
  const [sx, y, sz] = worksMarker('works.sun').from;
  const way: Cell[] = [];
  for (let z = one.from[2]; z <= sz; z++) way.push([sx, y, z]);
  for (let x = sx + 1; x <= two.to[0]; x++) way.push([x, y, sz]);
  return way;
}

/** Lengths of the dark stretches of the straight way. */
function darkRuns(world: World, day: boolean): number[] {
  const out: number[] = [];
  let n = 0;
  for (const [x, y, z] of straightWay()) {
    if (safeLight(world.getLight(x, y, z) ?? 0, day)) {
      if (n > 0) out.push(n);
      n = 0;
    } else n++;
  }
  if (n > 0) out.push(n);
  return out;
}

/** Every standing cell reached on foot, any drop allowed. */
function reached(
  world: World,
  from: { x: number; y: number; z: number },
  box: { from: Cell; to: Cell },
): Cell[] {
  const out: Cell[] = [];
  walkTo(
    walkOf(world),
    from,
    (x, y, z) => {
      out.push([x, y, z]);
      return false;
    },
    { minX: box.from[0], maxX: box.to[0], minZ: box.from[2], maxZ: box.to[2] },
  );
  return out;
}

const key = (c: Cell): string => c.join(',');
const site = {
  from: [worksMarker('gate.all').from[0], 0, worksMarker('works.all').from[2]] as Cell,
  to: worksMarker('works.all').to,
};

/** How far the front edge of a running jump gets while it falls `drop` blocks (measured, blocks). */
function jumpRange(drop: number): number {
  let best = 0;
  for (let delay = 20; delay < 40; delay++) {
    const edge = { isSolidAt: (x: number, y: number) => x < 0 && y < 100, isWaterAt: () => false };
    const p = createPlayer(-3.5, 100, 0.5);
    p.yaw = -Math.PI / 2;
    p.onGround = true;
    for (let i = 0; i < 400; i++) {
      stepPlayer(
        p,
        { forward: 1, strafe: 0, jump: i >= delay, sprint: true, descend: false },
        edge,
        SIM_DT,
      );
      if (p.x > 0.3 && p.y <= 100 - drop && p.vy <= 0) {
        best = Math.max(best, p.x + 0.3);
        break;
      }
    }
  }
  return best;
}

describe('Trial 1e: the light of the Undercroft', () => {
  it('Trial 1e AC5.2: by day two runs of exactly 4 dark cells, by night one long one', () => {
    const world = worksWorld({ ...OPEN, lit: UNDER_LIT });
    expect(darkRuns(world, true)).toEqual([4, 4]);
    const night = darkRuns(world, false);
    expect(night).toHaveLength(1);
    expect(night[0]).toBeGreaterThan(20);
    expect(world.verifyLight()).toBe(0);
  });

  it('Trial 1e AC5.3: the torch at the window gives 8 on the ledge; by day the ledge is dark without it', () => {
    const [x, y, z] = worksMarker('works.ledge-lit').from;
    expect(worksMarker('works.walk-cup-1').from[1] - 1 - y).toBe(5);
    const dark = worksWorld(OPEN);
    expect(safeLight(dark.getLight(x, y, z) ?? 0, true)).toBe(false);
    const lit = worksWorld({ ...OPEN, lit: ['works.window-cup'] });
    expect(blockOf(lit.getLight(x, y, z) ?? 0)).toBe(SAFE_LIGHT);
  });
});

describe('Trial 1e: the ways through the Works', () => {
  it('Trial 1e AC5.4: from every cell a player gets to, a way on foot leads back out of the gate', () => {
    const states: WorksState[] = [{}, { on: ['yard-door'] }, { on: ['yard-door', 'span-1'] }, OPEN];
    for (const state of states) {
      const world = worksWorld(state);
      const cells = reached(world, start, site);
      // Backwards from the gate, over the cells found: a cell whose step leads to a good one is good.
      const good = new Set<string>([key([start.x, start.y, start.z])]);
      const steps = new Map<string, string[]>();
      for (const c of cells) {
        const next: string[] = [];
        walkTo(
          walkOf(world),
          at(c),
          (x, y, z) => {
            if (key([x, y, z]) !== key(c)) next.push(key([x, y, z]));
            return next.length >= 12;
          },
          { maxCells: 13 },
        );
        for (const n of next) steps.set(n, [...(steps.get(n) ?? []), key(c)]);
      }
      const queue = [...good];
      for (let k = queue.pop(); k !== undefined; k = queue.pop()) {
        for (const c of steps.get(k) ?? []) {
          if (good.has(c)) continue;
          good.add(c);
          queue.push(c);
        }
      }
      expect(cells.filter((c) => !good.has(key(c)))).toEqual([]);
      const inside = (m: string): boolean => cells.some((c) => inBox(worksMarker(m), ...c));
      // The cleft is always reached (by its stair); the walk behind the door, the far side by the spans only.
      expect(inside('works.cleft')).toBe(true);
      expect(inside('works.bunkhouse')).toBe(state === OPEN);
      expect(inside('works.stair-foot')).toBe(state === OPEN);
      expect(inside('works.far-yard')).toBe(false);
      expect(cells.some((c) => key(c) === key(worksMarker('works.stair-head').from))).toBe(
        state === OPEN,
      );
    }
  });

  it('Trial 1e AC5.5: no jump gets over the walls or the gaps, from no pillar and no tree', () => {
    const world = worksWorld(OPEN);
    const walk = walkOf(world);
    // The gaps of the walk: each longer than a jump from one block higher.
    const span = worksMarker('works.span-1');
    expect(span.to[0] - span.from[0] + 1).toBeGreaterThan(jumpRange(1));
    // The longest fall somebody survives with the fullest health.
    const longest = HEALTH_CAP - 1 + FALL_FREE_BLOCKS;
    expect(fallDamage(longest)).toBeLessThan(HEALTH_CAP);
    const range = Array.from({ length: longest + 1 }, (_, d) => jumpRange(d));
    const zone = layout.areas.find((a) => a.id === 'yard-zone');
    const works = worksMarker('works.all');
    const gapTo = (x: number, z: number): number =>
      Math.max(
        works.from[0] - x - 1,
        x - works.to[0] - 1,
        works.from[2] - z - 1,
        z - works.to[2] - 1,
      );
    const zoned = (x: number, z: number): boolean =>
      zone?.boxes.some((b) => x >= b.from[0] && x <= b.to[0] && z >= b.from[2] && z <= b.to[2]) ??
      false;
    // Where a player may build is farther from the Works than any such fall carries.
    const near: string[] = [];
    // What stands in the protected ring (trees, slopes, the yard's own walls) and what a jump from there reaches.
    const ring: Cell[] = [];
    for (let z = works.from[2] - 30; z <= works.to[2] + 30; z++) {
      for (let x = works.from[0] - 40; x <= works.to[0] + 30; x++) {
        const gap = gapTo(x, z);
        if (gap < 0) continue;
        if (!zoned(x, z)) {
          if (gap <= range[longest]) near.push(`${x},${z}`);
          continue;
        }
        if (gap > range[longest]) continue;
        for (let y = 49; y < 80; y++) if (isStanding(walk, x, y, z)) ring.push([x, y, z]);
        // Leaves are no `support` for the walk check, but a player stands on them.
        for (let y = 49; y < 80; y++)
          if (world.getBlock(x, y - 1, z) === Block.LEAVES && world.getBlock(x, y, z) === Block.AIR)
            ring.push([x, y, z]);
      }
    }
    expect(near).toEqual([]);
    // The Works' outer wall, its top cells.
    const over: string[] = [];
    for (const [x, y, z] of ring) {
      const wx = Math.min(Math.max(x, works.from[0]), works.to[0]);
      const wz = Math.min(Math.max(z, works.from[2]), works.to[2]);
      let top = works.to[1];
      while (world.getBlock(wx, top, wz) === Block.AIR) top--;
      // A jump rises one block and a quarter: the wall's top must lie two or more above the feet.
      if (top + 1 - y < 2) over.push(`${x},${y},${z}: wall to ${top}`);
    }
    expect(over).toEqual([]);
    expect(STORY_MARGIN).toBeGreaterThan(range[1]);
  });

  it('Trial 1e AC5.6: a fall from the walk into the cleft costs 8', () => {
    const feet = worksMarker('works.stair-head').from[1];
    expect(fallDamage(feet - worksMarker('works.cleft').from[1])).toBe(8);
  });

  it('every cup can be filled by hand', () => {
    expect(checkSockets(STORY_3_TRIAL).problems).toEqual([]);
  });
});

describe('Trial 1e: Murklings in the real Undercroft', () => {
  it.each([0, 1])('by day stretch %i costs 3 as the median, never more', (index) => {
    const site = undercroftSite(UNDER_LIT, 0.2);
    const r = stretchReadout({ site, index, gait: 'sprint', weapon: null }, STORY3_SEED, 100);
    expect(r.medianDark).toBe(4);
    expect(r.medianLost).toBe(MURKLING_BITE);
    expect(r.maxLost).toBe(MURKLING_BITE);
    expect(r.safeBites).toBe(0);
  });
});
