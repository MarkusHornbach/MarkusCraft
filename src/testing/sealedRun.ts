// Test helper (Story 3, second half, B6b): from the Bar Room by the left lever up the stair and home on foot along the burning posts, alone or as two.
import { DARK_CAMP_BASE } from '../creatures/camps';
import type { Cell as BotCell } from '../bot/Bot';
import { rehearse } from '../story/story';
import { STORY_3_FULL } from '../story/story3/half2/full';
import { leverOf } from '../story/story3/half2/choice';
import { HALF2 } from '../story/story3/half2/values';
import { END_SEALED } from '../story/story3/half2/voicesEnd';
import { TASK_2 } from '../story/story3/half2/book';
import { Block } from '../world/blocks';
import type { Cell } from './landSite';
import { OpenWalker, beginInBarRoom, pairInBarRoom } from './openRun';

/** The lamps on the way home, from the Tor's foot over the Works to Lowfire. */
export const POSTS: readonly Cell[] = [
  [254, 52, -18],
  [222, 56, 16],
  [213, 57, 27],
  [142, 57, 59],
  [124, 51, 58],
  [-5, 52, 12],
  [-13, 53, 12],
];
/** So near does the way lead past each. */
const BESIDE = 4;
const NIGHTFALL = [0.55, 0.6] as const;

export class SealedWalker extends OpenWalker {
  /** The most Murklings awake at once since the lever. */
  murklings = 0;

  /** Pulls the left one, as nobody's task tells it to. */
  seal(): void {
    this.pullLever(leverOf('left'));
    this.bot.pass(200);
    if (!this.flags.has(END_SEALED)) this.bot.fail('the left lever did nothing');
    const { afterStep } = this.bot;
    this.bot.afterStep = () => {
      afterStep?.();
      const sim = this.bot.creatures;
      const dark = sim?.creatures.slice(0, sim.count).filter((c) => c.campId >= DARK_CAMP_BASE);
      this.murklings = Math.max(this.murklings, dark?.length ?? 0);
    };
  }

  /** Past every post, which must burn when one comes by. */
  alongPosts(): void {
    const { bot } = this;
    for (const post of POSTS) {
      const [px, , pz] = post;
      const near = (x: number, _y: number, z: number): boolean =>
        Math.hypot(x - px, z - pz) <= BESIDE;
      if (!bot.walkOn(near, undefined, undefined, { x: px, z: pz }))
        bot.fail(`no way on foot to the post at ${post.join()}`);
      const cell: BotCell = [...post];
      if (bot.block(cell) !== Block.KEEPERS_LAMP_LIT) bot.fail(`no light at ${post.join()}`);
    }
  }

  home(): void {
    this.go(this.at('crown-stair.landing'));
    this.go(this.at('tor-crown.before-door'));
    this.alongPosts();
    this.use('shore');
    this.read('shore-slate');
    this.bot.pass(500);
  }

  /** The book is done: nothing asks for the choice any more. */
  get decided(): boolean {
    return this.bot.session.progress.done.includes(TASK_2.decide);
  }

  nightfall(): void {
    this.waitFor(...NIGHTFALL);
  }
}

/** Every second one sets out at nightfall: then the posts are the light. */
export const byNight = (seed: number): boolean => seed % 2 === 0;

export function playSealed(seed: number): SealedWalker {
  rehearse(STORY_3_FULL);
  const walker = beginInBarRoom(new SealedWalker(STORY_3_FULL, HALF2), seed);
  if (byNight(seed)) walker.nightfall();
  walker.seal();
  walker.home();
  return walker;
}

/** The host pulls, both walk home, and the guest uses the bowl for itself. */
export async function playSealedPair(seed: number) {
  const pair = await pairInBarRoom(seed, (story, door) => new SealedWalker(story, HALF2, door));
  const { runner, guest } = pair;
  const { bot } = runner;
  if (byNight(seed)) runner.nightfall();
  runner.seal();
  runner.home();
  bot.pass(3000);
  const [x, y, z] = runner.at('shore.fire');
  guest.client.submit({ kind: 'rest', x, y, z, bind: true });
  bot.pass(500);
  return pair;
}
