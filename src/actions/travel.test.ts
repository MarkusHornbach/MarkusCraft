// Story 3 A3: a journey between fire bowls, alone: every refusal (AC3.2) and what it changes and leaves (AC3.3).
import { describe, expect, it } from 'vitest';
import { CampPlanner, campPlanner } from '../creatures/camps';
import { CreatureSim } from '../creatures/CreatureSim';
import { creatureWorldOf } from '../creatures/creaturePhysics';
import { SpeciesId } from '../creatures/species';
import { HEALTH_MAX, REST_SAFE_MS } from '../game/config';
import { FRESH_VITALS } from '../health/vitals';
import { Item } from '../items/items';
import { roadCell, roadRig, roadWorld } from '../testing/roadSite';
import { BLOCK_SOLID, Block } from '../world/blocks';
import { type Action, decodeAction } from './actions';
import { createPlayerRecord } from './playerRecord';

type Options = NonNullable<Parameters<typeof roadRig>[0]>;
const OPEN = ['larder.full', 'road.far', 'road.yard'];
const [x, y, z] = roadCell('yard.fire');
const go = (to: string): Action => ({ kind: 'travel', x, y, z, to });

/** Somebody beside the yard's bowl, with the road open. */
function atBowl(o: Options = {}) {
  const rig = roadRig({ flags: OPEN, ...o });
  rig.goTo('yard.fire', 1);
  return rig;
}

/** A sim whose one enemy, far from the bowls, is after the player or not. */
function hunted(after: boolean): CreatureSim {
  const world = roadWorld();
  const natural = campPlanner(world.seed, world.gen);
  const sim = new CreatureSim(new CampPlanner(natural.terrain, natural.spawn, undefined, false));
  sim.spawnCamp(SpeciesId.SNARLSTUMP, x + 20, z, 1);
  sim.tick([{ id: 0, x: x + 1.5, y, z: z + 0.5 }], creatureWorldOf(world));
  expect(sim.count).toBe(1);
  if (after) sim.creatures[0].targetId = 0;
  return sim;
}

/** The far bowl with every cell beside it filled up. */
function fullBowl() {
  const world = roadWorld();
  const [fx, fy, fz] = roadCell('far.fire');
  for (let dx = -1; dx <= 1; dx++)
    for (let dz = -1; dz <= 1; dz++)
      if (dx !== 0 || dz !== 0) world.setBlock(fx + dx, fy, fz + dz, Block.STONE);
  return world;
}

describe('refused journeys (AC3.2)', () => {
  const cold = (at: string) => {
    const world = roadWorld();
    world.setBlock(...roadCell(at), Block.AIR);
    return world;
  };
  it.each<[string, () => ReturnType<typeof roadRig>, Action, string]>([
    [
      'from too far away',
      () => {
        const rig = atBowl();
        rig.goTo('yard.fire', -9);
        return rig;
      },
      go('far'),
      'reach',
    ],
    ['while the road is not open', () => atBowl({ flags: ['road.far'] }), go('far'), 'noRoad'],
    ['once it ended', () => atBowl({ flags: [...OPEN, 'road-end.pulled'] }), go('far'), 'noRoad'],
    ['from a place without a bowl', () => atBowl(), { ...go('far'), x: x + 1 } as Action, 'noRoad'],
    ['from a cold bowl', () => atBowl({ world: cold('yard.fire') }), go('far'), 'noRoad'],
    ['to a bowl nobody used', () => atBowl(), go('hall'), 'noStop'],
    ['to a bowl that is none', () => atBowl(), go('nowhere'), 'noStop'],
    ['to a cold bowl', () => atBowl({ world: cold('far.fire') }), go('far'), 'noStop'],
    ['to the same bowl', () => atBowl(), go('yard'), 'noStop'],
    [
      'hurt just now',
      () => {
        const rig = atBowl({ vitals: { ...FRESH_VITALS, lastDamageMs: 0 } });
        rig.now.ms = REST_SAFE_MS - 1;
        return rig;
      },
      go('far'),
      'danger',
    ],
    ['while an enemy hunts', () => atBowl({ creatures: hunted(true) }), go('far'), 'danger'],
    ['to a bowl without room', () => atBowl({ world: fullBowl() }), go('far'), 'noRoom'],
  ])('%s', (_, make, action, reason) => {
    const rig = make();
    const { record } = rig.session;
    const place = { ...rig.pose };
    const flags = [...rig.session.flags];
    expect(rig.submit(action)).toEqual({ ok: false, reason });
    expect(rig.session.record).toBe(record);
    expect(rig.pose).toEqual(place);
    expect([...rig.session.flags]).toEqual(flags);
    expect([rig.told, rig.times]).toEqual([[], []]);
  });

  it("from one's own campfire, though the road is open", () => {
    const rig = atBowl({ items: [{ item: Block.CAMPFIRE, count: 1 }] });
    const own = { x: x + 1, y, z: z + 1 };
    rig.goTo('yard.fire', 2);
    expect(rig.submit({ kind: 'place', ...own, slot: 0 }).ok).toBe(true);
    expect(rig.submit({ kind: 'travel', ...own, to: 'far' })).toEqual({
      ok: false,
      reason: 'noRoad',
    });
  });

  it('is decoded strictly, and so is a rest that only binds', () => {
    expect(decodeAction(go('far'))).toEqual({ ok: true, action: go('far') });
    for (const to of [undefined, 3, '', 'The Far', 'x'.repeat(41)])
      expect(decodeAction({ ...go('far'), to }).ok).toBe(false);
    const rest = { kind: 'rest', x, y, z };
    expect(decodeAction({ ...rest, bind: true })).toEqual({
      ok: true,
      action: { ...rest, bind: true },
    });
    expect(decodeAction(rest)).toEqual({ ok: true, action: rest });
    for (const bind of [false, 1, null]) expect(decodeAction({ ...rest, bind }).ok).toBe(false);
  });
});

