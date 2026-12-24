// Story 3 H5: levers in a room: the guest pulls, both see it; two pulls at once are one.
import { describe, expect, it } from 'vitest';
import { LEVER_BACK_MS } from '../game/config';
import { KIT_TOOLS } from '../story/testStories';
import { Rig, type RigGuest } from '../testing/netRig';
import { toolCell } from '../testing/toolsSite';
import { Block } from '../world/blocks';

const [sx, sy, sz] = toolCell('stand');
const LEVER = toolCell('lever');
const ASKING = toolCell('asking');
const DOOR = toolCell('door');
const POSE = { x: sx + 0.5, y: sy, z: sz + 0.5, yaw: 0, pitch: 0 };
type Cell = readonly [number, number, number];

async function room(): Promise<{ rig: Rig; g: RigGuest }> {
  const rig = new Rig({ story: KIT_TOOLS, mode: 'gathering' });
  await rig.open();
  rig.hostPose = { ...POSE };
  const g = rig.guest();
  expect(await rig.join(g)).toBeNull();
  g.client.setPose(POSE, rig.net.nowMs, true);
  await rig.run(100);
  return { rig, g };
}

const pull = ([x, y, z]: Cell) => ({ kind: 'pull', x, y, z }) as const;
const both = (rig: Rig, g: RigGuest, [x, y, z]: Cell): (number | undefined)[] => [
  rig.world.getBlock(x, y, z),
  g.world?.getBlock(x, y, z),
];

describe('levers in a room (H5 AC5.1)', () => {
  it('the guest pulls: the lever stands for both, also for one who joins later', async () => {
    const { rig, g } = await room();
    g.client.submit(pull(LEVER));
    await rig.run(100);
    expect(g.answers.at(-1)?.result.ok).toBe(true);
    expect(both(rig, g, LEVER)).toEqual([Block.LEVER_UP, Block.LEVER_UP]);
    const late = rig.guest();
    expect(await rig.join(late)).toBeNull();
    expect(late.world?.getBlock(...LEVER)).toBe(Block.LEVER_UP);
    g.client.submit(pull(ASKING));
    await rig.run(100);
    expect(both(rig, g, DOOR)).toEqual([Block.AIR, Block.AIR]);
    expect(rig.guestHash(g)).toBe(rig.hostHash());
  });

  it('two at the same moment: one pull, one answer, and it springs back without a frame of the host', async () => {
    const { rig, g } = await room();
    const flags = rig.hostFlagReports.length;
    rig.host.local.submit(pull(ASKING));
    g.client.submit(pull(ASKING));
    await rig.run(100);
    expect(rig.hostAnswers.at(-1)?.result.ok).toBe(true);
    expect(g.answers.at(-1)?.result).toEqual({ ok: false, reason: 'gone' });
    expect(both(rig, g, ASKING)).toEqual([Block.LEVER_UP, Block.LEVER_UP]);
    await rig.run(LEVER_BACK_MS);
    expect(both(rig, g, ASKING)).toEqual([Block.LEVER_DOWN, Block.LEVER_DOWN]);
    const told = rig.hostFlagReports.slice(flags);
    expect(told.map((r) => r.fired)).toEqual([['asked-wrong']]);
    expect(g.flagReports.flatMap((r) => r.said)).toEqual(['The door does not answer.']);
    // The same lever by two at once stays where one pull puts it.
    rig.host.local.submit(pull(LEVER));
    g.client.submit(pull(LEVER));
    await rig.run(100);
    expect(both(rig, g, LEVER)).toEqual([Block.LEVER_UP, Block.LEVER_UP]);
    expect(rig.guestHash(g)).toBe(rig.hostHash());
  });
});
