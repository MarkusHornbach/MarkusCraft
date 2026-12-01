// The screen's measurements: falls and breath, scripted with real physics (Phase 9B1 AC2.x).
import { describe, expect, it } from 'vitest';
import { createPlayerRecord } from '../actions/playerRecord';
import {
  BREATH_MS,
  BREATH_REFILL_MS,
  DROWN_DAMAGE,
  DROWN_INTERVAL_MS,
  HEALTH_MAX,
  SIM_DT,
} from '../game/config';
import { type MoveInput, NO_INPUT, type PhysicsWorld, stepPlayer } from '../player/physics';
import { type PlayerState, createPlayer, eyeY } from '../player/player';
import { BreathTracker } from './breath';
import { FallTracker, feetInWater, headInWater } from './fallTracker';
import { applyDamage, fallDamage } from './health';
import { FRESH_VITALS } from './vitals';

const STEP_MS = SIM_DT * 1000;

/** Solid ground below y 0, plus solid and water cells. */
class TestWorld implements PhysicsWorld {
  private readonly solid = new Set<string>();
  private readonly water = new Set<string>();
  fill(kind: 'solid' | 'water', x0: number, x1: number, y0: number, y1: number): this {
    const set = kind === 'solid' ? this.solid : this.water;
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++) for (let z = -4; z <= 4; z++) set.add(`${x},${y},${z}`);
    return this;
  }
  isSolidAt(x: number, y: number, z: number): boolean {
    return y < 0 || this.solid.has(`${x},${y},${z}`);
  }
  isWaterAt(x: number, y: number, z: number): boolean {
    return this.water.has(`${x},${y},${z}`) && !this.isSolidAt(x, y, z);
  }
}

/** Steps physics and the tracker like `Game.simulate`; returns the drops reported. */
function run(
  p: PlayerState,
  world: TestWorld,
  tracker: FallTracker,
  steps: number,
  input: MoveInput = NO_INPUT,
): number[] {
  const drops: number[] = [];
  for (let i = 0; i < steps; i++) {
    stepPlayer(p, input, world, SIM_DT);
    const drop = tracker.step(p.y, p.onGround, feetInWater(p.x, p.y, p.z, world), p.mode === 'fly');
    if (drop > 0) drops.push(drop);
  }
  return drops;
}

const EAST: MoveInput = { ...NO_INPUT, forward: 1 };

/** A player at (x, y) on the ground of a test world, facing +x. */
function standingAt(world: TestWorld, tracker: FallTracker, x: number, y: number): PlayerState {
  const p = createPlayer(x, y, 0.5);
  p.yaw = -Math.PI / 2;
  run(p, world, tracker, 30);
  expect(p.onGround).toBe(true);
  return p;
}

function damageOf(drops: number[]): number {
  return drops.reduce((sum, d) => sum + fallDamage(d), 0);
}

describe('FallTracker (Phase 9B1 AC2.1)', () => {
  it('Phase 9B1 AC2.1: walking, jumping on flat ground and steps down of 1–4 give nothing', () => {
    const tracker = new FallTracker();
    const flat = new TestWorld();
    const p = standingAt(flat, tracker, 0.5, 0);
    expect(damageOf(run(p, flat, tracker, 120, EAST))).toBe(0);
    expect(damageOf(run(p, flat, tracker, 120, { ...EAST, jump: true }))).toBe(0);
    // A staircase down: a step of n at x = 10 n, each tread 10 long.
    for (const n of [1, 2, 3, 4]) {
      const world = new TestWorld().fill('solid', -10, 9, 0, n - 1);
      const t = new FallTracker();
      const q = standingAt(world, t, 5.5, n);
      const drops = run(q, world, t, 240, EAST);
      expect(q.y).toBe(0);
      expect(Math.max(...drops), String(n)).toBeCloseTo(n, 2);
      expect(damageOf(drops)).toBe(0);
    }
    // A hillside of one-block steps never adds up to a fall.
    const hill = new TestWorld();
    for (let i = 0; i < 12; i++) hill.fill('solid', -10, 2 * i + 1, 0, 11 - i);
    const t = new FallTracker();
    const q = standingAt(hill, t, 0.5, 12);
    expect(damageOf(run(q, hill, t, 600, EAST))).toBe(0);
    expect(q.y).toBe(0);
  });

  it('Phase 9B1 AC2.1: a drop of 5 from standing takes 1, from 30 takes 26 (a death)', () => {
    for (const [height, damage] of [
      [5, 1],
      [30, 26],
    ]) {
      const world = new TestWorld().fill('solid', -10, 0, 0, height - 1);
      const t = new FallTracker();
      const p = standingAt(world, t, 0.5, height);
      const drops = run(p, world, t, 300, EAST);
      expect(drops).toHaveLength(1);
      expect(drops[0]).toBeCloseTo(height, 2);
      expect(fallDamage(drops[0])).toBe(damage);
      if (height === 30) {
        const out = applyDamage(
          createPlayerRecord('gathering'),
          FRESH_VITALS,
          {
            cause: 'fall',
            amount: damage,
          },
          0,
        );
        expect(out.died).toBe('fall');
      }
    }
  });

  it('Phase 9B1 AC2.1: landing in water 1 deep from 30 gives nothing', () => {
    const world = new TestWorld().fill('solid', -10, 0, 0, 29).fill('water', 1, 10, 0, 0);
    const t = new FallTracker();
    const p = standingAt(world, t, 0.5, 30);
    const drops = run(p, world, t, 300, EAST);
    expect(p.y).toBeLessThan(1);
    expect(drops).toEqual([]);
  });

  it('Phase 9B1 AC2.1: a teleport up and the fall back give only the real drop', () => {
    const world = new TestWorld();
    const t = new FallTracker();
    const p = standingAt(world, t, 0.5, 0);
    // The teleport: 10 up, reset as `Game` does.
    p.y = 10;
    t.reset(p.y);
    const drops = run(p, world, t, 200);
    expect(drops).toHaveLength(1);
    expect(drops[0]).toBeCloseTo(10, 2);
    expect(fallDamage(drops[0])).toBe(6);
    // A teleport back to where it stood (ground level) is no fall.
    const q = standingAt(world, t, 0.5, 0);
    q.x = 3.5;
    t.reset(q.y);
    expect(run(q, world, t, 60)).toEqual([]);
  });

  it('Phase 9B1 AC2.1: flying never counts', () => {
    const world = new TestWorld();
    const t = new FallTracker();
    const p = createPlayer(0.5, 40, 0.5);
    p.mode = 'fly';
    expect(run(p, world, t, 600, { ...NO_INPUT, descend: true })).toEqual([]);
    expect(p.onGround).toBe(true);
  });
});

