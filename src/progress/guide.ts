// Guidance of a book (Guide 1a): when the chapter panel opens and what it shows, the tracked
// task's notice, the calm rule and the hint levels (stored as world flags).
import { GUIDE_PANEL_CALM_MS } from '../game/config';
import { firstSentence } from './guideText';
import { type ProgressOutcome, type WorldProgress, openChapter } from './progress';
import { PROGRESS_TABLES, type ProgressTables, type Task } from './tables';
import { type Shown, type TextFn, raw, t, tableText } from '../text/text';

/** The number of hint levels of a task. */
export const HINT_LEVELS = 3;

const NEW_CHAPTER: TextFn<[title: string]> = {
  en: (title) => `New chapter: ${title}`,
  de: (title) => `Neues Kapitel: ${title}`,
};
const HINT_BUTTON: TextFn<[level: number]> = {
  en: (level) => `Hint (${level} of ${HINT_LEVELS})`,
  de: (level) => `Hinweis (${level} von ${HINT_LEVELS})`,
};

/** The world flag that says hint `level` (1–3) of `task` is open. Written only by the hint path. */
export function hintFlag(task: number, level: number): string {
  return `guide.hint.${task}.${level}`;
}

/** How many hint levels of a task are open (0–3, counted from level 1 without a gap). */
export function hintLevelsOpen(flags: ReadonlySet<string>, task: number): number {
  let open = 0;
  while (open < HINT_LEVELS && flags.has(hintFlag(task, open + 1))) open++;
  return open;
}

/** Whether a chapter is reached: the open chapter or one before it (everything, once complete). */
export function chapterReached(
  chapter: number,
  progress: WorldProgress,
  tables: ProgressTables = PROGRESS_TABLES,
): boolean {
  const open = openChapter(progress, tables);
  if (open === null) return true;
  const order = tables.chapters.map((c) => c.id);
  return order.indexOf(chapter) >= 0 && order.indexOf(chapter) <= order.indexOf(open.id);
}

/** What the panel shows: a chapter's page, or the book's ending. */
export type GuideTarget =
  { kind: 'chapter'; chapter: number; finished?: boolean } | { kind: 'ending' };

/** The book has anything to show in the panel (an intro or an ending). */
export function hasGuideTexts(tables: ProgressTables): boolean {
  return tables.ending !== undefined || tables.chapters.some((c) => c.intro !== undefined);
}

/**
 * The page a progress step opens: after a `chapterDone`, the ending if the book is complete
 * and has one, else the chapter that is open now if it has an intro; otherwise null.
 */
export function guideAfter(
  outcomes: readonly ProgressOutcome[],
  progress: WorldProgress,
  tables: ProgressTables = PROGRESS_TABLES,
): GuideTarget | null {
  if (!outcomes.some((o) => o.kind === 'chapterDone')) return null;
  const open = openChapter(progress, tables);
  if (open === null) return tables.ending !== undefined ? { kind: 'ending' } : null;
  return open.intro !== undefined ? { kind: 'chapter', chapter: open.id } : null;
}

/** The page of a newly created world: its first chapter, if it has an intro. */
export function guideAtStart(
  progress: WorldProgress,
  tables: ProgressTables = PROGRESS_TABLES,
): GuideTarget | null {
  const open = openChapter(progress, tables);
  return open?.intro !== undefined ? { kind: 'chapter', chapter: open.id } : null;
}

export interface GuideTaskLine {
  readonly label: Shown;
  /** Only for a finished chapter's page. */
  readonly about?: Shown;
}

export interface GuideContent {
  readonly title: Shown;
  readonly text: Shown;
  readonly tasks: readonly GuideTaskLine[];
}

/**
 * The panel's content: a chapter (title, intro, its task titles; with `withAbout` each task's
 * description too) or the ending (the story's name as the title). Null for an unknown page.
 */
export function guideContent(
  target: GuideTarget,
  tables: ProgressTables,
  storyName: string,
  withAbout = false,
): GuideContent | null {
  if (target.kind === 'ending') {
    return tables.ending === undefined
      ? null
      : { title: tableText(storyName), text: tableText(tables.ending), tasks: [] };
  }
  const chapter = tables.chapters.find((c) => c.id === target.chapter);
  if (!chapter || chapter.intro === undefined) return null;
  const tasks = tables.tasks
    .filter((t) => t.chapter === chapter.id)
    .map((task) =>
      withAbout && task.about !== undefined
        ? { label: tableText(task.label), about: tableText(task.about) }
        : { label: tableText(task.label) },
    );
  return { title: tableText(chapter.title), text: tableText(chapter.intro), tasks };
}

