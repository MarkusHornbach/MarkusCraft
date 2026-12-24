// Story 3 H5: keepsakes, hand lamps and seen outlines in a room: a guest is asked the same as the host.
import { describe, expect, it } from 'vitest';
import { SEEN_RANGE } from '../game/config';
import { countItems } from '../items/inventory';
import { Item } from '../items/items';
import { layoutOf } from '../story/baseLayout';
import { KIT_TOOLS } from '../story/testStories';
import { Rig } from '../testing/netRig';
import { toolCell } from '../testing/toolsSite';
import { Block } from '../world/blocks';

const [sx, sy, sz] = toolCell('stand');
const POSE = { x: sx + 0.5, y: sy, z: sz + 0.5, yaw: 0, pitch: 0 };
const xyz = ([x, y, z]: readonly [number, number, number]) => ({ x, y, z });

async function room() {
  const rig = new Rig({ story: KIT_TOOLS, mode: 'gathering' });
  await rig.open();
  rig.hostPose = { ...POSE };
  const g = rig.guest();
  expect(await rig.join(g)).toBeNull();
  g.client.setPose(POSE, rig.net.nowMs, true);
  await rig.run(100);
  const ask = async (action: Parameters<typeof g.client.submit>[0]) => {
    g.client.submit(action);
    await rig.run(100);
    const r = g.answers.at(-1)?.result;
    return r?.ok ? 'ok' : r?.reason;
  };
  return { rig, g, ask };
}

describe('the story tools in a room (H5)', () => {
  it('a guest takes the key and cannot throw it away, but may put it into a chest', async () => {
    const { rig, g, ask } = await room();
    expect(await ask({ kind: 'takeAll', ...xyz(toolCell('store')) })).toBe('ok');
    const slot = g.client.record.slots.findIndex((s) => s?.item === Item.TOR_KEY);
    expect(slot).toBeGreaterThanOrEqual(0);
    expect(await ask({ kind: 'discard', slot })).toBe('keepsake');
    expect(await ask({ kind: 'discardSome', slot, item: Item.TOR_KEY, count: 1 })).toBe('keepsake');
    expect(countItems(g.client.record.slots, Item.TOR_KEY)).toBe(1);
    const own = { kind: 'quickMove', fromChest: false, slot, item: Item.TOR_KEY } as const;
    expect(await ask({ ...own, ...xyz(toolCell('own')) })).toBe('ok');
    expect(countItems(g.client.record.slots, Item.TOR_KEY)).toBe(0);
    expect(rig.guestHash(g)).toBe(rig.hostHash());
  });

  it('a guest takes the loose lamp and sets it down again; the fixed one stays', async () => {
    const { rig, g, ask } = await room();
    const loose = xyz(toolCell('loose'));
    expect(await ask({ kind: 'startBreak', ...loose })).toBe('ok');
    expect(await ask({ kind: 'break', ...loose })).toBe('ok');
    expect(countItems(g.client.record.slots, Block.KEEPERS_LAMP_LIT)).toBe(1);
    expect(await ask({ kind: 'startBreak', ...xyz(toolCell('fixed')) })).toBe('protected');
    const slot = g.client.record.slots.findIndex((s) => s?.item === Block.KEEPERS_LAMP_LIT);
    expect(await ask({ kind: 'place', ...loose, slot })).toBe('ok');
    expect(rig.world.getBlock(loose.x, loose.y, loose.z)).toBe(Block.KEEPERS_LAMP_LIT);
    expect(rig.guestHash(g)).toBe(rig.hostHash());
  });

  it('what one player came near is seen for all', async () => {
    const { rig, g } = await room();
    const far = layoutOf(KIT_TOOLS).areas.find((a) => a.id === 'far-zone')?.boxes[0];
    if (!far) throw new Error('no far-zone');
    expect(rig.host.flags.has('seen.far-zone')).toBe(false);
    g.client.setPose({ ...POSE, x: far.from[0] - SEEN_RANGE + 1, z: 0.5 }, rig.net.nowMs, true);
    await rig.run(500);
    expect(rig.host.flags.has('seen.far-zone')).toBe(true);
    expect(g.client.flags.has('seen.far-zone')).toBe(true);
  });
});
