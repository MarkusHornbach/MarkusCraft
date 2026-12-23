// Story rooms a: story worlds in a room: the host runs the story for every player (netRig).
import { describe, expect, it } from 'vitest';
import type { Action } from '../actions/actions';
import { type ActionResult, applyAction } from '../actions/apply';
import { type PlayerRecord, createPlayerRecord } from '../actions/playerRecord';
import { LocalSession } from '../actions/Session';
import { sessionStoryOf } from '../actions/storyRunner';
import { Item } from '../items/items';
import { RECIPES } from '../items/recipes';
import { PROGRESS_TABLES, type ProgressTables } from '../progress/tables';
import { EMPTY_PROGRESS, type WorldProgress } from '../progress/progress';
import { layoutOf } from '../story/baseLayout';
import type { SignView } from '../story/signs';
import type { Story } from '../story/story';
import { KIT_ALL, KIT_EXTRAS } from '../story/testStories';
import { Block } from '../world/blocks';
import { World } from '../world/World';
import { Rig } from '../testing/netRig';
import { TrafficMeter, countedNetwork } from './traffic';
import { CampPlanner } from '../creatures/camps';
import { CreatureSim } from '../creatures/CreatureSim';
import { CreatureState } from '../creatures/brain';
import { SpeciesId } from '../creatures/species';
import { STORY_3_TRIAL } from '../story/story3/trial';
import { STORIES } from '../story/story';
import { findSpawn } from '../world/generation/spawn';
import { getTerrain } from '../world/generation/terrain';
import type { WorldGen } from '../world/generation/worldOptions';
import { english } from '../text/text';

type Cell = [number, number, number];

function marker(story: Story, name: string): Cell {
  const m = layoutOf(story).markers.get(name);
  if (!m) throw new Error(name);
  return [m.from[0], m.from[1], m.from[2]];
}

/** A step of a scripted play: stand somewhere (a story step), act, or let time pass. */
type ScriptStep =
  | { stand: [number, number, number] }
  | { act: Action }
  /** An action built from the player's record (a slot that holds an item). */
  | { actWith: (record: PlayerRecord) => Action }
  | { wait: number };

/** What one screen was told during a script, to compare a room with single-player. */
interface Seen {
  results: string[];
  flagsAfter: string[][];
  fired: string[];
  said: string[];
  signs: (SignView | null)[];
  book: WorldProgress;
  xp: number;
  slots: string;
}

const slotsOf = (r: PlayerRecord): string =>
  JSON.stringify(r.slots.map((s) => (s ? [s.item, s.count] : null)));

/** The first player slot holding `item`. */
function slotOf(record: PlayerRecord, item: number): number {
  const i = record.slots.findIndex((s) => s !== null && s.item === item);
  if (i < 0) throw new Error(`no item ${item}`);
  return i;
}

const resultText = (r: ActionResult): string => (r.ok ? 'ok' : r.reason);

/** The script through `LocalSession` (single-player). */
function playAlone(story: Story, script: readonly ScriptStep[]): Seen {
  const gen = { version: 5 as const, story: story.id, base: story.base };
  const world = new World(story.seed, gen);
  for (let cz = -2; cz <= 2; cz++) for (let cx = -2; cx <= 2; cx++) world.generate(cx, cz);
  let pose = { x: 0.5, y: 54, z: 0.5 };
  let now = 0;
  const seen: Seen = {
    results: [],
    flagsAfter: [],
    fired: [],
    said: [],
    signs: [],
    book: EMPTY_PROGRESS,
    xp: 0,
    slots: '',
  };
  const session = new LocalSession(
    {
      world,
      mode: 'gathering',
      pose: () => ({ ...pose, yaw: 0, pitch: 0 }),
      nowMs: () => now,
    },
    createPlayerRecord('gathering'),
    {
      onBlocks: () => {},
      onPlayer: () => {},
      onResult: (_a, result) => seen.results.push(resultText(result)),
      onProgress: (progress) => {
        seen.book = progress;
      },
      onFlags: (_flags, _changes, fired, said) => {
        seen.fired.push(...fired);
        seen.said.push(...said.map(english));
      },
      onSign: (_cell, view) => seen.signs.push(view),
    },
    undefined,
    undefined,
    sessionStoryOf(story),
  );
  for (const step of script) {
    if ('stand' in step) {
      pose = { x: step.stand[0], y: step.stand[1], z: step.stand[2] };
      session.noteStory({ feet: pose, time: story.time });
    } else if ('act' in step) session.submit(step.act);
    else if ('actWith' in step) session.submit(step.actWith(session.record));
    else now += step.wait;
    seen.flagsAfter.push([...session.flags].sort());
  }
  seen.xp = session.record.xp;
  seen.slots = slotsOf(session.record);
  return seen;
}

