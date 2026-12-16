// Story pacing (Story 2a, plan 6.3 and 8): what a story bot run says about length, levels,
// success gaps, hubs, variety, building and the tour, and the player-time formula.
import {
  BOT_MIN_HEALTH,
  PACING_BUILD_CELLS_MIN,
  PACING_BUILD_CHAPTERS_MIN,
  PACING_BUILD_TASKS_MIN,
  PACING_CHAPTER_KINDS_MIN,
  PACING_CHAPTER_TASKS_MAX,
  PACING_CHAPTER_TASKS_MIN,
  PACING_FARTHEST_MIN,
  PACING_FIGHTS_MIN,
  PACING_FIRST_LEVEL_BY,
  PACING_GAP_MAX_MS,
  PACING_GAP_MEDIAN_MS,
  PACING_KINDS_MIN,
  PACING_LEVEL_GAP_MAX,
  PACING_MAX_MINUTES,
  PACING_MIN_MINUTES,
  PACING_OPEN2_SHARE,
  PACING_OPEN3_SHARE,
  PACING_QUADRANTS_MIN,
  PACING_SAME_KIND_RUN_MAX,
  PACING_START_RECIPES_MAX,
  PACING_TOP_LEVEL_FROM,
  PACING_TOP_LEVEL_TO,
  PACING_TOUR_MIN,
  STORY_HUMAN_FACTOR_HIGH,
  STORY_HUMAN_FACTOR_LOW,
} from '../game/config';
import { speciesById } from '../creatures/species';
import type { ProgressTables, Task } from '../progress/tables';

/** What the timeline records (plan 6.3); every kind counts as a success event (P4). */
export type TimelineKind =
  'taskDone' | 'chapterDone' | 'levelUp' | 'unlocked' | 'firstFind' | 'storyChest' | 'said' | 'xp';

export interface TimelineEvent {
  /** Bot milliseconds since the run started. */
  readonly ms: number;
  readonly kind: TimelineKind;
  /** What happened ("task 1003", "level 3", "recipes 5,6"). */
  readonly detail: string;
}

/** The open chapter's open task count from `ms` on (plan 6.3). */
export interface OpenTasksSample {
  readonly ms: number;
  readonly count: number;
}

/**
 * The kind of a task (plan 6.3.1): an adventure task's type (`reach` for both reach types),
 * a flag task's what the bot did for its flag.
 */
export type TaskKind =
  'mine' | 'craft' | 'place' | 'store' | 'hunt' | 'reach' | 'read' | 'build' | 'chest' | 'story';

/** One finished task of a run, in the order the bot finished them. */
export interface TaskPacing {
  readonly task: number;
  readonly chapter: number;
  readonly kind: TaskKind;
  /** Bot milliseconds at which it was done. */
  readonly ms: number;
  /** The feet cell the bot stood in when it was done (the task's place). */
  readonly at: readonly [number, number, number];
  /** Cells the task built (`blockAt` cells placed, or a `place` task's count). */
  readonly cells: number;
}

/** What `pacingOf` reads from a run (`StoryBotRun` has these fields). */
export interface PacedRun {
  readonly completed: boolean;
  readonly totalMs: number;
  readonly timeline: readonly TimelineEvent[];
  readonly openTasks: readonly OpenTasksSample[];
  readonly tasks: readonly TaskPacing[];
  /** The start's feet cell. */
  readonly start: readonly [number, number, number];
  readonly lowestHealth: number;
  readonly died: string | null;
  readonly lightErrors: number;
}

export interface ChapterPacing {
  readonly chapter: number;
  /** Tasks of the chapter in the book. */
  readonly tasks: number;
  /** Kinds of the chapter's tasks in book order. */
  readonly kinds: readonly TaskKind[];
  readonly buildTasks: number;
  readonly buildCells: number;
}

