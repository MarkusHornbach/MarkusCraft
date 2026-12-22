// Kit 1a AC1.14, Kit 1b AC2.12 and Story 1a AC1.7: the story bot plays the test stories' books with the real
// story engine.
import { describe, expect, it } from 'vitest';
import { Block } from '../world/blocks';
import { layoutOf } from '../story/baseLayout';
import { compare } from '../story/templates/capture';
import { storyCampsHolding } from '../story/camps';
import { marksShown, protectedBoxes } from '../story/mapItems';
import {
  KIT_ALL,
  KIT_BODY,
  KIT_DARK,
  KIT_PLATES,
  KIT_PROGRESS,
  KIT_SIGNS,
  KIT_ZONES,
} from '../story/testStories';
import { foodCount, withoutFood } from '../hunting/foodLimit';
import { addItems } from '../items/inventory';
import { Item } from '../items/items';
import { RECIPES } from '../items/recipes';
import { inBox } from '../story/areas';
import { STORY_3_TRIAL } from '../story/story3/trial';
import { storyTables } from '../story/story';
import { formatPacing, pacingOf } from './pacing';
import { mapContext } from '../testing/mapContext';
import { BOT_MIN_HEALTH, STORY3_FOOD_MAX } from '../game/config';
import { StoryBot, type StoryBotRun, runStoryBot } from './story';

/** The torch's recipe. */
const TORCH_RECIPE = RECIPES.find((r) => r.result.item === Block.TORCH)?.id;

describe('Kit 1a AC1.14: the story bot', () => {
  it('completes kit-flags: every flag task, every kind of sub-goal, no refusal, light 0', () => {
    const run = runStoryBot('kit-flags');
    expect(run.error).toBeNull();
    expect(run.completed).toBe(true);
    expect([...run.done].sort((a, b) => a - b)).toEqual([1000, 1001, 1002, 1003]);
    expect(run.flags).toEqual(['a.entered', 'b.done', 'evening.seen', 'has.log', 'once.got-log']);
    for (const kind of ['flag', 'taskDone', 'hasItem', 'time', 'inArea', 'any'] as const) {
      expect(run.solved[kind], kind).toBeGreaterThanOrEqual(1);
    }
    expect(run.lightErrors).toBe(0);
  });
});

describe('Kit 1b AC2.12: the story bot in a protected yard', () => {
  it('completes kit-zones through the gate, without a refusal or a protected edit, light 0', () => {
    const run = runStoryBot('kit-zones');
    expect(run.error).toBeNull();
    expect(run.completed).toBe(true);
    expect(run.done).toEqual([1000, 1001]);
    expect(run.flags).toEqual(['has.stone', 'yard.entered']);
    expect(run.lightErrors).toBe(0);
  });

  it('leaves every block of the yard as the template stamped it', () => {
    const runner = new StoryBot(KIT_ZONES);
    runner.play();
    expect(runner.bot.session.progress.done).toEqual([1000, 1001]);
    const yard = layoutOf(KIT_ZONES).placed[0];
    expect(compare(runner.bot, yard).count).toBe(0);
    // It mined: the stone came from outside the protected zone.
    expect(runner.bot.broken).toBeGreaterThan(0);
  });
});

