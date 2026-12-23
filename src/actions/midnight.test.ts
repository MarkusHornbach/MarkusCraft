// Story 3 H4: the one sleep at home that ends at midnight with a cold bowl, and the log that lights it.
import { describe, expect, it } from 'vitest';
import { CreatureState } from '../creatures/brain';
import type { CreatureSim } from '../creatures/CreatureSim';
import {
  CREATURE_TICK_STEPS,
  MIDNIGHT_GRACE_GAP,
  MIDNIGHT_TIME,
  REST_MORNING_TIME,
} from '../game/config';
import { maxHealthOf } from '../health/maxHealth';
import { MIDNIGHT, type MidnightValues } from '../story/midnight';
import { KIT_HOME } from '../story/testStories';
import { simOf } from '../testing/homeNights';
import { homeMarker, homeSite } from '../testing/homeSite';
import { Block } from '../world/blocks';
import type { World } from '../world/World';
import type { ActionResult } from './apply';
import { type PlayerRecord, createPlayerRecord } from './playerRecord';
import { LocalSession, SOLO_PLAYER } from './Session';
import { sessionStoryOf } from './storyRunner';

const BOWL = homeMarker('bowl').from;
const LOG = homeMarker('log').from;
const FULL = maxHealthOf(createPlayerRecord('gathering'), KIT_HOME.rules);
const STEP_MS = (1000 / 60) * CREATURE_TICK_STEPS;
const REST = { kind: 'rest', x: BOWL[0], y: BOWL[1], z: BOWL[2] } as const;

function play(
  o: {
    flags?: readonly string[];
    midnight?: MidnightValues;
    record?: PlayerRecord;
    world?: World;
    creatures?: boolean;
  } = {},
) {
  const site = homeSite();
  const world = o.world ?? site.world;
  const sim: CreatureSim | null = o.creatures ? simOf(world) : null;
  const slots = createPlayerRecord('gathering').slots.slice();
  slots[0] = { item: Block.LOG, count: 2 };
  const story = sessionStoryOf(KIT_HOME, o.flags ?? ['home.haunted']);
  const pose = { x: BOWL[0] + 1.5, y: BOWL[1], z: BOWL[2] + 0.5, yaw: 0, pitch: 0 };
  const tells: string[] = [];
  const times: number[] = [];
  const answers: ActionResult[] = [];
  let now = 0;
  const session = new LocalSession(
    {
      world,
      mode: 'gathering',
      pose: () => pose,
      nowMs: () => now,
      ...(sim ? { creatures: () => sim } : {}),
    },
    o.record ?? { ...createPlayerRecord('gathering'), health: 4, slots, selectedSlot: 0 },
    {
      onBlocks: () => {},
      onPlayer: () => {},
      onResult: (_a, r) => answers.push(r),
      onTell: (codes) => tells.push(...codes),
      onTime: (t) => times.push(t),
    },
    undefined,
    undefined,
    { ...story, ...(o.midnight ? { midnight: o.midnight } : {}) },
  );
  const at = (time: number): void => session.noteStory({ feet: pose, time });
  return {
    session,
    world,
    sim,
    tells,
    times,
    pose,
    at,
    rest: (time: number): ActionResult => {
      at(time);
      session.submit(REST);
      return answers[answers.length - 1];
    },
    feed: (cell = LOG, slot = 0): ActionResult => {
      session.submit({ kind: 'place', x: cell[0], y: cell[1], z: cell[2], slot });
      return answers[answers.length - 1];
    },
    logs: () => session.record.slots[0]?.count ?? 0,
    fire: () => world.getBlock(...BOWL) === Block.CAMPFIRE,
    run(ms: number, each: () => void = () => {}): void {
      if (!sim) throw new Error('no creatures');
      for (const end = now + ms; now < end;) {
        now += STEP_MS;
        session.noteTime(now);
        session.noteStory({ feet: pose, time: times[times.length - 1] ?? 0.6 });
        sim.step(now, [{ ...pose, id: SOLO_PLAYER, target: true }], site.view);
        each();
      }
    },
  };
}