/** The same script through a room with only its host. */
async function playHosting(story: Story, script: readonly ScriptStep[]): Promise<Seen> {
  const rig = new Rig({ story, mode: 'gathering', timeouts: false });
  const seen: Seen = {
    results: [],
    flagsAfter: [],
    fired: [],
    said: [],
    signs: [],
    book: EMPTY_PROGRESS,
    xp: 0,
    slots: '',
  };
  const local = rig.host.local;
  for (const step of script) {
    if ('stand' in step) {
      rig.hostPose = { x: step.stand[0], y: step.stand[1], z: step.stand[2], yaw: 0, pitch: 0 };
      local.noteStory({ feet: rig.hostPose, time: story.time });
    } else if ('act' in step) local.submit(step.act);
    else if ('actWith' in step) local.submit(step.actWith(local.record));
    else await rig.run(step.wait);
    seen.flagsAfter.push([...rig.host.flags].sort());
  }
  seen.results = rig.hostAnswers.map((a) => resultText(a.result));
  for (const report of rig.hostFlagReports) {
    seen.fired.push(...report.fired);
    seen.said.push(...report.said);
  }
  seen.signs = rig.hostSigns.map((s) => s.view);
  seen.book = rig.hostProgress;
  seen.xp = local.record.xp;
  seen.slots = slotsOf(local.record);
  return seen;
}

const SIGN = marker(KIT_ALL, 'post.a');
const GATE = marker(KIT_ALL, 'yard.gate');
const INNER = marker(KIT_ALL, 'yard.inner');
const CHEST = marker(KIT_EXTRAS, 'altar.chest');
const SOCKET = marker(KIT_EXTRAS, 'altar.socket');

const nearSign: [number, number, number] = [SIGN[0] + 0.5, SIGN[1], SIGN[2] + 2.5];
/** Outside the yard's gate, in its zone; the yard's stone floor below the inner area. */
const atGate: [number, number, number] = [GATE[0] - 1.5, GATE[1], GATE[2] + 0.5];
const FLOOR: Cell = [GATE[0] + 1, GATE[1] - 1, GATE[2]];
const read: Action = { kind: 'read', x: SIGN[0], y: SIGN[1], z: SIGN[2] };
const breakFloor: Action = { kind: 'startBreak', x: FLOOR[0], y: FLOOR[1], z: FLOOR[2] };

/** Every tool of `kit-all`: an area, protection, the sign (both variants), the chain. */
const KIT_ALL_SCRIPT: ScriptStep[] = [
  { stand: [0.5, 54, 0.5] },
  { stand: atGate },
  { act: breakFloor },
  { stand: nearSign },
  { act: read },
  { stand: [0.5, 54, 8.5] },
  { stand: nearSign },
  { act: read },
  { stand: [INNER[0] + 0.5, INNER[1], INNER[2] + 0.5] },
  { stand: atGate },
  { act: breakFloor },
  { wait: 50 },
];

const { x: cx, y: cy, z: cz } = { x: CHEST[0], y: CHEST[1], z: CHEST[2] };
/** Every tool of `kit-extras` but the hunt: the story chest, `hasItem`, `blockAt` and `say`. */
const KIT_EXTRAS_SCRIPT: ScriptStep[] = [
  { stand: [0.5, 54, 0.5] },
  { stand: [cx - 1.5, cy + 1, cz + 0.5] },
  { act: { kind: 'openChest', x: cx, y: cy, z: cz } },
  { act: { kind: 'takeAll', x: cx, y: cy, z: cz } },
  { act: { kind: 'closeChest' } },
  { stand: [SOCKET[0] + 2.5, SOCKET[1], SOCKET[2] + 0.5] },
  {
    actWith: (r) => ({ kind: 'moveStack', from: slotOf(r, Block.GLOWING_WARDSTONE), to: 0 }),
  },
  { act: { kind: 'place', x: SOCKET[0], y: SOCKET[1], z: SOCKET[2], slot: 0 } },
  { stand: [SOCKET[0] + 2.5, SOCKET[1], SOCKET[2] + 1.5] },
];

describe('one story runner (Story rooms AC1.2)', () => {
  it('Story rooms AC1.2 kit-all: a room with only its host equals single-player', async () => {
    const alone = playAlone(KIT_ALL, KIT_ALL_SCRIPT);
    const room = await playHosting(KIT_ALL, KIT_ALL_SCRIPT);
    // The script reaches every tool: protection refuses, then lifts; both sign variants.
    expect(alone.results).toEqual(['protected', 'ok', 'ok', 'ok']);
    expect(alone.signs.map((v) => v?.lines.en[0])).toEqual([
      'Test text: visit the meadow first.',
      'Test text: the gate will open now.',
    ]);
    expect(alone.flagsAfter.at(-1)).toEqual([
      'clue.found',
      'gate.open',
      'meadow.entered',
      'once.open-gate',
      'sign.read',
      'yard.entered',
    ]);
    expect(alone.book.done).toEqual([1001, 1000, 1002, 1003]);
    expect(room).toEqual(alone);
  });

  it('Story rooms AC1.2 kit-extras: the story chest, hasItem, blockAt and say match too', async () => {
    const alone = playAlone(KIT_EXTRAS, KIT_EXTRAS_SCRIPT);
    const room = await playHosting(KIT_EXTRAS, KIT_EXTRAS_SCRIPT);
    expect(alone.results).toEqual(['ok', 'ok', 'ok', 'ok', 'ok']);
    expect(alone.fired).toEqual(['armed', 'fill-socket']);
    expect(alone.said).toEqual(['Test notice: the socket is filled.']);
    expect(alone.book.done).toEqual([1000, 1001]);
    expect(alone.slots).toContain(`[${Item.STONE_SWORD},1]`);
    expect(room).toEqual(alone);
  });
});

