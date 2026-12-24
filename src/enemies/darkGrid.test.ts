// Story 3 H3: the grid of a dark area worked out by parts and by budget equals the whole one.
import { describe, expect, it } from 'vitest';
import type { CreatureWorld } from '../creatures/creaturePhysics';
import { DARK_GRID_BUDGET } from '../game/config';
import { darkAreasOf } from '../story/dark';
import { STORY_3_TRIAL } from '../story/story3/trial';
import { LOWFIRE_GROUND } from '../testing/homeGround';
import { HOME_DARK, homeMarker, homeSite } from '../testing/homeSite';
import { undercroftSite } from '../testing/worksSite';
import { mulberry32 } from '../util/rng';
import { Block } from '../world/blocks';
import type { World } from '../world/World';
import { DarkGrid } from './darkGrid';

/** Ticks an edit may take until the new grid answers (plan, H3). */
const TICKS_MAX = 15;

const [BX, BY, BZ] = LOWFIRE_GROUND.bowl;
const BEFORE_THE_BOWL = [BX, BY, BZ + 2] as const;

/** Everything a grid answers, cell by cell. */
function answers(g: DarkGrid): string[] {
  const out = [`${g.homeCount} homes, ${g.pockets} pockets`];
  for (let i = 0; i < g.sx * g.sy * g.sz; i++) {
    if (g.cellAt(g.xOf(i), g.yOf(i), g.zOf(i)) < 0) continue;
    out.push([i, g.isLit(i), g.isHome(i), g.homeWay(i), g.outOfLight(i), g.pocketOf(i)].join());
  }
  return out;
}

/** Ticks until the grid is whole; every tick within the budget. */
function settle(g: DarkGrid, view: CreatureWorld, day: boolean): number {
  for (let n = 1; ; n++) {
    expect(g.note(view)).toBe(true);
    g.work(view, day);
    expect(g.spent).toBeLessThanOrEqual(DARK_GRID_BUDGET);
    if (g.whole) return n;
    expect(n).toBeLessThan(TICKS_MAX);
  }
}

/** `edits` random blocks set and taken away in the box, two between the ticks now and then. */
function compare(
  site: { world: World; view: CreatureWorld },
  g: DarkGrid,
  onFoot: boolean,
  edits: number,
): void {
  const rng = mulberry32(1346);
  const whole = new DarkGrid(g.ground, onFoot);
  const pick = (n: number): number => Math.floor(rng() * n);
  for (let n = 0; n < edits; n++) {
    for (let k = 0; k <= n % 3; k++) {
      const [x, y, z] = [g.x0 + pick(g.sx), g.y0 + pick(g.sy), g.z0 + pick(g.sz)];
      const id = [Block.STONE, Block.AIR, Block.TORCH][pick(3)];
      site.world.setBlock(x, y, z, id);
      // A second edit comes while the grid is still on the first.
      if (k === 0 && g.note(site.view)) g.work(site.view, false);
    }
    settle(g, site.view, false);
    if (n % 10 > 0 && n < edits - 1) continue;
    whole.rebuild(site.view, false);
    expect(answers(g)).toEqual(answers(whole));
  }
}

describe('Story 3 H3: the dark grid by parts', () => {
  const [area] = darkAreasOf(STORY_3_TRIAL);

  it('AC3.5: after 300 random edits in the Undercroft it equals the whole one', () => {
    const site = undercroftSite(['works.under-cup-1'], 0.7);
    const g = new DarkGrid(area.ground);
    settle(g, site.view, false);
    compare(site, g, false, 300);
  });

  it('the turn of day and night reads nothing again', () => {
    const site = undercroftSite([], 0.2);
    const g = new DarkGrid(area.ground);
    settle(g, site.view, true);
    const read = g.cellsRead;
    settle(g, site.view, false);
    expect(g.cellsRead).toBe(read);
    const whole = new DarkGrid(area.ground);
    whole.rebuild(site.view, false);
    expect(answers(g)).toEqual(answers(whole));
  });

  it('AC3.5: after 300 random edits on open ground by night it equals the whole one', () => {
    const site = homeSite();
    const g = new DarkGrid(HOME_DARK.ground, true);
    settle(g, site.view, false);
    compare(site, g, true, 300);
  });

  it.each([
    ['AC3.6: in `kit-home`', homeSite, HOME_DARK, homeMarker('stand').from],
    // Story 3 H11: the real ground with the finished house, two steps before the bowl.
    ['AC11.6: at Lowfire', LOWFIRE_GROUND.site, LOWFIRE_GROUND.dark, BEFORE_THE_BOWL],
  ])(
    '%s one block reads its chunks alone, within the budget and 15 ticks',
    (_n, make, dark, at) => {
      const { world, view } = make();
      const g = new DarkGrid(dark.ground, true);
      expect(settle(g, view, false)).toBeLessThanOrEqual(TICKS_MAX);
      const [x, y, z] = at;
      const rng = mulberry32(9);
      for (const id of [Block.TORCH, Block.STONE, Block.AIR]) {
        const before = [...world.allChunks()].map((c) => [
          c.cx,
          c.cz,
          view.changedAt?.(c.cx, c.cz),
        ]);
        const read = g.cellsRead;
        world.setBlock(x + Math.floor(rng() * 3), y, z, id);
        const changed = before.filter(([cx = 0, cz = 0, at]) => view.changedAt?.(cx, cz) !== at);
        settle(g, view, false);
        expect(changed.length).toBeGreaterThan(0);
        expect(g.cellsRead - read).toBeGreaterThan(0);
        expect(g.cellsRead - read).toBeLessThanOrEqual(changed.length * 16 * 16 * g.sy);
      }
      // Nothing changed: nothing is read or worked on.
      const read = g.cellsRead;
      g.note(view);
      expect(g.work(view, false)).toBe(false);
      expect([g.spent, g.cellsRead]).toEqual([0, read]);
    },
  );
});
