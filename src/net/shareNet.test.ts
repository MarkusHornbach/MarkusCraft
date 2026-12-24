// Story 3 H1: heartwood for everyone who fought (`StoryRules.shareDrops`), on closed and open ground.
import { describe, expect, it } from 'vitest';
import { LocalSession, SOLO_PLAYER } from '../actions/Session';
import { type ItemStack, type PlayerRecord, createPlayerRecord } from '../actions/playerRecord';
import { sessionStoryOf } from '../actions/storyRunner';
import { type Creature, CreatureState } from '../creatures/brain';
import { CampPlanner } from '../creatures/camps';
import { CreatureSim } from '../creatures/CreatureSim';
import { creatureWorldOf } from '../creatures/creaturePhysics';
import { SpeciesId } from '../creatures/species';
import { countItems } from '../items/inventory';
import { Item } from '../items/items';
import { layoutOf } from '../story/baseLayout';
import { STORY_3_TRIAL } from '../story/story3/trial';
import type { Story } from '../story/story';
import { KIT_BODY, KIT_PLATES } from '../story/testStories';
import { Rig, type RigGuest } from '../testing/netRig';
import { findSpawn } from '../world/generation/spawn';
import { getTerrain } from '../world/generation/terrain';

const GEN = (story: Story) => ({ version: 5 as const, story: story.id, base: story.base });

function simOf(story: Story): CreatureSim {
  const terrain = getTerrain(story.seed, GEN(story));
  return new CreatureSim(new CampPlanner(terrain, findSpawn(terrain), undefined, false));
}

const armed = (record: PlayerRecord): PlayerRecord => {
  const slots: (ItemStack | null)[] = [...record.slots];
  slots[0] = { item: Item.STONE_SWORD, count: 1 };
  return { ...record, slots, selectedSlot: 0 };
};
const heartwood = (record: PlayerRecord): number => countItems(record.slots, Item.HEARTWOOD);
const living = (sim: CreatureSim): Creature[] =>
  sim.creatures.slice(0, sim.count).filter((c) => c.state !== CreatureState.DYING);

/**
 * A room with armed guests at a marker, once its creatures stand there; then the sim stops, so
 * that nobody but the players strikes (its time still runs for the room).
 */
async function fight(story: Story, at: string, guests: number, spawn?: (sim: CreatureSim) => void) {
  const m = layoutOf(story).markers.get(at)?.from ?? expect.fail(at);
  const sim = simOf(story);
  const rig = new Rig({
    story,
    mode: 'gathering',
    timeouts: false,
    creatures: sim,
    hostCenter: [Math.floor(m[0] / 16), Math.floor(m[2] / 16)],
    hostRecord: armed(createPlayerRecord('gathering')),
  });
  const pose = { x: m[0] + 0.5, y: m[1], z: m[2] + 0.5, yaw: 0, pitch: 0 };
  rig.hostPose = pose;
  await rig.open();
  const gs: RigGuest[] = [];
  for (let i = 0; i < guests; i++) {
    const g = rig.guest();
    expect(await rig.join(g)).toBeNull();
    g.client.setPose(pose, rig.net.nowMs, true);
    const door = rig.host.guestRecordDoor(g.client.selfId ?? 0) ?? expect.fail('no guest');
    door.replaceRecord(armed(createPlayerRecord('gathering')));
    gs.push(g);
  }
  spawn?.(sim);
  await rig.run(300);
  const tick = sim.tick.bind(sim);
  sim.tick = () => undefined;
  const gather = (): void => {
    for (const c of living(sim)) Object.assign(c, { x: pose.x + 1, z: pose.z, y: pose.y });
  };
  gather();
  await rig.run(1000);
  /** One hit of a guest (or the host) after its cooldown. */
  const hit = async (who: RigGuest | 'host', id: number): Promise<void> => {
    await rig.run(1200);
    if (who === 'host') {
      rig.host.local.submit({ kind: 'hit', creature: id });
      expect(rig.hostAnswers.at(-1)?.result.ok).toBe(true);
      return;
    }
    who.client.submit({ kind: 'hit', creature: id });
    await rig.run(100);
    expect(who.answers.at(-1)?.result).toMatchObject({ ok: true });
  };
  const kill = async (who: RigGuest | 'host', id: number): Promise<void> => {
    while (living(sim).some((c) => c.id === id)) await hit(who, id);
  };
  return { rig, sim, gs, hit, kill, tick, gather };
}