describe('Trial 1a AC1.6: the story bot solves plates', () => {
  it('completes kit-plates: a plate pressed and freed again, the door open, light 0', () => {
    const runner = new StoryBot(KIT_PLATES);
    runner.play();
    expect(runner.bot.session.progress.done).toEqual([1000, 1001]);
    expect(runner.solved.pressed).toBe(2);
    const door = layoutOf(KIT_PLATES).markers.get('yard.door');
    expect(door && runner.bot.block([...door.from])).toBe(Block.AIR);
    expect(runner.bot.world.verifyLight()).toBe(0);
  });

  it('opens the yard door of Story 3 with the morning count, light 0', () => {
    const run = runStoryBot('story-3-trial');
    expect(run.error).toBeNull();
    expect(run.completed).toBe(true);
    expect(run.flags).toContain('yard.open');
    // Trial 1b AC: it beats the yard's camp first, with a sword it made.
    expect(run.solved.campBeaten).toBe(1);
    expect(run.flags).toContain('camp.count-yard.beaten');
    expect(run.solved.pressed).toBe(5);
    expect(run.died).toBeNull();
    expect(run.lightErrors).toBe(0);
  });

  it('Trial 1e AC5.1: from the start by day through every place in order, with torches it made', () => {
    const runner = new StoryBot(STORY_3_TRIAL);
    const { bot } = runner;
    const { markers } = layoutOf(STORY_3_TRIAL);
    const places = [
      ['yard', 'yard.inner'],
      ['walk', 'works.span-1'],
      ['stair', 'works.stair-foot'],
      ['first run', 'works.run-1'],
      ['second run', 'works.run-2'],
      ['bunkhouse', 'works.bunkhouse'],
    ] as const;
    const seen: string[] = [];
    const note = (x: number, y: number, z: number): void => {
      for (const [name, marker] of places) {
        const m = markers.get(marker);
        // The span is floor: the feet are one above it.
        const fy = marker === 'works.span-1' ? y - 1 : y;
        if (m && !seen.includes(name) && inBox(m, x, fy, z)) seen.push(name);
      }
    };
    const walk = bot.walkPath.bind(bot);
    bot.walkPath = (path, steps, speed) => {
      walk(path, steps, speed);
      for (const c of path) note(c.x, c.y, c.z);
    };
    let torches = 0;
    const submit = bot.submit.bind(bot);
    bot.submit = (action) => {
      if (action.kind === 'craft' && action.recipe === TORCH_RECIPE) torches += 4;
      submit(action);
    };
    runner.play();
    expect(seen).toEqual(places.map(([name]) => name));
    expect(torches).toBeGreaterThanOrEqual(4);
    expect(bot.session.progress.done).toEqual([1000, 1001]);
    expect(bot.timeOfDay).toBeLessThan(0.5);
    expect(bot.health.died).toBeNull();
    // Both cups below are lit, and it ran through the dark.
    for (const cup of ['works.under-cup-1', 'works.under-cup-2']) {
      expect(bot.block([...(markers.get(cup)?.from ?? [0, 0, 0])])).toBe(Block.TORCH);
    }
    expect(bot.darkRuns.runs).toBeGreaterThanOrEqual(2);
    expect(bot.world.verifyLight()).toBe(0);
  });
});

describe('Trial 1f: the whole trial', () => {
  it('Trial 1f AC6.4, AC6.5: by day, no death, level 3 with the yard door; every slate and stone is reached', () => {
    const runner = new StoryBot(STORY_3_TRIAL);
    const { bot } = runner;
    expect(bot.session.record.xp).toBe(70);
    runner.play();
    expect(bot.session.progress.done).toEqual([1000, 1001]);
    expect(bot.health.died).toBeNull();
    expect(bot.timeOfDay).toBeLessThan(0.5);
    const door = bot.tasks.find((t) => t.id === 1000);
    const level3 = bot.levelUps.find((l) => l.level === 3);
    expect(level3?.atMs).toBe(door?.atMs);
    // From the bunkhouse back to the gate, reading on the way: nothing is out of reach on foot.
    for (const sign of [...(STORY_3_TRIAL.signs ?? [])].reverse()) runner.walkAndRead(sign);
    expect(runner.solved.read).toBe(STORY_3_TRIAL.signs?.length);
    expect(bot.said).toContain('You copy the old sketch.');
    expect(bot.health.died).toBeNull();
  });
});

describe('Kit 1c: the story bot reads signs', () => {
  it('completes kit-signs: sign A, then sign B, no refusal, light 0', () => {
    const run = runStoryBot('kit-signs');
    expect(run.error).toBeNull();
    expect(run.completed).toBe(true);
    expect(run.done).toEqual([1000, 1001]);
    expect(run.flags).toEqual(['a.read', 'b.read']);
    expect(run.solved.read).toBe(2);
    expect(run.lightErrors).toBe(0);
    expect(KIT_SIGNS.signs?.length).toBe(2);
  });
});

