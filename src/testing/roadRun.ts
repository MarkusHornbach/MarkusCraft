// Test helper (Story 3, second half, B3): from the sword to full stores at home, then from bowl to bowl, alone or as two, and how long the ways home are.
import type { PlayerRecord } from '../actions/playerRecord';
import { Item } from '../items/items';
import { RECIPES } from '../items/recipes';
import { playerKeyFromBytes } from '../net/roomCode';
import { AFTER_THE_FIRST_HALF } from '../scenarios/registry';
import { STORY_3_FULL } from '../story/story3/half2/full';
import { HALF2 } from '../story/story3/half2/values';
import { TASK_2 } from '../story/story3/half2/book';
import type { RoadStop } from '../story/story3/half2/voicesRoad';
import { mulberry32 } from '../util/rng';
import { Block } from '../world/blocks';
import { IronWalker, MORNING_PROGRESS, morningRecord, POINTS_WITH_SWORD } from './ironRun';
import { type Cell, landMarker } from './landSite';
import { hostingBot } from './roomBot';

const at = (name: string): Cell => landMarker(name, STORY_3_FULL).from;
const STOPS = STORY_3_FULL.fireRoad?.stops ?? [];
export const bowlOf = (id: string): Cell => at(STOPS.find((s) => s.id === id)?.at ?? '');

/** The bowls one has before the Tor; the one behind its gate is `courtRun.ts`'s. */
export const BEFORE_TOR: readonly RoadStop[] = HALF2.road.stops.filter((id) => id !== 'tor');
const [HOME, ...AWAY] = BEFORE_TOR;

/** From home once from every one of them to every other, and home again. */
export const ROUND: readonly RoadStop[] = BEFORE_TOR.flatMap((from, i, all) => [
  ...all.slice(i + 2).flatMap((to) => [to, from]),
  ...all.slice(i + 1, i + 2),
]).concat([...BEFORE_TOR].reverse().slice(1));
/** The same ways the other way round, for the second of a pair. */
export const OTHER_ROUND: readonly RoadStop[] = [...ROUND.slice(0, -1).reverse(), HOME];

const crafted = ['iron_ingot', 'iron_sword'].flatMap((name) =>
  RECIPES.filter((r) => r.name === name).map((r) => r.id),
);

/** With the sword out of the Delve, everything optional skipped, and what is left in the bag. */
export function swordRecord(): PlayerRecord {
  const record = morningRecord();
  const swapped = record.slots.map((s) =>
    s?.item === Item.STONE_SWORD
      ? { item: Item.IRON_SWORD, count: 1 }
      : s?.item === Item.COOKED_MEAT
        ? { ...s, count: 2 }
        : s?.item === Item.HEARTWOOD
          ? null
          : s,
  );
  return {
    ...record,
    xp: POINTS_WITH_SWORD,
    health: 30,
    crafted: [...record.crafted, ...crafted],
    slots: swapped,
  };
}
/** They come out of the Delve in the morning: the way home, the hunt and the journeys fit into one day. */
const MORNING = { ...STORY_3_FULL, time: 0.1 };
export const SWORD_PROGRESS = {
  ...MORNING_PROGRESS,
  done: [...MORNING_PROGRESS.done, TASK_2.sword],
};

export class RoadWalker extends IronWalker {
  /** At each landing: the way in blocks from the bowl, and the health. */
  readonly landings: { readonly id: string; readonly off: number; readonly health: number }[] = [];

  use(id: RoadStop): void {
    const stop = STOPS.find((s) => s.id === id);
    if (!stop) throw new Error(`no stop ${id}`);
    this.useBowl(stop);
  }

  /** Home on foot, and enough food into one chest. */
  fillStores(): void {
    const task = this.tables.tasks.find((t) => t.id === TASK_2.stores);
    if (!task) throw new Error('no stores');
    this.playTask(task, []);
  }

  travel(id: RoadStop): void {
    if (!this.travelTo(id)) this.bot.fail(`no journey to ${id}`);
    const { pose, session } = this.bot;
    const [x, y, z] = bowlOf(id);
    const off = Math.hypot(pose.x - x - 0.5, pose.y - y, pose.z - z - 0.5);
    this.landings.push({ id, off, health: session.record.health });
  }