describe('a journey (AC3.3)', () => {
  it('ends on free ground beside the other bowl, which is where the player wakes from now on', () => {
    const sim = hunted(false);
    const camps = JSON.stringify(sim.camps());
    const record = {
      ...createPlayerRecord('gathering'),
      health: HEALTH_MAX - 7,
      slots: createPlayerRecord('gathering').slots.map((_, i) =>
        i === 3 ? { item: Item.COOKED_MEAT, count: 5 } : null,
      ),
    };
    const rig = atBowl({ record, creatures: sim, time: 0.7 });
    const { record: before, vitals, progress } = rig.session;
    const result = rig.submit(go('far'));
    if (!result.ok || !result.travel) throw new Error('refused');
    const [fx, fy, fz] = roadCell('far.fire');
    // Its chunk is not loaded.
    expect(rig.world.hasChunk(Math.floor(fx / 16), Math.floor(fz / 16))).toBe(false);
    expect(result.travel).toEqual({ x: fx + 0.5, y: fy, z: fz - 0.5 });
    const there = roadWorld(rig.world, undefined, 'far.fire');
    const [sx, sy, sz] = [fx, fy, fz - 1];
    const solid = [-1, 0, 1].map((dy) => BLOCK_SOLID[there.getBlock(sx, sy + dy, sz)]);
    expect(solid).toEqual([1, 0, 0]);
    expect(rig.session.record).toEqual({ ...before, respawn: [fx, fy, fz] });
    expect(rig.session.vitals).toEqual(vitals);
    expect(rig.session.progress).toBe(progress);
    expect(rig.times).toEqual([]);
    expect(JSON.stringify(sim.camps())).toBe(camps);
    expect(result.blocks).toEqual([]);
  });

  it('there and back, and both bowls count as used', () => {
    const rig = atBowl({ flags: ['larder.full', 'road.far'] });
    const there = rig.submit(go('far'));
    if (!there.ok || !there.travel) throw new Error('refused');
    expect(rig.has('road.yard')).toBe(true);
    Object.assign(rig.pose, there.travel);
    const [fx, fy, fz] = roadCell('far.fire');
    // The screen has loaded the land round it by now.
    rig.world.generate(Math.floor(fx / 16), Math.floor(fz / 16));
    const back = rig.submit({ kind: 'travel', x: fx, y: fy, z: fz, to: 'yard' });
    expect(back.ok && back.travel).toEqual({ x: x + 0.5, y, z: z - 0.5 });
    expect(rig.session.record.respawn).toEqual([x, y, z]);
  });

  it('a rest that only binds neither sleeps by night nor burns the fuel in the hand', () => {
    const fuel = { item: Item.HEARTWOOD, count: 1 };
    const rig = atBowl({ items: [fuel], time: 0.7 });
    rig.session.replaceRecord({ ...rig.session.record, health: 5 });
    const result = rig.submit({ kind: 'rest', x, y, z, bind: true });
    expect(result.ok && [result.rest, result.fire]).toEqual([undefined, undefined]);
    expect(rig.times).toEqual([]);
    expect(rig.session.record).toMatchObject({ health: 5, respawn: [x, y, z] });
    expect(rig.session.record.slots[0]).toEqual(fuel);
  });
});
