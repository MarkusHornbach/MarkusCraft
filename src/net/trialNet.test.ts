// Story 3, first half (H1): the trial's yard and the plate story in a room: appearing blocks for everyone.
import { describe, expect, it } from 'vitest';
import type { Action } from '../actions/actions';
import { type ItemStack, createPlayerRecord } from '../actions/playerRecord';
import { LocalSession } from '../actions/Session';
import { sessionStoryOf } from '../actions/storyRunner';
import { storyStartRecord } from '../actions/storyStart';
import { layoutOf } from '../story/baseLayout';
import { campBeatenFlag } from '../story/flags';
import { signCell } from '../story/signs';
import type { Story } from '../story/story';
import { STORY_3_TRIAL } from '../story/story3/trial';
import { PLATE_FELT } from '../story/story3/voices';
import { COUNT_PLACES, SPAN_FLAGS, YARD_OPEN } from '../story/story3/works';
import { KIT_PLATES } from '../story/testStories';
import { loadedState } from '../story/triggers';
import { Rig, type RigGuest } from '../testing/netRig';
import { Block } from '../world/blocks';
import { World } from '../world/World';

const BEATEN = campBeatenFlag('count-yard');

type At = readonly [number, number, number];

function cellsOf(story: Story, name: string): At[] {
  const m = layoutOf(story).markers.get(name);
  if (!m) throw new Error(name);
  const out: At[] = [];
  for (let y = m.from[1]; y <= m.to[1]; y++)
    for (let z = m.from[2]; z <= m.to[2]; z++)
      for (let x = m.from[0]; x <= m.to[0]; x++) out.push([x, y, z]);
  return out;
}
const cellOf = (story: Story, name: string): At => cellsOf(story, name)[0];

/** A room of a story around one of its markers, everyone's chunks loaded there. */
async function room(story: Story, at: string, guests: number, flags: string[] = []) {
  const [x, y, z] = cellOf(story, at);
  const center: [number, number] = [Math.floor(x / 16), Math.floor(z / 16)];
  const rig = new Rig({
    story,
    mode: 'gathering',
    timeouts: false,
    hostCenter: center,
    storyState: loadedState(flags, story.triggers),
  });
  rig.hostPose = { x: x - 5.5, y, z: z + 0.5, yaw: 0, pitch: 0 };
  await rig.open();
  const gs: RigGuest[] = [];
  for (let i = 0; i < guests; i++) gs.push(await join(rig, center));
  return { rig, gs, center };
}

async function join(rig: Rig, [cx, cz]: [number, number]): Promise<RigGuest> {
  const g = rig.guest();
  expect(await rig.join(g)).toBeNull();
  for (let dz = -2; dz <= 2; dz++)
    for (let dx = -2; dx <= 2; dx++) g.world?.generate(cx + dx, cz + dz);
  return g;
}

async function stand(rig: Rig, g: RigGuest, [x, y, z]: At): Promise<void> {
  g.client.setPose({ x: x + 0.5, y, z: z + 0.5, yaw: 0, pitch: 0 }, rig.net.nowMs, true);
  await rig.run(100);
}

async function act(rig: Rig, g: RigGuest, action: Action): Promise<string> {
  const before = g.answers.length;
  g.client.submit(action);
  await rig.run(100);
  const result = g.answers[before].result;
  return result.ok ? 'ok' : result.reason;
}

function hostStands(rig: Rig, [x, y, z]: At): void {
  rig.hostPose = { x: x + 0.5, y, z: z + 0.5, yaw: 0, pitch: 0 };
  rig.host.local.noteStory({ feet: rig.hostPose, time: 0.25 });
}

/** Test tool: what the guest has in its first bar slot. */
function giveStack(rig: Rig, g: RigGuest, stack: ItemStack | null): void {
  const door = rig.host.guestRecordDoor(g.client.selfId ?? 0);
  if (!door) throw new Error('no guest');
  const slots = [...door.record.slots];
  slots[0] = stack;
  door.replaceRecord({ ...door.record, slots });
}