export interface Pacing {
  readonly totalMs: number;
  /** Level-ups in order (bot ms). */
  readonly levelUps: readonly { readonly level: number; readonly ms: number }[];
  /** The top level of the tables, and whether the run reached it. */
  readonly topLevel: number;
  /** Stretches between success events, the start and the end included (ms). */
  readonly gapMaxMs: number;
  readonly gapMedianMs: number;
  /** Shares of bot time with at least 2 and at least 3 open tasks. */
  readonly open2: number;
  readonly open3: number;
  readonly chapters: readonly ChapterPacing[];
  /** Distinct kinds in the book, and the longest run of one kind in book order. */
  readonly kinds: readonly TaskKind[];
  readonly sameKindRun: number;
  readonly buildTasks: number;
  readonly buildCells: number;
  /** Tasks hunting a hostile species. */
  readonly fights: number;
  /** Straight distances between the places of the tasks in book order, from the start. */
  readonly tour: number;
  /** The largest horizontal distance of a task's place from the start. */
  readonly farthest: number;
  /** Quadrants (around the start) holding a task's place more than 32 blocks away. */
  readonly quadrants: number;
  /** Recipes open at the start (level 1 unlocks). */
  readonly startRecipes: number;
  /** Level-ups that unlock no recipe. */
  readonly emptyLevelUps: readonly number[];
}

/** Places nearer the start than this are not counted towards a direction (P8). */
const QUADRANT_NEAR = 32;

/**
 * The player-time formula (plan 6.3), its only implementation: estimated player minutes =
 * bot milliseconds × factor / 60 000. Story 1: 214 000 ms → 5.0 min at 1.4, 8.9 at 2.5.
 */
export function estimatedPlayerMinutes(botMs: number, factor: number): number {
  return (botMs * factor) / 60_000;
}

function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Whether a task counts as a fight (P10): a hunt of a hostile species. */
function isFight(task: Task): boolean {
  return task.type === 'hunt' && speciesById(task.target)?.hostile === true;
}

/** The pacing of a run against its story's tables (plan 6.3). Pure. */
export function pacingOf(run: PacedRun, tables: ProgressTables): Pacing {
  const total = run.totalMs;
  // Success gaps: from the start through every event to the end.
  const times = run.timeline.map((e) => e.ms).sort((a, b) => a - b);
  // Events at the same moment are one success (a task, its XP and a level-up together).
  const marks = [...new Set([0, ...times.filter((t) => t > 0 && t < total), total])];
  const gaps: number[] = [];
  for (let i = 1; i < marks.length; i++) gaps.push(marks[i] - marks[i - 1]);
  // Open-task shares: each sample holds until the next (the last until the end).
  let open2 = 0;
  let open3 = 0;
  run.openTasks.forEach((s, i) => {
    const until = Math.min(total, run.openTasks[i + 1]?.ms ?? total);
    const span = Math.max(0, until - Math.max(0, s.ms));
    if (s.count >= 2) open2 += span;
    if (s.count >= 3) open3 += span;
  });
  const levelUps = run.timeline
    .filter((e) => e.kind === 'levelUp')
    .map((e) => ({ level: Number(e.detail.replace(/^level /, '')), ms: e.ms }));
  const byTask = new Map(run.tasks.map((t) => [t.task, t]));
  const chapters: ChapterPacing[] = tables.chapters.map((c) => {
    const tasks = tables.tasks.filter((t) => t.chapter === c.id);
    const paced = tasks.flatMap((t) => byTask.get(t.id) ?? []);
    const build = paced.filter((t) => t.kind === 'build' || t.kind === 'place');
    return {
      chapter: c.id,
      tasks: tasks.length,
      kinds: paced.map((t) => t.kind),
      buildTasks: build.length,
      buildCells: build.reduce((n, t) => n + t.cells, 0),
    };
  });
  // Kinds in book order (table order, as the book is played).
  const bookKinds = tables.tasks.flatMap((t) => byTask.get(t.id)?.kind ?? []);
  let run1 = 0;
  let sameKindRun = 0;
  bookKinds.forEach((k, i) => {
    run1 = i > 0 && bookKinds[i - 1] === k ? run1 + 1 : 1;
    sameKindRun = Math.max(sameKindRun, run1);
  });
  // The tour: the places in book order, from the start.
  const [sx, , sz] = run.start;
  let tour = 0;
  let farthest = 0;
  let [px, pz] = [sx, sz];
  const quadrants = new Set<number>();
  for (const t of tables.tasks) {
    const p = byTask.get(t.id);
    if (!p) continue;
    const [x, , z] = p.at;
    tour += Math.hypot(x - px, z - pz);
    [px, pz] = [x, z];
    const d = Math.hypot(x - sx, z - sz);
    farthest = Math.max(farthest, d);
    if (d > QUADRANT_NEAR) quadrants.add((x >= sx ? 0 : 1) + (z >= sz ? 0 : 2));
  }
  const levelRecipes = (level: number): number =>
    tables.recipeUnlocks.filter((u) => 'level' in u.unlock && u.unlock.level === level).length;
  return {
    totalMs: total,
    levelUps,
    topLevel: tables.levels.length,
    gapMaxMs: Math.max(0, ...gaps),
    gapMedianMs: median(gaps),
    open2: total > 0 ? open2 / total : 0,
    open3: total > 0 ? open3 / total : 0,
    chapters,
    kinds: [...new Set(bookKinds)],
    sameKindRun,
    buildTasks: chapters.reduce((n, c) => n + c.buildTasks, 0),
    buildCells: chapters.reduce((n, c) => n + c.buildCells, 0),
    fights: tables.tasks.filter(isFight).length,
    tour,
    farthest,
    quadrants: quadrants.size,
    startRecipes: levelRecipes(1),
    emptyLevelUps: levelUps.filter((l) => levelRecipes(l.level) === 0).map((l) => l.level),
  };
}