describe('the story state across room boundaries (Story rooms AC1.11)', () => {
  it('Story rooms AC1.11 a holding trigger fires neither when the room opens nor when it closes', async () => {
    // Single-player first: the player stands in the meadow, the trigger fired there.
    const before = playAlone(KIT_ALL, [{ stand: [0.5, 54, 8.5] }]);
    expect(before.fired).toEqual(['enter-meadow']);
    const alone = new LocalSession(
      {
        world: new World(KIT_ALL.seed),
        mode: 'gathering',
        pose: () => ({ x: 0.5, y: 54, z: 8.5, yaw: 0, pitch: 0 }),
        nowMs: () => 0,
      },
      createPlayerRecord('gathering'),
      { onBlocks: () => {}, onPlayer: () => {}, onResult: () => {} },
      undefined,
      undefined,
      sessionStoryOf(KIT_ALL),
    );
    alone.noteStory({ feet: { x: 0.5, y: 54, z: 8.5 }, time: 0.25 });
    const state = alone.storyState;
    if (!state) throw new Error('no story state');
    // The room opens with that state; the host still stands in the meadow.
    const rig = new Rig({ story: KIT_ALL, mode: 'gathering', timeouts: false, storyState: state });
    rig.hostPose = { x: 0.5, y: 54, z: 8.5, yaw: 0, pitch: 0 };
    rig.host.local.noteStory({ feet: rig.hostPose, time: 0.25 });
    rig.host.local.submit({ kind: 'selectSlot', slot: 1 });
    expect(rig.hostFlagReports).toEqual([]);
    const closed = rig.host.close();
    if (!closed) throw new Error('no story state after closing');
    expect([...closed.flags].sort()).toEqual(['meadow.entered']);
    // The next local session goes on from the room's state: nothing fires, no notice.
    const fired: string[] = [];
    const after = new LocalSession(
      {
        world: new World(KIT_ALL.seed),
        mode: 'gathering',
        pose: () => ({ x: 0.5, y: 54, z: 8.5, yaw: 0, pitch: 0 }),
        nowMs: () => 0,
      },
      createPlayerRecord('gathering'),
      {
        onBlocks: () => {},
        onPlayer: () => {},
        onResult: () => {},
        onFlags: (_f, _c, f) => fired.push(...f),
      },
      undefined,
      undefined,
      { ...sessionStoryOf(KIT_ALL, [...closed.flags]), state: closed },
    );
    after.noteStory({ feet: { x: 0.5, y: 54, z: 8.5 }, time: 0.25 });
    expect(fired).toEqual([]);
    expect([...after.flags]).toEqual(['meadow.entered']);
    // Without the handed state (a load) it would fire again: the rule of loadedState.
    expect(rig.host.close()).toBe(closed);
  });
});

// --- guests -----------------------------------------------------------------------------

type Guest = ReturnType<Rig['guest']>;

/** A story room with its guests joined, on a stepped clock. */
async function storyRoom(
  story: Story,
  guests: number,
  options: Partial<ConstructorParameters<typeof Rig>[0]> = {},
): Promise<{ rig: Rig; gs: Guest[] }> {
  const rig = new Rig({ story, mode: 'gathering', timeouts: false, ...options });
  await rig.open();
  const gs: Guest[] = [];
  for (let i = 0; i < guests; i++) {
    const g = rig.guest({ name: `Guest${i + 1}` });
    expect(await rig.join(g)).toBeNull();
    gs.push(g);
  }
  await rig.run(100);
  return { rig, gs };
}

/** A guest stands somewhere (a teleport pose, past the send rate). */
async function stand(rig: Rig, g: Guest, at: readonly [number, number, number]): Promise<void> {
  g.client.setPose({ x: at[0], y: at[1], z: at[2], yaw: 0, pitch: 0 }, rig.net.nowMs, true);
  await rig.run(100);
}

async function act(rig: Rig, g: Guest, action: Action): Promise<string> {
  const before = g.answers.length;
  g.client.submit(action);
  await rig.run(100);
  const answer = g.answers[before];
  if (!answer) throw new Error('no answer');
  return resultText(answer.result);
}

/** Test tool: a guest's record with one stack in bar slot 0 (and its XP). */
function give(rig: Rig, g: Guest, item: number | null, xp = 0): void {
  const id = g.client.selfId;
  const door = id === null ? null : rig.host.guestRecordDoor(id);
  if (!door) throw new Error('no guest');
  const slots = door.record.slots.map(() => null) as PlayerRecord['slots'][number][];
  if (item !== null) slots[0] = { item, count: 5 };
  door.replaceRecord({ ...door.record, slots, xp });
}

