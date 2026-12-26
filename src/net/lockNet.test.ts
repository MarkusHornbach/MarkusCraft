// Story 3 A1: a lock in a room: one key, one use, open for everybody; the answer is heard by the asker alone.
import { describe, expect, it } from 'vitest';
import { countItems } from '../items/inventory';
import { Item } from '../items/items';
import { decodeWorld, encodeChunks, encodeMeta } from '../save/saveFormat';
import { sessionStoryOf } from '../actions/storyRunner';
import { LocalSession } from '../actions/Session';
import { KIT_LOCK } from '../story/testStories';
import { Rig, type RigGuest } from '../testing/netRig';
import { sampleMeta } from '../testing/sampleWorld';
import { type Cell, toolCell } from '../testing/toolsSite';
import { Block } from '../world/blocks';
import { World } from '../world/World';

const cell = (name: string): Cell => toolCell(name, KIT_LOCK);
const [LOCK, DOOR, STORE] = [cell('lock'), cell('door'), cell('store')];
const xyz = ([x, y, z]: Cell) => ({ x, y, z });
const USE = { kind: 'use', ...xyz(LOCK) } as const;
const poseAt = ([x, y, z]: Cell) => ({ x: x + 0.5, y, z: z + 0.5, yaw: 0, pitch: 0 });
const AT_LOCK = poseAt(cell('stand'));

type Slots = Parameters<typeof countItems>[0];
const keys = (slots: Slots): number => countItems(slots, Item.TOR_KEY);
const inChest = (rig: Rig): number => keys(rig.world.stateFor(Block.CHEST, ...STORE)?.slots ?? []);
const doors = (rig: Rig, ...guests: RigGuest[]): (number | undefined)[] => [
  rig.world.getBlock(...DOOR),
  ...guests.map((g) => g.world?.getBlock(...DOOR)),
];

/** The camp is beaten; a guest took the key out of the chest and stands with the host at the lock. */
async function room(): Promise<{ rig: Rig; g: RigGuest }> {
  const rig = new Rig({
    story: KIT_LOCK,
    mode: 'gathering',
    storyState: { flags: new Set(['camp.warden.beaten']), last: [] },
  });
  await rig.open();
  rig.hostPose = { ...AT_LOCK };
  const g = rig.guest();
  expect(await rig.join(g)).toBeNull();
  const [x, y, z] = STORE;
  g.client.setPose(poseAt([x + 1, y, z]), rig.net.nowMs, true);
  await rig.run(100);
  g.client.submit({ kind: 'takeAll', ...xyz(STORE) });
  await rig.run(100);
  g.client.setPose(AT_LOCK, rig.net.nowMs, true);
  await rig.run(100);
  expect([keys(g.client.record.slots), inChest(rig)]).toEqual([1, 0]);
  return { rig, g };
}

