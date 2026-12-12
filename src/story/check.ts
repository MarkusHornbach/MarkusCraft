// The static story check (Kit 1a): ids, limits, flags, areas, triggers and the story's book.
import {
  FLAG_NAME_MAX,
  STORY_AREAS_MAX,
  STORY_TASK_MIN,
  STORY_TRIGGERS_MAX,
  WORLD_HEIGHT,
} from '../game/config';
import { getItemDef } from '../items/items';
import { checkTables } from '../progress/check';
import { FEATURES } from '../progress/tables';
import { isTerrainShape, isTreeDensity } from '../world/generation/worldOptions';
import { type Condition, eachCondition, isTimeRange } from './conditions';
import { isFlagName, onceFlag } from './flags';
import { settableFlags, storyTables, type Story } from './story';
import type { Trigger } from './triggers';

export interface StoryCheck {
  readonly ok: boolean;
  /** One line per problem; any error refuses the story. */
  readonly errors: string[];
  /** Flags set that nothing reads and no task names (the story's test pins this empty). */
  readonly warnings: string[];
}

const STORY_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const STORY_ID_MAX = 24;
const STORY_NAME_MAX = 32;
/** A trigger id leaves room for the `once.` prefix within a flag name. */
const TRIGGER_ID_MAX = FLAG_NAME_MAX - 'once.'.length;

/** The flags a condition reads, split by polarity (under an even or odd number of `not`). */
function polarFlags(rule: Condition, positive: Set<string>, negative: Set<string>, odd = false) {
  if ('all' in rule) for (const r of rule.all) polarFlags(r, positive, negative, odd);
  else if ('any' in rule) for (const r of rule.any) polarFlags(r, positive, negative, odd);
  else if ('not' in rule) polarFlags(rule.not, positive, negative, !odd);
  else if ('flag' in rule) (odd ? negative : positive).add(rule.flag);
}

interface Reads {
  readonly positive: Set<string>;
  readonly negative: Set<string>;
}

function readsOf(trigger: Trigger): Reads {
  const positive = new Set<string>();
  const negative = new Set<string>();
  polarFlags(trigger.when, positive, negative);
  // A `once` trigger's condition requires its implicit flag unset.
  if (trigger.once) negative.add(onceFlag(trigger.id));
  return { positive, negative };
}

/**
 * The trigger rules of plan 6.5. A trigger may not set a flag its own condition needs unset
 * nor clear one it needs set (self-cancelling, apart from its implicit `once` flag). An edge
 * T → U means T's effect can turn U's condition true (T sets a flag U reads, or clears one U
 * reads under `not`); a cycle through a clear edge can flip flags for ever and is refused.
 */
function checkTriggerRules(triggers: readonly Trigger[], errors: string[]): void {
  const reads = triggers.map(readsOf);
  triggers.forEach((t, i) => {
    const r = reads[i];
    for (const f of t.set ?? []) {
      if (r.negative.has(f))
        errors.push(`trigger "${t.id}" sets "${f}", which cancels its own condition`);
    }
    for (const f of t.clear ?? []) {
      if (r.positive.has(f))
        errors.push(`trigger "${t.id}" clears "${f}", which cancels its own condition`);
    }
  });
  const edges: { to: number; clear: boolean }[][] = triggers.map((t) => {
    const out: { to: number; clear: boolean }[] = [];
    reads.forEach((r, j) => {
      if ((t.set ?? []).some((f) => r.positive.has(f))) out.push({ to: j, clear: false });
      if ((t.clear ?? []).some((f) => r.negative.has(f))) out.push({ to: j, clear: true });
    });
    return out;
  });
  const reaches = (from: number, target: number): boolean => {
    const seen = new Set<number>([from]);
    const stack = [from];
    while (stack.length > 0) {
      const at = stack.pop() ?? from;
      if (at === target) return true;
      for (const e of edges[at]) {
        if (!seen.has(e.to)) {
          seen.add(e.to);
          stack.push(e.to);
        }
      }
    }
    return false;
  };
  const named = new Set<string>();
  edges.forEach((list, i) => {
    for (const e of list) {
      if (!e.clear || e.to === i || !reaches(e.to, i)) continue;
      const key = [triggers[i].id, triggers[e.to].id].sort().join(' ');
      if (named.has(key)) continue;
      named.add(key);
      errors.push(`triggers "${triggers[i].id}" and "${triggers[e.to].id}" form a set/clear cycle`);
    }
  });
}

/**
 * The static check of a story (plan 6.6): unit-tested on every entry of `STORIES`. Kit 1b
 * and 1c add placements, the margin rule and signs.
 */