const MEADOW: [number, number, number] = [0.5, 54, 8.5];
const AWAY: [number, number, number] = [0.5, 54, -20.5];
const YARD_IN: [number, number, number] = [INNER[0] + 0.5, INNER[1], INNER[2] + 0.5];
const firedOn = (rig: Rig): string[] => rig.hostFlagReports.flatMap((r) => r.fired);

/** kit-all with extra test triggers (a fixture of the test, not in STORIES). */
function kitAllWith(triggers: Story['triggers']): Story {
  return { ...KIT_ALL, triggers: [...KIT_ALL.triggers, ...triggers] };
}

describe('the any rule in a room (Story rooms AC1.3)', () => {
  it('Story rooms AC1.3 a guest alone in an area fires; a second entering does not fire again', async () => {
    const { rig, gs } = await storyRoom(KIT_ALL, 2);
    await stand(rig, gs[0], MEADOW);
    expect(firedOn(rig)).toEqual(['enter-meadow']);
    for (const g of gs) expect(g.client.flags.has('meadow.entered')).toBe(true);
    await stand(rig, gs[1], MEADOW);
    expect(firedOn(rig)).toEqual(['enter-meadow']);
  });

  it('Story rooms AC1.3 leaving and coming back fires as alone', async () => {
    const story = kitAllWith([
      { id: 'in', when: { inArea: 'meadow' }, set: ['at.meadow'], clear: ['at.yard'] },
      { id: 'out', when: { inArea: 'yard-inner' }, set: ['at.yard'], clear: ['at.meadow'] },
    ]);
    const { rig, gs } = await storyRoom(story, 2);
    await stand(rig, gs[0], MEADOW);
    await stand(rig, gs[0], YARD_IN);
    expect(rig.host.flags.has('at.meadow')).toBe(false);
    await stand(rig, gs[0], MEADOW);
    expect(rig.host.flags.has('at.meadow')).toBe(true);
    expect(firedOn(rig).filter((f) => f === 'in')).toHaveLength(2);
  });

  it('Story rooms AC1.3 all [inArea, hasItem] needs one player with both; level reads its record', async () => {
    const story = kitAllWith([
      {
        id: 'armed-in-meadow',
        when: { all: [{ inArea: 'meadow' }, { hasItem: Item.STONE_SWORD }] },
        set: ['armed.meadow'],
      },
      { id: 'veteran', when: { level: 2 }, set: ['level.two'] },
    ]);
    const { rig, gs } = await storyRoom(story, 2);
    give(rig, gs[1], Item.STONE_SWORD);
    await stand(rig, gs[1], AWAY);
    await stand(rig, gs[0], MEADOW);
    expect(rig.host.flags.has('armed.meadow')).toBe(false);
    give(rig, gs[0], Item.STONE_SWORD);
    await stand(rig, gs[0], [MEADOW[0] + 1, MEADOW[1], MEADOW[2]]);
    expect(rig.host.flags.has('armed.meadow')).toBe(true);
    expect(rig.host.flags.has('level.two')).toBe(false);
    give(rig, gs[1], null, 1000);
    await stand(rig, gs[1], [AWAY[0] + 1, AWAY[1], AWAY[2]]);
    expect(rig.host.flags.has('level.two')).toBe(true);
  });
});

describe('protection in a room (Story rooms AC1.4)', () => {
  it("Story rooms AC1.4 a guest's protected break and place are refused, then accepted after the gate", async () => {
    const { rig, gs } = await storyRoom(KIT_ALL, 1);
    const g = gs[0];
    give(rig, g, Block.STONE);
    await stand(rig, g, atGate);
    const [fx, fy, fz] = FLOOR;
    // The guest's screen sees its own notice the same way.
    expect(g.client.protectedAt(fx, fy, fz)).toBe(true);
    expect(await act(rig, g, { kind: 'startBreak', x: fx, y: fy, z: fz })).toBe('protected');
    expect(await act(rig, g, { kind: 'break', x: fx, y: fy, z: fz })).toBe('protected');
    expect(await act(rig, g, { kind: 'place', x: fx, y: fy + 1, z: fz, slot: 0 })).toBe(
      'protected',
    );
    // A cell outside the zone is accepted.
    await stand(rig, g, [0.5, 54, 0.5]);
    expect(await act(rig, g, { kind: 'place', x: 2, y: 54, z: 0, slot: 0 })).toBe('ok');
    // The chain: the sign, then the meadow; the gate opens and the zone stops protecting.
    await stand(rig, g, nearSign);
    expect(await act(rig, g, read)).toBe('ok');
    await stand(rig, g, MEADOW);
    expect(g.client.flags.has('gate.open')).toBe(true);
    await stand(rig, g, atGate);
    expect(g.client.protectedAt(fx, fy, fz)).toBe(false);
    expect(await act(rig, g, { kind: 'startBreak', x: fx, y: fy, z: fz })).toBe('ok');
    expect(rig.world.verifyLight()).toBe(0);
  });

  it('Story rooms AC1.4 protection follows the acting player (a per-player fixture)', async () => {
    const zone = KIT_ALL.areas[2];
    const story: Story = {
      ...KIT_ALL,
      areas: [
        KIT_ALL.areas[0],
        KIT_ALL.areas[1],
        { ...zone, protect: { not: { hasItem: Item.STONE_SWORD } } },
      ],
    };
    const { rig, gs } = await storyRoom(story, 2);
    give(rig, gs[1], Item.STONE_SWORD);
    for (const g of gs) await stand(rig, g, atGate);
    const [fx, fy, fz] = FLOOR;
    expect(await act(rig, gs[0], { kind: 'startBreak', x: fx, y: fy, z: fz })).toBe('protected');
    expect(await act(rig, gs[1], { kind: 'startBreak', x: fx, y: fy, z: fz })).toBe('ok');
  });
});