/** One criterion of plan section 8 that `pacingOf` can check. */
export interface PacingCheck {
  readonly id: string;
  readonly text: string;
  readonly ok: boolean;
}

/**
 * The criteria of plan section 8 measurable from a run (P1–P8, P10's fights and health,
 * P12); P9 and P11 need the story's data and are checked by its own tests.
 */
export function pacingChecks(p: Pacing, run: PacedRun): PacingCheck[] {
  const B = p.totalMs;
  const fast = estimatedPlayerMinutes(B, STORY_HUMAN_FACTOR_LOW);
  const slow = estimatedPlayerMinutes(B, STORY_HUMAN_FACTOR_HIGH);
  const top = p.levelUps.find((l) => l.level === p.topLevel);
  const levelTimes = [0, ...p.levelUps.map((l) => l.ms)];
  let levelGap = 0;
  for (let i = 1; i < levelTimes.length; i++) {
    levelGap = Math.max(levelGap, levelTimes[i] - levelTimes[i - 1]);
  }
  const last = p.chapters[p.chapters.length - 1];
  const middle = p.chapters.filter((c) => c !== last);
  const buildChapters = p.chapters.filter((c) => c.buildTasks > 0).length;
  const sec = (ms: number): string => `${Math.round(ms / 1000)} s`;
  return [
    {
      id: 'P1',
      text: `length: ${fast.toFixed(0)} min at ${STORY_HUMAN_FACTOR_LOW} ≥ ${PACING_MIN_MINUTES}, ${slow.toFixed(0)} min at ${STORY_HUMAN_FACTOR_HIGH} ≤ ${PACING_MAX_MINUTES}`,
      ok: fast >= PACING_MIN_MINUTES && slow <= PACING_MAX_MINUTES,
    },
    {
      id: 'P2',
      text: `levels: top level ${p.topLevel} at ${top ? ((top.ms / B) * 100).toFixed(0) + ' %' : 'never'}, first level-up at ${p.levelUps[0] ? ((p.levelUps[0].ms / B) * 100).toFixed(0) + ' %' : 'never'}, largest gap ${((levelGap / Math.max(1, B)) * 100).toFixed(0)} %`,
      ok:
        top !== undefined &&
        top.ms >= PACING_TOP_LEVEL_FROM * B &&
        top.ms <= PACING_TOP_LEVEL_TO * B &&
        p.levelUps[0].ms <= PACING_FIRST_LEVEL_BY * B &&
        levelGap <= PACING_LEVEL_GAP_MAX * B,
    },
    {
      id: 'P3',
      text: `unlocks: ${p.startRecipes} recipes at the start (≤ ${PACING_START_RECIPES_MAX}), level-ups without a recipe: ${p.emptyLevelUps.join(', ') || 'none'}`,
      ok: p.startRecipes <= PACING_START_RECIPES_MAX && p.emptyLevelUps.length === 0,
    },
    {
      id: 'P4',
      text: `success gaps: largest ${sec(p.gapMaxMs)} (≤ ${sec(PACING_GAP_MAX_MS)}), median ${sec(p.gapMedianMs)} (≤ ${sec(PACING_GAP_MEDIAN_MS)})`,
      ok: p.gapMaxMs <= PACING_GAP_MAX_MS && p.gapMedianMs <= PACING_GAP_MEDIAN_MS,
    },
    {
      id: 'P5',
      text: `hubs: ≥ 2 open ${(p.open2 * 100).toFixed(0)} %, ≥ 3 open ${(p.open3 * 100).toFixed(0)} %, tasks per chapter ${p.chapters.map((c) => c.tasks).join(' ')}`,
      ok:
        p.open2 >= PACING_OPEN2_SHARE &&
        p.open3 >= PACING_OPEN3_SHARE &&
        middle.every(
          (c) => c.tasks >= PACING_CHAPTER_TASKS_MIN && c.tasks <= PACING_CHAPTER_TASKS_MAX,
        ),
    },
    {
      id: 'P6',
      text: `variety: ${p.kinds.length} kinds (${p.kinds.join(', ')}), fewest per chapter ${Math.min(...p.chapters.map((c) => new Set(c.kinds).size))}, longest run ${p.sameKindRun}`,
      ok:
        p.kinds.length >= PACING_KINDS_MIN &&
        p.chapters.every((c) => new Set(c.kinds).size >= PACING_CHAPTER_KINDS_MIN) &&
        p.sameKindRun <= PACING_SAME_KIND_RUN_MAX,
    },
    {
      id: 'P7',
      text: `building: ${p.buildTasks} tasks, ${p.buildCells} cells, in ${buildChapters} chapters`,
      ok:
        p.buildTasks >= PACING_BUILD_TASKS_MIN &&
        p.buildCells >= PACING_BUILD_CELLS_MIN &&
        buildChapters >= PACING_BUILD_CHAPTERS_MIN,
    },
    {
      id: 'P8',
      text: `exploring: tour ${Math.round(p.tour)} blocks, farthest ${Math.round(p.farthest)}, ${p.quadrants} directions`,
      ok:
        p.tour >= PACING_TOUR_MIN &&
        p.farthest >= PACING_FARTHEST_MIN &&
        p.quadrants >= PACING_QUADRANTS_MIN,
    },
    {
      id: 'P10',
      text: `combat: ${p.fights} fight tasks, lowest health ${run.lowestHealth}, death ${run.died ?? 'none'}`,
      ok: p.fights >= PACING_FIGHTS_MIN && run.lowestHealth >= BOT_MIN_HEALTH && run.died === null,
    },
    {
      id: 'P12',
      text: `the bot completes the book: ${run.completed ? 'yes' : 'no'}, light errors ${run.lightErrors}`,
      ok: run.completed && run.died === null && run.lightErrors === 0,
    },
  ];
}

