// Test helper (unit tests only): the player of Story 3 who goes from the shore to the bunkhouse in every order, by a seed.
import { StoryBot } from '../bot/story';
import { Item } from '../items/items';
import { layoutOf } from '../story/baseLayout';
import { TASK } from '../story/story3/book';
import { STORY_3 } from '../story/story3/story3';
import { CLEFT_CROSSED } from '../story/story3/works';
import { mulberry32 } from '../util/rng';
import { Block } from '../world/blocks';

/** SB section 3: brow, chest and yard in any order; the cleft only behind the yard door. */
const { brow, place, yardDoor, cleft } = TASK;
const ORDERS = [
  { name: 'in the book’s order', tasks: [brow, place, yardDoor, cleft] },
  { name: 'the chest before the Brow', tasks: [place, brow, yardDoor, cleft] },
  { name: 'the yard before the Brow', tasks: [yardDoor, brow, place, cleft] },
  { name: 'the chest last', tasks: [brow, yardDoor, cleft, place] },
  { name: 'the yard and the cleft first', tasks: [yardDoor, cleft, brow, place] },
];
/** Every task up to the bunkhouse. */
export const TASKS_TO_CLEFT = [TASK.bowl, ...(ORDERS[0]?.tasks ?? [])];

/** The story's world is fixed: a seed changes where the player goes first, when, and in which order it plays. */
export class Wanderer extends StoryBot {
  playSeed(seed: number, oak: boolean): void {
    const rng = mulberry32(seed);
    this.bot.pass(rng() * 60_000);
    const [sx, , sz] = layoutOf(STORY_3).start;
    const turn = rng() * 2 * Math.PI;
    const x = sx + Math.cos(turn) * 24;
    const z = sz + Math.sin(turn) * 24;
    // Where water is in the way it goes nowhere and begins at the bowl.
    this.bot.walkOn((a, _y, c) => Math.hypot(a - x, c - z) < 4);
    const order = ORDERS[(seed - 1) % ORDERS.length];
    if (!order) throw new Error('no order');
    // The oak is no task: it is done between two of them, at a place the seed picks.
    // After the yard door: the bot does not heal between two fights as a player would.
    const opened = order.tasks.indexOf(TASK.yardDoor) + 1;
    const oakAt = oak ? opened + Math.floor(rng() * (order.tasks.length + 1 - opened)) : -1;
    [TASK.bowl, ...order.tasks].forEach((id, i) => {
      const task = this.tables.tasks.find((t) => t.id === id);
      // Done early it counts when its chapter opens (SB section 3): only its flag is made.
      if (id === TASK.cleft && this.bot.session.progress.done.length < TASKS_TO_CLEFT.length - 1) {
        this.solveFlag(CLEFT_CROSSED, []);
      } else if (task) this.playTask(task, []);
      // With the bowl burning the player makes what stone allows (storybook, section 7).
      if (id === TASK.bowl) this.makeStoneTools();
      if (i === oakAt) this.takeOak();
      this.betweenTasks(id, seed);
    });
  }

  /** What a player of another kind does after a task. */
  protected betweenTasks(_id: number, _seed: number): void {}

  private makeStoneTools(): void {
    for (const item of [Item.WOODEN_PICKAXE, Item.STONE_PICKAXE, Item.STONE_AXE, Block.FURNACE]) {
      this.bot.obtain(item, 1);
    }
    this.bot.leavePit();
  }

  /** The Old Oak's camp beaten and its box emptied of torches. */
  private takeOak(): void {
    const [bx, , bz] = this.bot.cell;
    this.beat('oak-yard', 'oak.entry');
    if (!this.takeFromChest(Block.TORCH)) throw new Error('no torches in the oak');
    this.takeFromChest(Item.COOKED_MEAT);
    // Back towards where it came from: the bot looks for wood only near by.
    this.bot.walkOn((x, _y, z) => Math.hypot(x - bx, z - bz) < 4, 300_000);
  }
}
