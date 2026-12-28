// Story 3, second half, B2: the Long Gallery and the ore hall as built: dark steps, where fire stands, what is closed, who is awake, the ways out.
import { describe, expect, it } from 'vitest';
import { CREATURE_TICK_MS, type CreatureSim } from '../../../creatures/CreatureSim';
import type { PlayerPoint } from '../../../creatures/brain';
import { DARK_CAMP_BASE } from '../../../creatures/camps';
import { darkSim } from '../../../combat/darkRun';
import { safeLight } from '../../../enemies/safeLight';
import { FALL_FREE_BLOCKS } from '../../../game/config';
import { walkTo } from '../../../bot/walk';
import { SCENARIOS } from '../../../scenarios/registry';
import { type DelveSite, delveSite } from '../../../testing/delveSite';
import { type Cell, shoreRig } from '../../../testing/landSite';
import { BLOCK_SOLID, Block } from '../../../world/blocks';
import { evalCondition } from '../../conditions';
import { mapContext } from '../../../testing/mapContext';
import { checkStory } from '../../check';
import { RESERVED } from '../reserved';
import { fullStory } from './full';
import { GALLERY_AREA } from './gallery';
import { BAR_AREA } from './barRoom';
import { HALL_NARROW } from './hall';
import { ORE_HALL_AREA } from './oreHall';
import { HALF2, type Half2Values } from './values';

const rowed = (runs: number, steps: number): Half2Values => ({
  ...HALF2,
  gallery: { row: { runs, steps } },
});
const site = delveSite();
const LANES = ['shaft.chamber', 'gallery.lane-1', 'gallery.lane-2'];
const { row: ROW } = HALF2.gallery;
const NICHES = Array.from({ length: ROW.runs }, (_, k) => `gallery.niche-${k + 1}`);
const HALL = 'ore-hall.hall';

function cellsIn({ from, to }: { from: Cell; to: Cell }): Cell[] {
  const out: Cell[] = [];
  for (let x = from[0]; x <= to[0]; x++)
    for (let z = from[2]; z <= to[2]; z++)
      for (let y = from[1]; y <= to[1]; y++) out.push([x, y, z]);
  return out;
}
const solid = ({ world }: DelveSite, [x, y, z]: Cell): boolean =>
  BLOCK_SOLID[world.getBlock(x, y, z)] === 1;
const stands = (s: DelveSite, [x, y, z]: Cell): boolean =>
  solid(s, [x, y - 1, z]) && !solid(s, [x, y, z]) && !solid(s, [x, y + 1, z]);
const safe = ({ world }: DelveSite, [x, y, z]: Cell): boolean =>
  safeLight(world.getLight(x, y, z) ?? 0, true);

/** The torches in, `act`, and out again. */
function withFire(s: DelveSite, cells: readonly Cell[], act: () => void): void {
  for (const c of cells) s.world.setBlock(...c, Block.TORCH);
  try {
    act();
  } finally {
    for (const c of cells) s.world.setBlock(...c, Block.AIR);
  }
}
const cupsOf = (s: DelveSite): Cell[] => s.path.lights.filter((l) => l.cup).map((l) => l.cell);
/** Dark steps of the middle line between each light and the next. */
const darkSteps = (s: DelveSite): number[] =>
  s.path.lights
    .slice(1)
    .map(
      ({ at }, k) => s.path.cells.slice(s.path.lights[k].at, at).filter((c) => !safe(s, c)).length,
    );

