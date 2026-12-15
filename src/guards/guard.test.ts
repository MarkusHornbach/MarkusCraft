// The Cragkeeper's brain: aggro in a chamber, slam, lunge, dodging, give-up, death (Phase 9E1 AC2.1–AC2.6, AC10.3).
import { describe, expect, it } from 'vitest';
import {
  CRAG_LUNGE_DAMAGE_1,
  CRAG_LUNGE_DAMAGE_2,
  CRAG_SLAM_DAMAGE_1,
  GROUND_ACCEL,
  GUARD_CAP,
  HEALTH_MAX,
  PLAYER_WIDTH,
  SIM_DT,
  WALK_SPEED,
} from '../game/config';
import { type Creature, CreatureState, NO_TARGET, type PlayerPoint } from '../creatures/brain';
import { CREATURE_DT } from '../creatures/CreatureSim';
import { creatureChecksum } from '../creatures/checksum';
import { SpeciesId } from '../creatures/species';
import { boxGap } from '../enemies/hostile';
import { applyDamage, regenerate } from '../health/health';
import { FRESH_VITALS } from '../health/vitals';
import {
  FLAT_G as G,
  type GuardSetup,
  chamberSetup,
  flatGuard,
  guardCampsNear,
  stairCells,
} from '../testing/guardWorlds';
import { flatSim } from '../testing/creatureWorlds';
import { CRAG_STATS } from './stats';

const TICK_MS = CREATURE_DT * 1000;
const BALANCED = { version: 4, options: { terrain: 'balanced', trees: 'few' } } as const;

function tick(
  s: { sim: GuardSetup['sim']; view: GuardSetup['view'] },
  p: PlayerPoint[],
  n = 1,
): void {
  for (let i = 0; i < n; i++) s.sim.step(s.sim.nowMs + TICK_MS, p, s.view);
}

function player(x: number, z: number, y = G, target = true): PlayerPoint {
  return { x, y, z, id: 0, target };
}

/** The x of a player whose box is `gap` from the creature's (along +x). */
function atGap(c: Creature, gap: number): number {
  return c.x + (c.width + PLAYER_WIDTH) / 2 + gap;
}

function until(s: GuardSetup, p: PlayerPoint[], state: number, max = 300): void {
  for (let i = 0; i < max; i++) {
    if (s.c.state === state) return;
    tick(s, p);
  }
  throw new Error(`state ${state} not reached, still ${s.c.state}`);
}

/** A player walking at `WALK_SPEED` with `GROUND_ACCEL` along a direction. */
class Walker {
  v = 0;
  constructor(
    public p: PlayerPoint,
    public dx: number,
    public dz: number,
  ) {}
  step(walking: boolean): void {
    const steps = Math.round(CREATURE_DT / SIM_DT);
    for (let i = 0; i < steps; i++) {
      const want = walking ? WALK_SPEED : 0;
      const dv = GROUND_ACCEL * SIM_DT;
      this.v = this.v < want ? Math.min(want, this.v + dv) : Math.max(want, this.v - dv);
      this.p.x += this.dx * this.v * SIM_DT;
      this.p.z += this.dz * this.v * SIM_DT;
    }
  }
}

describe('aggro in the chamber (Phase 9E1 AC2.1)', () => {
  const camp = guardCampsNear(1337, BALANCED)[0];

  it('Phase 9E1 AC2.1: a target at the landing in sight is chased', () => {
    const s = chamberSetup(1337, BALANCED, camp);
    const landing = stairCells(s.shaft)[0];
    // The landing cell itself lies behind the log column, seen from the guard's home
    // (diagonally opposite corners): one step into the chamber it is in sight.
    const p = [player(landing.x + 0.5, landing.z + 1.5, landing.y)];
    tick(s, p, 10);
    expect(s.sim.count).toBe(1);
    expect(s.sim.creatures[0].targetId).toBe(0);
  });

  it('Phase 9E1 AC2.1: none for a target on the stair at floor + 5, on the surface, Creative, dead or health off', () => {
    const cells = stairCells(
      camp.guard ? chamberSetup(1337, BALANCED, camp).shaft : (null as never),
    );
    const five = cells.find((c) => c.y === (camp.guard?.floorY ?? 0) + 5);
    expect(five).toBeDefined();
    if (!five) return;
    const top = cells[cells.length - 1];
    const landing = cells[0];
    for (const p of [
      player(five.x + 0.5, five.z + 0.5, five.y),
      player(top.x + 0.5, top.z + 0.5, top.y),
      player(landing.x + 0.5, landing.z + 0.5, landing.y, false),
      { x: landing.x + 0.5, y: landing.y, z: landing.z + 0.5 },
    ]) {
      const s = chamberSetup(1337, BALANCED, camp);
      tick(s, [p], 40);
      expect(s.sim.count).toBe(1);
      expect(s.sim.stats.aggro).toBe(0);
    }
  });
});

