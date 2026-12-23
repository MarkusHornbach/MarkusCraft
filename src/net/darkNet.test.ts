// Story 3 H2: light and Murklings in a room where only a guest stands: the host's lit side world.
import { describe, expect, it } from 'vitest';
import type { Action } from '../actions/actions';
import { type Creature, CreatureState, type PlayerPoint } from '../creatures/brain';
import { CampPlanner, campPlanner } from '../creatures/camps';
import { CREATURE_TICK_MS, CreatureSim } from '../creatures/CreatureSim';
import { creatureWorldOf } from '../creatures/creaturePhysics';
import { SpeciesId } from '../creatures/species';
import { maxHealthOf } from '../health/maxHealth';
import {
  CREATURE_CAP,
  MURKLING_BITE,
  SIDE_WORLD_DROP_MS,
  SIDE_WORLD_RADIUS,
  SPRINT_SPEED,
  UNDERCROFT_MURKLINGS,
} from '../game/config';
import { darkAreasOf } from '../story/dark';
import type { Story } from '../story/story';
import { STORY3_RULES } from '../story/story3/rules';
import { STORY_3_TRIAL } from '../story/story3/trial';
import { Rig, type RigGuest, type RigOptions } from '../testing/netRig';
import { worksMarker } from '../testing/worksSite';
import { mulberry32 } from '../util/rng';
import { Block } from '../world/blocks';
import type { World } from '../world/World';
import type { HostCreatures } from './hostCreatures';
import { TrafficMeter, countedNetwork } from './traffic';

const DARK = darkAreasOf(STORY_3_TRIAL);
const SUN = worksMarker('works.sun').from;
const CUP_1 = worksMarker('works.under-cup-1').from;
/** The middle line of the first run: the cup's light at its start, four dark cells, the sun. */
const LINE_X = SUN[0] + 0.5;
const [LIGHT_Z, SUN_Z] = [CUP_1[2] + 0.5, SUN[2] + 0.5];
/** One of the four cells that stay dark by day while the cup burns. */
const DARK_Z = LIGHT_Z + 7;
const FEET = SUN[1];
/** 200 blocks before the gate: none of the Works' chunks is loaded there. */
const FAR = { x: SUN[0] - 200, y: 60, z: SUN[2], yaw: 0, pitch: 0 };

function trialSim(): CreatureSim {
  const { seed, id, base } = STORY_3_TRIAL;
  const natural = campPlanner(seed, { version: 5, story: id, base });
  return new CreatureSim(new CampPlanner(natural.terrain, natural.spawn, undefined, false));
}

interface Room {
  rig: Rig;
  sim: CreatureSim;
  creatures: HostCreatures;
  gs: RigGuest[];
}

async function room(guests: number, options: RigOptions = {}): Promise<Room> {
  const sim = trialSim();
  const rig = new Rig({
    story: STORY_3_TRIAL,
    mode: 'gathering',
    creatures: sim,
    timeouts: false,
    frozen: true,
    time: 0.2,
    hostChunks: 0,
    hostCenter: [Math.floor(FAR.x / 16), Math.floor(FAR.z / 16)],
    ...options,
  });
  rig.hostPose = { ...FAR };
  await rig.open();
  const gs: RigGuest[] = [];
  for (let i = 0; i < guests; i++) {
    const g = rig.guest();
    expect(await rig.join(g, 2000)).toBeNull();
    gs.push(g);
  }
  const { creatures } = rig.host;
  if (!creatures) throw new Error('no creatures');
  return { rig, sim, creatures, gs };
}

const move = (rig: Rig, g: RigGuest, z: number, x = LINE_X, tp = false): void =>
  g.client.setPose({ x, y: FEET, z, yaw: 0, pitch: 0 }, rig.net.nowMs, tp);

const murklings = (sim: CreatureSim): Creature[] =>
  sim.creatures.slice(0, sim.count).filter((c) => c.species.id === SpeciesId.MURKLING);
/** Those of the Undercroft; the ledge's three are the second area's. */
const under = (sim: CreatureSim): Creature[] =>
  murklings(sim).filter((c) => c.campId === DARK[0].id);