describe('AC4.1: the first sleep at home ends at midnight, once', () => {
  it('a cold bowl, a log, the morning; the second night has no midnight', () => {
    const p = play();
    expect(p.fire()).toBe(true);
    p.rest(0.6);
    expect(p.times).toEqual([MIDNIGHT_TIME]);
    expect(p.tells).toEqual(['sleep.midnight']);
    // The healing of a whole night is given now; no mark is.
    expect(p.session.record.health).toBe(4 + FULL / 2);
    expect([...p.session.flags].sort()).toEqual(
      expect.arrayContaining(['midnight.cold', 'midnight.done']),
    );
    expect(p.session.flags.has('home.held')).toBe(false);
    expect(p.fire()).toBe(false);
    // Bound to it all the same, and warm again through a log only.
    expect(p.session.record.respawn).toEqual(BOWL);
    expect(p.feed()).toMatchObject({ ok: true, blocks: [] });
    expect([p.logs(), p.fire()]).toEqual([1, true]);
    expect(p.world.getBlock(...LOG)).toBe(Block.AIR);
    expect(p.session.flags.has('midnight.cold')).toBe(false);
    p.rest(0.78);
    expect(p.times).toEqual([MIDNIGHT_TIME, REST_MORNING_TIME]);
    expect(p.session.flags.has('home.held')).toBe(true);
    p.rest(0.6);
    expect(p.times).toEqual([MIDNIGHT_TIME, REST_MORNING_TIME, REST_MORNING_TIME]);
    expect(p.world.verifyLight()).toBe(0);
  });

  it('while it is cold no fire at home gives a rest, and it says so', () => {
    const p = play();
    const own = [BOWL[0] + 2, BOWL[1], BOWL[2] + 2] as const;
    p.world.setBlock(own[0], own[1] - 1, own[2], Block.STONE);
    p.world.setBlock(...own, Block.CAMPFIRE);
    p.rest(0.6);
    p.at(0.76);
    p.session.submit({ kind: 'rest', x: own[0], y: own[1], z: own[2] });
    expect(p.times).toEqual([MIDNIGHT_TIME]);
    expect(p.tells).toEqual(['sleep.midnight', 'sleep.cold']);
  });

  it('the log goes in where the fire was too; anything else, and any log while it burns, is refused', () => {
    const p = play();
    expect(p.feed()).toEqual({ ok: false, reason: 'protected' });
    p.rest(0.6);
    const slots = p.session.record.slots.slice();
    slots[1] = { item: Block.PLANKS, count: 3 };
    p.session.replaceRecord({ ...p.session.record, slots });
    expect(p.feed(LOG, 1)).toEqual({ ok: false, reason: 'protected' });
    expect(p.feed(BOWL).ok).toBe(true);
    expect([p.logs(), p.fire()]).toEqual([1, true]);
  });

  it('saved and loaded in the middle it goes on', () => {
    const p = play();
    p.rest(0.6);
    const again = play({
      flags: [...p.session.flags],
      record: p.session.record,
      world: p.world,
    });
    again.at(0.76);
    expect(again.fire()).toBe(false);
    // No fire, no rest: its cell is empty.
    expect(again.rest(0.76).ok).toBe(false);
    expect(again.feed().ok).toBe(true);
    expect(again.fire()).toBe(true);
    again.rest(0.77);
    expect(again.times).toEqual([REST_MORNING_TIME]);
    expect(again.session.flags.has('home.held')).toBe(true);
  });
});

