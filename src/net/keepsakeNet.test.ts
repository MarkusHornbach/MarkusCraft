// Story 3 H1: what belongs to a story's world stays in it when a guest leaves (`Story.keepsakes`).
import { describe, expect, it } from 'vitest';
import { keepsakePlaces, sweepKeepsakes } from '../actions/keepsakes';
import { type ItemStack, type PlayerRecord, createPlayerRecord } from '../actions/playerRecord';
import { LocalSession } from '../actions/Session';
import { sessionStoryOf } from '../actions/storyRunner';
import { CHEST_SLOTS, STACK_SIZE } from '../game/config';
import { countItems } from '../items/inventory';
import { Item } from '../items/items';
import { decodeWorld, encodeChunks, encodeMeta } from '../save/saveFormat';
import { checkStory } from '../story/check';
import { KIT_ROOM } from '../story/testStories';
import { Rig, type RigGuest } from '../testing/netRig';
import { sampleMeta } from '../testing/sampleWorld';
import { Block } from '../world/blocks';
import { World } from '../world/World';

const LAMP = Block.KEEPERS_LAMP;
const [STORE] = keepsakePlaces(KIT_ROOM).map((p) => p.cell);
const [sx, sy, sz] = STORE;
type Slots = readonly (ItemStack | null)[];

const storeOf = (world: World): Slots =>
  world.stateFor(Block.CHEST, sx, sy, sz)?.slots ?? expect.fail('no chest');
const lampsIn = (slots: Slots): number => countItems(slots, LAMP);

/** A room of `kit-room` with one guest who has taken the lamp out of the store. */
async function withLamp(near = true): Promise<{ rig: Rig; g: RigGuest }> {
  const rig = new Rig({
    story: KIT_ROOM,
    mode: 'gathering',
    timeouts: true,
    hostChunks: 1,
    ...(near ? {} : { hostCenter: [20, 20] as [number, number] }),
  });
  await rig.open();
  const g = rig.guest();
  expect(await rig.join(g)).toBeNull();
  g.client.setPose({ x: sx + 0.5, y: sy, z: sz + 1.5, yaw: 0, pitch: 0 }, rig.net.nowMs, true);
  await rig.run(100);
  g.client.submit({ kind: 'takeAll', x: sx, y: sy, z: sz });
  await rig.run(100);
  expect(g.answers.at(-1)?.result.ok).toBe(true);
  expect(lampsIn(g.client.record.slots)).toBe(1);
  expect(lampsIn(storeOf(rig.world))).toBe(0);
  return { rig, g };
}

/** The lamp lies in the store once, and nobody has it. */
function expectHome(rig: Rig): void {
  expect(lampsIn(storeOf(rig.world))).toBe(1);
  for (const e of rig.host.guestEntries()) expect(lampsIn(e.record.slots)).toBe(0);
  expect(lampsIn(rig.host.hostRecord.slots)).toBe(0);
}

const withSlots = (record: PlayerRecord, slots: (ItemStack | null)[]): PlayerRecord => ({
  ...record,
  slots: [...slots, ...record.slots.slice(slots.length)],
});

