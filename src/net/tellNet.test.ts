// Story 3 H1: what a session tells one player in words: each code once, to the player concerned.
import { describe, expect, it } from 'vitest';
import type { Action } from '../actions/actions';
import type { ItemStack } from '../actions/playerRecord';
import { CreatureState } from '../creatures/brain';
import { CampPlanner } from '../creatures/camps';
import { CreatureSim } from '../creatures/CreatureSim';
import { STORY3_FIRE_HEAL_MS } from '../game/config';
import { Item } from '../items/items';
import { layoutOf } from '../story/baseLayout';
import { FIRE_HINT_FLAG } from '../story/flags';
import { KIT_BODY, KIT_HOME } from '../story/testStories';
import { TELLS, tellOf } from '../story/tells';
import { findSpawn } from '../world/generation/spawn';
import { getTerrain } from '../world/generation/terrain';
import { Rig, type RigGuest } from '../testing/netRig';
import { TrafficMeter, countedNetwork } from './traffic';
import { STORY3_RULES } from '../story/story3/rules';
import type { Story } from '../story/story';

const at = (name: string): readonly [number, number, number] => {
  const m = layoutOf(KIT_BODY).markers.get(`hearth.${name}`);
  if (!m) throw new Error(name);
  return m.from;
};
const cell = (name: string) => ({ x: at(name)[0], y: at(name)[1], z: at(name)[2] });

/** The hearth with the host and two guests, everyone at its stand. */
async function hearth(creatures?: CreatureSim, story: Story = KIT_BODY) {
  const rig = new Rig({ story, mode: 'gathering', timeouts: false, creatures });
  const stand = at('stand');
  const pose = { x: stand[0] + 0.5, y: stand[1], z: stand[2] + 0.5, yaw: 0, pitch: 0 };
  rig.hostPose = pose;
  await rig.open();
  const gs: RigGuest[] = [];
  for (let i = 0; i < 2; i++) {
    const g = rig.guest();
    expect(await rig.join(g)).toBeNull();
    g.client.setPose(pose, rig.net.nowMs, true);
    gs.push(g);
  }
  await rig.run(100);
  return { rig, g: gs[0], other: gs[1] };
}

/** Test tool: a guest's items (from slot 0) and health. */
function give(rig: Rig, g: RigGuest, stacks: ItemStack[], health = 20): void {
  const door = rig.host.guestRecordDoor(g.client.selfId ?? 0);
  if (!door) throw new Error('no guest');
  const slots = door.record.slots.map((_, i) => stacks[i] ?? null);
  door.replaceRecord({ ...door.record, slots, health });
}

async function act(rig: Rig, g: RigGuest, action: Action): Promise<void> {
  g.client.submit(action);
  await rig.run(100);
}

