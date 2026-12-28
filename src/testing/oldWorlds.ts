// Test helper: worlds of Story 3's first half as a build of version 1 saved them (Story 3 A5), played by the bot. Made by `scripts/oldWorlds.ts`.
import type { Bot } from '../bot/Bot';
import type { Task } from '../progress/tables';
import {
  type ChunkRecord,
  type GuestEntry,
  type WorldMeta,
  encodeChunks,
  encodeMeta,
} from '../save/saveFormat';
import { SAVE_FORMAT_VERSION } from '../game/config';
import { MIDNIGHT_COLD_FLAG, sortedFlags } from '../story/flags';
import { TASK } from '../story/story3/book';
import type { Story } from '../story/story';
import { STORY_3 } from '../story/story3/story3';
import { Keeper } from './keeper';
import { landMarker } from './landSite';
import { hostingBot } from './roomBot';

/** The records of one stored world, as they lie in a store. */
export interface StoredWorld {
  readonly meta: Record<string, unknown>;
  readonly chunks: readonly ChunkRecord[];
}

export const OLD_WORLDS = ['finished', 'chapter4', 'midnight', 'room'] as const;
export type OldWorldId = (typeof OLD_WORLDS)[number];

/** What `Game.currentMeta` writes, for the world a bot plays. */
export function saved(
  id: string,
  bot: Bot,
  guests: readonly GuestEntry[] = [],
  story: Story = STORY_3,
): StoredWorld {
  const { session, world, pose } = bot;
  const meta: WorldMeta = {
    id,
    name: `Old ${id}`,
    seed: bot.seed,
    mode: 'gathering',
    generatorVersion: 5,
    options: null,
    formatVersion: SAVE_FORMAT_VERSION,
    createdMs: 1_800_000_000_000,
    playedMs: 1_800_000_000_000 + Math.round(bot.clockMs),
    time: bot.timeOfDay,
    pose: { ...pose, yaw: 0, pitch: 0 },
    moveMode: 'walk',
    player: { ...session.record, breaking: null },
    guests: [...guests],
    progress: session.progress,
    book: 1,
    story: { id: story.id, version: story.version, base: story.base },
    flags: sortedFlags(session.flags),
  };
  const keys = new Set([...world.edits.keys(), ...world.states.keys()]);
  // As a store keeps it: nothing is shared with the world that goes on.
  return structuredClone({
    meta: encodeMeta(meta),
    chunks: encodeChunks(id, world.edits, keys, world.states),
  });
}

/** Saves on its way: in the middle of chapter 4 (the lamp found, the house open), and at midnight. */
class SavingKeeper extends Keeper {
  readonly saves = new Map<OldWorldId, StoredWorld>();

  protected override playTask(task: Task, stack: readonly string[]): void {
    if (task.id === TASK.house) this.saves.set('chapter4', saved('chapter4', this.bot));
    super.playTask(task, stack);
  }

  protected override askedForRest(): void {
    super.askedForRest();
    if (this.bot.session.flags.has(MIDNIGHT_COLD_FLAG) && !this.saves.has('midnight'))
      this.saves.set('midnight', saved('midnight', this.bot));
  }
}

/** The whole first half alone, with two saves on the way and one at its end. */
export function playAlone(seed: number): Map<OldWorldId, StoredWorld> {
  const player = new SavingKeeper(STORY_3);
  player.playToDoor(seed);
  player.playToKey(seed);
  player.playToMorning();
  player.checkEnd();
  player.saves.set('finished', saved('finished', player.bot));
  return player.saves;
}

/** The first half with a guest at the fire, saved while both are there. */
export async function playInRoom(seed: number): Promise<StoredWorld> {
  const { runner, rig } = await hostingBot(
    STORY_3,
    { hostCenter: [-1, 0] },
    (story, room) => new Keeper(story, room),
  );
  const { bot } = runner;
  const g = rig.guest({ name: 'Guest' });
  if (await rig.join(g, 2000)) throw new Error('the guest did not come in');
  const [x, y, z] = landMarker('shore.fire').from;
  g.client.setPose({ x: x + 0.5, y, z: z + 3.5, yaw: 0, pitch: 0 }, rig.net.nowMs, true);
  await rig.run(500);
  bot.clockMs = rig.net.nowMs;
  runner.playToDoor(seed);
  runner.playToKey(seed);
  runner.playToMorning(() => g.client.submit({ kind: 'rest', x, y, z }));
  await rig.run(1000);
  runner.checkEnd();
  return saved('room', bot, rig.host.guestEntries());
}