describe('slam (Phase 9E1 AC2.2)', () => {
  it('Phase 9E1 AC2.2: slams for the tier damage at the wind-up end, reaching 2.5 up', () => {
    for (const tier of [1, 2] as const) {
      const s = flatGuard(tier);
      const p = [player(atGap(s.c, 0.4), 0.5)];
      until(s, p, CreatureState.WINDUP);
      const start = s.sim.nowMs;
      let damage = 0;
      while (s.c.state === CreatureState.WINDUP) {
        tick(s, p);
        for (let i = 0; i < s.sim.strikes.count; i++) damage += s.sim.strikes.items[i].damage;
      }
      expect(damage).toBe(CRAG_STATS[tier].damage);
      expect(s.sim.nowMs - start).toBeGreaterThanOrEqual(CRAG_STATS[tier].windupMs);
    }
    // A target 2.4 up is struck, one 2.6 up is not.
    for (const [dy, hits] of [
      [2.4, 1],
      [2.6, 0],
    ] as const) {
      const s = flatGuard(1);
      const p = [player(atGap(s.c, 0.4), 0.5)];
      until(s, p, CreatureState.WINDUP);
      p[0].y = G + dy;
      let n = 0;
      while (s.c.state === CreatureState.WINDUP) {
        tick(s, p);
        n += s.sim.strikes.count;
      }
      expect(n, `dy ${dy}`).toBe(hits);
    }
  });

  it('Phase 9E1 AC2.2: a hit never moves it, in any state', () => {
    const s = flatGuard(1);
    const p = [player(atGap(s.c, 4), 0.5)];
    for (let i = 0; i < 200; i++) {
      const x = s.c.x;
      const z = s.c.z;
      const state = s.c.state;
      s.sim.applyHit(s.c.id, { damage: 1, killed: false, fromX: p[0].x, fromZ: p[0].z, by: 0 });
      expect(s.c.knocked).toBe(false);
      expect(s.c.x).toBe(x);
      expect(s.c.z).toBe(z);
      if (state !== CreatureState.IDLE) expect(s.c.state).toBe(state);
      s.c.health = 40;
      tick(s, p);
    }
  });
});