describe('words for one player (Story 3 H1 AC1.3)', () => {
  it('H1 AC1.3 a fed fire tells the guest who used it, each code once; nobody else hears it', async () => {
    const { rig, g, other } = await hearth();
    const use: Action = { kind: 'rest', ...cell('fire') };
    give(rig, g, [{ item: Item.HEARTWOOD, count: 5 }], 3);
    await act(rig, g, use);
    await act(rig, g, use);
    expect(g.tells).toEqual([['fire.fed', 'fire.hint'], ['fire.burning']]);
    await rig.run(STORY3_FIRE_HEAL_MS);
    await act(rig, g, use);
    expect(g.tells.slice(2)).toEqual([['fire.full']]);
    // The hint's flag is the world's: the next player at the fire does not hear it again.
    expect(other.client.flags.has(FIRE_HINT_FLAG)).toBe(true);
    give(rig, other, [{ item: Item.HEARTWOOD, count: 1 }], 3);
    await act(rig, other, use);
    expect(other.tells).toEqual([['fire.fed']]);
    expect(rig.hostTells).toEqual([]);
    expect(g.flagReports.flatMap((r) => r.said)).toEqual([]);
  });

  it('H1 AC1.3 a fire refused with an enemy after the guest says so to it alone', async () => {
    const terrain = getTerrain(KIT_BODY.seed, {
      version: 5,
      story: KIT_BODY.id,
      base: KIT_BODY.base,
    });
    const sim = new CreatureSim(new CampPlanner(terrain, findSpawn(terrain), undefined, false));
    const { rig, g, other } = await hearth(sim);
    give(rig, g, [{ item: Item.HEARTWOOD, count: 1 }], 3);
    // Test tool: a creature of the pool that is after the first guest while the host decides.
    const hunter = sim.creatures[0];
    sim.tick = () => {};
    Object.assign(sim, { count: 1 });
    Object.assign(hunter, { targetId: g.client.selfId, state: CreatureState.IDLE });
    g.client.submit({ kind: 'rest', ...cell('fire') });
    rig.net.advance(20);
    Object.assign(sim, { count: 0 });
    await rig.run(100);
    expect(g.tells).toEqual([['fire.danger', 'fire.hint']]);
    expect(other.tells).toEqual([]);
  });

  it('H1 AC1.3 food left in the chest and what a death cost reach the guest alone', async () => {
    const { rig, g, other } = await hearth();
    const food = cell('food');
    await act(rig, g, { kind: 'openChest', ...food });
    await act(rig, g, { kind: 'takeAll', ...food });
    expect(g.tells).toEqual([['food.left']]);
    expect(g.client.record.slots.some((s) => s?.item === Item.COOKED_MEAT)).toBe(true);
    // Its own fall kills it: the result tells the death, then the words of its waking.
    const [x, y, z] = at('stand');
    g.client.setPose({ x, y: y + 60, z, yaw: 0, pitch: 0 }, rig.net.nowMs, true);
    await rig.run(100);
    g.client.setPose({ x, y, z, yaw: 0, pitch: 0 }, rig.net.nowMs, true);
    await rig.run(100);
    await act(rig, g, { kind: 'hurt', cause: 'fall', blocks: 60 });
    expect(g.tells.slice(1)).toEqual([['food-lost-first', 'lesson.fall']]);
    // Bound to the fire, killed by the room (a creature's hit), without food.
    await act(rig, g, { kind: 'rest', ...cell('fire') });
    await rig.run(20_000);
    expect(rig.host.damage(g.client.selfId ?? 0, { cause: 'creature', amount: 99 })).toBe(true);
    await rig.run(100);
    expect(g.deaths).toEqual(['creature']);
    expect(g.tells.slice(2)).toEqual([['woke.plain', 'woke.fire']]);
    expect(other.tells).toEqual([]);
    expect(rig.hostTells).toEqual([]);
  });

  it('H6 the first heartwood is told to everyone who has it then, once in the world', async () => {
    const story: Story = {
      ...KIT_BODY,
      rules: {
        ...KIT_BODY.rules,
        fire: STORY3_RULES.fire && { ...STORY3_RULES.fire, near: undefined },
      },
    };
    const { rig, g, other } = await hearth(undefined, story);
    // As after a shared kill: both have it when the story looks.
    give(rig, g, [{ item: Item.HEARTWOOD, count: 1 }]);
    give(rig, other, [{ item: Item.HEARTWOOD, count: 1 }]);
    await act(rig, g, { kind: 'selectSlot', slot: 0 });
    await act(rig, other, { kind: 'selectSlot', slot: 0 });
    expect(g.tells).toEqual([['fire.first-piece']]);
    expect(other.tells).toEqual([['fire.first-piece']]);
    expect(rig.hostTells).toEqual([]);
  });

  it('H6 AC6.4 each player hears its own lesson; the count is the world’s', async () => {
    const { rig, g, other } = await hearth();
    // Food is lost once in the world with the first words, after that with the usual ones.
    const drown = async (who: RigGuest): Promise<void> => {
      give(rig, who, [{ item: Item.COOKED_MEAT, count: 1 }]);
      expect(rig.host.damage(who.client.selfId ?? 0, { cause: 'drown', amount: 99 })).toBe(true);
      await rig.run(20_000);
    };
    await drown(g);
    expect(g.tells).toEqual([['food-lost-first', 'lesson.water']]);
    expect(other.tells).toEqual([]);
    await drown(other);
    expect(other.tells).toEqual([['woke.food', 'lesson.water']]);
    await drown(g);
    expect(g.tells.slice(1)).toEqual([['woke.food']]);
    expect(rig.hostTells).toEqual([]);
    expect([...rig.host.flags]).toEqual(
      expect.arrayContaining(['food.lost-said', 'lesson.water.1', 'lesson.water.2']),
    );
  });

  it("H1 AC1.3 the host's own player hears the same on its own screen only", async () => {
    const { rig, g, other } = await hearth();
    const { local } = rig.host;
    local.replaceRecord({
      ...local.record,
      health: 5,
      slots: local.record.slots.map((_, i) =>
        i === 0 ? { item: Item.HEARTWOOD, count: 1 } : null,
      ),
    });
    local.submit({ kind: 'rest', ...cell('fire') });
    rig.host.damage(1, { cause: 'creature', amount: 99 });
    await rig.run(100);
    expect(rig.hostTells).toEqual([
      ['fire.fed', 'fire.hint'],
      ['woke.plain', 'woke.fire'],
    ]);
    expect(g.tells).toEqual([]);
    expect(other.tells).toEqual([]);
  });

  it('H1 AC1.3 a code this build does not know is ignored, the others are shown', async () => {
    const { rig, g } = await hearth();
    const host = rig.host as unknown as {
      members: Map<number, unknown>;
      send(member: unknown, message: unknown): void;
    };
    const member = host.members.get(g.client.selfId ?? 0);
    host.send(member, { t: 'tell', codes: ['of-a.newer-build'] });
    host.send(member, { t: 'tell', codes: ['of-a.newer-build', 'fire.fed', 'constructor'] });
    await rig.run(100);
    expect(g.tells).toEqual([['fire.fed']]);
  });

  it('H1 every code has its words in both languages for Story 3', () => {
    // The full story's: with a home (the trial has none).
    const rules = { ...STORY3_RULES, sleep: KIT_HOME.rules?.sleep };
    for (const code of Object.keys(TELLS) as (keyof typeof TELLS)[]) {
      const text = tellOf(code).text(rules);
      expect(text?.en, code).toBeTruthy();
      expect(text?.de, code).toBeTruthy();
    }
  });
});

