// Story 3 A1: a lock alone: the key opens it for good and is gone; without it the door says why it is shut.
import { describe, expect, it } from 'vitest';
import { CreatureState } from '../creatures/brain';
import { CampPlanner, campPlanner } from '../creatures/camps';
import { CREATURE_TICK_MS, CreatureSim } from '../creatures/CreatureSim';
import { creatureWorldOf } from '../creatures/creaturePhysics';
import { countItems } from '../items/inventory';
import { Item } from '../items/items';
import { decodeWorld, encodeChunks, encodeMeta } from '../save/saveFormat';
import type { Story } from '../story/story';
import { type TellCode, isTellCode, tellOf } from '../story/tells';
import { KIT_LOCK } from '../story/testStories';
import { sampleMeta } from '../testing/sampleWorld';
import { type Cell, toolCell, toolsRig, toolsWorld } from '../testing/toolsSite';
import { Block } from '../world/blocks';
import { World } from '../world/World';
import { SOLO_PLAYER } from './Session';

const cell = (name: string): Cell => toolCell(name, KIT_LOCK);
const [LOCK, DOOR, SHUT] = [cell('lock'), cell('door'), cell('shut')];
const KEY = { item: Item.TOR_KEY, count: 1 };
const BEATEN = 'camp.warden.beaten';

type Rig = ReturnType<typeof toolsRig>;
const rig = (o: Parameters<typeof toolsRig>[0] = {}): Rig =>
  toolsRig({ story: KIT_LOCK, flags: [BEATEN], ...o });
const use = (r: Rig, [x, y, z]: Cell): string => r.submit({ kind: 'use', x, y, z });
const keys = (r: Rig): number => countItems(r.session.record.slots, Item.TOR_KEY);
const words = (codes: readonly TellCode[], story: Story = KIT_LOCK) =>
  codes.map((c) => tellOf(c).text(story.rules, story.locks));

describe('a lock and its key (A1 AC1.2)', () => {
  it.each([
    ['in the hand', [KEY]],
    ['in the bag', [...Array.from({ length: 20 }, () => null), KEY]],
  ])('the key %s opens the door for good and is gone', (_, items) => {
    const r = rig({ items });
    expect(r.at(DOOR)).toBe(Block.WARDSTONE_BRICKS);
    expect(use(r, LOCK)).toBe('ok');
    expect(r.at(DOOR)).toBe(Block.AIR);
    expect(keys(r)).toBe(0);
    expect(r.session.flags.has('door.open')).toBe(true);
    // An open lock answers no more.
    expect(use(r, LOCK)).toBe('gone');
    expect(r.told).toEqual([]);
    expect(r.world.verifyLight()).toBe(0);
  });

  it('takes one piece of several', () => {
    const r = rig({ items: [{ ...KEY, count: 3 }] });
    expect(use(r, LOCK)).toBe('ok');
    expect(keys(r)).toBe(2);
  });

  it('stays open after saving and loading, and no key comes back', () => {
    const r = rig({ items: [KEY] });
    use(r, LOCK);
    const base = sampleMeta({ mode: 'gathering' });
    const meta = encodeMeta({
      ...base,
      story: { id: KIT_LOCK.id, version: KIT_LOCK.version, base: KIT_LOCK.base },
      generatorVersion: 5,
      options: null,
      flags: [...r.session.flags].sort(),
      player: r.session.record,
    });
    const chunks = encodeChunks(base.id, r.world.edits, undefined, r.world.states);
    const loaded = decodeWorld(
      JSON.parse(JSON.stringify(meta)),
      JSON.parse(JSON.stringify(chunks)) as unknown[],
    );
    if (!loaded.ok) throw new Error(loaded.error);
    const { edits, states } = loaded.value;
    const again = rig({
      world: toolsWorld(new World(KIT_LOCK.seed, r.world.gen, edits, states), KIT_LOCK),
      flags: loaded.value.meta.flags ?? [],
      record: loaded.value.meta.player,
    });
    expect(again.at(DOOR)).toBe(Block.AIR);
    expect(keys(again)).toBe(0);
    expect(use(again, LOCK)).toBe('gone');
  });

  it('without the key nothing changes and the answer comes, at every use', () => {
    const r = rig({ items: [{ item: Block.LOG, count: 2 }] });
    const before = r.session.record;
    expect([use(r, LOCK), use(r, LOCK)]).toEqual(['ok', 'ok']);
    expect(r.session.record).toBe(before);
    expect(r.at(DOOR)).toBe(Block.WARDSTONE_BRICKS);
    expect(r.session.flags.has('door.open')).toBe(false);
    expect(r.told).toEqual(['lock.door.0', 'lock.door.0']);
    expect(words(r.told)[0]).toEqual({
      en: 'The keyhole is empty. The key lies in the chest.',
      de: 'Das Schlüsselloch ist leer. Der Schlüssel liegt in der Truhe.',
    });
  });

  it('with the key but before its time it answers, and keeps the key', () => {
    const [door, shut] = KIT_LOCK.locks ?? [];
    const story = { ...KIT_LOCK, locks: [{ ...door, when: { flag: 'room.seen' } }, shut] };
    const r = rig({ story, items: [KEY] });
    expect(use(r, LOCK)).toBe('ok');
    expect([keys(r), r.told]).toEqual([1, ['lock.door.0']]);
    r.session.changeFlags(['room.seen'], []);
    expect(use(r, LOCK)).toBe('ok');
    expect([keys(r), r.at(DOOR)]).toEqual([0, Block.AIR]);
  });

  it('a door without a key says what is so now', () => {
    const r = rig({ items: [KEY] });
    r.pose.x = SHUT[0] + 0.5;
    const [x, y, z] = SHUT;
    expect([use(r, SHUT), use(r, [x, y + 1, z])]).toEqual(['ok', 'ok']);
    expect(keys(r)).toBe(1);
    r.session.changeFlags(['door.open'], []);
    use(r, SHUT);
    expect(r.told).toEqual(['lock.shut.1', 'lock.shut.1', 'lock.shut.0']);
  });

  it('is refused out of reach, beside a lock and in a story without one', () => {
    const r = rig({ items: [KEY] });
    expect(use(r, [LOCK[0] + 1, LOCK[1], LOCK[2]])).toBe('gone');
    r.pose.z += 6;
    expect(use(r, LOCK)).toBe('reach');
    const plain = toolsRig({ items: [KEY] });
    expect(use(plain, toolCell('lever'))).toBe('gone');
    expect(keys(plain)).toBe(1);
  });
});

