// Host cost under load (Phase 6 AC14.5): one action applied in under 0.2 ms, one relay of four
// moving players in under 1 ms; `npm run test:perf`.
import { describe, expect, it } from 'vitest';
import { performance } from 'node:perf_hooks';
import { circlePose, fourPlayers } from '../testing/netFour';
import { expectFasterThan } from '../testing/timing';

describe('the host under load (Phase 6 AC14.5, time)', () => {
  it('Phase 6 AC14.5: one action is validated and applied in less than 0.2 ms on average', async () => {
    const rig = await fourPlayers();
    const spawn = { ...rig.hostPose };
    const cells: { x: number; y: number; z: number }[] = [];
    // Air cells over the ground around the host, within reach.
    for (let dz = -3; dz <= 3; dz++) {
      for (let dx = -3; dx <= 3; dx++) {
        if (Math.abs(dx) < 2 && Math.abs(dz) < 2) continue;
        const x = Math.floor(spawn.x) + dx;
        const z = Math.floor(spawn.z) + dz;
        for (let y = Math.floor(spawn.y) + 3; y > spawn.y - 3; y--) {
          if (rig.world.getBlock(x, y, z) === 0 && rig.world.getBlock(x, y - 1, z) !== 0) {
            cells.push({ x, y, z });
            break;
          }
        }
      }
    }
    expect(cells.length).toBeGreaterThan(20);
    const run = (count: number): number => {
      let ms = 0;
      for (let i = 0; i < count; i++) {
        const cell = cells[(i >> 1) % cells.length];
        const start = performance.now();
        rig.host.local.submit(
          i % 2 === 0 ? { kind: 'place', ...cell, slot: 0 } : { kind: 'break', ...cell },
        );
        ms += performance.now() - start;
        // The guests get the changes now and then (not measured).
        if (i % 100 === 99) rig.net.advance(0);
      }
      return ms;
    };
    run(1000);
    const before = rig.hostAnswers.length;
    let best = Infinity;
    for (let round = 0; round < 3; round++) best = Math.min(best, run(10_000) / 10_000);
    const answers = rig.hostAnswers.slice(before);
    expect(answers.length).toBe(30_000);
    expect(answers.every((a) => a.result.ok)).toBe(true);
    console.log(`AC14.5: ${(best * 1000).toFixed(1)} µs per action`);
    expectFasterThan(best, 0.2, 'net.action');
    // The guests got every change and end with the host's world.
    await rig.run(200);
    for (const guest of rig.guests) expect(rig.guestHash(guest)).toBe(rig.hostHash());
    expect(rig.world.verifyLight()).toBe(0);
  });

  it('Phase 6 AC14.5: one relay of four moving players takes less than 1 ms', async () => {
    const rig = await fourPlayers();
    const base = { ...rig.hostPose };
    const t0 = Math.ceil(rig.net.nowMs / 50) * 50 + 100;
    let total = 0;
    let rounds = 0;
    let relays = 0;
    for (let round = 0; round < 400; round++) {
      const t = t0 + round * 50;
      // The poses arrive right after a relay, so the next one runs in `update`.
      rig.net.advance(t - rig.net.nowMs);
      const pending = rig.net.pending;
      const start = performance.now();
      rig.host.update(t);
      const ms = performance.now() - start;
      relays += rig.net.pending - pending;
      if (round >= 100) {
        total += ms;
        rounds++;
      }
      rig.net.advance(0);
      rig.hostPose = circlePose(base, 0, t + 50);
      rig.guests.forEach((g, i) => g.client.setPose(circlePose(base, i + 1, t + 50), t));
      rig.net.advance(0);
    }
    // Every relay sends one `poses` to each of the three guests.
    expect(relays).toBeGreaterThanOrEqual(399 * 3);
    const average = total / rounds;
    console.log(`AC14.5: ${(average * 1000).toFixed(1)} µs per relay of four players`);
    expectFasterThan(average, 1, 'net.relay');
    for (const guest of rig.guests) {
      // Each guest knows the three others at their newest poses.
      expect(guest.client.roster.list().length).toBe(3);
    }
  });
});