describe('AC4.2: what else lights the bowl, the switch, and the hours', () => {
  it('daybreak lights it without a log', () => {
    const p = play();
    p.rest(0.6);
    p.at(0.99);
    expect(p.fire()).toBe(false);
    p.at(0.01);
    expect([p.fire(), p.logs()]).toEqual([true, 2]);
    // The night still wants to be slept, and it lasts.
    expect(p.session.flags.has('home.held')).toBe(false);
    p.rest(0.6);
    expect(p.times).toEqual([MIDNIGHT_TIME, REST_MORNING_TIME]);
    expect(p.session.flags.has('home.held')).toBe(true);
  });

  it.each(['a bite', 'an own action'])('a death by %s lights it, and one wakes at it', (how) => {
    const p = play();
    p.rest(0.6);
    p.at(0.76);
    const died =
      how === 'a bite'
        ? p.session.damage({ amount: 100, cause: 'creature' })
        : (p.session.submit({ kind: 'hurt', cause: 'fall', blocks: 100 }), true);
    expect(died).toBe(true);
    expect([p.fire(), p.logs()]).toEqual([true, 2]);
    expect(p.tells).toContain('woke.fire');
    expect(p.session.flags.has('midnight.cold')).toBe(false);
  });

  it('with the switch off no flag of it is ever set, and the first night counts', () => {
    const p = play({ midnight: { ...MIDNIGHT, on: false } });
    p.rest(0.6);
    expect(p.times).toEqual([REST_MORNING_TIME]);
    expect([...p.session.flags].filter((f) => f.startsWith('midnight.'))).toEqual([]);
    expect(p.session.flags.has('home.held')).toBe(true);
    expect(p.fire()).toBe(true);
  });

  it.each([
    [0.55, MIDNIGHT_TIME, true],
    [0.75, 0.75, true],
    [0.8, 0.8, true],
    [0.95, REST_MORNING_TIME, false],
  ])('a rest begun at %f ends at %f', (from, to, cold) => {
    const p = play();
    p.at(from);
    const flags = [...p.session.flags];
    p.rest(from);
    expect(p.times).toEqual([to]);
    expect(p.fire()).toBe(!cold);
    expect(p.session.flags.has('midnight.done')).toBe(cold);
    expect(p.session.flags.has('home.held')).toBe(false);
    // Too late for it: no flag at all, midnight waits for the next night.
    if (!cold) expect([...p.session.flags]).toEqual(flags);
    if (!cold) {
      p.rest(0.6);
      expect(p.times).toEqual([to, MIDNIGHT_TIME]);
    }
  });

  it('before the Murklings came, and at a fire elsewhere, a night is a night', () => {
    const p = play({ flags: ['x.none'] });
    p.rest(0.6);
    expect(p.times).toEqual([REST_MORNING_TIME]);
  });
});

describe('the first moments and the few that are awake', () => {
  it('nobody hunts or comes near for the grace; three are awake until the bowl burns', () => {
    const p = play({ creatures: true });
    const sim = p.sim;
    if (!sim) throw new Error('no creatures');
    p.run(4000);
    expect(sim.count).toBe(6);
    // Lights as in a ring would let it sleep; here the rest is forced through the wall-less dark.
    sim.setHostile(false);
    p.rest(0.6);
    sim.setHostile(true);
    // It walks out into the dark at once.
    p.pose.x = BOWL[0] + 16.5;
    p.pose.y = p.world.surfaceY(BOWL[0] + 16, BOWL[2]) + 1;
    let nearest = Infinity;
    let most = 0;
    p.run(MIDNIGHT.graceMs - 200, () => {
      for (const c of sim.creatures.slice(0, sim.count)) {
        nearest = Math.min(nearest, Math.hypot(c.x - p.pose.x, c.z - p.pose.z));
        expect(c.state).not.toBe(CreatureState.CHASE);
      }
      most = Math.max(most, sim.count);
    });
    expect(nearest).toBeGreaterThan(MIDNIGHT_GRACE_GAP - 1);
    expect(most).toBe(MIDNIGHT.awake);
    let bites = 0;
    p.run(8000, () => (bites += sim.strikes.count));
    expect(bites).toBeGreaterThan(0);
    expect(sim.count).toBeLessThanOrEqual(MIDNIGHT.awake);
    [p.pose.x, p.pose.y] = [BOWL[0] + 1.5, BOWL[1]];
    expect(p.feed().ok).toBe(true);
    p.run(2000);
    expect(sim.count).toBe(6);
  });
});
