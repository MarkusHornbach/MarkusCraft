// Polish 4a AC2.5: the traffic of the held light. Four players walk for 30 s with a room of 32
// creatures (the 9C2 setup); in one run every player switches between torch and stone once a
// second, in the other nobody holds a light. The held-light bytes are what the switching adds.
import { describe, expect, it } from 'vitest';
import { CampPlanner } from '../creatures/camps';
import { CreatureSim } from '../creatures/CreatureSim';
import { findSpawn } from '../world/generation/spawn';
import { getTerrain } from '../world/generation/terrain';
import { CLASSIC_GEN } from '../world/generation/worldOptions';
import { Rig } from '../testing/netRig';
import { TrafficMeter, countedNetwork } from './traffic';

function testSim(): CreatureSim {
  const terrain = getTerrain(1337, CLASSIC_GEN);
  return new CreatureSim(new CampPlanner(terrain, findSpawn(terrain), undefined, false));
}

/** Host bytes per second over 30 s of four walking players; `switching` toggles the light. */
async function hostBytesPerSecond(switching: boolean): Promise<number> {
  const sim = testSim();
  const rig = new Rig({ mode: 'gathering', creatures: sim, hostChunks: 4 });
  const meter = new TrafficMeter(() => rig.net.nowMs);
  const counted = countedNetwork(
    { signaling: () => rig.net.signaling(), directory: rig.net.directory() },
    meter,
  );
  const hostSignaling = counted.signaling();
  hostSignaling.onConnection = (conn) => rig.host.accept(conn);
  const base = { ...rig.hostPose };
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    sim.spawnCamp(1 + (i % 2), base.x + Math.cos(a) * 16, base.z + Math.sin(a) * 16, 4);
  }
  await rig.settle(hostSignaling.open('mc-test123-r-ABCDEF'));
  for (let i = 0; i < 3; i++) expect(await rig.join(rig.guest())).toBeNull();
  await rig.run(3000);
  const before = meter.outBytes;
  const start = rig.net.nowMs;
  for (let step = 0; step < 3000; step++) {
    // Every 100 ms each player has moved a little.
    if (step % 10 === 0) {
      const second = Math.floor(step / 100);
      const held = switching && second % 2 === 0 ? 12 : 0;
      const dx = Math.sin(step / 40) * 3;
      rig.hostPose = { ...base, x: base.x + dx };
      rig.hostFlags = { fly: false, busy: false, held };
      rig.guests.forEach((g, i) => {
        g.client.setPose(
          { ...base, x: base.x + dx + i + 1, z: base.z + i },
          rig.net.nowMs,
          false,
          false,
          false,
          false,
          held,
        );
      });
    }
    await rig.run(10);
  }
  return (meter.outBytes - before) / ((rig.net.nowMs - start) / 1000);
}

describe('the traffic of the held light (Polish 4a AC2.5)', () => {
  it('four players switching torch and stone every second add under 1 % to the host traffic', async () => {
    const without = await hostBytesPerSecond(false);
    const withLight = await hostBytesPerSecond(true);
    const extra = withLight - without;
    console.log(
      `AC2.5: host sends ${(without / 1024).toFixed(2)} kB/s without, ${(withLight / 1024).toFixed(2)} kB/s with switching: +${(extra / 1024).toFixed(3)} kB/s (${((extra / withLight) * 100).toFixed(2)} %)`,
    );
    expect(extra).toBeGreaterThanOrEqual(0);
    expect(extra).toBeLessThan(0.01 * withLight);
    // The pinned limit of the 9C2 measurement still holds.
    expect(withLight).toBeLessThanOrEqual(20 * 1024);
  }, 120_000);
});
