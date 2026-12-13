// Balance 1a AC1.4, AC1.5: knockback only on the opening hit, camp aggro, staggered wind-ups.
import { describe, expect, it } from 'vitest';
import {
  CAMP_WINDUP_GAP_MS,
  CREATURE_LEASH_SLACK,
  HOSTILE_CHASE_LEASH,
  SNARL_LEASH,
} from '../game/config';
import { type Creature, CreatureState, NO_TARGET, type PlayerPoint } from '../creatures/brain';
import { CREATURE_DT, type CreatureSim } from '../creatures/CreatureSim';
import type { CreatureWorld } from '../creatures/creaturePhysics';
import { SpeciesId } from '../creatures/species';
import { flatSim } from '../testing/creatureWorlds';
import { isFighting } from './hostile';

const G = 40;
const TICK_MS = CREATURE_DT * 1000;

interface Setup {
  sim: CreatureSim;
  view: CreatureWorld;
}

function tick(s: Setup, players: PlayerPoint[], n = 1): void {
  for (let i = 0; i < n; i++) s.sim.step(s.sim.nowMs + TICK_MS, players, s.view);
}

function player(x: number, z: number, target = true): PlayerPoint {
  return { x, y: G, z, id: 0, target };
}

/** A camp of `count` creatures of a species at (0, 0), woken by a player far off, all calm. */
function camp(species: number, count: number, r = 4): Setup & { cs: Creature[] } {
  const { sim, view } = flatSim(G, r);
  sim.spawnCamp(species, 0, 0, count, 1);
  const s = { sim, view };
  tick(s, [player(40, 0.5, false)], 2);
  expect(sim.count).toBe(count);
  const cs = sim.creatures.slice(0, count);
  cs.forEach((c, i) => {
    c.x = c.px = 0.5 + i * 2;
    c.z = c.pz = 0.5;
    c.y = c.py = G;
    c.vx = c.vy = c.vz = 0;
    c.onGround = true;
    c.state = CreatureState.IDLE;
    c.timer = 10_000;
  });
  return { ...s, cs };
}

function hit(s: Setup, c: Creature, fromX: number, fromZ: number): void {
  s.sim.applyHit(c.id, { damage: 1, killed: false, fromX, fromZ, by: 0 });
}

describe('knockback (Balance 1a AC1.4)', () => {
  it('the opening hit pushes a Snarlstump; the next hits while it fights do not', () => {
    const s = camp(SpeciesId.SNARLSTUMP, 1);
    const [c] = s.cs;
    hit(s, c, c.x - 2, c.z);
    expect(c.knocked).toBe(true);
    expect(c.knockX).toBeGreaterThan(0);
    expect(c.state).toBe(CreatureState.CHASE);
    // Let it land and chase, then hit again: no push.
    tick(s, [player(c.x - 2, c.z)], 10);
    expect(isFighting(c)).toBe(true);
    expect(c.knocked).toBe(false);
    hit(s, c, c.x - 2, c.z);
    expect(c.knocked).toBe(false);
    expect(c.vy).toBeLessThanOrEqual(0);
  });

  it('an animal is pushed by every hit, as before', () => {
    const s = camp(SpeciesId.BRAMBLEBUCK, 1);
    const [c] = s.cs;
    hit(s, c, c.x - 2, c.z);
    expect(c.knocked).toBe(true);
    tick(s, [player(c.x - 4, c.z)], 10);
    expect(c.knocked).toBe(false);
    hit(s, c, c.x - 2, c.z);
    expect(c.knocked).toBe(true);
  });
});

describe('camp aggro (Balance 1a AC1.5)', () => {
  it('a mate that sees the player pulls the whole camp onto it', () => {
    const s = camp(SpeciesId.SNARLSTUMP, 3);
    // The first to see the player pulls the others in the same tick, so every chase but
    // one counts as a pull.
    const before = s.sim.stats.aggro;
    tick(s, [player(-6, 0.5)], 6);
    for (const c of s.cs) {
      expect(isFighting(c)).toBe(true);
      expect(c.targetId).toBe(0);
    }
    expect(s.sim.stats.aggro - before).toBe(3);
    expect(s.sim.stats.campPulls).toBe(2);
  });

  it('a hit from far away pulls the hit one and its mates', () => {
    const s = camp(SpeciesId.SNARLSTUMP, 3);
    const far = player(-30, 0.5);
    tick(s, [far], 4);
    expect(s.cs.every((c) => !isFighting(c))).toBe(true);
    hit(s, s.cs[0], -30, 0.5);
    for (const c of s.cs) {
      expect(c.state).toBe(CreatureState.CHASE);
      expect(c.targetId).toBe(0);
    }
    expect(s.sim.stats.campPulls).toBe(2);
  });

  it('a mate beyond its leash plus the slack is not pulled; another camp never', () => {
    const s = camp(SpeciesId.SNARLSTUMP, 2);
    const [a, b] = s.cs;
    b.x = b.px = b.homeX + SNARL_LEASH + CREATURE_LEASH_SLACK + 1;
    s.sim.spawnCamp(SpeciesId.SNARLSTUMP, 0, 12, 1, 1);
    tick(s, [player(-30, 0.5, false)], 2);
    const other = s.sim.creatures.slice(0, s.sim.count).find((c) => c.campId !== a.campId);
    expect(other).toBeDefined();
    hit(s, a, -30, 0.5);
    expect(isFighting(a)).toBe(true);
    expect(isFighting(b)).toBe(false);
    expect(other && isFighting(other)).toBe(false);
    expect(s.sim.stats.campPulls).toBe(0);
  });

  it('a pulled mate follows the ordinary give-up (the target leaves the chase leash)', () => {
    const s = camp(SpeciesId.SNARLSTUMP, 2);
    const [a, b] = s.cs;
    hit(s, a, -6, 0.5);
    expect(b.state).toBe(CreatureState.CHASE);
    // The target runs off beyond the lose radius (the camp stays awake): both give up.
    const away = player(-(HOSTILE_CHASE_LEASH + 16), 0.5);
    tick(s, [away], 20);
    expect(s.sim.count).toBe(2);
    expect(b.targetId).toBe(NO_TARGET);
    expect(isFighting(b)).toBe(false);
    expect(isFighting(a)).toBe(false);
  });
});

describe('staggered wind-ups (Balance 1a AC1.5)', () => {
  it(`a camp's wind-ups start at least ${CAMP_WINDUP_GAP_MS} ms apart over a 60 s fight`, () => {
    const s = camp(SpeciesId.SNARLSTUMP, 3);
    // A target standing among them that never dies (the strikes are not applied).
    const p = [player(2.5, 2.2)];
    const starts: number[] = [];
    const per = s.cs.map(() => 0);
    const was = s.cs.map((c) => c.state);
    for (let t = 0; t < 60_000 / TICK_MS; t++) {
      tick(s, p);
      s.cs.forEach((c, i) => {
        if (c.state === CreatureState.WINDUP && was[i] !== CreatureState.WINDUP) {
          starts.push(s.sim.nowMs);
          per[i]++;
        }
        was[i] = c.state;
      });
    }
    expect(starts.length).toBeGreaterThan(30);
    for (let i = 1; i < starts.length; i++) {
      expect(starts[i] - starts[i - 1]).toBeGreaterThanOrEqual(CAMP_WINDUP_GAP_MS);
    }
    // Every creature got its turns.
    for (const n of per) expect(n).toBeGreaterThan(5);
  });
});
