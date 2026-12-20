// Leaf decay in a room (Camp 1a, AC1.5): a felled canopy is one `blocks` message per recipient.
import { describe, expect, it } from 'vitest';
import { Rig, type RigGuest } from '../testing/netRig';
import { orphans, trees } from '../testing/leafWorlds';
import { Block } from '../world/blocks';
import type { WorldGen } from '../world/generation/worldOptions';

const GEN: WorldGen = { version: 4, options: { terrain: 'balanced', trees: 'many' } };
const MAX_CANOPY_BYTES = 2500;

async function room(): Promise<{
  rig: Rig;
  a: RigGuest;
  b: RigGuest;
  logs: [number, number, number][];
}> {
  const rig = new Rig({ gen: GEN, hostChunks: 2, timeouts: false });
  // The tree with the most leaves around it: a full canopy.
  const found = trees(rig.world);
  const best = found
    .map((logs) => {
      let leaves = 0;
      const [bx, , bz] = logs[0];
      for (let y = logs[0][1]; y < logs[logs.length - 1][1] + 3; y++) {
        for (let z = bz - 2; z <= bz + 2; z++) {
          for (let x = bx - 2; x <= bx + 2; x++) {
            if (rig.world.getBlock(x, y, z) === Block.LEAVES) leaves++;
          }
        }
      }
      return { logs, leaves };
    })
    .sort((p, q) => q.leaves - p.leaves)[0];
  // Bottom-up: the canopy is held by the upper logs until the top one goes.
  const logs = best.logs.slice().sort((p, q) => p[1] - q[1]);
  const [tx, ty, tz] = logs[0];
  rig.hostPose = { x: tx + 1.5, y: ty, z: tz + 0.5, yaw: 0, pitch: 0 };
  await rig.open();
  const a = rig.guest();
  const b = rig.guest();
  expect(await rig.join(a, 5000)).toBeNull();
  expect(await rig.join(b, 5000)).toBeNull();
  for (const g of [a, b]) {
    g.client.setPose({ x: tx + 1.5, y: ty, z: tz + 0.5, yaw: 0, pitch: 0 }, rig.net.nowMs, true);
  }
  await rig.run(300);
  return { rig, a, b, logs };
}

function leavesAround(rig: Rig, logs: [number, number, number][]): number {
  let n = 0;
  const [bx, , bz] = logs[0];
  for (let y = logs[logs.length - 1][1] - 3; y <= logs[0][1] + 3; y++) {
    for (let z = bz - 2; z <= bz + 2; z++) {
      for (let x = bx - 2; x <= bx + 2; x++) if (rig.world.getBlock(x, y, z) === Block.LEAVES) n++;
    }
  }
  return n;
}

describe('felling a tree in a room (AC1.5)', () => {
  it("a guest's last log sends one blocks message per recipient and the worlds stay equal", async () => {
    const { rig, a, b, logs } = await room();
    const before = leavesAround(rig, logs);
    expect(before).toBeGreaterThan(20);
    for (const [x, y, z] of logs.slice(0, -1)) {
      a.client.submit({ kind: 'break', x, y, z });
      await rig.run(100);
    }
    const [x, y, z] = logs[logs.length - 1];
    const [tx, , tz] = logs[0];
    const aBefore = a.blocks.length;
    const bBefore = b.blocks.length;
    a.client.submit({ kind: 'break', x, y, z });
    await rig.run(200);
    expect(a.blocks.length - aBefore).toBeLessThanOrEqual(1);
    expect(b.blocks.length - bBefore).toBe(1);
    const message = b.blocks.at(-1) ?? [];
    expect(rig.world.getBlock(x, y, z)).toBe(Block.AIR);
    expect(message.length).toBeGreaterThan(1);
    expect(JSON.stringify(message).length).toBeLessThanOrEqual(MAX_CANOPY_BYTES);
    expect(leavesAround(rig, logs)).toBeLessThan(before);
    expect(orphans(rig.world, tx - 8, tx + 8, tz - 8, tz + 8)).toEqual([]);
    expect(rig.hostHash()).toBe(rig.guestHash(a));
    expect(rig.hostHash()).toBe(rig.guestHash(b));
  });

  it("the host's own felling reaches every guest in one message", async () => {
    const { rig, a, b, logs } = await room();
    for (const [x, y, z] of logs) {
      const aBefore = a.blocks.length;
      const bBefore = b.blocks.length;
      rig.host.local.submit({ kind: 'break', x, y, z });
      await rig.run(100);
      expect(a.blocks.length - aBefore).toBe(1);
      expect(b.blocks.length - bBefore).toBe(1);
    }
    const [tx, , tz] = logs[0];
    expect(orphans(rig.world, tx - 8, tx + 8, tz - 8, tz + 8)).toEqual([]);
    expect(rig.hostHash()).toBe(rig.guestHash(a));
    expect(rig.hostHash()).toBe(rig.guestHash(b));
  });
});