/** Steps a player standing in deep water like `Game.simulate`; returns the step of each tick. */
function drown(steps: number, surfaceAt: number[] = []): number[] {
  const world = new TestWorld().fill('water', -4, 4, 0, 9);
  const p = createPlayer(0.5, 0, 0.5);
  const breath = new BreathTracker();
  const ticks: number[] = [];
  for (let i = 1; i <= steps; i++) {
    stepPlayer(p, NO_INPUT, world, SIM_DT);
    const head = surfaceAt.includes(i) ? false : headInWater(p.x, eyeY(p), p.z, world);
    if (breath.step(head, STEP_MS) > 0) ticks.push(i);
  }
  return ticks;
}

describe('BreathTracker (Phase 9B1 AC2.2, AC2.3)', () => {
  it('Phase 9B1 AC2.2: the first tick at BREATH_MS + DROWN_INTERVAL_MS, then every interval', () => {
    const first = (BREATH_MS + DROWN_INTERVAL_MS) / STEP_MS;
    const every = Math.round(DROWN_INTERVAL_MS / STEP_MS);
    const ticks = drown(first + 3 * every + 2);
    expect(Math.abs(ticks[0] - first)).toBeLessThanOrEqual(1);
    expect(ticks.slice(1).map((t, i) => t - ticks[i])).toEqual([every, every, every]);
  });

  it('Phase 9B1 AC2.2: one step above water does not refill, BREATH_REFILL_MS does', () => {
    const b = new BreathTracker();
    b.step(true, BREATH_MS);
    expect(b.fraction).toBe(0);
    b.step(false, STEP_MS);
    expect(b.fraction).toBeGreaterThan(0);
    expect(b.fraction).toBeLessThan(0.1);
    // Back under: the next tick needs the breath used up again, plus the interval.
    expect(b.step(true, STEP_MS)).toBe(0);
    b.step(false, BREATH_REFILL_MS);
    expect(b.fraction).toBe(1);
    b.reset();
    expect(b.fraction).toBe(1);
    b.set(0.4);
    expect(b.fraction).toBeCloseTo(0.4, 9);
    b.set(2);
    expect(b.fraction).toBe(1);
    // A surfacing step in the middle of a long dive postpones the ticks.
    const plain = drown(1500);
    const surfaced = drown(1500, [1300]);
    expect(surfaced[0]).toBeGreaterThan(plain[0]);
  });

  it('Phase 9B1 AC2.2: a long step counts every tick in it (the bot)', () => {
    const b = new BreathTracker();
    expect(b.step(true, BREATH_MS + 3 * DROWN_INTERVAL_MS)).toBe(3);
  });

  it('Phase 9B1 AC2.3: standing in deep water from full health dies after 40 s ± 1 step', () => {
    let record = createPlayerRecord('gathering');
    let vitals = FRESH_VITALS;
    const steps = (40_000 + 2 * DROWN_INTERVAL_MS) / STEP_MS;
    let diedAt = -1;
    const ticks = drown(steps);
    for (const step of ticks) {
      const out = applyDamage(
        record,
        vitals,
        { cause: 'drown', amount: DROWN_DAMAGE },
        step * STEP_MS,
      );
      record = out.record;
      vitals = out.vitals;
      if (out.died) {
        diedAt = step;
        break;
      }
    }
    expect(record.health).toBe(HEALTH_MAX);
    expect(Math.abs(diedAt * STEP_MS - 40_000)).toBeLessThanOrEqual(STEP_MS);
  });
});