function heal(rig: Rig, g: RigGuest): void {
  const door = rig.host.guestRecordDoor(g.client.selfId ?? 0);
  if (!door) throw new Error('no guest');
  door.replaceRecord({ ...door.record, health: maxHealthOf(door.record, STORY3_RULES) });
}

/** Loads and lights the Works' chunks in a world, as walking there does. */
function load(world: World): void {
  for (let cz = 1; cz <= 7; cz++) for (let cx = 7; cx <= 13; cx++) world.generate(cx, cz);
  for (let cz = 2; cz <= 6; cz++) for (let cx = 8; cx <= 12; cx++) world.light(cx, cz);
}

/** A cup's torch, set by a guest through the action layer. */
async function light(rig: Rig, g: RigGuest, at: readonly [number, number, number]) {
  const door = rig.host.guestRecordDoor(g.client.selfId ?? 0);
  if (!door) throw new Error('no guest');
  const slots = [...door.record.slots];
  slots[0] = { item: Block.TORCH, count: 9 };
  door.replaceRecord({ ...door.record, slots });
  const before = g.answers.length;
  g.client.submit({ kind: 'place', x: at[0], y: at[1], z: at[2], slot: 0 });
  await rig.run(600);
  expect(g.answers[before]?.result).toMatchObject({ ok: true });
}

