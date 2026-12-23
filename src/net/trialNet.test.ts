// Story 3, first half (H1): the trial's yard and the plate story in a room: appearing blocks for everyone.
import { describe, expect, it } from 'vitest';
import type { Action } from '../actions/actions';
import { createPlayerRecord } from '../actions/playerRecord';
import { LocalSession } from '../actions/Session';
import { sessionStoryOf } from '../actions/storyRunner';
import { layoutOf } from '../story/baseLayout';
import { campBeatenFlag } from '../story/flags';
import type { Story } from '../story/story';
import { STORY_3_TRIAL } from '../story/story3/trial';
import { COUNT_PLACES, YARD_OPEN } from '../story/story3/works';
import { KIT_PLATES } from '../story/testStories';
import { loadedState } from '../story/triggers';
import { Rig, type RigGuest } from '../testing/netRig';
import { Block } from '../world/blocks';
import { World } from '../world/World';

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

function giveDirt(rig: Rig, g: RigGuest): void {
  const door = rig.host.guestRecordDoor(g.client.selfId ?? 0);
  if (!door) throw new Error('no guest');
  const slots = [...door.record.slots];
  slots[0] = { item: Block.DIRT, count: 20 };
  door.replaceRecord({ ...door.record, slots });
}

const beside = ([x, y, z]: At): At => [x - 1, y, z];
const blocksAt = (world: World | null, cells: readonly At[]): number[] =>
  cells.map((c) => world?.getBlock(...c) ?? -1);

describe('appearing blocks in a room (Story 3 H1)', () => {
  it('H1 AC1.1 a guest presses the last plate: the yard door opens for everyone, for later joiners and after a load', async () => {
    const beaten = [campBeatenFlag('count-yard')];
    const { rig, gs, center } = await room(STORY_3_TRIAL, 'yard.door', 1, beaten);
    const g = gs[0];
    const door = cellsOf(STORY_3_TRIAL, 'yard.door');
    const shut = blocksAt(rig.world, door);
    expect(shut).not.toContain(Block.AIR);
    expect(blocksAt(g.world, door)).toEqual(shut);
    giveDirt(rig, g);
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
    expect(blocksAt(loaded, door)).toEqual(open);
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
