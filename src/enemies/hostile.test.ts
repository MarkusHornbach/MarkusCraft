// The hostile brain with scripted players on flat test worlds (Phase 9D1 AC2.1–AC2.6).
import { describe, expect, it } from 'vitest';
import {
  GROUND_ACCEL,
  HEALTH_MAX,
  HOSTILE_CHASE_LEASH,
  PLAYER_WIDTH,
  SIM_DT,
  SNARL_LEASH,
  WALK_SPEED,
} from '../game/config';
import { type Creature, CreatureState, NO_TARGET, type PlayerPoint } from '../creatures/brain';
import { CREATURE_DT, type CreatureSim } from '../creatures/CreatureSim';
import { creatureChecksum } from '../creatures/checksum';
import type { CreatureWorld } from '../creatures/creaturePhysics';
import { SpeciesId } from '../creatures/species';
import { applyDamage, regenerate } from '../health/health';
import { FRESH_VITALS } from '../health/vitals';
import { flatSim } from '../testing/creatureWorlds';
import { Block } from '../world/blocks';
import type { World } from '../world/World';
import { boxGap } from './hostile';
import { tierStats } from './tiers';

const G = 40;
const TICK_MS = CREATURE_DT * 1000;

interface Setup {
  sim: CreatureSim;
  view: CreatureWorld;
  world: World;
  c: Creature;
}

function tick(s: Setup, players: PlayerPoint[], n = 1): void {
  for (let i = 0; i < n; i++) s.sim.step(s.sim.nowMs + TICK_MS, players, s.view);
}

/** A player as the sim sees it: id 0, a target unless said otherwise. */
function player(x: number, z: number, y = G, target = true): PlayerPoint {
  return { x, y, z, id: 0, target };
}

/** One Snarlstump of a tier standing idle at the centre of cell (0, 0). */
function oneStump(tier: 1 | 2, r = 3): Setup {
  const { sim, view, world } = flatSim(G, r);
  sim.spawnCamp(SpeciesId.SNARLSTUMP, 0, 0, 1, tier);
  const far = [player(40, 0.5)];
  for (let i = 0; i < 2; i++) sim.step(sim.nowMs + TICK_MS, far, view);
  expect(sim.count).toBe(1);
  const c = sim.creatures[0];
  c.x = c.px = 0.5;
  c.z = c.pz = 0.5;
  c.y = c.py = G;
  c.vx = c.vy = c.vz = 0;
  c.groundY = G;
  c.onGround = true;
  c.state = CreatureState.IDLE;
  c.timer = 1000;
  c.yaw = 0;
  return { sim, view, world, c };
}

/** The x of a player whose box is `gap` from the creature's (along +x). */
function atGap(c: Creature, gap: number): number {
  return c.x + (c.width + PLAYER_WIDTH) / 2 + gap;
}

/** Ticks until the creature is in a state; fails after `max` ticks. */
function until(s: Setup, players: PlayerPoint[], state: number, max = 200): number {
  for (let i = 0; i < max; i++) {
    if (s.c.state === state) return i;
    tick(s, players);
  }
  throw new Error(`state ${state} not reached, still ${s.c.state}`);
}

function wall(world: World, x: number, z0: number, z1: number, block: number, h = 4): void {
  for (let z = z0; z <= z1; z++) for (let y = G; y < G + h; y++) world.setBlock(x, y, z, block);
}