describe('dodgeable (Phase 9E1 AC2.3)', () => {
  it('Phase 9E1 AC2.3 (a): walking away 300 ms (tier 1) or 200 ms (tier 2) after the wind-up started takes no damage', () => {
    for (const [tier, reactMs] of [
      [1, 300],
      [2, 200],
    ] as const) {
      const s = flatGuard(tier);
      const p = [player(atGap(s.c, 0), 0.5)];
      until(s, p, CreatureState.WINDUP);
      const start = s.c.windupStartMs;
      const walker = new Walker(p[0], 1, 0);
      let struck = 0;
      while (s.c.state === CreatureState.WINDUP) {
        walker.step(s.sim.nowMs + TICK_MS - start > reactMs);
        tick(s, p);
        struck += s.sim.strikes.count;
      }
      expect(struck, `tier ${tier}`).toBe(0);
    }
  });

  /** Runs one lunge from a gap of 4; the player reacts after 300 ms by moving along (dx, dz). */
  function lunge(tier: 1 | 2, dx: number, dz: number): { damage: number; s: GuardSetup } {
    const s = flatGuard(tier);
    const p = [player(atGap(s.c, 4), 0.5)];
    until(s, p, CreatureState.TELEGRAPH);
    const start = s.c.telegraphStartMs;
    const walker = new Walker(p[0], dx, dz);
    let damage = 0;
    while (s.c.state !== CreatureState.DAZED) {
      walker.step((dx !== 0 || dz !== 0) && s.sim.nowMs + TICK_MS - start > 300);
      tick(s, p);
      for (let i = 0; i < s.sim.strikes.count; i++) damage += s.sim.strikes.items[i].damage;
      expect(s.sim.nowMs - start).toBeLessThan(3000);
    }
    return { damage, s };
  }

  it('Phase 9E1 AC2.3 (b): a side-step or a step back 300 ms after the telegraph started takes no damage; standing still is struck once', () => {
    for (const tier of [1, 2] as const) {
      expect(lunge(tier, 0, 1).damage, `tier ${tier} side`).toBe(0);
      expect(lunge(tier, 0, -1).damage, `tier ${tier} other side`).toBe(0);
      expect(lunge(tier, 1, 0).damage, `tier ${tier} back`).toBe(0);
      const still = lunge(tier, 0, 0);
      expect(still.damage, `tier ${tier} still`).toBe(
        tier === 1 ? CRAG_LUNGE_DAMAGE_1 : CRAG_LUNGE_DAMAGE_2,
      );
      expect(still.s.sim.stats.lungeStrikes).toBe(1);
    }
  });

  it('Phase 9E1 AC2.3 (b): the aim is locked at the telegraph start and the dash has a fixed length', () => {
    const s = flatGuard(1);
    const p = [player(atGap(s.c, 4), 0.5)];
    until(s, p, CreatureState.TELEGRAPH);
    const aimX = s.c.aimX;
    const length = s.c.dashLength;
    expect(aimX).toBe(p[0].x);
    expect(length).toBeCloseTo(p[0].x - 0.5 + 1, 5);
    const x0 = s.c.x;
    p[0].z += 3;
    until(s, p, CreatureState.DAZED);
    expect(s.c.aimX).toBe(aimX);
    expect(s.c.x - x0).toBeCloseTo(length, 2);
    expect(s.c.z).toBeCloseTo(0.5, 5);
  });

  it('Phase 9E1 AC2.3 (c): a player keeping a gap of 3–5 and hitting at the cooldown is lunged at within 6 s', () => {
    for (const tier of [1, 2] as const) {
      const s = flatGuard(tier, 4);
      const p = [player(atGap(s.c, 7), 0.5)];
      // Provoked from out of the band, then kept within it.
      s.sim.applyHit(s.c.id, { damage: 1, killed: false, fromX: p[0].x, fromZ: 0.5, by: 0 });
      let lunged = -1;
      for (let i = 0; i < 6000 / TICK_MS && lunged < 0; i++) {
        const gap = boxGap(s.c, p[0].x, p[0].z);
        if (gap < 3) p[0].x += 3.5 - gap;
        if (gap > 5) p[0].x -= gap - 4.5;
        if (i % 10 === 0) {
          s.sim.applyHit(s.c.id, { damage: 1, killed: false, fromX: p[0].x, fromZ: 0.5, by: 0 });
        }
        tick(s, p);
        if (s.sim.stats.lunges > 0) lunged = i;
      }
      expect(lunged, `tier ${tier}`).toBeGreaterThanOrEqual(0);
    }
  });

  it('Phase 9E1 AC2.3 (d): standing still at full health survives 4 slams of either tier and dies at the 5th (Fix Crag 1: slam 4 / 4)', () => {
    for (const [tier, survives] of [
      [1, 4],
      [2, 4],
    ] as const) {
      const s = flatGuard(tier);
      const p = [player(atGap(s.c, 0.3), 0.5)];
      let record = { health: HEALTH_MAX } as Parameters<typeof applyDamage>[0];
      let vitals = FRESH_VITALS;
      let slams = 0;
      let deathAt = 0;
      for (let i = 0; i < 2000 && deathAt === 0; i++) {
        tick(s, p);
        const regen = regenerate(record, vitals, s.sim.nowMs);
        record = regen.record;
        vitals = regen.vitals;
        for (let k = 0; k < s.sim.strikes.count; k++) {
          slams++;
          const out = applyDamage(
            record,
            vitals,
            { cause: 'creature', amount: s.sim.strikes.items[k].damage },
            s.sim.nowMs,
          );
          record = out.record;
          vitals = out.vitals;
          if (out.died) deathAt = slams;
        }
      }
      expect(deathAt, `tier ${tier}`).toBe(survives + 1);
    }
  });
});

describe('give-up (Phase 9E1 AC2.5)', () => {
  const camp = guardCampsNear(1337, BALANCED)[0];

  it('Phase 9E1 AC2.5: a target on the steps at floor + 1 to + 3, hitting, is struck or the guard gives up within 5 s', () => {
    const floor = camp.guard?.floorY ?? 0;
    for (const up of [1, 2, 3]) {
      const s = chamberSetup(1337, BALANCED, camp);
      const step = stairCells(s.shaft).find((c) => c.y === floor + up);
      expect(step).toBeDefined();
      if (!step) return;
      const p = [player(step.x + 0.5, step.z + 0.5, step.y)];
      tick(s, p, 2);
      const c = s.sim.creatures[0];
      s.sim.applyHit(c.id, { damage: 6, killed: false, fromX: p[0].x, fromZ: p[0].z, by: 0 });
      const start = s.sim.nowMs;
      let struck = 0;
      let gaveUp = false;
      while (s.sim.nowMs - start <= 5000 + TICK_MS && struck === 0 && !gaveUp) {
        if ((s.sim.nowMs - start) % 500 === 0 && c.state === CreatureState.CHASE) {
          s.sim.applyHit(c.id, { damage: 6, killed: false, fromX: p[0].x, fromZ: p[0].z, by: 0 });
        }
        tick(s, p);
        struck += s.sim.strikes.count;
        if (c.targetId === NO_TARGET) gaveUp = true;
      }
      expect(struck > 0 || gaveUp, `floor + ${up}`).toBe(true);
      if (gaveUp) expect(c.health).toBe(CRAG_STATS[camp.tier === 2 ? 2 : 1].health);
    }
  });

  it('Phase 9E1 AC2.5: a target above GUARD_LOSE_DY ends the chase at once; it walks home after a give-up', () => {
    const s = flatGuard(1, 4);
    const p = [player(atGap(s.c, 5), 0.5)];
    tick(s, p, 6);
    expect(s.c.state).not.toBe(CreatureState.IDLE);
    p[0].y = G + 8.5;
    tick(s, p);
    expect(s.c.targetId).toBe(NO_TARGET);
    expect(s.c.state).toBe(CreatureState.RETURN);
    // Lead it away first, then let it go home.
    const t = flatGuard(1, 4);
    const q = [player(atGap(t.c, 6), 0.5)];
    t.sim.applyHit(t.c.id, { damage: 1, killed: false, fromX: q[0].x, fromZ: 0.5, by: 0 });
    for (let i = 0; i < 40; i++) {
      q[0].x = t.c.x + 9;
      tick(t, q);
    }
    q[0].y = G + 20;
    tick(t, q, 400);
    expect(Math.hypot(t.c.x - t.c.homeX, t.c.z - t.c.homeZ)).toBeLessThanOrEqual(2.5);
  });
});

