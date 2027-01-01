// Test helper (Story 3, second half, B10): the bot of the first half goes on from a world saved in the middle of chapter 4, up to its first morning.
import { rehearse, storyTables } from '../story/story';
import { TASK } from '../story/story3/book';
import { STORY_3 } from '../story/story3/story3';
import { Keeper } from './keeper';
import type { StoredWorld } from './oldWorlds';
import { openOld } from './openOld';
import { hasPlayed } from './openRun';
import { carry } from './wholeRun';

export class SavedKeeper extends Keeper {
  /** The rest of the house, chapters 5 and 6, the night at home. */
  goOn(seed: number): void {
    this.bot.pass(0);
    for (const task of storyTables(this.story).tasks)
      if (task.id === TASK.house) this.playTask(task, []);
    this.walkInto('inner-front');
    this.playToKey(seed);
    this.playToMorning();
  }
}

/** Opened as this build opens it, then played. */
export function savedToMorning(stored: StoredWorld, seed: number): SavedKeeper {
  rehearse(STORY_3);
  const { world, session, pose, now } = openOld(stored, STORY_3);
  const player = new SavedKeeper({ ...STORY_3, time: now().time });
  carry(world, player.bot.world);
  hasPlayed(player.bot, session.record, session.progress, [...session.flags]);
  Object.assign(player.bot.pose, pose);
  player.goOn(seed);
  return player;
}