  /** Puts the walker on open ground `from` to `to` blocks beside a marker, by the seed. */
  standRound(marker: string, seed: number, from: number, to: number): void {
    const { bot } = this;
    const rng = mulberry32(seed * 6469);
    const [x, my, z] = at(marker);
    for (let i = 0; i < 400; i++) {
      const [turn, far] = [rng() * 2 * Math.PI, from + rng() * (to - from)];
      const [cx, cz] = [Math.floor(x + Math.cos(turn) * far), Math.floor(z + Math.sin(turn) * far)];
      bot.loadAround(cx, cz);
      const [, y] = bot.topOf(cx, cz);
      const under = bot.block([cx, y - 1, cz]);
      if (Math.abs(y - my) > 6 || (under !== Block.GRASS && under !== Block.STONE_BRICKS)) continue;
      this.standAt([cx, y, cz]);
      return;
    }
    throw new Error(`no ground round ${marker}`);
  }

  standAt([x, y, z]: Cell): void {
    this.bot.loadAround(x, z);
    this.bot.pose = { x: x + 0.5, y, z: z + 0.5 };
    this.bot.pass(0);
  }

  /** The player's time from here to the bowl at home, by the road (ms). */
  timeHome(): number {
    const { bot } = this;
    const from = bot.clockMs;
    this.travel('shore');
    return bot.clockMs - from;
  }
}

function begin(walker: RoadWalker): void {
  walker.bot.session.replaceRecord(swordRecord());
  walker.bot.session.replaceProgress(SWORD_PROGRESS);
  walker.bot.session.changeFlags(AFTER_THE_FIRST_HALF, []);
  walker.bot.startCreatures();
}

/** One player from the wheel tower with the sword: its bowl, home, the stores, then every journey. */
export function playRoad(seed: number): RoadWalker {
  const walker = new RoadWalker(MORNING);
  begin(walker);
  walker.startNear(seed);
  for (const id of [...AWAY].reverse()) walker.use(id);
  walker.fillStores();
  for (const id of ROUND) walker.travel(id);
  walker.bot.pass(0);
  return walker;
}

/** Two in a room: the host fills the chest, then each travels on its own. */
export async function playRoadPair(seed: number) {
  const key = playerKeyFromBytes([97]);
  const [hx, hy, hz] = at('shore.start');
  const pose = { x: hx + 0.5, y: hy, z: hz + 0.5, yaw: 0, pitch: 0 };
  const start = at('delve.firm');
  const record = swordRecord();
  const { runner, rig } = await hostingBot(
    MORNING,
    {
      hostCenter: [Math.floor(start[0] / 16), Math.floor(start[2] / 16)],
      hostRecord: record,
      progress: SWORD_PROGRESS,
      storyState: { flags: new Set(AFTER_THE_FIRST_HALF), last: [] },
      guests: [{ key, name: 'Guest', record, pose, lastSeenMs: 0, moveMode: 'walk' }],
      netSeed: seed,
    },
    (story, room) => new RoadWalker(story, room),
  );
  const { bot } = runner;
  bot.startCreatures();
  runner.startNear(seed);
  const guest = rig.guest({ key });
  const refused = await rig.join(guest, 4000);
  if (refused) throw new Error(`the guest did not come in: ${refused}`);
  bot.clockMs = Math.max(bot.clockMs, rig.net.nowMs);
  for (const id of [...AWAY].reverse()) runner.use(id);
  runner.fillStores();
  const { client } = guest;
  /** Where the guest was sent, and how far from the bowl it had asked for. */
  const visits: { readonly id: string; readonly off: number }[] = [];
  let here: RoadStop = HOME;
  /** The guest asks, waits for the answer and stands where it says. */
  const guestTravels = (to: RoadStop): void => {
    const [x, y, z] = bowlOf(here);
    const n = guest.answers.length;
    client.submit({ kind: 'travel', x, y, z, to });
    for (let i = 0; i < 40 && guest.answers.length === n; i++) bot.pass(50);
    const result = guest.answers[n]?.result;
    if (!result?.ok || !result.travel) throw new Error(`the guest does not get to ${to}`);
    client.setPose({ ...result.travel, yaw: 0, pitch: 0 }, rig.net.nowMs, true);
    bot.pass(200);
    here = to;
    const { travel } = result;
    const [tx, ty, tz] = bowlOf(to);
    const off = Math.hypot(travel.x - tx - 0.5, travel.y - ty, travel.z - tz - 0.5);
    visits.push({ id: to, off });
  };
  // Beside the bowl at home, then against the host's way: they are seldom at one place.
  const [bx, by, bz] = bowlOf('shore');
  client.setPose({ x: bx + 0.5, y: by, z: bz + 2.5, yaw: 0, pitch: 0 }, rig.net.nowMs, true);
  bot.pass(200);
  ROUND.forEach((id, i) => {
    runner.travel(id);
    guestTravels(OTHER_ROUND[i]);
  });
  bot.pass(500);
  return { runner, rig, guest, visits };
}