describe('the grille (A1 AC1.5)', () => {
  it('while the camp lives, no cell of the yard lets anybody use the lock', () => {
    const r = rig({ flags: [], items: [KEY] });
    expect(r.at(LOCK)).toBe(Block.WARDSTONE_BRICKS);
    const answers = new Set<string>();
    const [x0, y0, z0] = cell('inner');
    for (let z = z0; z < z0 + 8; z++) {
      for (let x = x0; x < x0 + 9; x++) {
        for (const y of [y0, y0 + 0.9, y0 + 1]) {
          Object.assign(r.pose, { x: x + 0.5, y, z: z + 0.5 });
          answers.add(use(r, LOCK));
        }
      }
    }
    expect([...answers].sort()).toEqual(['gone', 'reach']);
    expect([keys(r), r.told, r.session.flags.has('door.open')]).toEqual([1, [], false]);
    r.session.changeFlags([BEATEN], []);
    expect(r.at(LOCK)).toBe(Block.KEYHOLE);
    Object.assign(r.pose, { x: LOCK[0] + 0.5, y: y0, z: z0 + 1.5 });
    expect(use(r, LOCK)).toBe('ok');
    expect(keys(r)).toBe(0);
  });
});

describe('the grille and the camp itself (A1 AC1.5)', () => {
  it('two creatures: with one dead it still covers the lock, with both it is gone', () => {
    const story: Story = { ...KIT_LOCK, camps: KIT_LOCK.camps?.map((c) => ({ ...c, count: 2 })) };
    const world = toolsWorld(undefined, KIT_LOCK);
    const natural = campPlanner(story.seed, world.gen);
    const sim = new CreatureSim(new CampPlanner(natural.terrain, natural.spawn, undefined, false));
    const r = rig({
      story,
      world,
      sim,
      flags: [],
      items: [KEY, { item: Item.STONE_SWORD, count: 1 }],
    });
    r.submit({ kind: 'selectSlot', slot: 1 });
    sim.setStoryCamps(r.session.storyCamps() ?? []);
    const view = creatureWorldOf(world);
    const players = [{ ...r.pose, id: SOLO_PLAYER, target: true }];
    const tick = (): void => {
      r.clock.ms += CREATURE_TICK_MS;
      Object.assign(players[0], r.pose);
      sim.tick(players, view);
    };
    const living = () =>
      sim.creatures.slice(0, sim.count).filter((c) => c.state !== CreatureState.DYING);
    for (let i = 0; i < 40; i++) tick();
    const tried: string[] = [];
    for (let left = living().length; left > 0; left = living().length) {
      expect(r.at(LOCK)).toBe(Block.WARDSTONE_BRICKS);
      Object.assign(r.pose, { x: LOCK[0] + 0.5, z: LOCK[2] + 1.5 });
      tried.push(use(r, LOCK));
      const [{ id }] = living();
      for (let i = 0; i < 400 && living().some((c) => c.id === id); i++) {
        const c = sim.get(id);
        if (c) Object.assign(r.pose, { x: c.x, z: c.z });
        r.submit({ kind: 'hit', creature: id });
        tick();
      }
    }
    expect([tried, keys(r), r.told]).toEqual([['gone', 'gone'], 1, []]);
    expect(r.session.flags.has(BEATEN)).toBe(true);
    Object.assign(r.pose, { x: LOCK[0] + 0.5, z: LOCK[2] + 1.5 });
    expect([use(r, LOCK), keys(r), r.at(DOOR)]).toEqual(['ok', 0, Block.AIR]);
  });
});

describe('a key among other keepsakes (A1 AC1.3)', () => {
  const two = [
    { item: Item.TOR_KEY, chest: 'store' },
    { item: Item.STONE_SWORD, chest: 'store' },
  ];
  it('the lock takes its key and nothing else', () => {
    const story: Story = { ...KIT_LOCK, keepsakes: two };
    const r = rig({ story, items: [KEY, { item: Item.STONE_SWORD, count: 1 }] });
    expect(use(r, LOCK)).toBe('ok');
    expect([keys(r), countItems(r.session.record.slots, Item.STONE_SWORD)]).toEqual([0, 1]);
    expect(r.submit({ kind: 'discard', slot: 1 })).toBe('keepsake');
  });

  it('without a `use` of the lock the key can not be thrown away', () => {
    const r = rig({ items: [KEY] });
    expect(r.submit({ kind: 'discard', slot: 0 })).toBe('keepsake');
    expect(keys(r)).toBe(1);
  });
});

describe('the codes of the answers (A1)', () => {
  it('belong to the known ones; one that names no answer of the story says nothing', () => {
    expect(isTellCode('lock.door.0')).toBe(true);
    expect(isTellCode('lock.door')).toBe(false);
    expect(tellOf('lock.door.0').place).toBe('notice');
    expect(words(['lock.door.7', 'lock.other.0'])).toEqual([undefined, undefined]);
    expect(tellOf('lock.door.0').text(undefined)).toBeUndefined();
  });
});
