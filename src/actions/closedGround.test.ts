// Trial 1b: the closed ground of the Count Yard in the local session: its stumps stay in, heal
// and stand again with nobody inside, and are gone for good once both are dead at once.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  CREATURE_DEATH_MS,
  MELEE_TOOL,
  SNARL_HEALTH_1,
  STORY3_STUCK_MS,
  STORY3_TOOL_DAMAGE,
} from '../game/config';
import { CreatureState, type PlayerPoint, planar } from '../creatures/brain';
import { CampPlanner, campPlanner } from '../creatures/camps';
import { CREATURE_TICK_MS, CreatureSim } from '../creatures/CreatureSim';
import { type CreatureWorld, creatureWorldOf } from '../creatures/creaturePhysics';
import { type CreatureGround, feetInGround } from '../creatures/ground';
import { isFighting } from '../enemies/hostile';
import { Item } from '../items/items';
import { layoutOf } from '../story/baseLayout';
import { campBeatenFlag } from '../story/flags';
import { hostileRulesOf } from '../story/rules';
import { STORY_3_TRIAL } from '../story/story3/trial';
import { mulberry32 } from '../util/rng';
import { Block } from '../world/blocks';
import { World } from '../world/World';
import { type GameMode, createPlayerRecord } from './playerRecord';
import { LocalSession, SOLO_PLAYER } from './Session';
import { sessionStoryOf } from './storyRunner';

const STORY = STORY_3_TRIAL;
const LAYOUT = layoutOf(STORY);
const BEATEN = campBeatenFlag('count-yard');
const GROUND: CreatureGround = LAYOUT.areas.find((a) => a.id === 'count-yard')?.boxes ?? [];
const [MIN_X, FEET, MIN_Z] = GROUND[0].from;
/** The gateway lies before the ground's low x, in line with the camp. */
const [CAMP_X, , CAMP_Z] = LAYOUT.markers.get('yard.camp')?.from ?? [0, 0, 0];

let world: World;
let view: CreatureWorld;

beforeAll(() => {
  world = new World(STORY.seed, { version: 5, story: STORY.id, base: STORY.base });
  const [cx, cz] = [Math.floor(CAMP_X / 16), Math.floor(CAMP_Z / 16)];
  for (let z = -2; z <= 2; z++) for (let x = -2; x <= 2; x++) world.generate(cx + x, cz + z);
  view = creatureWorldOf(world);
});

/** A player in the yard's world with a weapon, its session, the sim with the yard's camp. */
function rig(weapon: number, flags: string[] = [], mode: GameMode = 'gathering') {
  const natural = campPlanner(STORY.seed, world.gen);
  const sim = new CreatureSim(new CampPlanner(natural.terrain, natural.spawn, undefined, false));
  sim.setHostileRules(hostileRulesOf(STORY.rules));
  const pose = { x: MIN_X - 1.5, y: FEET, z: CAMP_Z + 0.5 };
  const results: string[] = [];
  const events: string[] = [];
  const record = createPlayerRecord('gathering');
  const slots = record.slots.map(() => null) as (typeof record.slots)[number][];
  slots[0] = { item: weapon, count: 1 };
  const story = sessionStoryOf(STORY, flags);
  const session: LocalSession = new LocalSession(
    { world, mode, pose: () => pose, nowMs: () => sim.nowMs, creatures: () => sim },
    { ...record, slots, selectedSlot: 0 },
    {
      onBlocks: () => {},
      onPlayer: () => {},
      onResult: (_a, r) => results.push(r.ok ? 'ok' : r.reason),
      onFlags: (_f, changes) => {
        for (const c of changes) events.push(`${c.set ? '+' : '-'}${c.flag}`);
        sync();
      },
    },
    undefined,
    undefined,
    story,
  );
  // The yard's camp alone: the meadow's Tufthops (Trial 1e) are not what these tests count.
  const sync = (): void =>
    sim.setStoryCamps((session.storyCamps() ?? []).filter((c) => c.ground !== undefined));
  sync();
  const players: PlayerPoint[] = [{ ...pose, id: SOLO_PLAYER, target: true }];
  const tick = (ms = CREATURE_TICK_MS, each: () => void = () => {}): void => {
    for (let t = 0; t < ms; t += CREATURE_TICK_MS) {
      Object.assign(players[0], pose);
      sim.tick(players, view);
      each();
    }
  };
  const hit = (id: number): string => {
    session.submit({ kind: 'hit', creature: id });
    return results.at(-1) ?? '';
  };
  const living = () =>
    sim.creatures.slice(0, sim.count).filter((c) => c.state !== CreatureState.DYING);
  /** Stands right beside a creature inside the ground and hits it until it is dead. */
  const kill = (id: number): void => {
    for (let i = 0; i < 200; i++) {
      const c = sim.get(id);
      if (!c || c.state === CreatureState.DYING) return;
      Object.assign(pose, { x: c.x, y: FEET, z: c.z });
      hit(id);
      if (sim.get(id)?.state === CreatureState.DYING) return;
      tick(100);
    }
    throw new Error('not killed');
  };
  const heartwood = (): number =>
    session.record.slots.reduce((n, s) => n + (s?.item === Item.HEARTWOOD ? s.count : 0), 0);
  const out = (): void => void Object.assign(pose, { x: MIN_X - 1.5, z: CAMP_Z + 0.5 });
  return { sim, session, pose, events, players, tick, hit, living, kill, heartwood, out };
}