describe('aggro (Phase 9D1 AC2.1)', () => {
  it('Phase 9D1 AC2.1: a target within the radius, in sight, is chased', () => {
    const s = oneStump(1);
    const p = [player(6.5, 0.5)];
    tick(s, p, 6);
    expect(s.c.state).toBe(CreatureState.CHASE);
    expect(s.c.targetId).toBe(0);
    expect(s.sim.stats.aggro).toBe(1);
  });

  it('Phase 9D1 AC2.1: no aggro through a wall or a leaf, from 5 below, beyond the radius', () => {
    for (const block of [Block.STONE, Block.LEAVES]) {
      const s = oneStump(1);
      wall(s.world, 3, -6, 6, block);
      tick(s, [player(6.5, 0.5)], 20);
      expect(s.c.state).toBe(CreatureState.IDLE);
    }
    const below = oneStump(1);
    tick(below, [player(3.5, 0.5, G - 5)], 20);
    expect(below.c.state).toBe(CreatureState.IDLE);
    const far = oneStump(1);
    tick(far, [player(11.5, 0.5)], 20);
    expect(far.c.state).toBe(CreatureState.IDLE);
    // Tier 2 sees farther (12).
    const strong = oneStump(2);
    tick(strong, [player(11.5, 0.5)], 6);
    expect(strong.c.state).toBe(CreatureState.CHASE);
  });

  it('Phase 9D1 AC2.1: no aggro for a player who is no target (Creative, dead, health off)', () => {
    const s = oneStump(1);
    tick(s, [player(4.5, 0.5, G, false), { x: 5.5, y: G, z: 0.5 }], 20);
    expect(s.c.state).toBe(CreatureState.IDLE);
    expect(s.sim.stats.aggro).toBe(0);
  });

  it('Phase 9D1 AC2.1: a hit aggroes from 30 blocks; the nearest target wins, a tie the lower id', () => {
    const s = oneStump(1);
    const p = [player(30.5, 0.5)];
    s.sim.applyHit(s.c.id, { damage: 1, killed: false, fromX: 30.5, fromZ: 0.5, by: 0 });
    expect(s.c.state).toBe(CreatureState.CHASE);
    // The push of the hit first, then towards the hitter.
    tick(s, p, 30);
    expect(s.c.state).toBe(CreatureState.CHASE);
    expect(s.c.x).toBeGreaterThan(1);
    const two = oneStump(1);
    tick(
      two,
      [
        { ...player(5.5, 0.5), id: 7 },
        { ...player(-4.5, 0.5), id: 3 },
      ],
      6,
    );
    expect(two.c.targetId).toBe(3);
    const tie = oneStump(1);
    tick(
      tie,
      [
        { ...player(5.5, 0.5), id: 7 },
        { ...player(-4.5, 0.5), id: 3 },
      ],
      0,
    );
    tick(
      tie,
      [
        { ...player(0.5, 5.5), id: 9 },
        { ...player(0.5, -4.5), id: 4 },
      ],
      6,
    );
    expect(tie.c.targetId).toBe(4);
  });
});

