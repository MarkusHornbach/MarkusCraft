// Story 3 A3: the fire road in a room: each travels alone, late poses, nothing follows from the old place (AC3.5).
import { describe, expect, it } from 'vitest';
import { CampPlanner, campPlanner } from '../creatures/camps';
import { CreatureSim } from '../creatures/CreatureSim';
import { SpeciesId } from '../creatures/species';
import { HEALTH_MAX, REACH, ROAD_SHELTER_MS } from '../game/config';
import { Item } from '../items/items';
import { settableFlags } from '../story/story';
import { KIT_ROAD } from '../story/testStories';
import { loadedState } from '../story/triggers';
import { Rig, type RigGuest } from '../testing/netRig';
import { roadCell } from '../testing/roadSite';
import type { NetPose } from './protocol';
import { TrafficMeter, countedNetwork } from './traffic';

const YARD = roadCell('yard.fire');
const FAR = roadCell('far.fire');
const OPEN = ['larder.full', 'road.far', 'road.yard'];
const pose = (x: number, y: number, z: number): NetPose => ({ x, y, z, yaw: 0, pitch: 0 });
/** A place `dx` blocks east of a bowl. */
const beside = ([x, y, z]: typeof YARD, dx = 1): NetPose => pose(x + 0.5 + dx, y, z + 0.5);
const near = (p: { x: number; z: number }, [x, , z]: typeof YARD): boolean =>
  Math.hypot(p.x - x, p.z - z) < REACH + 2;

/** Everybody beside the yard's bowl; the road is open. */
async function room(guests: number, delay: number, flags = OPEN, open = true) {
  const { seed, id, base } = KIT_ROAD;
  const natural = campPlanner(seed, { version: 5, story: id, base });
  const sim = new CreatureSim(new CampPlanner(natural.terrain, natural.spawn, undefined, false));
  const rig = new Rig({
    story: KIT_ROAD,
    mode: 'gathering',
    creatures: sim,
    timeouts: false,
    minDelayMs: delay,
    maxDelayMs: delay,
    hostChunks: 2,
    storyState: loadedState(flags, KIT_ROAD.triggers),
  });
  rig.hostPose = beside(YARD, 2);
  if (open) await rig.open();
  const gs: RigGuest[] = [];
  for (let i = 0; i < guests; i++) {
    const g = rig.guest();
    expect(await rig.join(g, 5000)).toBeNull();
    g.client.setPose(beside(YARD, -1 - i), rig.net.nowMs, true);
    gs.push(g);
  }
  await rig.run(delay * 2 + 200);
  return { rig, gs, sim };
}
type Room = Awaited<ReturnType<typeof room>>;

const travel = ([x, y, z]: typeof YARD, to: string) => ({ kind: 'travel', x, y, z, to }) as const;
const last = (g: RigGuest) => g.answers.at(-1)?.result;

/**
 * A guest asks for a journey and goes on strolling at the old place until its screen hears the
 * answer; then it stands at the new one. `each` looks at every 10 ms.
 */
async function journey(
  { rig }: Room,
  g: RigGuest,
  from: typeof YARD,
  to: string,
  each: () => void = () => {},
  ms = 1500,
): Promise<void> {
  const before = g.answers.length;
  g.client.submit(travel(from, to));
  let there: NetPose | null = null;
  for (let t = 0; t < ms; t += 10) {
    const result = g.answers[before]?.result;
    if (!there && result?.ok && result.travel) {
      there = { ...result.travel, yaw: 1, pitch: 0 };
      g.client.setPose(there, rig.net.nowMs, true);
    } else {
      const at = there ?? beside(from, -1);
      g.client.setPose({ ...at, z: at.z + 0.3 * Math.sin(t / 100) }, rig.net.nowMs);
    }
    await rig.run(10);
    each();
  }
  expect(there).not.toBeNull();
}