describe('the side world (Story 3 H2)', () => {
  it('H2 AC2.1: after 200 random edits in the Undercroft by host and guest its light is right', async () => {
    // The Works without their protection, in Creative: everyone may build there.
    const open: Story = {
      ...STORY_3_TRIAL,
      areas: STORY_3_TRIAL.areas.map(({ id, boxes }) => ({ id, boxes })),
    };
    const { rig, creatures, gs } = await room(1, { story: open, mode: 'creative' });
    const [g] = gs;
    const rng = mulberry32(1346);
    const { side } = creatures;
    const spots = [LIGHT_Z, DARK_Z, SUN_Z];
    const slots = rig.hostRecord.slots.map((_, i) => ({
      item: [Block.TORCH, Block.STONE, Block.GLASS][i % 3],
      count: 1,
    }));
    rig.host.local.replaceRecord({ ...rig.hostRecord, slots });
    const door = rig.host.guestRecordDoor(2);
    door?.replaceRecord({ ...door.record, slots });
    const made = { host: 0, guest: 0 };
    let whileLoading = 0;
    move(rig, g, DARK_Z, LINE_X, true);
    // Edits start while the chunks still come in, one a tick.
    for (let i = 0; made.host + made.guest < 200 && i < 2000; i++) {
      const z = spots[i % 3];
      const byHost = i % 2 === 0;
      if (byHost) rig.hostPose = { ...rig.hostPose, x: LINE_X, y: FEET, z };
      else {
        move(rig, g, z);
        await rig.run(60);
      }
      const x = Math.floor(LINE_X) - 3 + Math.floor(rng() * 7);
      const y = FEET - 1 + Math.floor(rng() * 5);
      const at = { x, y, z: Math.floor(z) - 3 + Math.floor(rng() * 7) };
      const action: Action =
        rng() < 0.5 ? { kind: 'break', ...at } : { kind: 'place', ...at, slot: i % 9 };
      const answers = byHost ? rig.hostAnswers : g.answers;
      const before = answers.length;
      if (byHost) rig.host.local.submit(action);
      else g.client.submit(action);
      await rig.run(byHost ? 10 : 60);
      if (!answers[before]?.result.ok) continue;
      made[byHost ? 'host' : 'guest']++;
      if (side.viewOf(DARK[0].id).changedAt?.(10, 4) === -1) whileLoading++;
    }
    // The last edits' light follows chunk by chunk.
    await rig.run(1000);
    expect(made.host + made.guest).toBe(200);
    expect(made.host).toBeGreaterThan(50);
    expect(made.guest).toBeGreaterThan(50);
    expect(whileLoading).toBeGreaterThan(0);
    expect(rig.world.hasChunk(10, 4)).toBe(false);
    expect(side.world.litCount).toBeGreaterThan(5);
    expect(side.world.verifyLight()).toBe(0);
    // Block for block the world everyone shares.
    for (const { cx, cz, blocks } of side.world.allChunks())
      expect(rig.world.generate(cx, cz).blocks).toEqual(blocks);
  });

  it('H2 AC2.4: at most one chunk is generated or lit per tick; without a guest near it holds none', async () => {
    const { rig, sim, creatures, gs } = await room(1);
    const { side } = creatures;
    const [g] = gs;
    const x0 = Math.min(...DARK.flatMap((d) => d.ground.map((b) => b.from[0])));
    // The host alone inside, its chunks not there yet: nothing happens on the side.
    rig.hostPose = { ...FAR, x: LINE_X, y: FEET };
    move(rig, g, SUN_Z, x0 - SIDE_WORLD_RADIUS - 1, true);
    await rig.run(3000);
    expect([side.jobs, side.world.chunkCount]).toEqual([0, 0]);
    rig.hostPose = { ...FAR };
    move(rig, g, SUN_Z, x0 - SIDE_WORLD_RADIUS + 1, true);
    let most = 0;
    for (let i = 0; i < 400; i++) {
      const [jobs, ticks] = [side.jobs, sim.ticks];
      await rig.run(10);
      if (sim.ticks > ticks) most = Math.max(most, (side.jobs - jobs) / (sim.ticks - ticks));
      else expect(side.jobs).toBe(jobs);
    }
    expect(most).toBe(1);
    // Of the ledge alone, the only area near enough.
    const held = side.world.chunkCount;
    expect(held).toBe(12);
    const jobs = side.jobs;
    // Away: kept for a while, then gone; near again: made anew.
    move(rig, g, SUN_Z, x0 - 200, true);
    await rig.run(SIDE_WORLD_DROP_MS - 500);
    expect(side.world.chunkCount).toBe(held);
    await rig.run(1500);
    expect(side.world.chunkCount).toBe(0);
    expect(side.jobs).toBe(jobs);
    move(rig, g, SUN_Z, LINE_X, true);
    await rig.run(3000);
    expect(side.world.chunkCount).toBeGreaterThan(held);
    expect(murklings(sim)).toHaveLength(9);
  });

  it('H2 AC2.4: after an edit too, one chunk per tick, and the light is right again', async () => {
    const { rig, sim, creatures, gs } = await room(1);
    const { side } = creatures;
    move(rig, gs[0], SUN_Z, LINE_X, true);
    await rig.run(4000);
    const [cx, cz] = [CUP_1[0] >> 4, CUP_1[2] >> 4];
    for (const block of [Block.TORCH, Block.AIR]) {
      const before = side.jobs;
      const stamps = side.world.getChunk(cx, cz)?.changed;
      const change = { x: CUP_1[0], y: CUP_1[1], z: CUP_1[2], id: block };
      rig.world.setBlock(change.x, change.y, change.z, block);
      rig.host.broadcastBlocks([change]);
      rig.host.broadcastBlocks([{ ...change, x: change.x + 1, id: Block.AIR }]);
      expect(side.jobs).toBe(before);
      expect(side.world.getChunk(cx, cz)?.changed).not.toBe(stamps);
      for (let i = 0; i < 100; i++) {
        const [jobs, ticks] = [side.jobs, sim.ticks];
        await rig.run(10);
        expect(side.jobs - jobs).toBeLessThanOrEqual(sim.ticks - ticks);
      }
      expect(side.jobs - before).toBeGreaterThan(0);
      expect(side.jobs - before).toBeLessThanOrEqual(9);
      expect(side.world.verifyLight()).toBe(0);
    }
  });

  it('a host whose own world has the area lit never lights it on the side', async () => {
    const { rig, sim, creatures, gs } = await room(1);
    load(rig.world);
    move(rig, gs[0], SUN_Z, LINE_X, true);
    await rig.run(2000);
    expect(creatures.side.jobs).toBe(0);
    expect(under(sim)).toHaveLength(UNDERCROFT_MURKLINGS);
  });
});