describe('signs in a room (Story rooms AC1.5)', () => {
  it("Story rooms AC1.5 a guest's read shows the single-player variants; sets reach everyone", async () => {
    const alone = playAlone(KIT_ALL, [
      { stand: nearSign },
      { act: read },
      { stand: MEADOW },
      { stand: nearSign },
      { act: read },
    ]);
    const { rig, gs } = await storyRoom(KIT_ALL, 2);
    const g = gs[0];
    await stand(rig, g, nearSign);
    expect(await act(rig, g, read)).toBe('ok');
    expect(rig.host.flags.has('sign.read')).toBe(true);
    for (const other of gs) expect(other.client.flags.has('sign.read')).toBe(true);
    await stand(rig, g, MEADOW);
    await stand(rig, g, nearSign);
    expect(await act(rig, g, read)).toBe('ok');
    expect(g.signs.map((s) => s.view)).toEqual(alone.signs);
    // Only the reader's screen opens the panel.
    expect(gs[1].signs).toEqual([]);
    expect(rig.hostSigns).toEqual([]);
    // A sign block without an entry.
    const blank = marker(KIT_ALL, 'post.blank');
    expect(await act(rig, g, { kind: 'read', x: blank[0], y: blank[1], z: blank[2] })).toBe('ok');
    expect(g.signs.at(-1)?.view).toBeNull();
  });
});

describe('blockAt far from the host (Story rooms AC1.6)', () => {
  it("Story rooms AC1.6 a guest's build at the socket fires its trigger with the host 6 chunks away", async () => {
    // The fixture's socket takes dirt and may fire again (the build's own takes an unbreakable
    // wardstone, once); the trigger keeps its id, so the guests find its say.
    const story: Story = {
      ...KIT_EXTRAS,
      triggers: KIT_EXTRAS.triggers.map((t) =>
        t.id === 'fill-socket'
          ? {
              id: t.id,
              when: { blockAt: 'altar.socket', block: Block.DIRT },
              set: t.set,
              say: t.say,
            }
          : t,
      ),
    };
    const { rig, gs } = await storyRoom(story, 2, { hostCenter: [8, 0], hostChunks: 1 });
    rig.hostPose = { x: 8 * 16 + 8.5, y: 60, z: 8.5, yaw: 0, pitch: 0 };
    expect(rig.world.hasChunk(0, 0)).toBe(false);
    const g = gs[0];
    give(rig, g, Block.DIRT);
    await stand(rig, g, [SOCKET[0] + 2.5, SOCKET[1], SOCKET[2] + 0.5]);
    const [sx, sy, sz] = SOCKET;
    expect(await act(rig, g, { kind: 'place', x: sx, y: sy, z: sz, slot: 0 })).toBe('ok');
    expect(rig.host.flags.has('socket.lit')).toBe(true);
    const said = 'Test notice: the socket is filled.';
    expect(rig.hostFlagReports.flatMap((r) => r.said)).toEqual([said]);
    for (const other of gs) expect(other.flagReports.flatMap((r) => r.said)).toEqual([said]);
    // Breaking it again turns the condition false: no new fire.
    expect(await act(rig, g, { kind: 'startBreak', x: sx, y: sy, z: sz })).toBe('ok');
    await rig.run(3000);
    expect(await act(rig, g, { kind: 'break', x: sx, y: sy, z: sz })).toBe('ok');
    expect(rig.hostFlagReports.flatMap((r) => r.fired)).toEqual(['fill-socket']);
    expect(rig.host.storyBlocks?.generated).toBeLessThanOrEqual(1);
  });
});

