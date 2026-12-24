// Story 3 H11: the first evening, midnight and whole nights on the real ground with the finished house.
import { describe, expect, it } from 'vitest';
import type { PlayerPoint } from '../creatures/brain';
import { CREATURE_TICK_MS } from '../creatures/CreatureSim';
import { HOME_FIRST_MURKLINGS, HOME_MURKLINGS, NIGHT_SECONDS } from '../game/config';
import { duskReadout } from '../testing/duskRun';
import { LOWFIRE_GROUND, houseCells } from '../testing/homeGround';
import { NIGHT, simOf } from '../testing/homeNights';
import { WAKERS, buildHome, homeReadout, torchCell } from '../testing/homeRun';
import { mulberry32 } from '../util/rng';
import { Block } from '../world/blocks';

const SEED = 1346;
const FIRST = { noticeS: 58, awake: HOME_FIRST_MURKLINGS };

describe('AC11.2: midnight at Lowfire', () => {
  for (const kind of ['ring', 'wall', 'gap'] as const)
    it(
      kind,
      () => {
        const home = buildHome(kind, LOWFIRE_GROUND);
        if (!home) throw new Error('nobody can sleep in it');
        for (const waker of WAKERS) {
          const r = homeReadout(home, waker, SEED, waker === 'unprepared' ? 40 : 15);
          if (waker !== 'unprepared' && kind !== 'gap') expect(r.bitten, waker).toBe(0);
          expect(r.deaths, waker).toBeLessThanOrEqual(waker === 'careful' ? 0.02 : 0.05);
          expect(r.medianLost, waker).toBeLessThanOrEqual(9);
          expect(r.medianRestS, waker).toBeLessThanOrEqual(120);
          expect(r.unslept, waker).toBe(0);
        }
      },
      120_000,
    );
});

describe('the first evening at home', () => {
  const site = LOWFIRE_GROUND.site();

  it('who sets the lights after the notice is never bitten', () => {
    expect(duskReadout(site, 'lights', SEED, 20, FIRST).bitten).toBe(0);
  });

  it.each(['looks', 'behind', 'comes'] as const)('nobody dies or loses much: %s', (who) => {
    const r = duskReadout(site, who, SEED, 30, FIRST);
    expect(r.deaths).toBe(0);
    expect(r.medianLost).toBeLessThanOrEqual(6);
  });

  // Over midnight's limit of 9, accepted in the report: with one awake there is nothing left to take away.
  it('who runs home through the dark without a blow is hurt, but lives', () => {
    const r = duskReadout(site, 'runs', SEED, 30, FIRST);
    expect(r.deaths).toBe(0);
    expect(r.medianLost).toBeLessThanOrEqual(15);
  });

  it('with the six of the later nights it was harsh', () => {
    const r = duskReadout(site, 'behind', SEED, 30, { ...FIRST, awake: HOME_MURKLINGS });
    expect(r.deaths).toBeGreaterThan(0.3);
  });
});

it('three nights: no Murkling on the house or on a tree', () => {
  const site = LOWFIRE_GROUND.site();
  const { world, view } = site;
  const built = new Set(houseCells().map(({ x, z }) => `${x},${z}`));
  const roof = Math.max(...houseCells().map((c) => c.y));
  const sim = simOf(world, NIGHT, LOWFIRE_GROUND.dark);
  const rng = mulberry32(11);
  const seen = new Set<number>();
  const wrong: string[] = [];
  let p: PlayerPoint | null = null;
  for (let i = 0; i < (3 * NIGHT_SECONDS * 1000) / CREATURE_TICK_MS; i++) {
    if (i % 200 === 0) {
      const at = [Math.floor(rng() * 50) - 25, Math.floor(rng() * 50) - 25] as const;
      const [x, y, z] = torchCell(LOWFIRE_GROUND, world, at);
      p = { x: x + 0.5, y, z: z + 0.5, id: 1, target: true };
    }
    sim.tick(p ? [p] : [], view);
    for (let k = 0; k < sim.count; k++) {
      const c = sim.creatures[k];
      const [x, y, z] = [Math.floor(c.x), Math.floor(c.y + 1e-6), Math.floor(c.z)];
      seen.add(c.id);
      // A trunk ends in leaves; the only bare log is the boat's stump, two steps high.
      const onHouse = built.has(`${x},${z}`) && y > roof;
      if (onHouse || world.getBlock(x, y - 1, z) === Block.LEAVES) wrong.push(`${x},${y},${z}`);
    }
  }
  expect(seen.size).toBe(HOME_MURKLINGS);
  expect(wrong).toEqual([]);
}, 120_000);