describe('Kit 1c AC3.6: the integration test, every tool in kit-all', () => {
  it('Kit 1c AC3.6 the bot finishes kit-all: area, trigger chain, protection, camp, sign, mark', () => {
    const runner = new StoryBot(KIT_ALL);
    const bot = runner.bot;
    const layout = layoutOf(KIT_ALL);
    const flagsNow = () => mapContext({ flags: bot.session.flags });
    // At the start: the yard is protected, its camp is there, the gate's mark is hidden.
    expect(protectedBoxes(layout.areas, flagsNow()).length).toBe(1);
    expect(storyCampsHolding(KIT_ALL.camps ?? [], layout, flagsNow()).length).toBe(1);
    expect(marksShown(KIT_ALL.marks ?? [], layout, flagsNow())).toEqual([]);
    const gate = layout.markers.get('yard.gate')?.from ?? [0, 0, 0];
    expect(bot.session.protectedAt(gate[0], gate[1], gate[2])).toBe(true);

    runner.play();
    expect(bot.session.progress.done).toEqual([1000, 1001, 1002, 1003]);
    // Every tool was used: an area (inArea), a sign read, the chain of two triggers.
    expect(runner.solved.inArea).toBeGreaterThanOrEqual(2);
    expect(runner.solved.read).toBe(1);
    expect([...bot.session.flags].sort()).toEqual([
      'clue.found',
      'gate.open',
      'meadow.entered',
      'once.open-gate',
      'sign.read',
      'yard.entered',
    ]);
    // The protected area unprotected with the gate, the camp's condition ended, the mark
    // shows at the gate.
    expect(protectedBoxes(layout.areas, flagsNow())).toEqual([]);
    expect(bot.session.protectedAt(gate[0], gate[1], gate[2])).toBe(false);
    expect(storyCampsHolding(KIT_ALL.camps ?? [], layout, flagsNow())).toEqual([]);
    expect(marksShown(KIT_ALL.marks ?? [], layout, flagsNow())).toEqual([
      { x: gate[0], y: gate[1], z: gate[2] },
    ]);
    // Nothing of the yard was changed, no action was refused (the bot fails on one), and
    // the light invariant holds.
    expect(compare(bot, layout.placed[0]).count).toBe(0);
    expect(compare(bot, layout.placed[1]).count).toBe(0);
    expect(bot.world.verifyLight()).toBe(0);
  });

  it('Kit 1c AC3.6 runStoryBot reports kit-all complete with the final flag', () => {
    const run = runStoryBot('kit-all');
    expect(run.error).toBeNull();
    expect(run.completed).toBe(true);
    expect(run.flags).toContain('yard.entered');
    expect(run.lightErrors).toBe(0);
  });
});

describe('Story 1a AC1.7: the story bot with the new tools', () => {
  it('completes kit-extras: chest, socket, notices and the fight, no refusal, light 0', () => {
    const run = runStoryBot('kit-extras');
    expect(run.error).toBeNull();
    expect(run.completed).toBe(true);
    expect(run.done).toEqual([1000, 1001, 1002, 1003]);
    expect(run.flags).toEqual([
      'den.cleared',
      'once.armed',
      'once.fill-socket',
      'socket.lit',
      'sword.taken',
    ]);
    expect(run.solved.blockAt).toBeGreaterThanOrEqual(1);
    expect(run.solved.chest).toBeGreaterThanOrEqual(1);
    expect(run.said).toEqual([
      'Test notice: the socket is filled.',
      'Test notice: the camp is cleared.',
    ]);
    expect(run.lightErrors).toBe(0);
  });

  it('every earlier test story with a book still completes', () => {
    for (const id of ['kit-flags', 'kit-zones', 'kit-templates', 'kit-signs', 'kit-all']) {
      const run = runStoryBot(id);
      expect(run.error, id).toBeNull();
      expect(run.completed, id).toBe(true);
      expect(run.lightErrors, id).toBe(0);
    }
  });
});