/** The notice line when the notice has to wait for calm: "New chapter: <title>". */
export function newChapterText(target: GuideTarget, tables: ProgressTables): Shown | null {
  if (target.kind !== 'chapter') return null;
  const chapter = tables.chapters.find((c) => c.id === target.chapter);
  return chapter ? t(NEW_CHAPTER, tableText(chapter.title)) : null;
}

/**
 * Whether the panel may open now: the player took no damage in the last `GUIDE_PANEL_CALM_MS`
 * of simulation time (`lastHurtMs` null: never) and no hostile creature is aggroed on them.
 */
export function guideCalm(nowMs: number, lastHurtMs: number | null, aggroed: boolean): boolean {
  if (aggroed) return false;
  return lastHurtMs === null || nowMs - lastHurtMs >= GUIDE_PANEL_CALM_MS;
}

/** The tracked task's notice: "<title> – <first sentence of about>", or the title alone. */
export function trackedNoticeText(task: Task): Shown {
  const label = tableText(task.label);
  if (task.about === undefined) return label;
  return raw(`${label} – ${firstSentence(tableText(task.about))}`);
}

/**
 * The notice for the task the tracker shows now, given the one it showed before (`undefined`:
 * nothing was shown yet, as right after a load: no notice). Null when the task did not change,
 * so a count that moves never speaks again.
 */
export function trackedNotice(before: number | null | undefined, now: Task | null): Shown | null {
  if (before === undefined || now === null || now.id === before) return null;
  return trackedNoticeText(now);
}

/** The label of the hint button: "Hint (1 of 3)" for the next level, null once all are open. */
export function hintButtonText(open: number): Shown | null {
  return open >= HINT_LEVELS ? null : t(HINT_BUTTON, open + 1);
}

/** One task of the open chapter as the quest book's detail area shows it. */
export interface GuideTaskView {
  readonly id: number;
  readonly title: Shown;
  readonly about: Shown | null;
  /** The opened hint texts, level 1 first. */
  readonly hints: readonly Shown[];
  /** The hint button's label, or null (no hints, or all open). */
  readonly button: Shown | null;
  /** Guide 1b: a build task's count, "Planks 3 / 6", or null. */
  readonly count: Shown | null;
}

/** What the quest book adds to the Tasks tab (chapter pages, details, hints). */
export interface GuideBookView {
  /** The book has any guidance text; false: the tab looks as it always did. */
  readonly enabled: boolean;
  /** The open chapter's page, if it has an intro. */
  readonly open: { readonly id: number } | null;
  /** The finished chapters with an intro, in the order of the tab's folded lines. */
  readonly finished: readonly {
    readonly id: number;
    readonly title: Shown;
    readonly page: boolean;
  }[];
  /** The book is complete and has an ending. */
  readonly ending: boolean;
  readonly tasks: readonly GuideTaskView[];
}

const NO_COUNTS: ReadonlyMap<number, Shown> = new Map();

/** The quest book's guidance view for a book, the world's progress and flags. */
export function guideBookView(
  progress: WorldProgress,
  tables: ProgressTables,
  flags: ReadonlySet<string>,
  counts: ReadonlyMap<number, Shown> = NO_COUNTS,
): GuideBookView {
  const enabled = hasGuideTexts(tables) || tables.tasks.some((t) => t.about !== undefined);
  const open = openChapter(progress, tables);
  const finished = tables.chapters
    .filter((c) =>
      tables.tasks.filter((t) => t.chapter === c.id).every((t) => progress.done.includes(t.id)),
    )
    .map((c) => ({ id: c.id, title: tableText(c.title), page: c.intro !== undefined }));
  const tasks = open
    ? tables.tasks
        .filter((t) => t.chapter === open.id)
        .map((task) => {
          const levels = task.hints ? hintLevelsOpen(flags, task.id) : 0;
          return {
            id: task.id,
            title: tableText(task.label),
            about: task.about === undefined ? null : tableText(task.about),
            hints: task.hints ? task.hints.slice(0, levels).map(tableText) : [],
            button: task.hints ? hintButtonText(levels) : null,
            count: counts.get(task.id) ?? null,
          };
        })
    : [];
  return {
    enabled,
    open: open && open.intro !== undefined ? { id: open.id } : null,
    finished,
    ending: open === null && tables.ending !== undefined,
    tasks,
  };
}
