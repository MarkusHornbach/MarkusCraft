// Test helper (unit tests only): the story bot as the host of a room over the memory transport (Story 3 H2).
import { storyStartRecord } from '../actions/storyStart';
import type { Bot, BotOptions, BotRoom } from '../bot/Bot';
import { lightDarkAreas } from '../bot/dark';
import { StoryBot } from '../bot/story';
import { campPlanner } from '../creatures/camps';
import { CreatureSim } from '../creatures/CreatureSim';
import { hostileRulesOf } from '../story/rules';
import type { Story } from '../story/story';
import { Rig, type RigOptions } from './netRig';

export interface HostingBot<B extends StoryBot = StoryBot> {
  runner: B;
  rig: Rig;
}

/** Makes the player of the room (a kind of story bot of the test's own). */
type MakeBot<B> = (story: Story, room: NonNullable<BotOptions['room']>) => B;

/**
 * A story bot whose session is the host's door of an open room. Guests join `rig` before
 * `runner.play()`; each step of the bot's clock runs the room and its guests.
 */
export async function hostingBot(story: Story, options?: RigOptions): Promise<HostingBot>;
export async function hostingBot<B extends StoryBot>(
  story: Story,
  options: RigOptions,
  make: MakeBot<B>,
): Promise<HostingBot<B>>;
export async function hostingBot(
  story: Story,
  options: RigOptions = {},
  make: MakeBot<StoryBot> = (s, room) => new StoryBot(s, room),
): Promise<HostingBot> {
  const held: { rig?: Rig } = {};
  const runner = make(story, (bot, listener): BotRoom => {
    const creatures = new CreatureSim(campPlanner(bot.seed, bot.gen));
    creatures.setHostileRules(hostileRulesOf(story.rules));
    if (story.dark) lightDarkAreas(bot, story);
    const rig = new Rig({
      mode: 'gathering',
      timeouts: false,
      time: story.time,
      ...options,
      story,
      world: bot.world,
      creatures,
      hostRecord: options.hostRecord ?? storyStartRecord(story),
      hostScreen: listener,
    });
    held.rig = rig;
    return { creatures, session: doorOf(rig, bot), timeOfDay: () => rig.host.timeOfDay() };
  });
  const { rig } = held;
  if (!rig) throw new Error('The bot opened no room');
  await rig.open();
  return { runner, rig };
}

function doorOf(rig: Rig, bot: Bot): BotRoom['session'] {
  const { host } = rig;
  const { local } = host;
  /** The room as it is at the bot's clock, with the bot where it stands. */
  const catchUp = (): void => {
    rig.hostPose = { ...bot.pose, yaw: 0, pitch: 0 };
    rig.runNow(bot.clockMs);
  };
  return {
    get record() {
      return local.record;
    },
    get progress() {
      return host.progress;
    },
    get flags() {
      return host.flags;
    },
    get vitals() {
      return host.hostVitals;
    },
    get anyProtection() {
      return local.anyProtection;
    },
    submit: (action) => {
      catchUp();
      local.submit(action);
      // Story 3 A3: the bot stands at the new place from its next step on, as a screen does.
      if (action.kind === 'travel') host.noteHostTeleport();
    },
    fireRoad: () => local.fireRoad(),
    damage: (damage) => host.damage(host.selfId, damage),
    notePose: (y) => local.notePose(y),
    noteTime: catchUp,
    noteStory: (pose) => {
      catchUp();
      local.noteStory(pose);
    },
    protectedAt(x, y, z, edit) {
      return local.protectedAt(x, y, z, edit);
    },
    // The room places them itself.
    storyCamps: () => null,
    // Test doors of a player alone; a room's test uses the rig.
    changeFlags: notInRoom,
    replaceRecord: notInRoom,
    replaceProgress: notInRoom,
  };
}

function notInRoom(): never {
  throw new Error('Not in a room');
}