describe('the gallery as built (AC2.1)', () => {
  it.each([
    [3, 9],
    [2, 7],
    [3, 6],
    [4, 4],
    [2, 9],
    // As long as it may be.
    [4, 5],
  ])(
    '%i runs of %i: so many dark steps, both ends safe, whole floor, no old cave',
    (runs, steps) => {
      const values = rowed(runs, steps);
      const s = delveSite(steps === ROW.steps && runs === ROW.runs ? HALF2 : values);
      expect(checkStory(fullStory(values)).errors).toEqual([]);
      for (const c of s.path.cells) expect(stands(s, c), String(c)).toBe(true);
      withFire(s, cupsOf(s), () => {
        expect(darkSteps(s)).toEqual(Array.from({ length: runs }, () => steps));
        for (const { at } of s.path.lights) expect(safe(s, s.path.cells[at])).toBe(true);
      });
      expect(s.world.verifyLight()).toBe(0);
    },
  );

  it('a longer row is refused', () => {
    expect(() => fullStory(rowed(5, 2))).toThrow('no room');
  });

  it('one after the other: a cup shows what lies before it, and stays dark behind', () => {
    const cups = cupsOf(site);
    cups.forEach((_, k) => {
      withFire(site, cups.slice(0, k), () => {
        const { at } = site.path.lights[k];
        expect(safe(site, site.path.cells[at])).toBe(true);
        expect(safe(site, site.path.cells[site.path.lights[k + 1].at])).toBe(false);
      });
    });
  });

  it('nothing opens into shaft, gallery, niches or hall but the shaft itself', () => {
    const rooms = ['shaft.tunnel', 'shaft.gap', ...LANES, ...NICHES, HALL].map(site.marker);
    const known = new Set(rooms.flatMap(cellsIn).map(String));
    for (const c of rooms.slice(2).flatMap(cellsIn)) {
      if (solid(site, c)) continue;
      for (const [dx, dy, dz] of [
        ...[[1, 0, 0] as const, [-1, 0, 0] as const, [0, 1, 0] as const],
        ...[[0, -1, 0] as const, [0, 0, 1] as const, [0, 0, -1] as const],
      ]) {
        const next: Cell = [c[0] + dx, c[1] + dy, c[2] + dz];
        if (!known.has(String(next))) expect(solid(site, next), String(next)).toBe(true);
      }
    }
  });

  it('each niche opens to the lane alone', () => {
    for (const name of NICHES) {
      const { from, to } = site.marker(name);
      const lane = site.marker('gallery.lane-2').to[0];
      expect(from[0]).toBe(lane + 1);
      for (let z = from[2] - 1; z <= to[2] + 1; z++)
        for (let x = from[0]; x <= to[0] + 1; x++) {
          const inside = z >= from[2] && z <= to[2] && x <= to[0];
          expect(solid(site, [x, from[1], z]), `${name} ${x},${z}`).toBe(!inside);
        }
    }
  });

  it('all of it lies in the ground kept for it', () => {
    const kept = (c: Cell): boolean =>
      RESERVED.gallery.some(({ from, to }) => c.every((v, i) => v >= from[i] && v <= to[i]));
    for (const name of [...NICHES, HALL])
      for (const c of cellsIn(site.marker(name))) expect(kept(c), String(c)).toBe(true);
  });
});