describe('death and determinism (Phase 9E1 AC2.6)', () => {
  it('Phase 9E1 AC2.6: a death in the telegraph or the dash ends it with no strike', () => {
    for (const state of [CreatureState.TELEGRAPH, CreatureState.LUNGE]) {
      const s = flatGuard(1);
      const p = [player(atGap(s.c, 4), 0.5)];
      until(s, p, state);
      s.sim.forget(0);
      expect(s.c.state).toBe(CreatureState.RETURN);
      p[0].target = false;
      let n = 0;
      for (let i = 0; i < 60; i++) {
        tick(s, p);
        n += s.sim.strikes.count;
      }
      expect(n).toBe(0);
    }
  });

  it('Phase 9E1 AC2.6: the same seed, path and hits give the same checksum', () => {
    const run = (): number => {
      const s = flatGuard(2, 4);
      const p = [player(atGap(s.c, 5), 0.5)];
      for (let i = 0; i < 600; i++) {
        p[0].x = 5 + Math.sin(i / 37) * 3;
        p[0].z = 0.5 + Math.cos(i / 23) * 3;
        if (i % 25 === 0) {
          s.sim.applyHit(s.c.id, { damage: 2, killed: false, fromX: p[0].x, fromZ: p[0].z, by: 0 });
        }
        tick(s, p);
      }
      expect(s.sim.stats.lunges).toBeGreaterThan(0);
      return creatureChecksum(s.sim);
    };
    expect(run()).toBe(run());
  });
});

describe('caps and rooms (Phase 9E1 AC2.6, AC10.3)', () => {
  it(`Phase 9E1: at most GUARD_CAP (${GUARD_CAP}) guards are awake`, () => {
    const { sim, view } = flatSim(G, 3);
    for (let i = 0; i < 6; i++) {
      sim.spawnCamp(SpeciesId.CRAGKEEPER, -10 + i * 4, 6, 1, 1, {
        shaftX: -8 + i * 4,
        shaftZ: 4,
        floorY: G,
      });
    }
    tick({ sim, view }, [player(0.5, 0.5)], 10);
    expect(sim.guardsActive).toBe(GUARD_CAP);
    expect(sim.camps().filter((c) => c.guard && c.awake).length).toBe(GUARD_CAP);
  });

  it('Phase 9E1 AC10.3: with guards off no guard camp wakes; on again, they wake', () => {
    const { sim, view } = flatSim(G, 3);
    sim.spawnCamp(SpeciesId.CRAGKEEPER, 4, 4, 1, 1, { shaftX: 6, shaftZ: 2, floorY: G });
    sim.spawnCamp(SpeciesId.SNARLSTUMP, -6, 4, 2, 1);
    sim.setGuards(false);
    tick({ sim, view }, [player(0.5, 0.5)], 10);
    expect(sim.guardsActive).toBe(0);
    expect(sim.hostileActive).toBe(2);
    sim.setGuards(true);
    tick({ sim, view }, [player(0.5, 0.5)], 10);
    expect(sim.guardsActive).toBe(1);
  });

  it('Phase 9E1 AC3.1: the strike amounts are the tier values', () => {
    expect(CRAG_STATS[1].damage).toBe(CRAG_SLAM_DAMAGE_1);
    expect(CRAG_STATS[1].lunge?.damage).toBe(CRAG_LUNGE_DAMAGE_1);
    expect(CRAG_STATS[2].lunge?.damage).toBe(CRAG_LUNGE_DAMAGE_2);
  });
});
