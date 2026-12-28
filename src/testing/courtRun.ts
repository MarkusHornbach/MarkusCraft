// Test helper (Story 3, second half, B4): from full stores at home through the Gate Court to the fire room and home by the road, alone or as two.
import type { PlayerRecord } from '../actions/playerRecord';
import { Item } from '../items/items';
import { AFTER_THE_FIRST_HALF } from '../scenarios/registry';
import { playerKeyFromBytes } from '../net/roomCode';
import { STORY_3_FULL } from '../story/story3/half2/full';
import { TASK_2 } from '../story/story3/half2/book';
import { HOME_STAGE_4, IRON_SEEN } from '../story/story3/half2/voicesRoad';
import { deriveSeed, mulberry32 } from '../util/rng';
import { Companion } from './halfPair';
import { type Cell, landMarker } from './landSite';
import { RoadWalker, SWORD_PROGRESS, bowlOf, swordRecord } from './roadRun';
import { hostingBot } from './roomBot';

const at = (name: string): Cell => landMarker(name, STORY_3_FULL).from;

/** With the stores in the chest: the bag full, the key in it. */
export const FULL_STORES = { ...SWORD_PROGRESS, done: [...SWORD_PROGRESS.done, TASK_2.stores] };
export const COURT_FLAGS = [
  ...AFTER_THE_FIRST_HALF,
  ...[IRON_SEEN, HOME_STAGE_4, 'fire.near-used', 'road.gate', 'road.delve'],
];
const MORNING = { ...STORY_3_FULL, time: 0.1 };

export function storedRecord(key = true): PlayerRecord {
  const base = swordRecord();
  const slots = base.slots.map((s) =>
    s?.item === Item.COOKED_MEAT ? { ...s, count: 6 } : !key && s?.item === Item.TOR_KEY ? null : s,
  );
  return { ...base, xp: base.xp + 5, slots };
}

export class CourtWalker extends RoadWalker {
  heartwood = 0;

  /** By the road to the wheel tower, on foot past the last lamp post, and both stones read. */
  toCourt(seed: number): void {
    this.travel('delve');
    // The road always ends beside the same bowl: the beginnings differ from here.
    this.standRound('delve-bowl.fire', seed, 5, 20);
    this.read('court-stone');
    this.read('court-slate');
  }

  /** The fight, and what it gave. */
  beatCourt(): void {
    const before = this.bot.count(Item.HEARTWOOD);
    this.beat('gate-court');
    this.heartwood = this.bot.count(Item.HEARTWOOD) - before;
  }

  openGate(): void {
    this.playTask(this.gate, []);
  }

  private get gate() {
    const task = this.tables.tasks.find((t) => t.id === TASK_2.gate);
    return task ?? this.bot.fail('no gate');
  }

  /** Down the stair, both signs, the bowl. */
  toFire(): void {
    this.read('hall-slate');
    this.read('hall-stone');
    this.use('tor');
  }
}

/** One player from home and back; the seed says where round the bowl it begins. */
export function playCourt(seed: number): CourtWalker {
  const walker = new CourtWalker(MORNING);
  const { bot } = walker;
  bot.session.replaceRecord(storedRecord());
  bot.session.replaceProgress(FULL_STORES);
  bot.session.changeFlags(COURT_FLAGS, []);
  bot.startCreatures();
  walker.standRound('shore.fire', seed, 3, 14);
  walker.toCourt(seed);
  walker.beatCourt();
  walker.openGate();
  walker.toFire();
  return walker;
}

/** Two in a room: both fight, the host turns the key, both use the bowl and go home (a guest at the lock: `courtNet.test.ts`). */
export async function playCourtPair(seed: number) {
  const key = playerKeyFromBytes([96]);
  const [hx, hy, hz] = at('shore.start');
  const pose = { x: hx + 0.5, y: hy, z: hz + 0.5, yaw: 0, pitch: 0 };
  const room = await hostingBot(
    MORNING,
    {
      hostCenter: [Math.floor(hx / 16), Math.floor(hz / 16)],
      hostRecord: storedRecord(),
      progress: FULL_STORES,
      storyState: { flags: new Set(COURT_FLAGS), last: [] },
      guests: [
        { key, name: 'Guest', record: storedRecord(false), pose, lastSeenMs: 0, moveMode: 'walk' },
      ],
      netSeed: seed,
    },
    (story, door) => new CourtWalker(story, door),
  );
  const { runner, rig } = room;
  const { bot } = runner;
  bot.startCreatures();
  runner.standRound('shore.fire', seed, 3, 14);
  const guest = rig.guest({ key });
  const refused = await rig.join(guest, 4000);
  if (refused) throw new Error(`the guest did not come in: ${refused}`);
  bot.clockMs = Math.max(bot.clockMs, rig.net.nowMs);
  const rng = mulberry32(deriveSeed(seed, 41));
  const companion = new Companion(room, guest, rng, Item.IRON_SWORD);
  const runNow = rig.runNow.bind(rig);
  let follows = true;
  rig.runNow = (untilMs) => {
    if (follows) companion.step(rig.net.nowMs);
    runNow(untilMs);
  };
  runner.toCourt(seed);
  runner.beatCourt();
  runner.openGate();
  runner.toFire();
  follows = false;
  // The guest beside the bowl uses it too, and goes home on its own.
  const { client } = guest;
  const [x, y, z] = bowlOf('tor');
  client.setPose({ x: x + 0.5, y, z: z + 2.5, yaw: 0, pitch: 0 }, rig.net.nowMs, true);
  bot.pass(200);
  client.submit({ kind: 'rest', x, y, z, bind: true });
  bot.pass(200);
  client.submit({ kind: 'travel', x, y, z, to: 'shore' });
  bot.pass(200);
  return { runner, rig, guest, companion };
}