describe('Trial 1b AC2.1: no stump ever leaves the ground', () => {
  it('in 200 seeded fights with a player who runs in and out', () => {
    let fights = 0;
    let gaveUp = 0;
    for (let seed = 0; seed < 200; seed++) {
      const rng = mulberry32(seed + 1);
      const r = rig(Item.STONE_SWORD);
      // Way points in turn inside and outside, at a sprint; the player strikes what it can.
      let to = { x: CAMP_X + 0.5, z: CAMP_Z + 0.5 };
      let inside = true;
      const step = 5.6 * (CREATURE_TICK_MS / 1000);
      r.tick(12_000, () => {
        // Through the gateway, never through the wall.
        const crossing = inside !== r.pose.x >= MIN_X;
        const goal = crossing ? { x: inside ? MIN_X + 1 : MIN_X - 2, z: CAMP_Z + 0.5 } : to;
        const lane = crossing && Math.abs(r.pose.z - (CAMP_Z + 0.5)) > 0.9;
        const dx = lane ? 0 : goal.x - r.pose.x;
        const dz = goal.z - r.pose.z;
        const d = planar(dx, dz);
        if (d < step) {
          if (!crossing) {
            inside = rng() < 0.5;
            to = inside
              ? { x: MIN_X + 1 + rng() * 10, z: MIN_Z + 1 + rng() * 12 }
              : { x: MIN_X - 1.2 - rng() * 4, z: CAMP_Z + 0.5 };
          }
        } else {
          r.pose.x += (dx / d) * step;
          r.pose.z += (dz / d) * step;
        }
        for (const c of r.living()) {
          if (planar(c.x - r.pose.x, c.z - r.pose.z) < 3 && r.hit(c.id) === 'ok') break;
        }
        for (let i = 0; i < r.sim.count; i++) {
          const c = r.sim.creatures[i];
          if (!feetInGround(GROUND, c)) {
            throw new Error(`seed ${seed}: a stump at ${c.x}, ${c.y}, ${c.z}`);
          }
        }
      });
      if (r.sim.stats.aggro > 0) fights++;
      gaveUp += r.sim.stats.giveUps;
    }
    expect(fights).toBe(200);
    expect(gaveUp).toBeGreaterThan(200);
  });
});

describe('Trial 1b AC2.2: with nobody inside the ground is whole again', () => {
  it('one killed, the player out: both stand whole within a second, the plates stay dead', () => {
    const r = rig(Item.STONE_SWORD);
    r.tick(500);
    const [a, b] = r.living();
    r.kill(a.id);
    r.tick(200);
    // Wound the other one, too.
    Object.assign(r.pose, { x: b.x, z: b.z });
    r.tick(700);
    expect(r.hit(b.id)).toBe('ok');
    expect(r.sim.get(b.id)?.health).toBeLessThan(SNARL_HEALTH_1);
    // While the player is inside the dead one stays dead.
    r.tick(CREATURE_DEATH_MS + 2000);
    expect(r.living()).toHaveLength(1);
    r.out();
    r.tick(1000);
    expect(r.living()).toHaveLength(2);
    for (const c of r.living()) expect(c.health).toBe(SNARL_HEALTH_1);
    expect(r.session.flags.has(BEATEN)).toBe(false);
    expect(r.heartwood()).toBe(0);
    // A foot on a plate: its stone stays dark.
    const on = LAYOUT.markers.get('yard.on-5')?.from ?? [0, 0, 0];
    const stone = LAYOUT.markers.get('yard.stone-5')?.from ?? [0, 0, 0];
    r.session.noteStory({ feet: { x: on[0] + 0.5, y: on[1], z: on[2] + 0.5 }, time: 0.1 });
    expect(world.getBlock(...stone)).toBe(Block.KEEPERS_LAMP);
    // Trial 1h: the game says why, once.
    expect(r.session.flags.has('once.plate-silent')).toBe(true);
  });

  it('also when the player leaves in the very moment of the kill', () => {
    const r = rig(Item.STONE_SWORD);
    r.tick(500);
    r.kill(r.living()[0].id);
    r.out();
    r.tick(1000);
    expect(r.living()).toHaveLength(2);
  });

  it('a player who died inside does not count as inside', () => {
    const r = rig(Item.STONE_SWORD);
    r.tick(500);
    r.kill(r.living()[0].id);
    r.players[0].target = false;
    r.tick(1000);
    expect(r.living()).toHaveLength(2);
  });
});