export function checkStory(story: Story): StoryCheck {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (story.id.length > STORY_ID_MAX || !STORY_ID.test(story.id)) {
    errors.push(`bad story id "${story.id}"`);
  }
  if (story.name.length === 0 || story.name.length > STORY_NAME_MAX) errors.push('bad story name');
  if (!Number.isInteger(story.version) || story.version < 1) errors.push('bad story version');
  if (
    story.resetBelow !== undefined &&
    (!Number.isInteger(story.resetBelow) ||
      story.resetBelow < 2 ||
      story.resetBelow > story.version)
  ) {
    errors.push('bad resetBelow');
  }
  if (!Number.isInteger(story.seed) || story.seed < 0 || story.seed > 0xffffffff) {
    errors.push('bad seed');
  }
  const base = story.base;
  if (
    ![2, 3, 4].includes(base.version) ||
    !isTerrainShape(base.options.terrain) ||
    !isTreeDensity(base.options.trees)
  ) {
    errors.push('bad base generator');
  }
  if (!Number.isFinite(story.time) || story.time < 0 || story.time >= 1) errors.push('bad time');
  const [sx, sy, sz] = story.start.at;
  if (![sx, sy, sz].every(Number.isInteger) || sy < 1 || sy >= WORLD_HEIGHT - 1) {
    errors.push('bad start cell');
  }
  if (!Number.isFinite(story.start.yaw)) errors.push('bad start yaw');

  // Areas.
  if (story.areas.length > STORY_AREAS_MAX) errors.push(`more than ${STORY_AREAS_MAX} areas`);
  const areaIds = new Set<string>();
  for (const area of story.areas) {
    if (!isFlagName(area.id)) errors.push(`bad area id "${area.id}"`);
    if (areaIds.has(area.id)) errors.push(`area "${area.id}" is listed twice`);
    areaIds.add(area.id);
    if (area.boxes.length === 0) errors.push(`area "${area.id}" has no box`);
    for (const box of area.boxes) {
      const cells = [...box.from, ...box.to];
      const ys = [box.from[1], box.to[1]];
      if (!cells.every(Number.isInteger) || ys.some((y) => y < 0 || y >= WORLD_HEIGHT)) {
        errors.push(`area "${area.id}" has a box outside the world`);
      }
    }
  }

  // The book (its ids, then `checkTables` with the story's unlocks).
  const tables = storyTables(story);
  const taskIds = new Set(story.book.tasks.map((t) => t.id));
  const chapterIds = new Set(story.book.chapters.map((c) => c.id));
  for (const task of story.book.tasks) {
    if (task.id < STORY_TASK_MIN) errors.push(`task ${task.id} is below ${STORY_TASK_MIN}`);
  }
  const settable = new Set(settableFlags(story));
  for (const task of story.book.tasks) {
    if (task.type === 'flag' && task.flag !== undefined && !settable.has(task.flag)) {
      errors.push(`task ${task.id}: flag "${task.flag}" is never set`);
    }
  }
  const book = checkTables(tables);
  for (const e of book.errors) errors.push(`book: ${e}`);

  // Triggers and the conditions they read.
  if (story.triggers.length > STORY_TRIGGERS_MAX) errors.push('too many triggers');
  const triggerIds = new Set<string>();
  const read = new Set<string>();
  for (const t of story.triggers) {
    if (!isFlagName(t.id) || t.id.length > TRIGGER_ID_MAX) errors.push(`bad trigger id "${t.id}"`);
    if (triggerIds.has(t.id)) errors.push(`trigger "${t.id}" is listed twice`);
    triggerIds.add(t.id);
    for (const f of [...(t.set ?? []), ...(t.clear ?? [])]) {
      if (!isFlagName(f)) errors.push(`trigger "${t.id}": bad flag name "${f}"`);
    }
    if ((t.set ?? []).length === 0 && (t.clear ?? []).length === 0 && !t.once) {
      errors.push(`trigger "${t.id}" changes no flag`);
    }
    checkRule(`trigger "${t.id}"`, t.when);
  }
  // Kit 1b: protection conditions read flags and name areas, tasks and items like triggers.
  for (const area of story.areas) {
    if (area.protect) checkRule(`area "${area.id}" protect`, area.protect);
  }
  checkTriggerRules(story.triggers, errors);
  return finish();

  function checkRule(where: string, rule: Condition): void {
    eachCondition(rule, (r) => {
      if ('flag' in r) {
        read.add(r.flag);
        if (!settable.has(r.flag)) errors.push(`${where}: unknown flag "${r.flag}" (never set)`);
      }
      if ('inArea' in r && !areaIds.has(r.inArea))
        errors.push(`${where}: unknown area "${r.inArea}"`);
      if ('taskDone' in r && !taskIds.has(r.taskDone))
        errors.push(`${where}: unknown task ${r.taskDone}`);
      if ('chapterReached' in r && !chapterIds.has(r.chapterReached)) {
        errors.push(`${where}: unknown chapter ${r.chapterReached}`);
      }
      if ('hasItem' in r && !getItemDef(r.hasItem))
        errors.push(`${where}: unknown item ${r.hasItem}`);
      if ('feature' in r && !FEATURES.includes(r.feature)) errors.push(`${where}: unknown feature`);
      if ('time' in r && !isTimeRange(r.time)) errors.push(`${where}: bad time range`);
      if ('tracked' in r || 'inRoom' in r || 'hasTarget' in r) {
        errors.push(`${where}: a map-only condition`);
      }
    });
  }

  function finish(): StoryCheck {
    const named = new Set(story.book.tasks.flatMap((t) => (t.flag ? [t.flag] : [])));
    for (const f of settable) {
      if (f.startsWith('once.')) continue;
      if (!read.has(f) && !named.has(f)) warnings.push(`flag "${f}" is set but never read`);
    }
    return { ok: errors.length === 0, errors, warnings };
  }
}