/** One run of `kit-progress` shared by its tests (plan 10: a module-level cache). */
let progressCache: StoryBotRun | null = null;
function progressRun(): StoryBotRun {
  progressCache ??= runStoryBot('kit-progress');
  return progressCache;
}

describe('Story 2a AC1.4, AC1.8: the story bot in the natural world', () => {
  it('completes kit-progress: defeats a Cragkeeper, keeps out of natural hostile zones, no death', () => {
    const run = progressRun();
    expect(run.error).toBeNull();
    expect(run.completed).toBe(true);
    expect(run.done).toEqual([1000, 1001, 1002, 1003, 1004, 1005]);
    expect(run.flags).toEqual(['once.supply', 'once.wall', 'supply.taken', 'wall.built']);
    expect(run.solved.blockAt).toBe(6);
    expect(run.solved.chest).toBe(1);
    // Never within a natural hostile camp's zone outside a task that hunts its species.
    expect(run.zoneVisitsSeen).toEqual([]);
    expect(run.zoneVisits).toBe(0);
    expect(run.died).toBeNull();
    expect(run.lowestHealth).toBeGreaterThanOrEqual(BOT_MIN_HEALTH);
    expect(run.lightErrors).toBe(0);
  });

  it('every story with a book still completes (AC1.8)', () => {
    for (const id of ['kit-extras', 'story-1']) {
      const run = runStoryBot(id);
      expect(run.error, id).toBeNull();
      expect(run.completed, id).toBe(true);
      expect(run.lightErrors, id).toBe(0);
    }
  });
});

describe('Story 2a AC1.5, 6.6: the pacing of kit-progress', () => {
  it('the timeline, the open tasks, the task kinds and the report (shape, no tuning numbers)', () => {
    const run = progressRun();
    const ms = run.timeline.map((e) => e.ms);
    expect(ms).toEqual([...ms].sort((a, b) => a - b));
    expect(ms.every((t) => t >= 0 && t <= run.totalMs)).toBe(true);
    for (const kind of [
      'taskDone',
      'chapterDone',
      'levelUp',
      'unlocked',
      'storyChest',
      'said',
      'xp',
    ]) {
      expect(
        run.timeline.some((e) => e.kind === kind),
        kind,
      ).toBe(true);
    }
    expect(run.timeline.filter((e) => e.kind === 'taskDone')).toHaveLength(6);
    // The first chapter opens with its three tasks; the book ends with none open.
    expect(run.openTasks[0]).toEqual({ ms: 0, count: 3 });
    expect(run.openTasks[run.openTasks.length - 1].count).toBe(0);
    expect(run.tasks.map((t) => [t.task, t.kind, t.cells])).toEqual([
      [1000, 'mine', 0],
      [1001, 'build', 6],
      [1002, 'chest', 0],
      [1003, 'craft', 0],
      [1004, 'hunt', 0],
      // Polish 4b: the placing counted ahead while the chapter before was played, so the bot
      // had nothing left to place (was 1 cell).
      [1005, 'place', 0],
    ]);
    const tables = storyTables(KIT_PROGRESS);
    const p = pacingOf(run, tables);
    expect(p.totalMs).toBe(run.totalMs);
    expect(p.startRecipes).toBe(4);
    expect(p.fights).toBe(1);
    // Polish 4b: one cell fewer (the counted-ahead placing, see above).
    expect(p.buildCells).toBe(6);
    expect(p.gapMaxMs).toBeGreaterThan(0);
    expect(p.gapMaxMs).toBeLessThanOrEqual(run.totalMs);
    expect(p.tour).toBeGreaterThanOrEqual(p.farthest);
    const report = formatPacing('kit-progress', run, tables);
    expect(report).toContain('- [x] P12');
    // A test story is no two-hour chapter.
    expect(report).toContain('- [ ] P1');
  });
});