describe('where fire stands and what is closed (AC2.6)', () => {
  const rig = shoreRig({
    ...{ world: delveSite(rowed(ROW.runs, ROW.steps)).world, story: site.story },
    items: [{ item: Block.TORCH, count: 64 }],
  });
  const reach = ([x, y, z]: Cell): void => {
    Object.assign(rig.pose, { x: x + 0.5, y, z: z + 0.5 });
  };

  it('a torch in the gallery only in the cups, and there it stays for good', () => {
    const floor = [...LANES, ...NICHES]
      .map(site.marker)
      .flatMap(cellsIn)
      .filter((c) => c[1] === site.path.cells[0][1]);
    const cups = new Set(cupsOf(site).map(String));
    expect(cups.size).toBe(HALF2.gallery.row.runs);
    for (const c of floor) {
      reach([c[0], c[1], c[2] + 1]);
      if (cups.has(String(c))) continue;
      expect(rig.place(c), String(c)).toBe('protected');
    }
    for (const c of cupsOf(site)) {
      reach([c[0] + 1, c[1], c[2]]);
      expect(rig.place(c)).toBe('ok');
    }
    for (const c of cupsOf(site)) expect(rig.world.getBlock(...c)).toBe(Block.TORCH);
  });

  it('in the ore hall anywhere, and its rock is the player’s; only the camp’s stone stays', () => {
    const { from } = site.marker('ore-hall.in');
    const floor = cellsIn(site.marker(HALL)).filter((c) => stands(site, c));
    const some = floor.filter(([x, , z]) => (x + 2 * z) % 7 === 0);
    expect(some.length).toBeGreaterThan(30);
    for (const c of some) {
      reach([c[0], c[1], c[2] + 1]);
      expect(rig.place(c), String(c)).toBe('ok');
    }
    for (const c of floor) expect(rig.session.protectedAt(...c), String(c)).toBe(false);
    expect(rig.session.protectedAt(from[0] - 3, from[1], from[2])).toBe(false);
    for (const c of cellsIn(site.marker('ore-hall.words-all')))
      expect(rig.session.protectedAt(...c)).toBe(true);
  });

  it('nobody digs into the gallery, nor out of it', () => {
    for (const name of [...LANES, ...NICHES]) {
      const { from, to } = site.marker(name);
      const shell = {
        from: from.map((v) => v - 1) as unknown as Cell,
        to: to.map((v) => v + 1) as unknown as Cell,
      };
      const { gap, near } = { gap: site.marker('shaft.tunnel').from[2], near: HALL };
      for (const c of cellsIn(shell)) {
        // The tunnel before the arch and the hall behind the door are open land.
        if (c[2] > gap || c[2] <= site.marker(near).to[2]) continue;
        expect(rig.session.protectedAt(...c), String(c)).toBe(true);
      }
    }
  });
});

describe('the ore hall (AC2.4)', () => {
  const awake = (sim: CreatureSim, index: number): number =>
    sim.creatures.slice(0, sim.count).filter((c) => c.campId === DARK_CAMP_BASE + index).length;
  const pack = (site.story.dark ?? []).findIndex((d) => d.area === ORE_HALL_AREA);
  const live = (at: Cell, seconds: number, sim = darkSim({ ...site, time: 0.25, lights: [] })) => {
    const p: PlayerPoint = { x: at[0] + 0.5, y: at[1], z: at[2] + 0.5, id: 0, target: true };
    for (let ms = 0; ms < seconds * 1000; ms += CREATURE_TICK_MS) sim.tick([p], site.view);
    return sim;
  };
  const floor = cellsIn(site.marker(HALL)).filter((c) => stands(site, c));

  it('dark everywhere; six are awake within five seconds for who dug down from above', () => {
    expect(floor.length).toBeGreaterThan(250);
    expect(floor.filter((c) => safe(site, c))).toEqual([]);
    const [x, y, z] = site.marker('ore-hall.camp').from;
    const top = site.marker(HALL).to[1];
    expect(top - y).toBe(5);
    // The gallery's end is far; nobody came by there.
    expect(awake(live([x + 3, y, z + 3], 5), pack)).toBe(HALF2.packs.oreHall);
  });

  it('every cell lit: nobody is there', () => {
    const fires = floor.filter(([x, , z]) => x % 4 === 0 && z % 4 === 0);
    const { from } = site.marker('ore-hall.in');
    withFire(site, fires, () => {
      const left = floor.filter((c) => stands(site, c) && !safe(site, c));
      withFire(site, left, () => {
        expect(awake(live(from, 10), pack)).toBe(0);
      });
    });
    expect(site.world.verifyLight()).toBe(0);
  });

  it('at least twelve iron ore at hand’s height, stone all round, coal', () => {
    const ore = { [Block.IRON_ORE]: 0, [Block.COAL_ORE]: 0, [Block.STONE]: 0 };
    const near = (c: Cell): boolean =>
      [-1, 1].some((d) =>
        [[c[0] + d, c[2]] as const, [c[0], c[2] + d] as const].some(([x, z]) =>
          stands(site, [x, floor[0][1], z]),
        ),
      );
    const { from, to } = site.marker(HALL);
    const reachable = {
      from: [from[0] - 1, from[1], from[2] - 1] as const,
      to: [to[0] + 1, from[1] + 1, to[2] + 1] as const,
    };
    for (const c of cellsIn(reachable)) {
      const id = site.world.getBlock(...c);
      if (id in ore && near(c)) ore[id as keyof typeof ore]++;
    }
    expect(ore[Block.IRON_ORE]).toBeGreaterThanOrEqual(12);
    expect(ore[Block.COAL_ORE]).toBeGreaterThanOrEqual(2);
    expect(ore[Block.STONE]).toBeGreaterThanOrEqual(8);
  });

  it('from every cell one walks back to the shaft’s foot', () => {
    const ground = { block: (x: number, y: number, z: number) => site.world.getBlock(x, y, z) };
    const [fx, , fz] = site.bowl;
    const cells = [...NICHES.map(site.marker).flatMap(cellsIn), ...floor].filter((c) =>
      stands(site, c),
    );
    const lost = cells.filter(([x, y, z]) => {
      const home = (ax: number, _y: number, az: number): boolean =>
        Math.abs(ax - fx) + Math.abs(az - fz) <= 2;
      return !walkTo(ground, { x, y, z }, home, { maxDrop: FALL_FREE_BLOCKS });
    });
    expect(lost).toEqual([]);
  });
});