describe('wind-up and slam (Phase 9D1 AC2.2)', () => {
  it('Phase 9D1 AC2.2: starts at a gap ≤ 1.0, stands still, slams for the tier damage, then rests', () => {
    for (const tier of [1, 2] as const) {
      const s = oneStump(tier);
      const p = [player(atGap(s.c, 0.6), 0.5)];
      until(s, p, CreatureState.WINDUP);
      expect(boxGap(s.c, p[0].x, p[0].z)).toBeLessThanOrEqual(1.0);
      const start = s.sim.nowMs;
      const x = s.c.x;
      const z = s.c.z;
      let struck = 0;
      while (s.c.state === CreatureState.WINDUP) {
        tick(s, p);
        struck += s.sim.strikes.count;
        if (s.c.state === CreatureState.WINDUP) {
          expect(s.c.x).toBe(x);
          expect(s.c.z).toBe(z);
          expect(s.sim.strikes.count).toBe(0);
        } else {
          expect(s.sim.strikes.items[0]).toEqual({
            creature: s.c.id,
            player: 0,
            damage: tierStats(tier).damage,
          });
        }
      }
      expect(struck).toBe(1);
      expect(s.sim.nowMs - start).toBeGreaterThanOrEqual(tierStats(tier).windupMs);
      expect(s.sim.nowMs - start).toBeLessThan(tierStats(tier).windupMs + TICK_MS + 1);
      expect(s.c.state).toBe(CreatureState.RECOVER);
      const slam = s.sim.nowMs;
      until(s, p, CreatureState.WINDUP, 100);
      expect(s.sim.nowMs - slam).toBeGreaterThanOrEqual(tierStats(tier).cooldownMs);
    }
  });

  it('Phase 9D1 AC2.2: a hit during the wind-up hurts and tints but does not move it, and the slam comes', () => {
    const s = oneStump(1);
    const p = [player(atGap(s.c, 0.5), 0.5)];
    until(s, p, CreatureState.WINDUP);
    const x = s.c.x;
    s.sim.applyHit(s.c.id, { damage: 5, killed: false, fromX: p[0].x, fromZ: p[0].z, by: 0 });
    expect(s.c.health).toBe(tierStats(1).health - 5);
    expect(s.c.hurtUntilMs).toBeGreaterThan(s.sim.nowMs);
    let struck = 0;
    while (s.c.state === CreatureState.WINDUP) {
      tick(s, p);
      struck += s.sim.strikes.count;
      expect(s.c.x).toBe(x);
    }
    expect(struck).toBe(1);
  });

  it('Phase 9D1 AC2.2: a kill during the wind-up means no slam', () => {
    const s = oneStump(1);
    const p = [player(atGap(s.c, 0.5), 0.5)];
    until(s, p, CreatureState.WINDUP);
    s.sim.applyHit(s.c.id, { damage: 99, killed: true, fromX: p[0].x, fromZ: p[0].z, by: 0 });
    let struck = 0;
    for (let i = 0; i < 40; i++) {
      tick(s, p);
      struck += s.sim.strikes.count;
    }
    expect(struck).toBe(0);
    expect(s.sim.stats.killed).toBe(1);
  });

  it('Phase 9D1 AC2.2: the slam strikes iff the gap is ≤ 1.8 and |dy| ≤ 1.5 at its end', () => {
    const cases: [number, number, boolean][] = [
      [1.7, 0, true],
      [1.9, 0, false],
      [0.5, 1.4, true],
      [0.5, 1.6, false],
    ];
    for (const [gap, dy, hits] of cases) {
      const s = oneStump(1);
      const p = [player(atGap(s.c, 0.5), 0.5)];
      until(s, p, CreatureState.WINDUP);
      p[0].x = atGap(s.c, gap);
      p[0].y = G + dy;
      let struck = 0;
      while (s.c.state === CreatureState.WINDUP) {
        tick(s, p);
        struck += s.sim.strikes.count;
      }
      expect(struck, `gap ${gap} dy ${dy}`).toBe(hits ? 1 : 0);
    }
  });
});

/** A walking player (scripted): accelerates by `GROUND_ACCEL` to `WALK_SPEED` along +x. */
class Walker {
  v = 0;
  constructor(public p: PlayerPoint) {}
  /** One creature tick of fixed steps. */
  step(walking: boolean): void {
    const steps = Math.round(CREATURE_DT / SIM_DT);
    for (let i = 0; i < steps; i++) {
      const want = walking ? WALK_SPEED : 0;
      const dv = GROUND_ACCEL * SIM_DT;
      this.v = this.v < want ? Math.min(want, this.v + dv) : Math.max(want, this.v - dv);
      this.p.x += this.v * SIM_DT;
    }
  }
}