describe("a story's keepsakes in a room (Story 3 H1 AC1.5)", () => {
  it('H1 AC1.5 a guest who leaves gives the lamp back; after a rejoin it does not have it', async () => {
    const { rig, g } = await withLamp();
    const other = rig.guest();
    expect(await rig.join(other)).toBeNull();
    g.client.leave();
    await rig.run(200);
    expectHome(rig);
    // What is no keepsake stays with the guest, and the others see the chest.
    const again = rig.guest({ key: g.key });
    expect(await rig.join(again)).toBeNull();
    expect(countItems(again.client.record.slots, Block.TORCH)).toBe(4);
    expect(lampsIn(again.client.record.slots)).toBe(0);
    for (const guest of [other, again]) {
      const world = guest.world ?? expect.fail('no world');
      expect(storeOf(world)).toEqual(storeOf(rig.world));
    }
    expectHome(rig);
  });

  it('H1 AC1.5 a guest who is cut off, far from the host, gives it back too', async () => {
    const { rig, g } = await withLamp(false);
    expect(rig.world.hasChunk(Math.floor(sx / 16), Math.floor(sz / 16))).toBe(false);
    // Nothing is heard of it any more: no goodbye, no pings.
    rig.guests.splice(rig.guests.indexOf(g), 1);
    await rig.run(6000);
    expect(rig.host.playerCount).toBe(1);
    expect(rig.host.guestEntries()).toHaveLength(1);
    expectHome(rig);
  });

  it('H1 AC1.5 when the room closes the lamp goes back', async () => {
    const { rig } = await withLamp();
    rig.host.close();
    expectHome(rig);
  });

  it('H1 AC1.5 saved with the guest in the room, the page closed, opened again alone or as a room', async () => {
    const { rig } = await withLamp();
    const guests = rig.host.guestEntries();
    expect(lampsIn(guests[0].record.slots)).toBe(1);
    const base = sampleMeta({ mode: 'gathering' });
    const meta = encodeMeta({
      ...base,
      player: rig.host.hostRecord,
      guests,
      story: { id: KIT_ROOM.id, version: KIT_ROOM.version, base: KIT_ROOM.base },
      generatorVersion: 5,
      options: null,
      flags: [],
    });
    const chunks = encodeChunks(base.id, rig.world.edits, undefined, rig.world.states);
    const loaded = decodeWorld(
      JSON.parse(JSON.stringify(meta)),
      JSON.parse(JSON.stringify(chunks)) as unknown[],
    );
    if (!loaded.ok) throw new Error(loaded.error);
    const { value } = loaded;
    expect(lampsIn(value.meta.guests[0].record.slots)).toBe(1);

    // Alone: no chunk is loaded yet.
    const world = new World(KIT_ROOM.seed, rig.world.gen, value.edits, value.states);
    const changed: number[] = [];
    const session = new LocalSession(
      { world, mode: 'gathering', pose: () => rig.hostPose, nowMs: () => 0 },
      value.meta.player,
      {
        onBlocks: () => undefined,
        onPlayer: () => undefined,
        onResult: () => undefined,
        onStates: (s) => changed.push(s.length),
      },
      undefined,
      undefined,
      sessionStoryOf(KIT_ROOM),
    );
    const swept = session.sweepGuests(value.meta.guests);
    expect(lampsIn(swept[0].record.slots)).toBe(0);
    expect(lampsIn(storeOf(world))).toBe(1);
    expect(lampsIn(session.record.slots)).toBe(0);
    expect(changed).toEqual([1]);
    // A second look finds nothing to do.
    expect(session.sweepGuests(swept)).toBe(swept);

    // As a room: the same guests, still with the lamp, in a room of the same world.
    const reread = decodeWorld(meta, chunks);
    if (!reread.ok) throw new Error(reread.error);
    const again = new Rig({ story: KIT_ROOM, mode: 'gathering', guests, saved: reread.value });
    await again.open();
    expectHome(again);
  });

  it('H1 AC1.5 in a full chest one ordinary stack gives way, into the bag of the host', async () => {
    for (const bagFull of [false, true]) {
      const { rig, g } = await withLamp();
      const dirt: ItemStack = { item: Block.DIRT, count: STACK_SIZE };
      const planks: ItemStack = { item: Block.PLANKS, count: 7 };
      const full = [...new Array<ItemStack>(CHEST_SLOTS - 1).fill(dirt), planks];
      rig.world.setState(sx, sy, sz, { kind: 'chest', slots: full });
      const { local } = rig.host;
      if (bagFull) {
        const slots = local.record.slots.map(() => dirt);
        local.replaceRecord({ ...local.record, slots });
      }
      g.client.leave();
      await rig.run(200);
      expectHome(rig);
      expect(countItems(storeOf(rig.world), Block.DIRT)).toBe((CHEST_SLOTS - 1) * STACK_SIZE);
      expect(countItems(local.record.slots, Block.PLANKS)).toBe(bagFull ? 0 : 7);
      expect(rig.hostRecord).toEqual(local.record);
    }
  });

  it("H1 AC1.5 the host's own player keeps everything", async () => {
    const { rig } = await withLamp();
    const { local } = rig.host;
    local.replaceRecord(withSlots(local.record, [{ item: LAMP, count: 1 }]));
    rig.host.close();
    expect(lampsIn(local.record.slots)).toBe(1);
  });
});

describe('sweepKeepsakes', () => {
  const places = keepsakePlaces(KIT_ROOM);
  const bag = (...slots: (ItemStack | null)[]): PlayerRecord =>
    withSlots(createPlayerRecord('gathering'), slots);
  const chest = (...slots: (ItemStack | null)[]) => ({
    kind: 'chest' as const,
    slots: [...slots, ...new Array<null>(CHEST_SLOTS - slots.length).fill(null)],
  });
  const lamp: ItemStack = { item: LAMP, count: 1 };

  it('H1 leaves a record without a keepsake alone', () => {
    const food = bag({ item: Item.COOKED_MEAT, count: 2 });
    expect(sweepKeepsakes(places, food, bag(), () => chest())).toBeNull();
  });

  it('H1 never doubles a thing its chest holds already (a save torn in two)', () => {
    const swept = sweepKeepsakes(places, bag(lamp), bag(), () => chest(lamp));
    expect(swept?.states).toEqual([]);
    expect(lampsIn(swept?.record.slots ?? [])).toBe(0);
  });

  it('H1 puts as many into the chest as the list names', () => {
    const three = [places[0], places[0], places[0]];
    const two = bag(lamp, null, lamp);
    const swept = sweepKeepsakes(three, two, bag(), () => chest(lamp));
    expect(countItems(swept?.states[0].state?.slots ?? [], LAMP)).toBe(3);
  });

  it('H1 a chest that is gone: the host gets the thing, a full host leaves it', () => {
    const swept = sweepKeepsakes(places, bag(lamp), bag(), () => null);
    expect(lampsIn(swept?.host.slots ?? [])).toBe(1);
    expect(lampsIn(swept?.record.slots ?? [])).toBe(0);
    const full = bag();
    const dirt = { item: Block.DIRT, count: STACK_SIZE };
    const kept = sweepKeepsakes(
      places,
      bag(lamp),
      { ...full, slots: full.slots.map(() => dirt) },
      () => null,
    );
    expect(lampsIn(kept?.record.slots ?? [])).toBe(1);
  });

  it('H1 the check refuses an unknown item or chest', () => {
    const errors = checkStory({
      ...KIT_ROOM,
      keepsakes: [
        { item: 9999, chest: 'store' },
        { item: LAMP, chest: 'attic' },
      ],
    }).errors;
    expect(errors).toEqual([
      'keepsake: unknown item 9999',
      `keepsake ${LAMP}: unknown chest "attic"`,
    ]);
  });
});
