import { describe, expect, it } from 'vitest';
import { CreatureState } from '../creatures/brain';
import {
  CRAG_LUNGE_MAX,
  CRAG_LUNGE_SPEED,
  CRAG_POSE_CROUCH_MS,
  CRAG_POSE_DAZE_MS,
  CREATURE_EARLY_GLIDE_MS,
} from '../game/config';
import { type LungeDrawn, drawLunge, newEarlyLunge, noteLungeRow } from './guestLunge';

function drawn(x = 0, z = 0): LungeDrawn {
  return { x, y: 10, z, yaw: 1, telegraph: 0, dash: 0, dazed: 0 };
}

describe("a guest's drawing of the lunge (Phase 9E2 AC12.4)", () => {
  // Facing +x: yaw π/2 (x along sin, z along cos).
  const yaw = Math.PI / 2;

  it('Phase 9E2 AC12.4: the telegraph crouches from its arrival and glides to the planted place', () => {
    const e = newEarlyLunge();
    noteLungeRow(e, CreatureState.CHASE, CreatureState.TELEGRAPH, 5, 10, 0, yaw, 1000, 1300);
    const o = drawn(4, 0);
    drawLunge(e, CreatureState.TELEGRAPH, 1000 + CREATURE_EARLY_GLIDE_MS / 2, 900, o);
    expect(o.x).toBeCloseTo(4.5, 9);
    expect(o.telegraph).toBeCloseTo(CREATURE_EARLY_GLIDE_MS / 2 / CRAG_POSE_CROUCH_MS, 9);
    const p = drawn(4, 0);
    drawLunge(e, CreatureState.TELEGRAPH, 1000 + CRAG_POSE_CROUCH_MS, 1000, p);
    expect([p.x, p.yaw, p.telegraph, p.dash]).toEqual([5, yaw, 1, 0]);
  });

  it('Phase 9E2 AC12.4: the dash runs along the facing from its arrival, ends at the daze row, then slumps', () => {
    const e = newEarlyLunge();
    noteLungeRow(e, CreatureState.CHASE, CreatureState.TELEGRAPH, 5, 10, 0, yaw, 1000, 1300);
    noteLungeRow(e, CreatureState.TELEGRAPH, CreatureState.LUNGE, 5, 10, 0, yaw, 1900, 2200);
    const o = drawn();
    drawLunge(e, CreatureState.LUNGE, 2000, 1700, o);
    expect(o.x).toBeCloseTo(5 + CRAG_LUNGE_SPEED * 0.1, 9);
    expect(o.z).toBeCloseTo(0, 9);
    expect(o.dash).toBe(1);
    // Without its daze row it stops at the longest dash.
    drawLunge(e, CreatureState.LUNGE, 4000, 1700, o);
    expect(o.x).toBeCloseTo(5 + CRAG_LUNGE_MAX, 9);
    // The daze row (the dash stopped at 9) arrives early: the drawing still runs on to it.
    noteLungeRow(e, CreatureState.LUNGE, CreatureState.DAZED, 9, 10, 0, yaw, 2100, 2400);
    const at = 1900 + (4 / CRAG_LUNGE_SPEED) * 1000;
    drawLunge(e, CreatureState.DAZED, 2150, 1850, o);
    expect(o.dash).toBe(1);
    expect(o.x).toBeLessThan(9);
    drawLunge(e, CreatureState.DAZED, at + CRAG_POSE_DAZE_MS / 2, 2000, o);
    expect(o.x).toBeCloseTo(9, 9);
    expect(o.dash).toBe(0);
    expect(o.dazed).toBeCloseTo(0.5, 9);
    // Once the late drawing reaches the daze row it keeps the late position.
    const late = drawn(8.9, 0.1);
    drawLunge(e, CreatureState.DAZED, 2800, 2400, late);
    expect([late.x, late.z]).toEqual([8.9, 0.1]);
    expect(late.dazed).toBe(1);
  });

  it('Phase 9E2 AC12.4: a kill in the telegraph or another state ends the early drawing; a dash seen without its telegraph starts where it is', () => {
    const e = newEarlyLunge();
    noteLungeRow(e, CreatureState.CHASE, CreatureState.TELEGRAPH, 5, 10, 0, yaw, 1000, 1300);
    noteLungeRow(e, CreatureState.TELEGRAPH, CreatureState.DYING, 5, 10, 0, yaw, 1200, 1500);
    const o = drawn(4, 0);
    drawLunge(e, CreatureState.DYING, 1300, 1000, o);
    expect([o.x, o.telegraph, o.dash, o.dazed]).toEqual([4, 0, 0, 0]);
    const f = newEarlyLunge();
    noteLungeRow(f, CreatureState.CHASE, CreatureState.LUNGE, 2, 10, 2, 0, 1000, 1300);
    drawLunge(f, CreatureState.LUNGE, 1100, 800, o);
    expect(o.x).toBeCloseTo(2, 9);
    expect(o.z).toBeCloseTo(2 + CRAG_LUNGE_SPEED * 0.1, 9);
    // A daze with no dash seen is drawn where it stands.
    const g = newEarlyLunge();
    noteLungeRow(g, CreatureState.CHASE, CreatureState.DAZED, 3, 10, 3, 0, 1000, 1300);
    const q = drawn(1, 1);
    drawLunge(g, CreatureState.DAZED, 1000 + CRAG_POSE_DAZE_MS, 900, q);
    expect([q.x, q.z, q.dazed]).toEqual([3, 3, 1]);
    // The same state again changes nothing.
    noteLungeRow(g, CreatureState.DAZED, CreatureState.DAZED, 7, 10, 7, 0, 1500, 1800);
    expect(g.toX).toBe(3);
  });
});