describe('the traffic of the new words (Story 3 H1 AC1.8)', () => {
  it('H1 AC1.8 four players at the hearth send at most 20 kB/s; bytes per new message', async () => {
    const rig = new Rig({ story: KIT_BODY, mode: 'gathering', timeouts: false });
    const meter = new TrafficMeter(() => rig.net.nowMs);
    const counted = countedNetwork(
      { signaling: () => rig.net.signaling(), directory: rig.net.directory() },
      meter,
    );
    const tells: number[] = [];
    const signaling = counted.signaling();
    signaling.onConnection = (conn) => {
      const send = conn.send.bind(conn);
      conn.send = (text: string) => {
        if (text.startsWith('{"t":"tell"')) tells.push(text.length);
        send(text);
      };
      rig.host.accept(conn);
    };
    await rig.settle(signaling.open('mc-test123-r-ABCDEF'));
    const gs: RigGuest[] = [];
    for (let i = 0; i < 3; i++) {
      const g = rig.guest();
      expect(await rig.join(g, 5000)).toBeNull();
      give(rig, g, [{ item: Item.HEARTWOOD, count: 5 }], 3);
      gs.push(g);
    }
    const before = meter.outBytes;
    const start = rig.net.nowMs;
    const [x, y, z] = at('stand');
    // Everyone walks around the fire; each guest uses it every two seconds.
    for (let step = 0; step < 1800; step++) {
      const t = rig.net.nowMs;
      const turn = (t / 4000) * Math.PI * 2;
      gs.forEach((g, i) => {
        const a = turn + i;
        const pose = { x: x + Math.sin(a) * 0.4, y, z: z + Math.cos(a) * 0.4, yaw: a, pitch: 0 };
        g.client.setPose(pose, t, step === 0);
        if ((step + i * 40) % 120 === 60) g.client.submit({ kind: 'rest', ...cell('fire') });
      });
      await rig.run(17);
    }
    const seconds = (rig.net.nowMs - start) / 1000;
    const rate = (meter.outBytes - before) / seconds;
    const longest = JSON.stringify({ t: 'tell', codes: Object.keys(TELLS).slice(0, 4) }).length;
    console.log(
      `H1 AC1.8: host sends ${(rate / 1024).toFixed(2)} kB/s; tell ${Math.min(...tells)} to ${Math.max(...tells)} bytes (${tells.length} sent, longest possible about ${longest}); newest ${',"newest":1'.length}`,
    );
    expect(tells.length).toBeGreaterThan(30);
    expect(Math.max(...tells)).toBeLessThan(100);
    expect(rate).toBeLessThan(20 * 1024);
  });
});