describe('flags and notices reach every guest exactly once (Story rooms AC1.7)', () => {
  it('Story rooms AC1.7 one flags message per settle, each say once per screen, flags before progress', async () => {
    const { rig, gs } = await storyRoom(KIT_EXTRAS, 3);
    const counts = () => gs.map((g) => g.client.flagsReceived);
    expect(counts()).toEqual([0, 0, 0]);
    // A settle that changes nothing sends nothing.
    await stand(rig, gs[0], [1.5, 54, 0.5]);
    expect(counts()).toEqual([0, 0, 0]);
    // One settle: the sword (hasItem) sets `sword.taken` and finishes a flag task.
    give(rig, gs[0], Item.STONE_SWORD);
    await stand(rig, gs[0], [2.5, 54, 0.5]);
    expect(counts()).toEqual([1, 1, 1]);
    expect(rig.hostFlagReports).toHaveLength(1);
    for (const g of gs) {
      expect(g.order.indexOf('flags')).toBeGreaterThanOrEqual(0);
      expect(g.order.indexOf('flags')).toBeLessThan(g.order.lastIndexOf('progress'));
      expect(g.progress.done).toContain(1000);
    }
    // The socket: one settle with a say, once on every screen.
    give(rig, gs[1], Block.GLOWING_WARDSTONE);
    await stand(rig, gs[1], [SOCKET[0] + 2.5, SOCKET[1], SOCKET[2] + 0.5]);
    const [sx, sy, sz] = SOCKET;
    expect(await act(rig, gs[1], { kind: 'place', x: sx, y: sy, z: sz, slot: 0 })).toBe('ok');
    expect(counts()).toEqual([2, 2, 2]);
    for (const g of gs) {
      expect(g.flagReports.flatMap((r) => r.said)).toEqual(['Test notice: the socket is filled.']);
    }
    expect(rig.hostFlagReports.flatMap((r) => r.said)).toEqual([
      'Test notice: the socket is filled.',
    ]);
  });
});

describe('a reconnecting guest (Story rooms AC1.8)', () => {
  it('Story rooms AC1.8 gets the current flags once, no say, and reads with them', async () => {
    const { rig, gs } = await storyRoom(KIT_ALL, 1);
    const g = gs[0];
    await stand(rig, g, nearSign);
    expect(await act(rig, g, read)).toBe('ok');
    rig.net.reachable = false;
    g.client.dropConnection();
    await rig.run(100);
    expect(g.client.status).toBe('reconnecting');
    const reports = g.flagReports.length;
    // Meanwhile the host walks into the meadow: the chain opens the gate.
    rig.hostPose = { x: MEADOW[0], y: MEADOW[1], z: MEADOW[2], yaw: 0, pitch: 0 };
    rig.host.local.noteStory({ feet: rig.hostPose, time: 0.25 });
    rig.net.reachable = true;
    await rig.run(4000);
    expect(g.client.status).toBe('online');
    expect(g.welcome?.flags).toEqual([...rig.host.flags].sort());
    const after = g.flagReports.slice(reports);
    expect(after).toHaveLength(1);
    expect(after[0].said).toEqual([]);
    expect(after[0].changes.map((c) => c.flag)).toEqual([
      'clue.found',
      'gate.open',
      'meadow.entered',
      'once.open-gate',
    ]);
    await stand(rig, g, nearSign);
    expect(await act(rig, g, read)).toBe('ok');
    expect(g.signs.at(-1)?.view?.lines.en).toEqual(['Test text: the gate will open now.']);
  });
});

describe('flag tasks and the book in a room (Story rooms AC1.9)', () => {
  it("Story rooms AC1.9 a guest's action finishes a flag task for all, named; XP to everyone", async () => {
    const { rig, gs } = await storyRoom(KIT_ALL, 2);
    await stand(rig, gs[0], nearSign);
    expect(await act(rig, gs[0], read)).toBe('ok');
    const done = rig.hostOutcomes.find((o) => o.kind === 'taskDone' && o.task === 1001);
    expect(done && 'by' in done && done.by).toBe('Guest1');
    for (const g of gs) expect(g.progress.done).toContain(1001);
    // Story rooms b: every guest's screen is told of the story task (its tables, not the
    // adventure's), naming the guest who finished it.
    for (const g of gs) {
      const told = g.outcomes.find((o) => o.kind === 'taskDone' && o.task === 1001);
      expect(told && 'by' in told && told.by).toBe('Guest1');
    }
    expect(rig.hostRecord.xp).toBe(10);
    for (const g of gs) expect(g.client.record.xp).toBe(10);
  });

  it("Story rooms AC1.9 the story's tables decide a guest's craft as alone", async () => {
    const config = sessionStoryOf(KIT_ALL);
    const record = createPlayerRecord('gathering');
    const pose = { x: 0.5, y: 60, z: 0.5 };
    const answer = (recipe: number, tables: ProgressTables): string =>
      resultText(
        applyAction(
          {
            world: { getBlock: () => Block.AIR },
            mode: 'gathering',
            pose,
            record,
            players: [pose],
            progress: EMPTY_PROGRESS,
            tables,
          },
          { kind: 'craft', recipe },
          0,
        ),
      );
    // A recipe the adventure's book locks at the start; the story ('all') does not.
    const recipe = RECIPES.find(
      (r) => answer(r.id, PROGRESS_TABLES) === 'locked' && answer(r.id, config.tables) !== 'locked',
    );
    if (!recipe) throw new Error('no recipe the adventure locks');
    const { rig, gs } = await storyRoom(KIT_ALL, 1);
    expect(await act(rig, gs[0], { kind: 'craft', recipe: recipe.id })).toBe(
      answer(recipe.id, config.tables),
    );
  });
});