describe('a lock in a room (A1 AC1.4)', () => {
  it('a guest unlocks: open in both worlds and for one who joins later; its key is gone for good', async () => {
    const { rig, g } = await room();
    expect(rig.world.getBlock(...LOCK)).toBe(Block.KEYHOLE);
    g.client.submit(USE);
    await rig.run(100);
    expect(g.answers.at(-1)?.result.ok).toBe(true);
    expect(doors(rig, g)).toEqual([Block.AIR, Block.AIR]);
    expect(keys(g.client.record.slots)).toBe(0);
    expect([rig.host.flags.has('door.open'), g.client.flags.has('door.open')]).toEqual([
      true,
      true,
    ]);
    const late = rig.guest();
    expect(await rig.join(late)).toBeNull();
    expect(doors(rig, late)).toEqual([Block.AIR, Block.AIR]);
    expect(rig.guestHash(g)).toBe(rig.hostHash());
    expect([...rig.hostTells, ...g.tells].flat()).toEqual([]);
    // The one who used it leaves, and the room closes: the chest holds no key.
    g.client.leave();
    await rig.run(200);
    expect(inChest(rig)).toBe(0);
    rig.host.close();
    expect(inChest(rig)).toBe(0);
    expect(keys(rig.host.hostRecord.slots)).toBe(0);
    for (const e of rig.host.guestEntries()) expect(keys(e.record.slots)).toBe(0);
  });

  it('two uses at the same moment use one key, whoever carries one', async () => {
    const { rig, g } = await room();
    // A second key for the host: the world holds one, so it is put into the chest by hand.
    const [x, y, z] = STORE;
    rig.hostPose = poseAt([x + 1, y, z]);
    rig.world.setState(x, y, z, {
      kind: 'chest',
      slots: Array.from({ length: 27 }, (_, i) => (i ? null : { item: Item.TOR_KEY, count: 1 })),
    });
    rig.host.local.submit({ kind: 'takeAll', ...xyz(STORE) });
    rig.hostPose = { ...AT_LOCK };
    await rig.run(100);
    expect(keys(rig.host.hostRecord.slots)).toBe(1);
    rig.host.local.submit(USE);
    g.client.submit(USE);
    g.client.submit(USE);
    await rig.run(100);
    expect(rig.hostAnswers.at(-1)?.result.ok).toBe(true);
    expect(g.answers.slice(-2).map((a) => a.result)).toEqual([
      { ok: false, reason: 'gone' },
      { ok: false, reason: 'gone' },
    ]);
    expect([keys(rig.host.hostRecord.slots), keys(g.client.record.slots)]).toEqual([0, 1]);
    expect(doors(rig, g)).toEqual([Block.AIR, Block.AIR]);
  });

  it('one without the key hears why it is shut, the others nothing', async () => {
    const { rig, g } = await room();
    const other = rig.guest();
    expect(await rig.join(other)).toBeNull();
    other.client.setPose(AT_LOCK, rig.net.nowMs, true);
    await rig.run(100);
    other.client.submit(USE);
    await rig.run(100);
    expect([rig.hostTells, g.tells, other.tells]).toEqual([[], [], [['lock.door.0']]]);
    rig.host.local.submit(USE);
    await rig.run(100);
    expect([rig.hostTells, g.tells]).toEqual([[['lock.door.0']], []]);
    expect(doors(rig, g, other)).toEqual(Array(3).fill(Block.WARDSTONE_BRICKS));
    expect(keys(g.client.record.slots)).toBe(1);
  });

  it('saved with the guest in the room and opened again: open, and the chest holds no key', async () => {
    const { rig, g } = await room();
    g.client.submit(USE);
    await rig.run(100);
    const base = sampleMeta({ mode: 'gathering' });
    const meta = encodeMeta({
      ...base,
      player: rig.host.hostRecord,
      guests: rig.host.guestEntries(),
      story: { id: KIT_LOCK.id, version: KIT_LOCK.version, base: KIT_LOCK.base },
      generatorVersion: 5,
      options: null,
      flags: [...rig.host.flags].sort(),
    });
    const chunks = encodeChunks(base.id, rig.world.edits, undefined, rig.world.states);
    const loaded = decodeWorld(
      JSON.parse(JSON.stringify(meta)),
      JSON.parse(JSON.stringify(chunks)) as unknown[],
    );
    if (!loaded.ok) throw new Error(loaded.error);
    const { value } = loaded;
    const world = new World(KIT_LOCK.seed, rig.world.gen, value.edits, value.states);
    world.generate(0, -1);
    world.generate(0, 0);
    const session = new LocalSession(
      { world, mode: 'gathering', pose: () => AT_LOCK, nowMs: () => 0 },
      value.meta.player,
      { onBlocks: () => {}, onPlayer: () => {}, onResult: () => {} },
      undefined,
      undefined,
      sessionStoryOf(KIT_LOCK, value.meta.flags),
    );
    const guests = session.sweepGuests([...value.meta.guests]);
    session.noteStory({ feet: AT_LOCK, time: 0.25 });
    expect(world.getBlock(...DOOR)).toBe(Block.AIR);
    expect(keys(world.stateFor(Block.CHEST, ...STORE)?.slots ?? [])).toBe(0);
    expect(guests.map((e) => keys(e.record.slots))).toEqual([0]);
  });
});