/** The pacing report in Markdown: the numbers, then the criteria checked ([x] / [ ]). */
export function formatPacing(storyId: string, run: PacedRun, tables: ProgressTables): string {
  const p = pacingOf(run, tables);
  const min = (f: number) => estimatedPlayerMinutes(p.totalMs, f).toFixed(1);
  const lines = [
    `## Pacing of ${storyId}`,
    '',
    `Bot time ${(p.totalMs / 1000).toFixed(0)} s; estimated player time ${min(STORY_HUMAN_FACTOR_LOW)} min (× ${STORY_HUMAN_FACTOR_LOW}) to ${min(STORY_HUMAN_FACTOR_HIGH)} min (× ${STORY_HUMAN_FACTOR_HIGH}).`,
    '',
    `Level-ups: ${p.levelUps.map((l) => `${l.level} at ${(l.ms / 1000).toFixed(0)} s`).join(', ') || 'none'}.`,
    '',
    '| Chapter | Tasks | Kinds | Build tasks | Build cells |',
    '| ---: | ---: | --- | ---: | ---: |',
    ...p.chapters.map(
      (c) =>
        `| ${c.chapter} | ${c.tasks} | ${c.kinds.join(', ')} | ${c.buildTasks} | ${c.buildCells} |`,
    ),
    '',
    '### Criteria (`docs/story-2-plan.md`, section 8; P9 and P11 need the story data)',
    '',
    ...pacingChecks(p, run).map((c) => `- [${c.ok ? 'x' : ' '}] ${c.id} ${c.text}`),
    '',
  ];
  return lines.join('\n');
}