describe('Guide 1a AC1.2: the story bot plays kit-guide', () => {
  it('completes kit-guide: meadow, wall, logs and a hunt, no death, light 0', () => {
    const run = runStoryBot('kit-guide');
    expect(run.error).toBeNull();
    expect(run.completed).toBe(true);
    expect(run.done).toEqual([1000, 1001, 1002, 1003]);
    expect(run.died).toBeNull();
    expect(run.lightErrors).toBe(0);
  });
});

describe('Guide 1b: the story bot plays kit-sites', () => {
  it('completes kit-sites (the hunt beside the build), no death, light 0', () => {
    const run = runStoryBot('kit-sites');
    expect(run.error).toBeNull();
    expect(run.completed).toBe(true);
    expect(run.died).toBeNull();
    expect(run.lightErrors).toBe(0);
  });
});

describe('Trial 1c: the story bot under the body rules', () => {
  it('plays kit-body, eats, feeds the fire once and never waits for its health', () => {
    const runner = new StoryBot(KIT_BODY);
    runner.play();
    const { bot } = runner;
    expect(bot.session.progress.done).toEqual([1000, 1001]);
    expect(foodCount(bot.session.record.slots)).toBeLessThanOrEqual(STORY3_FOOD_MAX);
    const { slots } = bot.session.record;
    const carried = addItems(addItems(slots, Item.COOKED_MEAT, 3).slots, Item.HEARTWOOD, 2).slots;
    bot.session.replaceRecord({ ...bot.session.record, slots: carried, health: 2 });
    // Food first: no wood is burned while it can eat.
    runner.recover();
    expect(bot.fullHealth - bot.session.record.health).toBeLessThan(7);
    expect(runner.fed).toBe(0);
    const { record } = bot.session;
    bot.session.replaceRecord({ ...record, slots: withoutFood(record.slots), health: 2 });
    const before = bot.clockMs;
    const wood = bot.count(Item.HEARTWOOD);
    runner.recover();
    expect(bot.session.record.health).toBe(bot.fullHealth);
    expect(runner.fed).toBe(1);
    expect(bot.count(Item.HEARTWOOD)).toBe(wood - 1);
    // Eating, the walk to the fire and its 15 seconds; not the story's slow regeneration.
    expect((bot.clockMs - before) / 1000).toBeLessThan(60);
    expect(bot.world.verifyLight()).toBe(0);
  });
});

describe('Trial 1d: the story bot crosses the dark', () => {
  it('plays kit-dark from light to light, eats before a run, and gets back', () => {
    const runner = new StoryBot(KIT_DARK);
    runner.play();
    const { bot } = runner;
    expect(bot.session.progress.done).toEqual([1000, 1001, 1002, 1003]);
    expect(bot.darkRuns.steps).toEqual([4, 7, 9]);
    // One, two and three bites; never near death.
    expect(bot.creatures?.stats.strikes).toBe(6);
    expect(bot.darkRuns.eats).toBeGreaterThan(0);
    expect(bot.health.lowest).toBeGreaterThanOrEqual(BOT_MIN_HEALTH);
    const x = bot.cell[0];
    expect(bot.walkOn((cx) => cx <= x - 52)).toBe(true);
    expect(bot.darkRuns.steps).toEqual([4, 7, 9, 9, 7, 4]);
    expect(bot.world.verifyLight()).toBe(0);
  });

  it('does not start a run it cannot bear', () => {
    const runner = new StoryBot(KIT_DARK);
    runner.play();
    const { bot } = runner;
    const { record } = bot.session;
    bot.session.replaceRecord({ ...record, slots: withoutFood(record.slots), health: 5 });
    const x = bot.cell[0];
    expect(() => bot.walkOn((cx) => cx <= x - 15)).toThrow(/too hurt for 9 dark steps/);
    expect(bot.session.record.health).toBe(5);
  });
});