describe('story camps in a room (Story rooms AC1.10)', () => {
  it("Story rooms AC1.10 kit-all's camp is seen by a guest while the gate is shut and leaves when it opens", async () => {
    const gen: WorldGen = { version: 5, story: KIT_ALL.id, base: KIT_ALL.base };
    const terrain = getTerrain(KIT_ALL.seed, gen);
    const sim = new CreatureSim(new CampPlanner(terrain, findSpawn(terrain), undefined, false));
    const { rig, gs } = await storyRoom(KIT_ALL, 1, { creatures: sim, hostChunks: 2 });
    const g = gs[0];
    const tufthops = (): number =>
      g.client.creatures.latest().filter((c) => c.species === SpeciesId.TUFTHOP).length;
    await stand(rig, g, atGate);
    await rig.run(3000);
    expect(sim.placedStoryCamps()).toHaveLength(1);
    expect(tufthops()).toBe(2);
    // The guest opens the gate: the sign, then the meadow.
    await stand(rig, g, nearSign);
    expect(await act(rig, g, read)).toBe('ok');
    await stand(rig, g, MEADOW);
    expect(rig.host.flags.has('gate.open')).toBe(true);
    expect(sim.placedStoryCamps()).toHaveLength(0);
    await stand(rig, g, atGate);
    await rig.run(1000);
    expect(tufthops()).toBe(0);
  });
});

describe('a closed ground in a room (Trial 1b)', () => {
  it("a guest beats the yard's camp: the flag reaches everyone once, the camp is gone for all", async () => {
    const story = STORY_3_TRIAL;
    const terrain = getTerrain(story.seed, { version: 5, story: story.id, base: story.base });
    const sim = new CreatureSim(new CampPlanner(terrain, findSpawn(terrain), undefined, false));
    const { rig, gs } = await storyRoom(story, 2, { creatures: sim, hostChunks: 2 });
    const [g, other] = gs;
    const camp = marker(story, 'yard.camp');
    // Without the meadow's Tufthops (Trial 1e) and the ledge's Murklings (Story 3 H2).
    const stumps = () =>
      sim.creatures.slice(0, sim.count).filter((c) => c.species.id === SpeciesId.SNARLSTUMP);
    const feet: [number, number, number] = [camp[0] + 0.5, camp[1], camp[2] + 0.5];
    give(rig, g, Item.IRON_SWORD);
    await stand(rig, g, feet);
    await rig.run(1000);
    expect(stumps()).toHaveLength(2);
    for (let i = 0; i < 120 && !rig.host.flags.has('camp.count-yard.beaten'); i++) {
      const next = stumps().find((c) => c.state !== CreatureState.DYING);
      if (!next) break;
      await stand(rig, g, [next.x, camp[1], next.z]);
      await act(rig, g, { kind: 'hit', creature: next.id });
      await rig.run(300);
    }
    expect(rig.host.flags.has('camp.count-yard.beaten')).toBe(true);
    await rig.run(3000);
    expect(stumps()).toHaveLength(0);
    for (const c of [g, other]) expect(c.client.flags.has('camp.count-yard.beaten')).toBe(true);
  });
});

describe('every story joins (Story rooms AC1.12)', () => {
  it('Story rooms AC1.12 a guest joins a world of every story: generator 5, checksum, story, flags', async () => {
    for (const story of STORIES) {
      const { rig, gs } = await storyRoom(story, 1, { hostChunks: 1 });
      const g = gs[0];
      expect(g.welcome?.story).toEqual({ id: story.id, version: story.version, base: story.base });
      expect(g.welcome?.options).toBeNull();
      expect(g.world?.gen).toEqual({ version: 5, story: story.id, base: story.base });
      expect([...g.client.flags]).toEqual([...rig.host.flags]);
      rig.host.close();
    }
  });

  it('Story rooms AC1.12 a forged welcome with an unknown story or another version ends in terrain', async () => {
    const forgeries = [
      { id: 'no-such-story', version: KIT_ALL.version, base: KIT_ALL.base },
      { id: KIT_ALL.id, version: KIT_ALL.version + 1, base: KIT_ALL.base },
    ];
    for (const forged of forgeries) {
      const rig = new Rig({ story: KIT_ALL, mode: 'gathering', timeouts: false, hostChunks: 1 });
      // Test tool: the host's welcome names another story than its world's.
      (rig.host as unknown as { storyRef: () => unknown }).storyRef = () => forged;
      await rig.open();
      expect(await rig.join(rig.guest())).toBe('terrain');
    }
  });

  it("Story rooms AC1.12 a guest's quickMove takes an untouched story chest's contents; all see it", async () => {
    const { rig, gs } = await storyRoom(KIT_EXTRAS, 2, { hostChunks: 1 });
    const [cx, cy, cz] = CHEST;
    const before = rig.world.getState(cx, cy, cz);
    const first = before?.kind === 'chest' ? before.slots[0] : null;
    if (!first) throw new Error('the story chest is empty');
    give(rig, gs[0], null);
    await stand(rig, gs[0], [cx - 1.5, cy + 1, cz + 0.5]);
    await stand(rig, gs[1], [cx + 2.5, cy + 1, cz + 0.5]);
    expect(await act(rig, gs[0], { kind: 'openChest', x: cx, y: cy, z: cz })).toBe('ok');
    const move: Action = {
      kind: 'quickMove',
      x: cx,
      y: cy,
      z: cz,
      slot: 0,
      fromChest: true,
      item: first.item,
    };
    expect(await act(rig, gs[0], move)).toBe('ok');
    const after = rig.world.getState(cx, cy, cz);
    expect(after?.kind === 'chest' ? after.slots[0] : 'none').toBeNull();
    const record = gs[0].records.at(-1);
    expect(record?.slots.some((s) => s?.item === first.item && s.count === first.count)).toBe(true);
    expect(gs[1].world?.getState(cx, cy, cz)).toEqual(after);
  });
});