describe('the map', () => {
  it('narrows to the gallery (and later the Quiet Hall and the Bar Room), whose outline is no secret; the hall is land like any other', () => {
    expect(site.story.mapNarrow).toEqual(['undercroft', GALLERY_AREA, ...HALL_NARROW, BAR_AREA]);
    const area = site.story.areas.find((a) => a.id === 'gallery-fixed');
    expect(area?.secret).toBeUndefined();
    expect(area?.protect && evalCondition(area.protect, mapContext({}))).toBe(true);
    expect(site.story.areas.find((a) => a.id === ORE_HALL_AREA)?.protect).toBeUndefined();
  });
});

it('the lab’s torches of `story-3-ore` stand in the cups, its player at the last', () => {
  const scenario = SCENARIOS.find((s) => s.id === 'story-3-ore');
  const [ox, oy, oz] = site.marker('gallery.cup-2').from;
  const torches = (scenario?.blocks ?? []).flatMap((b) =>
    'at' in b ? [String([ox + b.at.x, oy + b.at.y, oz + b.at.z])] : [],
  );
  expect(torches.sort()).toEqual(cupsOf(site).map(String).sort());
  const { x, y, z } = scenario?.stand ?? { x: NaN, y: NaN, z: NaN };
  expect([ox + x, oy + y, oz + z]).toEqual(site.path.cells[site.path.lights[ROW.runs].at]);
});

it('the lab’s fire of `story-3-gallery` burns at the shaft’s foot, its stones close the gap', () => {
  const scenario = SCENARIOS.find((s) => s.id === 'story-3-gallery');
  const [ox, oy, oz] = site.marker('shaft.far').from;
  const { from, to } = site.marker('shaft.gap');
  const lies = (c: { x: number; y: number; z: number }): Cell => [ox + c.x, oy + c.y, oz + c.z];
  const [bridge, fire] = scenario?.blocks ?? [];
  if (!bridge || !('from' in bridge) || !fire || !('at' in fire)) throw new Error('other blocks');
  expect([lies(bridge.from)[2], lies(bridge.to)[2]]).toEqual([from[2], to[2]]);
  expect(lies(fire.at)[2]).toBeGreaterThan(site.marker('shaft.tunnel').to[2]);
  expect(scenario?.respawn).toEqual(fire.at);
});