describe('Gentle (Phase 9D1 AC2.3)', () => {
  it('Phase 9D1 AC2.3 (a): from a gap of 0, walking away 300 ms (tier 1) or 150 ms (tier 2) after the wind-up started takes no damage', () => {
    for (const [tier, reactMs] of [
      [1, 300],
      [2, 150],
    ] as const) {
      const s = oneStump(tier);
      const p = [player(atGap(s.c, 0), 0.5)];
      until(s, p, CreatureState.WINDUP);
      const start = s.c.windupStartMs;
      const walker = new Walker(p[0]);
      let struck = 0;
      while (s.c.state === CreatureState.WINDUP) {
        // The tick that ends at the reaction time starts the walk (never earlier).
        walker.step(s.sim.nowMs + TICK_MS - start > reactMs);
        tick(s, p);
        struck += s.sim.strikes.count;
      }
      expect(struck, `tier ${tier}`).toBe(0);
    }
  });

  it('Phase 9D1 AC2.3 (b): walking straight away is never struck after the first wind-up, and the chase ends within 25 s', () => {
    for (const tier of [1, 2] as const) {
      const s = oneStump(tier, 4);
      const p = [player(atGap(s.c, 0), 0.5)];
      until(s, p, CreatureState.WINDUP);
      const walker = new Walker(p[0]);
      const start = s.sim.nowMs;
      let struck = 0;
      while (s.c.targetId !== NO_TARGET) {
        walker.step(true);
        tick(s, p);
        struck += s.sim.strikes.count;
        expect(s.sim.nowMs - start).toBeLessThan(25_000);
      }
      expect(struck, `tier ${tier}`).toBe(0);
      expect(s.c.state).toBe(CreatureState.RETURN);
    }
  });

  it('Phase 9D1 AC2.3 (c): a player standing still survives 9 slams of either tier and dies at the 10th (Balance 1a: damage 2 / 2)', () => {
    for (const [tier, survives] of [
      [1, 9],
      [2, 9],
    ] as const) {
      const s = oneStump(tier);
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

describe('leash and give-up (Phase 9D1 AC2.4)', () => {
  it('Phase 9D1 AC2.4: beyond the chase leash it gives up, with full health at once', () => {
    const s = oneStump(1, 4);
    const p = [player(5.5, 0.5)];
    tick(s, p, 6);
    expect(s.c.state).toBe(CreatureState.CHASE);
    s.c.health = 5;
    // The player leads it away from the camp, letting it come one block closer every 3 s
    // (so the stuck clock never ends the chase first).
    for (let i = 0; i < 400 && s.c.targetId !== NO_TARGET; i++) {
      p[0].x = s.c.x + Math.max(2.5, 5.5 - (i * TICK_MS) / 3200);
      tick(s, p);
    }
    expect(s.c.state).toBe(CreatureState.RETURN);
    expect(s.c.health).toBe(tierStats(1).health);
    expect(s.c.x - 0.5).toBeGreaterThan(HOSTILE_CHASE_LEASH);
    expect(s.c.x - 0.5).toBeLessThan(HOSTILE_CHASE_LEASH + 1);
  });

  it('Phase 9D1 AC2.4: a target beyond the lose radius, a target no more, and no progress end the chase', () => {
    const lost = oneStump(1);
    const p = [player(5.5, 0.5)];
    tick(lost, p, 6);
    p[0].x = 25;
    tick(lost, p);
    expect(lost.c.state).toBe(CreatureState.RETURN);

    const gone = oneStump(1);
    const q = [player(5.5, 0.5)];
    tick(gone, q, 6);
    q[0].target = false;
    tick(gone, q);
    expect(gone.c.state).toBe(CreatureState.RETURN);

    // A wall three high: the creature cannot reach the player who hit it from behind it.
    const stuck = oneStump(1);
    wall(stuck.world, 3, -8, 8, Block.STONE, 3);
    const r = [player(8.5, 0.5)];
    stuck.sim.applyHit(stuck.c.id, { damage: 1, killed: false, fromX: 8.5, fromZ: 0.5, by: 0 });
    const start = stuck.sim.nowMs;
    for (let i = 0; i < 200 && stuck.c.targetId !== NO_TARGET; i++) tick(stuck, r);
    expect(stuck.c.state).toBe(CreatureState.RETURN);
    expect(stuck.sim.nowMs - start).toBeGreaterThanOrEqual(5000);
    // 5 s after its last block of progress, which it made walking up to the wall.
    expect(stuck.sim.nowMs - start).toBeLessThan(8000);
    expect(stuck.c.x).toBeLessThan(3);
    expect(stuck.c.health).toBe(tierStats(1).health);
  });

  it('Phase 9D1 AC2.4: in return it notices nobody until back within its wander leash, but a hit aggroes', () => {
    const s = oneStump(1);
    s.c.x = s.c.px = 16.5;
    s.c.state = CreatureState.RETURN;
    s.c.targetX = 0.5;
    s.c.targetZ = 0.5;
    const p = [player(20.5, 0.5)];
    // It walks home at 1.2 b/s; the player follows 4 behind it.
    let noticedAt = -1;
    for (let i = 0; i < 300 && noticedAt < 0; i++) {
      p[0].x = s.c.x + 4;
      tick(s, p);
      if ((s.c.state as number) === CreatureState.CHASE) noticedAt = s.c.x - 0.5;
    }
    expect(noticedAt).toBeGreaterThan(0);
    expect(noticedAt).toBeLessThanOrEqual(SNARL_LEASH);
    const hit = oneStump(1);
    hit.c.x = hit.c.px = 16.5;
    hit.c.state = CreatureState.RETURN;
    hit.sim.applyHit(hit.c.id, { damage: 1, killed: false, fromX: 18, fromZ: 0.5, by: 0 });
    expect(hit.c.state).toBe(CreatureState.CHASE);
  });
});

describe('death (Phase 9D1 AC2.5)', () => {
  it('Phase 9D1 AC2.5: a death ends every chase, wind-up and rest on that player at once; no strike on a dead player', () => {
    const s = oneStump(1);
    s.sim.spawnCamp(SpeciesId.SNARLSTUMP, 2, 4, 2, 1);
    const p = [player(atGap(s.c, 0.3), 0.5)];
    until(s, p, CreatureState.WINDUP);
    tick(s, p, 3);
    const fighting = () =>
      s.sim.creatures
        .slice(0, s.sim.count)
        .filter((c) => c.targetId === 0 && c.state !== CreatureState.RETURN);
    expect(fighting().length).toBeGreaterThan(0);
    s.sim.forget(0);
    expect(fighting().length).toBe(0);
    // The dead player is no target until the respawn: no strike.
    p[0].target = false;
    let struck = 0;
    for (let i = 0; i < 60; i++) {
      tick(s, p);
      struck += s.sim.strikes.count;
    }
    expect(struck).toBe(0);
  });
});

describe('determinism (Phase 9D1 AC2.6)', () => {
  function run(): number {
    const { sim, view } = flatSim(G, 3, 5);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      sim.spawnCamp(SpeciesId.SNARLSTUMP, Math.cos(a) * 9, Math.sin(a) * 9, 2, 1 + (i % 2));
    }
    const p = [player(0.5, 0.5)];
    for (let i = 0; i < 600; i++) {
      p[0].x = 0.5 + Math.sin(i / 40) * 6;
      p[0].z = 0.5 + Math.cos(i / 55) * 6;
      sim.step(sim.nowMs + TICK_MS, p, view);
      if (i % 50 === 25 && sim.count > 0) {
        const c = sim.creatures[i % sim.count];
        sim.applyHit(c.id, { damage: 2, killed: false, fromX: p[0].x, fromZ: p[0].z, by: 0 });
      }
    }
    expect(sim.count).toBe(16);
    expect(sim.stats.aggro).toBeGreaterThan(8);
    expect(sim.stats.strikes).toBeGreaterThan(0);
    return creatureChecksum(sim);
  }

  it('Phase 9D1 AC2.6: the same seed, path and hits give the same checksum, with 16 chasing', () => {
    expect(run()).toBe(run());
  });
});

describe('the hostile cap and rooms (Phase 9D1 plan 6.4, 6.12)', () => {
  it('keeps awake hostile creatures within HOSTILE_CAP, animals fill the rest', () => {
    const { sim, view } = flatSim(G, 3);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      sim.spawnCamp(SpeciesId.SNARLSTUMP, Math.cos(a) * 12, Math.sin(a) * 12, 3, 1);
    }
    sim.spawnCamp(SpeciesId.TUFTHOP, 20, 0, 5);
    const p = [player(0.5, 0.5, G, false)];
    for (let i = 0; i < 10; i++) sim.step(sim.nowMs + TICK_MS, p, view);
    expect(sim.hostileActive).toBe(15);
    expect(sim.count).toBe(20);
  });

  it('wakes no hostile camp while hostile camps are off, and again once on', () => {
    const { sim, view } = flatSim(G, 3);
    sim.spawnCamp(SpeciesId.SNARLSTUMP, 6, 0, 2, 1);
    sim.spawnCamp(SpeciesId.TUFTHOP, -6, 0, 3);
    const p = [player(0.5, 0.5)];
    sim.step(sim.nowMs + TICK_MS, p, view);
    expect(sim.hostileActive).toBe(2);
    sim.setHostile(false);
    expect(sim.hostileActive).toBe(0);
    for (let i = 0; i < 20; i++) sim.step(sim.nowMs + TICK_MS, p, view);
    expect(sim.hostileActive).toBe(0);
    expect(sim.count).toBe(3);
    sim.setHostile(true);
    for (let i = 0; i < 6; i++) sim.step(sim.nowMs + TICK_MS, p, view);
    expect(sim.hostileActive).toBe(2);
  });
});