describe.each([0, 80, 200])('a room with %i ms each way (AC3.5)', (delay) => {
  it('guest and host travel apart, and nobody sees them fly', async () => {
    const r = await room(2, delay);
    const { rig, gs } = r;
    const [a, b] = gs;
    const id = a.client.selfId ?? 0;
    const seen: Record<string, boolean[]> = { host: [], other: [] };
    let jumps = 0;
    await journey(r, a, YARD, 'far', () => {
      const views = {
        host: rig.host.roster.get(id)?.poses.sample(rig.net.nowMs),
        other: b.client.roster.get(id)?.poses.sample(rig.net.nowMs),
      };
      for (const [who, p] of Object.entries(views)) {
        if (!p) throw new Error('not drawn');
        // At one of the two bowls, never between them.
        expect(near(p, YARD) || near(p, FAR), `${who} ${p.x}`).toBe(true);
        const there = near(p, FAR);
        if (seen[who].length > 0 && seen[who].at(-1) !== there) jumps++;
        seen[who].push(there);
      }
    });
    // Gone once, never back.
    expect(jumps).toBe(2);
    expect([seen.host.at(-1), seen.other.at(-1)]).toEqual([true, true]);
    expect(last(a)).toMatchObject({ ok: true, travel: { x: FAR[0] + 0.5, z: FAR[2] - 0.5 } });
    expect(a.client.record.respawn).toEqual(FAR);
    // The others stayed, and wake where they did.
    expect(
      near(rig.host.roster.get(b.client.selfId ?? 0)?.poses.latest ?? rig.hostPose, YARD),
    ).toBe(true);
    expect([b.client.record.respawn, rig.host.local.record.respawn]).toEqual([null, null]);

    // The host follows on its own.
    rig.host.local.submit(travel(YARD, 'far'));
    const answer = rig.hostAnswers.at(-1)?.result;
    if (!answer?.ok || !answer.travel) throw new Error('refused');
    rig.hostPose = { ...answer.travel, yaw: 0, pitch: 0 };
    rig.host.noteHostTeleport();
    let hostJumps = 0;
    let was = false;
    for (let t = 0; t < 1000; t += 10) {
      await rig.run(10);
      const p = b.client.roster.get(1)?.poses.sample(rig.net.nowMs);
      if (!p) throw new Error('not drawn');
      expect(near(p, YARD) || near(p, FAR)).toBe(true);
      if (near(p, FAR) !== was) hostJumps++;
      was = near(p, FAR);
    }
    expect([was, hostJumps]).toEqual([true, 1]);
  });

  it('nothing begun at the old place reaches the traveller', async () => {
    const r = await room(2, delay);
    const { rig, gs, sim } = r;
    const [a, b] = gs;
    const id = a.client.selfId ?? 0;
    const held = (rig.host.creatures as unknown as { held: Record<string, unknown>[] }).held;
    // A strike and a bite that wait for the late pose of a guest, one of them for the other guest.
    for (const [player, bite] of [
      [id, false],
      [id, true],
      [b.client.selfId ?? 0, false],
    ] as const) {
      const dueMs = rig.net.nowMs + delay + 100;
      held.push({
        creature: 7,
        player,
        damage: 3,
        lunge: false,
        bite,
        atMs: 0,
        dueMs,
        missed: false,
      });
    }
    let spawned = false;
    await journey(r, a, YARD, 'far', () => {
      if (!spawned && a.answers.length > 0) {
        spawned = true;
        // An enemy wakes where the traveller's last poses still come from.
        sim.spawnCamp(SpeciesId.SNARLSTUMP, YARD[0] - 5, YARD[2], 1);
      }
      for (let i = 0; i < sim.count; i++) expect(sim.creatures[i].targetId).not.toBe(id);
    });
    expect(spawned).toBe(true);
    expect(a.client.record.health).toBe(HEALTH_MAX);
    expect(b.client.record.health).toBeLessThan(HEALTH_MAX);
  });

  it('a teleport told late does not count as the arrival', async () => {
    const r = await room(1, delay);
    const [g] = r.gs;
    const id = g.client.selfId ?? 0;
    g.client.setPose(beside(YARD, -2), r.rig.net.nowMs);
    // Its mark still waits for the send rate when the journey is asked for.
    g.client.setPose(beside(YARD, -1), r.rig.net.nowMs, true);
    g.client.submit(travel(YARD, 'far'));
    let gone = false;
    for (let t = 0; t < 2 * delay + 300; t += 10) {
      if (!g.answers.at(-1)?.result.ok) g.client.setPose(beside(YARD, -1), r.rig.net.nowMs);
      await r.rig.run(10);
      const at = r.rig.host.roster.get(id)?.poses.latest;
      if (at && near(at, FAR)) gone = true;
      else expect(gone).toBe(false);
    }
    expect(gone).toBe(true);
  });

  it('a fall told late from the old place costs nothing', async () => {
    const r = await room(1, delay);
    const [g] = r.gs;
    // It stood high above the bowl a moment ago.
    g.client.setPose({ ...beside(YARD), y: YARD[1] + 3 }, r.rig.net.nowMs, true);
    await r.rig.run(delay + 60);
    g.client.submit(travel(YARD, 'far'));
    g.client.submit({ kind: 'hurt', cause: 'fall', blocks: 40 });
    await r.rig.run(delay * 2 + 100);
    expect(g.answers.at(-2)?.result.ok).toBe(true);
    expect(g.client.record.health).toBe(HEALTH_MAX);
  });
});