const beside = ([x, y, z]: At): At => [x - 1, y, z];
const blocksAt = (world: World | null, cells: readonly At[]): number[] =>
  cells.map((c) => world?.getBlock(...c) ?? -1);

/** A state of the trial: its flags, and what the reader carries. */
const STATES: readonly { name: string; flags: string[]; item?: number }[] = [
  { name: 'fresh', flags: [] },
  { name: 'with a torch', flags: [], item: Block.TORCH },
  { name: 'with dirt', flags: [], item: Block.DIRT },
  { name: 'beaten', flags: [BEATEN] },
  { name: 'beaten, a torch', flags: [BEATEN], item: Block.TORCH },
  { name: 'a plate felt', flags: [BEATEN, PLATE_FELT] },
  { name: 'a plate felt, dirt', flags: [BEATEN, PLATE_FELT], item: Block.DIRT },
  { name: 'open', flags: [BEATEN, PLATE_FELT, YARD_OPEN] },
  { name: 'open, a torch', flags: [BEATEN, PLATE_FELT, YARD_OPEN], item: Block.TORCH },
  { name: 'spans awake', flags: [BEATEN, PLATE_FELT, YARD_OPEN, ...SPAN_FLAGS] },
];

describe('what a guest reads and may build (Story 3 H1 AC1.4)', () => {
  it("H1 AC1.4 for ten states the guest's slate, its newest word and the open cells equal the host's", async () => {
    const newest = new Set<string>();
    const slates = STORY_3_TRIAL.signs?.filter((s) => /slate/.test(s.id)) ?? [];
    expect(slates.length).toBeGreaterThan(4);
    const layout = layoutOf(STORY_3_TRIAL);
    for (const { name, flags, item } of STATES) {
      const { rig, gs } = await room(STORY_3_TRIAL, 'yard.door', 1, flags);
      const g = gs[0];
      const carried = item === undefined ? null : { item, count: 9 };
      const { local } = rig.host;
      local.replaceRecord({ ...local.record, slots: [carried, ...local.record.slots.slice(1)] });
      giveStack(rig, g, carried);
      for (const sign of slates) {
        const c = signCell(sign, layout);
        if (!c) throw new Error(sign.id);
        const read = { kind: 'read', x: c[0], y: c[1], z: c[2] } as const;
        hostStands(rig, c);
        await stand(rig, g, c);
        local.submit(read);
        expect(await act(rig, g, read), sign.id).toBe('ok');
        const view = rig.hostSigns.at(-1)?.view;
        expect(view?.newest, `${name}: ${sign.id}`).toBeDefined();
        expect(g.signs.at(-1)?.view, `${name}: ${sign.id}`).toEqual(view);
        newest.add(view?.newest?.en.join(' ') ?? '');
      }
      // The open cells: a plate, a lamp's cup, a cell beside them; to place and to take.
      const on = cellOf(STORY_3_TRIAL, 'yard.on-5');
      const cup = cellOf(STORY_3_TRIAL, 'works.walk-cup-1');
      const answers = (): boolean[] =>
        [on, beside(on), cup].flatMap(([x, y, z]) =>
          [Block.DIRT, Block.TORCH].flatMap((block) =>
            (['place', 'take'] as const).map((kind) => {
              const edit = { kind, block };
              const guest = g.client.protectedAt(x, y, z, edit);
              const label = `${name}: ${kind} ${block} at ${x},${y},${z}`;
              expect(guest, label).toBe(local.protectedAt(x, y, z, edit));
              return guest;
            }),
          ),
        );
      hostStands(rig, beside(on));
      await stand(rig, g, beside(on));
      const [free, taken] = [false, true];
      expect(answers()).toEqual([
        ...[free, taken, free, taken],
        ...[taken, taken, taken, taken],
        ...[taken, taken, free, taken],
      ]);
      expect(g.client.protectedAt(...on)).toBe(true);
      if (item !== Block.DIRT) continue;
      // What was placed may be taken again.
      expect(await act(rig, g, { kind: 'place', x: on[0], y: on[1], z: on[2], slot: 0 })).toBe(
        'ok',
      );
      expect(answers().slice(0, 4)).toEqual([free, free, free, free]);
    }
    expect(newest.size).toBe(2);
  });

  it("H1 a guest who joins for the first time gets the story's start, a returning one its own", async () => {
    const { rig, gs } = await room(STORY_3_TRIAL, 'yard.door', 1);
    const start = storyStartRecord(STORY_3_TRIAL);
    const g = gs[0];
    expect(g.welcome?.record).toEqual(start);
    expect(g.client.record.xp).toBe(70);
    const [x, y, z] = layoutOf(STORY_3_TRIAL).start;
    const pose = g.welcome?.pose;
    expect(Math.hypot((pose?.x ?? 0) - x, (pose?.z ?? 0) - z)).toBeLessThan(4);
    expect(Math.abs((pose?.y ?? 0) - y)).toBeLessThanOrEqual(2);
    expect(pose?.yaw).toBeCloseTo(STORY_3_TRIAL.start.yaw);
    giveStack(rig, g, { item: Block.DIRT, count: 3 });
    await stand(rig, g, cellOf(STORY_3_TRIAL, 'yard.on-5'));
    g.client.leave();
    await rig.run(100);
    const again = rig.guest({ key: g.key });
    expect(await rig.join(again)).toBeNull();
    expect(again.welcome?.record.slots[0]).toEqual({ item: Block.DIRT, count: 3 });
    expect(Math.floor(again.welcome?.pose.x ?? 0)).toBe(cellOf(STORY_3_TRIAL, 'yard.on-5')[0]);
  });

  it('H1 a story whose start gives nothing keeps new guests beside the host, as before', async () => {
    const { rig, gs } = await room(KIT_PLATES, 'yard.block', 1);
    expect(gs[0].welcome?.record).toEqual(createPlayerRecord('gathering'));
    const pose = gs[0].welcome?.pose;
    expect(
      Math.hypot((pose?.x ?? 0) - rig.hostPose.x, (pose?.z ?? 0) - rig.hostPose.z),
    ).toBeLessThan(4);
  });
});