describe('Murklings where only a guest stands (Story 3 H2)', () => {
  it("H2 AC2.2: they wake, hunt and bite it, and the guest's torch drives them off", async () => {
    const { rig, sim, gs } = await room(1);
    const [g] = gs;
    move(rig, g, SUN_Z, LINE_X, true);
    await rig.run(3000);
    expect(under(sim)).toHaveLength(UNDERCROFT_MURKLINGS);
    const full = g.client.record.health;
    // The cup's place at the end of the run is dark without a torch.
    move(rig, g, LIGHT_Z, LINE_X, true);
    let hunting = 0;
    for (let i = 0; i < 20; i++) {
      await rig.run(100);
      hunting = Math.max(hunting, under(sim).filter((c) => c.targetId === 2).length);
    }
    expect(hunting).toBeGreaterThan(1);
    expect(g.client.record.health).toBeLessThanOrEqual(full - 2 * MURKLING_BITE);
    // It sees them.
    expect(g.client.creatures.sample(rig.net.nowMs, []).length).toBeGreaterThan(1);
    await light(rig, g, CUP_1);
    await rig.run(1500);
    const left = g.client.record.health;
    await rig.run(5000);
    expect(g.client.record.health).toBeGreaterThanOrEqual(left);
    expect(under(sim).some((c) => c.targetId === 2)).toBe(false);
    for (const c of under(sim)) expect(Math.abs(c.z - LIGHT_Z)).toBeGreaterThan(3);
    expect(rig.host.creatures?.side.world.verifyLight()).toBe(0);
  });

  it("by the room's clock: in the evening the sun's place is dark for the guest too", async () => {
    const { rig, sim, gs } = await room(1);
    move(rig, gs[0], SUN_Z, LINE_X, true);
    await rig.run(4000);
    expect(sim.stats.strikes).toBe(0);
    rig.host.setTime(0.7);
    await rig.run(3000);
    expect(sim.stats.strikes).toBeGreaterThan(1);
  });

  it('a bite on a guest misses when its latest pose stands in the light, and only then', async () => {
    const { rig, sim, creatures, gs } = await room(1);
    const [g] = gs;
    for (const [z, dodged] of [
      [SUN_Z, 1],
      [DARK_Z - 1, 0],
    ] as const) {
      heal(rig, g);
      move(rig, g, SUN_Z, LINE_X, true);
      await rig.run(3000);
      move(rig, g, DARK_Z, LINE_X, true);
      for (let i = 0; creatures.heldStrikes === 0 && i < 300; i++) await rig.run(10);
      expect(creatures.heldStrikes).toBe(1);
      const before = { ...creatures.strikeStats };
      const { health } = g.client.record;
      move(rig, g, z, LINE_X, true);
      await rig.run(250);
      expect(creatures.strikeStats.dodged - before.dodged).toBe(dodged);
      expect(health - g.client.record.health).toBe(dodged ? 0 : MURKLING_BITE);
    }
    expect(murklings(sim).length).toBeGreaterThan(0);
  });

  it('H2 AC2.5: the host walks in and out: no Murkling is doubled or lost, the light decides on', async () => {
    const { rig, sim, creatures, gs } = await room(1);
    const [g] = gs;
    move(rig, g, SUN_Z, LINE_X, true);
    await rig.run(3000);
    const ids = (): number[] => murklings(sim).map((c) => c.id);
    const before = ids();
    expect(new Set(before).size).toBe(9);
    const { spawned } = sim.stats;
    const source = (): number => (creatures.side.viewOf(DARK[0].id).changedAt?.(10, 4) ?? 0) % 2;
    expect(source()).toBe(1);
    const places = new Map(murklings(sim).map((c) => [c.id, [c.x, c.z]]));
    // Chunk by chunk, as walking in does: one source until the last one is lit.
    rig.hostPose = { ...FAR, x: LINE_X, y: FEET, z: SUN_Z };
    for (let cz = 1; cz <= 7; cz++) {
      for (let cx = 7; cx <= 13; cx++) rig.world.generate(cx, cz);
      await rig.run(50);
      expect(source()).toBe(1);
    }
    for (let cz = 2; cz <= 6; cz++)
      for (let cx = 8; cx <= 12; cx++) {
        rig.world.light(cx, cz);
        await rig.run(50);
        expect(ids()).toEqual(before);
      }
    expect(source()).toBe(0);
    for (const c of murklings(sim)) {
      const [x, z] = places.get(c.id) ?? [NaN, NaN];
      expect(Math.hypot(c.x - x, c.z - z)).toBeLessThan(4);
    }
    // Out again within the time the side world is kept, with a torch set meanwhile.
    move(rig, g, LIGHT_Z + 1, LINE_X, true);
    await light(rig, g, CUP_1);
    heal(rig, g);
    rig.hostPose = { ...FAR };
    for (const { cx, cz } of [...rig.world.allChunks()]) rig.world.removeChunk(cx, cz);
    await rig.run(100);
    expect(source()).toBe(1);
    expect(ids().sort()).toEqual([...before].sort());
    expect(sim.stats.spawned - spawned).toBe(sim.stats.despawned);
    expect(sim.darkAt({ x: LINE_X, y: FEET, z: LIGHT_Z })).toBe(false);
    expect(creatures.side.world.verifyLight()).toBe(0);
  });

  it('the host stays long with the guest and leaves: no Murkling is lost', async () => {
    const { rig, sim, gs } = await room(1);
    move(rig, gs[0], SUN_Z, LINE_X, true);
    await rig.run(3000);
    const before = murklings(sim).map((c) => c.id);
    load(rig.world);
    rig.hostPose = { ...FAR, x: LINE_X, y: FEET, z: SUN_Z };
    await rig.run(SIDE_WORLD_DROP_MS + 2000);
    rig.hostPose = { ...FAR };
    for (const { cx, cz } of [...rig.world.allChunks()]) rig.world.removeChunk(cx, cz);
    for (let i = 0; i < 30; i++) {
      await rig.run(50);
      expect(murklings(sim).map((c) => c.id)).toEqual(before);
    }
  });

  it('one of two areas that share chunks is dropped: an edit there throws nothing, the light stays right', async () => {
    const { rig, sim, creatures, gs } = await room(1);
    const [g] = gs;
    const { side } = creatures;
    move(rig, g, SUN_Z, LINE_X, true);
    await rig.run(3000);
    const held = side.world.chunkCount;
    // Near enough to the ledge only.
    move(
      rig,
      g,
      SUN_Z,
      Math.min(...DARK.flatMap((d) => d.ground.map((b) => b.from[0]))) - 47,
      true,
    );
    const edit = (cx: number, cz: number, id: number): void => {
      const change = { x: cx * 16 + 8, y: 70, z: cz * 16 + 8, id };
      rig.world.setBlock(change.x, change.y, change.z, id);
      rig.host.broadcastBlocks([change]);
    };
    // One edit still waits when the drop comes.
    await rig.run(SIDE_WORLD_DROP_MS - 100);
    for (let i = 0; i < 6; i++) {
      edit(10, 4, i % 2 === 0 ? Block.STONE : Block.AIR);
      await rig.run(40);
    }
    expect(side.world.chunkCount).toBe(12);
    for (const [cx, cz] of [
      [10, 3],
      [10, 4],
      [9, 5],
      [10, 5],
    ]) {
      edit(cx, cz, Block.STONE);
      await rig.run(500);
      expect(side.world.verifyLight()).toBe(0);
    }
    move(rig, g, SUN_Z, LINE_X, true);
    await rig.run(3000);
    expect(side.world.chunkCount).toBe(held);
    expect(side.world.verifyLight()).toBe(0);
    expect(under(sim)).toHaveLength(UNDERCROFT_MURKLINGS);
  });

  it('a grid is worked out again after a sleep, whatever the stamps say', async () => {
    const { rig, sim, creatures, gs } = await room(1);
    const [g] = gs;
    const { side } = creatures;
    move(rig, g, SUN_Z, LINE_X, true);
    await rig.run(3000);
    const [pack] = sim.darkPacks();
    const { rebuilds } = pack;
    move(rig, g, SUN_Z, LINE_X - 200, true);
    await rig.run(SIDE_WORLD_DROP_MS + 1000);
    expect([sim.count, side.world.chunkCount]).toEqual([0, 0]);
    move(rig, g, SUN_Z, LINE_X, true);
    await rig.run(3000);
    expect(pack.rebuilds).toBeGreaterThan(rebuilds);
  });
});

