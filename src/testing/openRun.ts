// Test helper (Story 3, second half, B6a): from the Bar Room by the right lever into the chamber and up to the slate on the Tor's crown, alone or as two.
import type { PlayerRecord } from '../actions/playerRecord';
import { Item } from '../items/items';
import { playerKeyFromBytes } from '../net/roomCode';
import { layoutOf } from '../story/baseLayout';
import { rehearse } from '../story/story';
import { TASK_2 } from '../story/story3/half2/book';
import { STORY_3_FULL } from '../story/story3/half2/full';
import { HALF2 } from '../story/story3/half2/values';
import { deriveSeed, mulberry32 } from '../util/rng';
import { Block } from '../world/blocks';
import { storedRecord } from './courtRun';
import { BAR_FLAGS } from './endingSite';
import { trailing } from './ironRun';
import { FIRE_ROOM_PROGRESS, QuietHallWalker } from './quietHallRun';
import { hostingBot } from './roomBot';

/** Everything of the book but the last task. */
export const BAR_PROGRESS = {
  ...FIRE_ROOM_PROGRESS,
  done: [...FIRE_ROOM_PROGRESS.done, TASK_2.hall, TASK_2.door],
};
/** The points of the whole book: the last choice gives none. */
export const BOOK_XP = 560;
/** The Hall has cost half the food (B5b's tables), so the bag has room for the moss. */
export function barRecord(): PlayerRecord {
  const base = storedRecord(false);
  const slots = base.slots.map((s) => (s?.item === Item.COOKED_MEAT ? { ...s, count: 3 } : s));
  return { ...base, xp: BOOK_XP, slots };
}

export class OpenWalker extends QuietHallWalker {
  /** Somewhere in the Bar Room, by the seed. */
  standInBarRoom(seed: number): void {
    const [x, y, z] = this.at('bar-room.fire');
    const rng = mulberry32(deriveSeed(seed, 1));
    const step = (): number => 1 + Math.floor(rng() * 4);
    this.standAt([x + (seed % 2 === 0 ? step() : -step()), y, z + step()]);
  }

  /** The task as the book tells it: the bot looks for what sets its flag. */
  decide(): void {
    this.playTask(
      this.tables.tasks.find((t) => t.id === TASK_2.decide) ?? this.bot.fail('no choice'),
      [],
    );
    this.bot.pass(200);
  }

  /** Through the last door to the pack, then up the stair to the slate. */
  toCrown(): void {
    for (const item of [Block.EMBERGLASS, Item.SALVE_MOSS, Item.STONE_PICKAXE])
      if (!this.takeFromChest(item)) this.bot.fail(`no ${item} in the pack`);
    this.go(this.at('crown-stair.landing'));
    this.go(this.at('tor-crown.before-door'));
    this.read('crown-slate');
    this.bot.pass(500);
  }
}

export function playOpen(seed: number): OpenWalker {
  rehearse(STORY_3_FULL);
  const walker = new OpenWalker(STORY_3_FULL, HALF2);
  const { bot } = walker;
  bot.session.replaceRecord(barRecord());
  bot.session.replaceProgress(BAR_PROGRESS);
  bot.session.changeFlags(BAR_FLAGS, []);
  bot.startCreatures();
  walker.standInBarRoom(seed);
  walker.decide();
  walker.toCrown();
  return walker;
}

/** The host pulls and goes ahead, the guest behind it. */
export async function playOpenPair(seed: number) {
  const key = playerKeyFromBytes([96]);
  const [x, y, z] = layoutOf(STORY_3_FULL).markers.get('bar-room.fire')?.from ?? [0, 0, 0];
  const pose = { x: x + 2.5, y, z: z + 0.5, yaw: 0, pitch: 0 };
  const { runner, rig } = await hostingBot(
    STORY_3_FULL,
    {
      hostCenter: [Math.floor(x / 16), Math.floor(z / 16)],
      hostRecord: barRecord(),
      progress: BAR_PROGRESS,
      storyState: { flags: new Set(BAR_FLAGS), last: [] },
      guests: [{ key, name: 'Guest', record: barRecord(), pose, lastSeenMs: 0, moveMode: 'walk' }],
      netSeed: seed,
    },
    (story, door) => new OpenWalker(story, HALF2, door),
  );
  const { bot } = runner;
  bot.startCreatures();
  runner.standInBarRoom(seed);
  const guest = rig.guest({ key });
  const refused = await rig.join(guest, 4000);
  if (refused) throw new Error(`the guest did not come in: ${refused}`);
  bot.clockMs = Math.max(bot.clockMs, rig.net.nowMs);
  guest.client.setPose(pose, rig.net.nowMs, true);
  trailing(runner, rig, guest);
  runner.decide();
  runner.toCrown();
  // The guest comes up behind it and reads for itself.
  bot.pass(3000);
  const [sx, sy, sz] = runner.at('tor-crown.slate');
  guest.client.submit({ kind: 'read', x: sx, y: sy, z: sz });
  bot.pass(500);
  return { runner, rig, guest };
}