describe('the fire road in a room', () => {
  it("a guest's use of a bowl makes it known to all, and the result names the place", async () => {
    const r = await room(1, 20, ['larder.full']);
    const [g] = r.gs;
    g.client.submit(travel(YARD, 'far'));
    await r.rig.run(100);
    expect(last(g)).toEqual({ ok: false, reason: 'noStop' });
    g.client.setPose(beside(FAR), r.rig.net.nowMs, true);
    await r.rig.run(100);
    const [x, y, z] = FAR;
    g.client.submit({ kind: 'rest', x, y, z, bind: true });
    await r.rig.run(100);
    expect(r.rig.host.flags.has('road.far')).toBe(true);
    expect(g.client.flags.has('road.far')).toBe(true);
    expect(r.rig.host.local.fireRoad()?.stops.map((s) => s.id)).toEqual(['yard', 'far']);
    // A bowl far from the host leads back to it.
    await journey(r, g, FAR, 'yard');
    expect(last(g)).toMatchObject({ ok: true, travel: { x: YARD[0] + 0.5, z: YARD[2] - 0.5 } });
  });

  it('the end of the road is said once, to who uses a bowl first', async () => {
    const r = await room(2, 20, [...OPEN, 'road-end.pulled']);
    const [a, b] = r.gs;
    a.client.submit(travel(YARD, 'far'));
    await r.rig.run(100);
    expect(last(a)).toEqual({ ok: false, reason: 'noRoad' });
    const [x, y, z] = YARD;
    for (const g of [a, b, a]) {
      g.client.submit({ kind: 'rest', x, y, z });
      await r.rig.run(100);
      expect(last(g)?.ok).toBe(true);
    }
    expect(a.tells.flat().filter((code) => code === 'road.ended')).toHaveLength(1);
    expect(b.tells.flat()).not.toContain('road.ended');
  });

  it("a rest that only binds holds nobody's night", async () => {
    const r = await room(1, 20);
    r.rig.host.setTime(0.7);
    const [x, y, z] = YARD;
    r.gs[0].client.submit({ kind: 'rest', x, y, z, bind: true });
    r.rig.host.local.submit({ kind: 'rest', x, y, z, bind: true });
    await r.rig.run(100);
    expect(r.rig.host.restingIds()).toEqual([]);
    expect(r.rig.host.timeOfDay()).toBeGreaterThan(0.69);
    // It ends a rest that waits for the others.
    r.gs[0].client.submit({ kind: 'rest', x, y, z });
    await r.rig.run(100);
    expect(r.rig.host.restingIds()).toHaveLength(1);
    r.gs[0].client.submit({ kind: 'rest', x, y, z, bind: true });
    await r.rig.run(100);
    expect(r.rig.host.restingIds()).toEqual([]);
  });

  it('nothing goes for a traveller whose screen is still dark, for a while (Story 3 A4)', async () => {
    const r = await room(1, 20);
    const { rig, gs } = r;
    const [g] = gs;
    const id = g.client.selfId ?? 0;
    const members = (rig.host as unknown as { members: Map<number, { target: boolean }> }).members;
    const hunted = () => members.get(id)?.target;
    expect(hunted()).toBe(true);
    g.client.submit(travel(YARD, 'far'));
    await rig.run(200);
    // Its poses from the new place carry no mark until its picture returns.
    g.client.setPose(beside(FAR), rig.net.nowMs);
    await rig.run(1000);
    expect(hunted()).toBe(false);
    g.client.setPose(beside(FAR), rig.net.nowMs, true);
    await rig.run(200);
    expect(hunted()).toBe(true);

    // A screen that never answers is not sheltered for good.
    g.client.submit(travel(FAR, 'yard'));
    await rig.run(ROAD_SHELTER_MS - 200);
    expect(hunted()).toBe(false);
    await rig.run(500);
    expect(hunted()).toBe(true);
  });

  it('six pieces a guest puts into one chest open the road for all', async () => {
    const r = await room(1, 20, []);
    const [g] = r.gs;
    const door = r.rig.host.guestRecordDoor(g.client.selfId ?? 0);
    if (!door) throw new Error('no guest');
    const food = { item: Item.COOKED_MEAT, count: 6 };
    door.replaceRecord({ ...door.record, slots: door.record.slots.map((s, i) => (i ? s : food)) });
    const [x, y, z] = roadCell('yard.bin');
    g.client.setPose(pose(x + 1.5, y, z + 0.5), r.rig.net.nowMs, true);
    await r.rig.run(100);
    expect(r.rig.host.flags.has('larder.full')).toBe(false);
    g.client.submit({
      kind: 'quickMove',
      ...{ x, y, z, slot: 0, fromChest: false, item: food.item },
    });
    await r.rig.run(100);
    expect(g.client.flags.has('larder.full')).toBe(true);
    expect(settableFlags(KIT_ROAD)).toContain('larder.full');
  });
});