/** Runs `n` crossings of the four dark cells at a sprint: bites of each. `z` moves the runner. */
async function crossings(
  n: number,
  seed: number,
  stand: (ms: number) => Promise<void>,
  to: (z: number) => void,
  bites: () => number,
): Promise<number[]> {
  const rng = mulberry32(seed);
  const out: number[] = [];
  let [z, goal] = [LIGHT_Z, SUN_Z];
  for (let i = 0; i < n; i++) {
    to(z);
    await stand(1500 + 10 * Math.floor(rng() * 100));
    const before = bites();
    const step = Math.sign(goal - z) * SPRINT_SPEED * 0.01;
    while (Math.abs(goal - z) > Math.abs(step)) {
      z += step;
      to(z);
      await stand(10);
    }
    // What is still on its way lands.
    await stand(1000);
    out.push(bites() - before);
    [z, goal] = [goal, goal === SUN_Z ? LIGHT_Z : SUN_Z];
  }
  return out;
}

const median = (list: readonly number[]): number =>
  [...list].sort((a, b) => a - b)[list.length >> 1];

describe('bites with delay (Story 3 H2 AC2.3)', () => {
  const RUNS = 40;

  async function alone(): Promise<number> {
    const { rig } = await room(0);
    load(rig.world);
    rig.world.setBlock(...CUP_1, Block.TORCH);
    const sim = trialSim();
    sim.setTime(0.2);
    sim.setDarkAreas(DARK);
    const view = creatureWorldOf(rig.world);
    const p: PlayerPoint = { x: LINE_X, y: FEET, z: LIGHT_Z, id: 0, target: true };
    let ms = 0;
    const bites = await crossings(
      RUNS,
      7,
      (wait) => {
        for (let t = 0; t < wait; t += 10)
          if ((ms += 10) % CREATURE_TICK_MS === 0) sim.tick([p], view);
        return Promise.resolve();
      },
      (z) => (p.z = z),
      () => sim.stats.strikes,
    );
    return median(bites);
  }

  it.each([0, 80, 200])(
    'H2 AC2.3: %i ms each way: no bite in safe light for 60 s; a crossing at most one bite more than alone',
    async (delay) => {
      const { rig, creatures, gs } = await room(1, { minDelayMs: delay, maxDelayMs: delay });
      const [g] = gs;
      move(rig, g, LIGHT_Z + 1, LINE_X, true);
      await rig.run(2500);
      await light(rig, g, CUP_1);
      const bites = await crossings(
        RUNS,
        7,
        async (ms) => {
          if (ms >= 1500) heal(rig, g);
          await rig.run(ms);
        },
        (z) => move(rig, g, z),
        () => creatures.strikeStats.dealt,
      );
      const own = await alone();
      console.log(
        `AC2.3 ${delay} ms: median ${median(bites)} bites (alone ${own}), most ${Math.max(...bites)}, dodged ${creatures.strikeStats.dodged}`,
      );
      expect(own).toBeGreaterThanOrEqual(1);
      expect(median(bites)).toBeLessThanOrEqual(own + 1);
      // Bites were made; the light at the end of the run may have saved the guest from all of them.
      expect(creatures.strikeStats.dealt + creatures.strikeStats.dodged).toBeGreaterThan(RUNS / 4);
      // Out of the dark to the last lit cell; from a second later on nothing reaches it.
      let edge = LIGHT_Z;
      while (!creatures.sim.darkAt({ x: LINE_X, y: FEET, z: edge + 1 })) edge++;
      move(rig, g, edge + 1);
      await rig.run(400 + 2 * delay);
      move(rig, g, edge);
      await rig.run(1000);
      const { dealt } = creatures.strikeStats;
      const { health } = g.client.record;
      await rig.run(60_000);
      expect(creatures.strikeStats.dealt).toBe(dealt);
      expect(g.client.record.health).toBeGreaterThanOrEqual(health);
    },
    60_000,
  );
});