describe('shared drops in a room (Story 3 H1 AC1.6)', () => {
  it('H1 AC1.6 on a closed ground every striker of the camp gets the full heartwood, a bystander none', async () => {
    const { rig, sim, gs, hit, kill } = await fight(STORY_3_TRIAL, 'yard.camp', 3);
    const [a, b, idle] = gs;
    const stumps = living(sim).filter((c) => c.species.hostile);
    expect(stumps).toHaveLength(2);
    // The host only wounds the first, which another player kills; it lies dead at the end.
    await hit('host', stumps[0].id);
    await kill(a, stumps[0].id);
    expect(heartwood(a.client.record)).toBe(0);
    expect(rig.host.damage(1, { cause: 'creature', amount: 99 })).toBe(true);
    await kill(b, stumps[1].id);
    await rig.run(200);
    expect(heartwood(a.client.record)).toBe(2);
    expect(heartwood(b.client.record)).toBe(2);
    expect(heartwood(rig.host.hostRecord)).toBe(2);
    expect(rig.hostRecord).toEqual(rig.host.hostRecord);
    expect(heartwood(idle.client.record)).toBe(0);
    // Who did not land the last blow is told; the killer has its own notice.
    // Story 3 H6: with the heartwood every striker hears what it is, at the same moment.
    expect(a.tells.filter((codes) => codes[0] !== 'fire.first-piece')).toEqual([['drops.shared']]);
    expect(a.tells).toContainEqual(['fire.first-piece']);
    expect(b.tells).toContainEqual(['fire.first-piece']);
    expect(rig.hostTells.filter((codes) => codes[0].startsWith('drops.'))).toEqual([
      ['drops.shared'],
    ]);
    expect(b.tells.flat()).not.toContain('drops.lost');
    expect(idle.tells).toEqual([]);
  });

  it('H1 a striker with a full bag is told that the drops did not fit', async () => {
    const at = layoutOf(KIT_BODY).markers.get('hearth.stand')?.from ?? expect.fail();
    const { rig, sim, gs, hit, kill } = await fight(KIT_BODY, 'hearth.stand', 1, (s) => {
      s.spawnCamp(SpeciesId.SNARLSTUMP, at[0] + 1, at[2], 1, 1);
    });
    const [a] = gs;
    const door = rig.host.guestRecordDoor(a.client.selfId ?? 0) ?? expect.fail();
    const record = armed(createPlayerRecord('gathering'));
    const slots = record.slots.map((s) => s ?? { item: Item.COAL, count: 99 });
    door.replaceRecord({ ...record, slots });
    const [c] = living(sim);
    await hit(a, c.id);
    await kill('host', c.id);
    await rig.run(200);
    expect(heartwood(a.client.record)).toBe(0);
    expect(a.tells).toEqual([['drops.lost']]);
  });

  it('H1 AC1.6 a blow at a camp that was whole again since counts for nothing', async () => {
    const { rig, sim, gs, hit, kill, tick, gather } = await fight(STORY_3_TRIAL, 'yard.camp', 2);
    const [a, b] = gs;
    const [first, second] = living(sim).filter((c) => c.species.hostile);
    await hit(a, first.id);
    expect(sim.strikersOf(second.id)).toEqual([a.client.selfId]);
    // Nobody inside for a moment: both are whole.
    const yard = layoutOf(STORY_3_TRIAL).areas.find((r) => r.id === 'count-yard')?.boxes[0];
    const out = { ...rig.hostPose, x: (yard?.from[0] ?? 0) - 2 };
    tick([{ ...out, id: 1, target: true }], creatureWorldOf(rig.world));
    expect(first.health).toBe(first.fight.health);
    expect(second.health).toBe(second.fight.health);
    gather();
    await kill(b, first.id);
    await kill(b, second.id);
    await rig.run(200);
    expect(heartwood(b.client.record)).toBe(2);
    expect(heartwood(a.client.record)).toBe(0);
  });

  it('H1 AC1.6 in the open every striker of that creature gets it, whoever left or did not hit does not', async () => {
    const at = layoutOf(KIT_BODY).markers.get('hearth.stand')?.from ?? expect.fail();
    const { rig, sim, gs, hit, kill } = await fight(KIT_BODY, 'hearth.stand', 3, (s) => {
      s.spawnCamp(SpeciesId.SNARLSTUMP, at[0] + 1, at[2], 2, 1);
    });
    const [a, b, gone] = gs;
    const [one, two] = living(sim);
    await hit(a, two.id);
    await hit(gone, one.id);
    gone.client.leave();
    await rig.run(100);
    await hit(b, one.id);
    await kill('host', one.id);
    await rig.run(200);
    expect(heartwood(rig.host.hostRecord)).toBe(1);
    expect(heartwood(b.client.record)).toBe(1);
    // Hit another creature only.
    expect(heartwood(a.client.record)).toBe(0);
    for (const e of rig.host.guestEntries()) {
      if (e.key === gone.key) expect(heartwood(e.record)).toBe(0);
    }
  });

  it('H1 AC1.6 without the rule, and for animals, only the last hit counts', async () => {
    for (const [story, marker, species, item] of [
      [KIT_PLATES, 'yard.on-a', SpeciesId.SNARLSTUMP, Item.HEARTWOOD],
      [KIT_BODY, 'hearth.stand', SpeciesId.BRAMBLEBUCK, Item.RAW_MEAT],
    ] as const) {
      const at = layoutOf(story).markers.get(marker)?.from ?? expect.fail();
      const { rig, sim, gs, hit, kill } = await fight(story, marker, 1, (s) => {
        s.spawnCamp(species, at[0] + 1, at[2], 1, 1);
      });
      const [c] = living(sim);
      await hit(gs[0], c.id);
      Object.assign(c, { x: rig.hostPose.x + 1, z: rig.hostPose.z });
      await kill('host', c.id);
      await rig.run(200);
      expect(countItems(rig.host.hostRecord.slots, item)).toBeGreaterThan(0);
      expect(countItems(gs[0].client.record.slots, item)).toBe(0);
    }
  });

  it('H1 what the player hit alone counts for the host once the room opens, and back', () => {
    const sim = simOf(KIT_BODY);
    const view = creatureWorldOf(new Rig({ story: KIT_BODY, mode: 'gathering' }).world);
    const at = layoutOf(KIT_BODY).markers.get('hearth.stand')?.from ?? expect.fail();
    const pose = { x: at[0] + 0.5, y: at[1], z: at[2] + 0.5, yaw: 0, pitch: 0 };
    sim.spawnCamp(SpeciesId.SNARLSTUMP, at[0] + 1, at[2], 1, 1);
    sim.tick([{ ...pose, id: SOLO_PLAYER, target: true }], view);
    const [c] = living(sim);
    Object.assign(c, { x: pose.x + 1, z: pose.z, y: pose.y });
    const session = new LocalSession(
      {
        world: view as never,
        mode: 'gathering',
        pose: () => pose,
        nowMs: () => 0,
        creatures: () => sim,
      },
      armed(createPlayerRecord('gathering')),
      { onBlocks: () => undefined, onPlayer: () => undefined, onResult: () => undefined },
      undefined,
      undefined,
      sessionStoryOf(KIT_BODY),
    );
    session.submit({ kind: 'hit', creature: c.id });
    expect(sim.strikersOf(c.id)).toEqual([SOLO_PLAYER]);
    const rig = new Rig({ story: KIT_BODY, mode: 'gathering', creatures: sim });
    expect(sim.strikersOf(c.id)).toEqual([1]);
    rig.host.close();
    expect(sim.strikersOf(c.id)).toEqual([SOLO_PLAYER]);
  });
});