describe('the traffic of the fire road (AC3.6)', () => {
  it('four players who travel all the time: at most 20 kB/s from the host', async () => {
    const r = await room(0, 20, OPEN, false);
    const { rig } = r;
    const meter = new TrafficMeter(() => rig.net.nowMs);
    const counted = countedNetwork(
      { signaling: () => rig.net.signaling(), directory: rig.net.directory() },
      meter,
    );
    const journeys: string[] = [];
    const signaling = counted.signaling();
    signaling.onConnection = (conn) => {
      const send = conn.send.bind(conn);
      conn.send = (text: string) => {
        if (text.includes('"travel":')) journeys.push(text);
        send(text);
      };
      rig.host.accept(conn);
    };
    await rig.settle(signaling.open('mc-test123-r-ABCDEF'));
    const gs: RigGuest[] = [];
    for (let i = 0; i < 3; i++) {
      const g = rig.guest();
      expect(await rig.join(g, 5000)).toBeNull();
      gs.push(g);
    }
    const before = meter.outBytes;
    const start = rig.net.nowMs;
    const at = gs.map((_, i) => ({ to: 'far', from: YARD, pose: beside(YARD, -1 - i), seen: 0 }));
    // Everyone strolls round its bowl and is off to the other one every two seconds.
    for (let step = 0; step < 1800; step++) {
      const t = rig.net.nowMs;
      gs.forEach((g, i) => {
        const p = at[i];
        const result = g.answers[p.seen]?.result;
        if (result) p.seen++;
        const there = result?.ok ? result.travel : undefined;
        if (there) {
          p.pose = { ...there, yaw: 0, pitch: 0 };
          [p.to, p.from] = p.to === 'far' ? ['yard', FAR] : ['far', YARD];
        }
        const turn = t / 600 + i;
        const pose = { ...p.pose, yaw: turn % 3, z: p.pose.z + 0.3 * Math.sin(turn) };
        g.client.setPose(pose, t, there !== undefined || step === 0);
        if ((step + i * 40) % 120 === 60) g.client.submit(travel(p.from, p.to));
      });
      await rig.run(17);
    }
    const rate = (1000 * (meter.outBytes - before)) / (rig.net.nowMs - start);
    const sizes = journeys.map((text) => text.length);
    const field = /"travel":\[[^\]]*\]/.exec(journeys[0] ?? '')?.[0].length;
    const ask = JSON.stringify({ t: 'action', seq: 10, action: travel(FAR, 'yard') }).length;
    console.log(
      `A3 AC3.6: host sends ${(rate / 1024).toFixed(2)} kB/s; ${sizes.length} journeys, results ${Math.min(...sizes)} to ${Math.max(...sizes)} bytes (the place ${field}); a guest's question ${ask}`,
    );
    expect(sizes.length).toBeGreaterThanOrEqual(40);
    expect(Math.max(...sizes)).toBeLessThan(200);
    expect(rate).toBeLessThan(20 * 1024);
  });
});
