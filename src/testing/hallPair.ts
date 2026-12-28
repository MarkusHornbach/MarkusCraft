// Test helper: two cross the plain hall side by side in a room, a careful host and a hasty guest (Story 3 A6).
import { darkSim } from '../combat/darkRun';
import { meleeOf } from '../hunting/attack';
import { Item } from '../items/items';
import { playerKeyFromBytes } from '../net/roomCode';
import { hostileRulesOf } from '../story/rules';
import type { HallRow } from '../story/story3/half2/hall';
import { deriveSeed, mulberry32 } from '../util/rng';
import { type BodyDoor, Died, HALL_HABITS, HallBody, type Plan } from './hallBody';
import { type HallStart, atFire, hallPlan, putBack, recordOf } from './hallRun';
import { realHall } from './hallSite';
import { Rig } from './netRig';
import { NICHE_SHIFTS, type PlainHall, type RowId, plainHall } from './plainHall';

export interface PairResult {
  /** Who stands behind the door at the end. */
  readonly host: boolean;
  readonly guest: boolean;
  /** Health left, 0 for the dead. */
  readonly health: readonly [number, number];
  readonly lost: readonly [number, number];
  readonly seconds: number;
}

/** Longest a run may take (ms). */
const PAIR_LIMIT_MS = 180_000;

interface Member {
  readonly body: HallBody;
  readonly plan: Plan;
  /** Moves its player in the room to where the body stands. */
  readonly pose: (nowMs: number) => void;
  readonly died: () => boolean;
  done: boolean;
}

/**
 * Both take the same row and wait for each other at every light; the host takes the last torch
 * out. Who dies stays at the fire, the other goes on. Deterministic.
 */
export async function runHallPair(
  rows: readonly [RowId, RowId],
  start: HallStart,
  seed: number,
  index: number,
  guestWeapon: number = Item.IRON_SWORD,
): Promise<PairResult> {
  const hall = plainHall(...rows, index % NICHE_SHIFTS.length);
  putBack(hall);
  return crossAsPair(hall, start, seed, index, guestWeapon);
}

/** Behind the shut gate nobody is: the rows of the built Hall need no flag but their own. */
export async function runRealHallPair(
  rows: readonly [HallRow, HallRow],
  start: HallStart,
  seed: number,
  index: number,
): Promise<PairResult> {
  return crossAsPair(realHall(rows), start, seed, index, Item.IRON_SWORD);
}

async function crossAsPair(
  hall: PlainHall,
  start: HallStart,
  seed: number,
  index: number,
  guestWeapon: number,
): Promise<PairResult> {
  const { story, world, view } = hall;
  const creatures = darkSim({ story, world, view, time: story.time, lights: [] });
  creatures.setHostileRules(hostileRulesOf(story.rules));
  const record = recordOf(hall, start, Item.IRON_SWORD);
  const guestRecord = recordOf(hall, start, guestWeapon);
  const at = { ...atFire(hall), yaw: 0, pitch: 0 };
  const key = playerKeyFromBytes([99]);
  const rig = new Rig({
    ...{ story, world, creatures, mode: 'gathering', time: story.time, frozen: true },
    ...{ timeouts: false, netSeed: index + 1, hostRecord: record },
    guests: [
      { key, name: 'Guest', record: guestRecord, pose: at, moveMode: 'walk', lastSeenMs: 0 },
    ],
  });
  rig.hostPose = at;
  await rig.open();
  const guest = rig.guest({ key });
  const refused = await rig.join(guest, 4000);
  if (refused) throw new Error(`the guest did not come in: ${refused}`);
  await rig.run(300);

  const nowMs = (): number => rig.net.nowMs;
  const { host } = rig;
  let guestHits = 0;
  const hostDoor: BodyDoor = {
    record: () => host.local.record,
    hitReadyMs: () => host.hostVitals.hitReadyMs,
    submit: (a) => host.local.submit(a),
    nowMs,
  };
  const guestDoor: BodyDoor = {
    record: () => guest.client.record,
    hitReadyMs: () => guestHits,
    submit: (a) => {
      if (a.kind === 'hit') guestHits = nowMs() + meleeOf(guestWeapon).cooldownMs;
      guest.client.submit(a);
    },
    nowMs,
  };
  const rng = (k: number): (() => number) => mulberry32(deriveSeed(seed, 7000 + 2 * index + k));
  const bodies = [
    new HallBody(hall, hostDoor, HALL_HABITS.careful, rng(0), at),
    new HallBody(hall, guestDoor, HALL_HABITS.hasty, rng(1), at),
  ] as const;
  const through = [false, false];
  const lost: [number, number] = [0, 0];
  const members = bodies.map((body, k): Member => {
    const other = bodies[1 - k];
    body.ready = () => other.dead || other.lights >= body.lights;
    body.led = () => k === 1 && !other.dead;
    const plan = hallPlan(body, hall, 0, false, (part) => {
      if (part === 3) through[k] = true;
    });
    const pose = (now: number): void => {
      const { x, y, z, yaw } = body.dead ? at : body.p;
      const to = { x, y, z, yaw, pitch: 0 };
      if (k === 0) rig.hostPose = to;
      else guest.client.setPose(to, now, body.dead);
    };
    const died = (): boolean => (k === 0 ? rig.hostDeaths : guest.deaths).length > 0;
    return { body, plan, pose, died, done: false };
  });
  const before = members.map(({ body }) => body.health);
  const began = nowMs();
  for (let step = 1; members.some((m) => !m.done); step++) {
    members.forEach((m, k) => {
      const { body } = m;
      if (!m.done) {
        try {
          m.done = m.plan.next().done === true;
        } catch (e) {
          if (!(e instanceof Died)) throw e;
          m.done = true;
        }
        body.strike(creatures);
        body.move();
      }
      m.pose(nowMs());
      const { health } = body;
      if (health < before[k]) lost[k] += before[k] - health;
      before[k] = health;
    });
    rig.runNow(began + (step * 1000) / 60);
    for (const m of members) if (m.died()) m.body.dead = true;
    if (nowMs() - began > PAIR_LIMIT_MS) throw new Error('the pair does not arrive');
  }
  const wrong = [...rig.hostAnswers, ...guest.answers].filter(
    ({ action: a, result: r }) =>
      !r.ok &&
      a.kind !== 'hit' &&
      !(a.kind === 'break' && r.reason === 'early') &&
      // Both reach for the same cup.
      !(a.kind === 'place' && r.reason === 'occupied'),
  );
  if (wrong.length > 0) throw new Error(`refused: ${JSON.stringify(wrong[0])}`);
  return {
    ...{ host: through[0], guest: through[1], lost, seconds: (nowMs() - began) / 1000 },
    health: [through[0] ? before[0] : 0, through[1] ? before[1] : 0],
  };
}