describe('traffic of the dark (Story 3 H2 AC2.6)', () => {
  /** kB/s the host sends over 30 s while every guest runs to and fro in the dark. */
  async function measure(guests: number, more: (r: Room) => void) {
    const r = await room(0);
    const { rig, sim, creatures } = r;
    const meter = new TrafficMeter(() => rig.net.nowMs);
    const counted = countedNetwork(
      { signaling: () => rig.net.signaling(), directory: rig.net.directory() },
      meter,
    );
    const signaling = counted.signaling();
    let mine = 0;
    signaling.onConnection = (conn) => {
      const send = conn.send.bind(conn);
      conn.send = (text: string) => {
        if (text.startsWith('{"t":"creatures"')) mine += text.length;
        send(text);
      };
      rig.host.accept(conn);
    };
    rig.hostSignaling.close();
    await rig.settle(signaling.open('mc-test123-r-ABCDEF'));
    more(r);
    // At night the whole passage is one dark pocket: all six hunt there.
    rig.host.setTime(0.7);
    for (let i = 0; i < guests; i++) expect(await rig.join(rig.guest(), 2000)).toBeNull();
    const at = (i: number, t: number): number => DARK_Z + Math.sin(t / 700 + i) * 1.4;
    rig.guests.forEach((g, i) => move(rig, g, at(i, 0), LINE_X, true));
    await rig.run(3000);
    const before = meter.outBytes;
    const creaturesBefore = mine;
    let hunting = 0;
    const steps = 1765;
    for (let s = 0; s < steps; s++) {
      const t = rig.net.nowMs;
      rig.guests.forEach((g, i) => move(rig, g, at(i, t), LINE_X + 0.4 * Math.sin(t / 300 + i)));
      if (s % 120 === 0) for (const g of rig.guests) heal(rig, g);
      await rig.run(17);
      hunting += under(sim).filter((c) => c.targetId > 1 && c.state !== CreatureState.IDLE).length;
    }
    const kb = (bytes: number): number => bytes / 1024 / ((steps * 17) / 1000);
    return {
      all: kb(meter.outBytes - before),
      creatures: kb(mine - creaturesBefore),
      hunting: hunting / steps,
      count: sim.count,
      dealt: creatures.strikeStats.dealt,
    };
  }

  it('H2 AC2.6: two players, six hunting Murklings, 30 s', async () => {
    const m = await measure(1, () => undefined);
    console.log(`AC2.6 two players: ${JSON.stringify(m)}`);
    expect(m.hunting).toBeGreaterThan(4);
    expect(m.all).toBeLessThanOrEqual(20);
  }, 60_000);

  it('H2 AC2.6: four players and the full creature cap: at most 20 kB/s', async () => {
    const m = await measure(3, ({ rig, sim }) => {
      load(rig.world);
      const camp = worksMarker('yard.camp').from;
      rig.hostPose = { x: camp[0] + 0.5, y: camp[1], z: camp[2] + 0.5, yaw: 0, pitch: 0 };
      // With the yard's two and the nine Murklings: `HOSTILE_CAP`.
      sim.spawnCamp(SpeciesId.SNARLSTUMP, camp[0], camp[2], 5);
      [4, 4, 3].forEach((count, i) =>
        sim.spawnCamp(1 + (i % 2), camp[0] + 14, camp[2] - 8 + 5 * i, count),
      );
    });
    console.log(`AC2.6 four players: ${JSON.stringify(m)}`);
    expect(m.count).toBe(CREATURE_CAP);
    expect(m.hunting).toBeGreaterThan(4);
    expect(m.all).toBeLessThanOrEqual(20);
  }, 60_000);
});