describe('Trial 1b AC2.3: both dead at once', () => {
  it('sets the flag for good, gives two heartwood, and the camp never comes back', () => {
    const r = rig(Item.STONE_SWORD);
    r.tick(500);
    const [a, b] = r.living();
    r.kill(a.id);
    expect(r.heartwood()).toBe(0);
    // Trial 1h: a foot on a plate in the fight; the game says why it is dead.
    // Story 3 H6: the fire's own notices are flags too.
    const told = (e: string): boolean => e === '+once.plate-silent' || e.startsWith('+fire.');
    expect(r.events.filter((e) => !told(e))).toEqual([]);
    r.kill(b.id);
    expect(r.session.flags.has(BEATEN)).toBe(true);
    expect(r.events.filter((e) => !told(e))).toEqual([`+${BEATEN}`]);
    expect(r.heartwood()).toBe(2);
    // The last one still falls over, then the camp is gone.
    expect(r.sim.count).toBeGreaterThan(0);
    r.tick(CREATURE_DEATH_MS + 200);
    expect(r.sim.count).toBe(0);
    expect(r.sim.placedStoryCamps()).toEqual([]);
    r.out();
    r.tick(5000);
    expect(r.sim.count).toBe(0);

    // The flags are what a save keeps (`WorldMeta.flags`): nothing stands there after a load.
    const again = rig(Item.STONE_SWORD, [...r.session.flags]);
    again.tick(3000);
    expect(again.sim.count).toBe(0);
    expect(again.session.flags.has(BEATEN)).toBe(true);
  });
});

describe('Trial 1b AC2.5: no blow from outside the gate', () => {
  it('a stump at the gate cannot be struck from outside and backs off', () => {
    for (const weapon of [Item.STONE_SWORD, Item.ANTLER_SPEAR]) {
      for (let seed = 0; seed < 20; seed++) {
        const rng = mulberry32(seed + 77);
        const r = rig(weapon);
        // Lured to the gateway from just inside.
        Object.assign(r.pose, { x: MIN_X + 0.3, z: CAMP_Z + 0.5 + (rng() * 2 - 1) });
        r.tick(4000);
        const near = r.living().filter((c) => planar(c.x - r.pose.x, c.z - r.pose.z) < 3);
        expect(near.length).toBeGreaterThan(0);
        r.pose.x = MIN_X - 0.1 - rng() * 1.5;
        for (const c of near) expect(r.hit(c.id)).toBe('reach');
        r.tick(5000, () => {
          for (const c of r.living()) expect(r.hit(c.id)).toBe('reach');
        });
        for (const c of r.living()) {
          expect(isFighting(c)).toBe(false);
          expect(c.health).toBe(SNARL_HEALTH_1);
          expect(planar(c.x - r.pose.x, c.z - r.pose.z)).toBeGreaterThan(3.5);
        }
      }
    }
  });
});

describe('the rules of Story 3 in a fight (Trial 1b)', () => {
  it('a tool hits a stump for 1', () => {
    expect(STORY3_TOOL_DAMAGE).toBeLessThan(MELEE_TOOL.damage);
    const r = rig(Item.STONE_PICKAXE);
    r.tick(500);
    const c = r.living()[0];
    Object.assign(r.pose, { x: c.x, z: c.z });
    expect(r.hit(c.id)).toBe('ok');
    expect(r.sim.get(c.id)?.health).toBe(SNARL_HEALTH_1 - STORY3_TOOL_DAMAGE);
  });

  it('a stump that cannot reach its target goes back and is whole, struck or not', () => {
    const r = rig(Item.STONE_SWORD);
    // Two blocks above the floor: in a weapon's reach, but out of every slam's height.
    Object.assign(r.pose, { x: CAMP_X + 0.5, y: FEET + 2, z: CAMP_Z + 0.5 });
    r.tick(500);
    const c = r.living()[0];
    r.tick(1000);
    expect(isFighting(c)).toBe(true);
    const from = r.sim.nowMs;
    let givenUpAt = -1;
    let struck = 0;
    const seen = r.sim.stats.giveUps;
    r.tick(STORY3_STUCK_MS + 1000, () => {
      if (c.health > 7 && r.hit(c.id) === 'ok') struck++;
      if (givenUpAt < 0 && r.sim.stats.giveUps > seen) givenUpAt = r.sim.nowMs;
    });
    expect(struck).toBeGreaterThan(0);
    expect(r.sim.stats.strikes).toBe(0);
    expect(givenUpAt).toBeGreaterThan(0);
    expect(givenUpAt - from).toBeLessThanOrEqual(STORY3_STUCK_MS + 500);
  });
});