describe('appearing blocks in a room (Story 3 H1)', () => {
  it('H1 AC1.1 a guest presses the last plate: the yard door opens for everyone, for later joiners and after a load', async () => {
    const { rig, gs, center } = await room(STORY_3_TRIAL, 'yard.door', 1, [BEATEN]);
    const g = gs[0];
    const door = cellsOf(STORY_3_TRIAL, 'yard.door');
    const shut = blocksAt(rig.world, door);
    expect(shut).not.toContain(Block.AIR);
    expect(blocksAt(g.world, door)).toEqual(shut);
    giveStack(rig, g, { item: Block.DIRT, count: 20 });
    const plates = COUNT_PLACES.filter((p) => p.stood).map((p) =>
      cellOf(STORY_3_TRIAL, `yard.on-${p.place}`),
    );
    const last = plates.pop() as At;
    for (const [x, y, z] of plates) {
      await stand(rig, g, beside([x, y, z]));
      expect(await act(rig, g, { kind: 'place', x, y, z, slot: 0 })).toBe('ok');
    }
    expect(rig.host.flags.has(YARD_OPEN)).toBe(false);
    expect(blocksAt(g.world, door)).toEqual(shut);
    const heard = g.order.length;
    await stand(rig, g, last);
    expect(g.client.flags.has(YARD_OPEN)).toBe(true);
    expect(g.order.slice(heard)[0]).toBe('flags');
    const open = door.map(() => Block.AIR);
    expect(blocksAt(rig.world, door)).toEqual(open);
    expect(blocksAt(g.world, door)).toEqual(open);
    expect(rig.guestHash(g)).toBe(rig.hostHash());
    // Nobody's arm swings for a door that opens by itself.
    expect(g.client.roster.list().map((p) => p.edits)).toEqual([0]);

    const late = await join(rig, center);
    expect(blocksAt(late.world, door)).toEqual(open);
    expect(rig.guestHash(late)).toBe(rig.hostHash());

    // Saved and loaded: the first look of the story after a load finds nothing to set.
    const feet = { ...rig.hostPose };
    const edits = new Map([...rig.world.edits].map(([k, v]) => [k, new Map(v)]));
    for (const p of [g, late]) p.client.leave();
    await rig.run(100);
    const loaded = new World(rig.world.seed, rig.world.gen, edits);
    const plate = last;
    const set: At[] = [];
    const alone = new LocalSession(
      { world: loaded, mode: 'gathering', pose: () => feet, nowMs: () => 0 },
      createPlayerRecord('gathering'),
      {
        onBlocks: (changes) => set.push(...changes.map((c): At => [c.x, c.y, c.z])),
        onPlayer: () => {},
        onResult: () => {},
      },
      undefined,
      undefined,
      sessionStoryOf(STORY_3_TRIAL, [...rig.host.flags]),
    );
    alone.noteStory({ feet: { x: plate[0] + 0.5, y: plate[1], z: plate[2] + 0.5 }, time: 0.25 });
    expect(set).toEqual([]);
    // The door's own chunks: built shut by the template, open by the saved edits.
    for (const [x, , z] of door) loaded.generate(Math.floor(x / 16), Math.floor(z / 16));
    expect(blocksAt(loaded, door)).toEqual(open);
    const fresh = new World(rig.world.seed, rig.world.gen);
    for (const [x, , z] of door) fresh.generate(Math.floor(x / 16), Math.floor(z / 16));
    expect(blocksAt(fresh, door)).not.toEqual(open);
    expect(rig.world.verifyLight()).toBe(0);
  });

  it('H1 AC1.2 a block that is to appear where a member stands waits until that member has left', async () => {
    const { rig, gs } = await room(KIT_PLATES, 'yard.block', 2);
    const block = cellOf(KIT_PLATES, 'yard.block');
    const plate = cellOf(KIT_PLATES, 'yard.on-b');
    const everywhere = (): number[] =>
      [rig.world, ...gs.map((g) => g.world)].map((w) => w?.getBlock(...block) ?? -1);
    // A guest stands there, the host presses; then the host stands there, a guest presses.
    await stand(rig, gs[0], block);
    hostStands(rig, plate);
    await rig.run(100);
    expect(rig.host.flags.has('b.pressed')).toBe(true);
    expect(everywhere()).toEqual([Block.AIR, Block.AIR, Block.AIR]);
    await stand(rig, gs[0], beside(block));
    expect(everywhere()).toEqual([Block.STONE, Block.STONE, Block.STONE]);
    hostStands(rig, beside(plate));
    await rig.run(100);
    expect(everywhere()).toEqual([Block.AIR, Block.AIR, Block.AIR]);
    hostStands(rig, block);
    await stand(rig, gs[1], plate);
    expect(everywhere()).toEqual([Block.AIR, Block.AIR, Block.AIR]);
    hostStands(rig, beside(block));
    await rig.run(100);
    expect(everywhere()).toEqual([Block.STONE, Block.STONE, Block.STONE]);
  });

  it('H1 AC1.2 a member that leaves the room frees its cell too', async () => {
    const { rig, gs } = await room(KIT_PLATES, 'yard.block', 2);
    const block = cellOf(KIT_PLATES, 'yard.block');
    await stand(rig, gs[0], block);
    hostStands(rig, cellOf(KIT_PLATES, 'yard.on-b'));
    gs[0].client.leave();
    await rig.run(100);
    hostStands(rig, cellOf(KIT_PLATES, 'yard.on-b'));
    await rig.run(100);
    expect(rig.world.getBlock(...block)).toBe(Block.STONE);
    expect(gs[1].world?.getBlock(...block)).toBe(Block.STONE);
  });
});