describe('the traffic of a story room (Story rooms AC1.13)', () => {
  it('Story rooms AC1.13 four players crossing two areas, a read every 5 s: story ≤ 0.2 kB/s, all ≤ 20 kB/s', async () => {
    const rig = new Rig({ story: KIT_ALL, mode: 'gathering', timeouts: false });
    const meter = new TrafficMeter(() => rig.net.nowMs);
    const counted = countedNetwork(
      { signaling: () => rig.net.signaling(), directory: rig.net.directory() },
      meter,
    );
    // The story's bytes: every `flags` message and the `sign` field of results.
    let storyBytes = 0;
    const hostSignaling = counted.signaling();
    hostSignaling.onConnection = (conn) => {
      const send = conn.send.bind(conn);
      conn.send = (text: string) => {
        if (text.startsWith('{"t":"flags"')) storyBytes += text.length;
        else if (text.startsWith('{"t":"result"')) {
          const sign = /,"sign":-?\d+/.exec(text);
          if (sign) storyBytes += sign[0].length;
        }
        send(text);
      };
      rig.host.accept(conn);
    };
    await rig.settle(hostSignaling.open('mc-test123-r-ABCDEF'));
    const gs: Guest[] = [];
    for (let i = 0; i < 3; i++) {
      const g = rig.guest({ name: `Guest${i + 1}` });
      expect(await rig.join(g, 5000)).toBeNull();
      gs.push(g);
    }
    await rig.run(300);
    const sentBefore = meter.outBytes;
    const start = rig.net.nowMs;
    // Back and forth between the meadow and the yard's inside (8 s a round), each player
    // half a round behind the one before; every 5 s each guest steps to the sign and reads.
    const walk = (p: number, t: number): [number, number, number] => {
      const phase = ((t / 8000 + p / 4) % 1) * 2;
      const f = phase < 1 ? phase : 2 - phase;
      return [
        MEADOW[0] + (YARD_IN[0] - MEADOW[0]) * f,
        // At the yard's floor height all the way (the meadow's box reaches up to it).
        YARD_IN[1],
        MEADOW[2] + (YARD_IN[2] - MEADOW[2]) * f,
      ];
    };
    let reads = 0;
    for (let step = 0; step < 1800; step++) {
      const t = rig.net.nowMs - start;
      const [hx, hy, hz] = walk(0, t);
      rig.hostPose = { x: hx, y: hy, z: hz, yaw: 0, pitch: 0 };
      gs.forEach((g, i) => {
        const due = (step + i * 100) % 300;
        const at: readonly [number, number, number] = due < 10 ? nearSign : walk(i + 1, t);
        g.client.setPose({ x: at[0], y: at[1], z: at[2], yaw: 0, pitch: 0 }, t, due === 0);
        if (due === 9) {
          g.client.submit(read);
          reads++;
        }
      });
      await rig.run(10);
      await rig.run(7, true);
    }
    await rig.run(200);
    const seconds = (rig.net.nowMs - start) / 1000;
    const all = (meter.outBytes - sentBefore) / seconds;
    const story = storyBytes / seconds;
    console.log(
      `AC1.13: ${seconds.toFixed(0)} s, host sends ${(all / 1024).toFixed(2)} kB/s, story ${(story / 1024).toFixed(3)} kB/s, ${reads} reads`,
    );
    expect(story).toBeLessThan(0.2 * 1024);
    expect(all).toBeLessThan(20 * 1024);
    const accepted = gs.flatMap((g) =>
      g.answers.filter((a) => a.action.kind === 'read' && a.result.ok),
    );
    expect(accepted.length).toBeGreaterThanOrEqual(reads / 2);
    expect(rig.host.flags.has('yard.entered')).toBe(true);
  });
});
