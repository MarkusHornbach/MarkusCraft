// The static story check (Kit 1a): ids, limits, flags, areas, triggers and the story's book.
import { appearingCells } from './appearing';
import type { SleepRules, StoryRules } from './rules';
import {
  FLAG_NAME_MAX,
  STORY_APPEARING_CELLS_MAX,
  STORY_APPEARING_MAX,
  STORY_AREAS_MAX,
  STORY_CAMPS_MAX,
  STORY_DARK_MAX,
  STORY_FOOD_MAX,
  STORY_ROOF_UP_MAX,
  STORY_STOPS_MAX,
  STORY_STOP_NAME_MAX,
  DARK_GRID_MAX,
  MURKLING_AWAKE_MAX,
  STORY_CHESTS_MAX,
  STORY_LEVERS_MAX,
  STORY_LIGHT_CELLS_MAX,
  STORY_LOCK_ANSWERS_MAX,
  STORY_LOCKS_MAX,
  CHEST_SLOTS,
  STORY_MARKS_MAX,
  STORY_MARGIN,
  STORY_PLACEMENTS_MAX,
  STORY_SAY_MAX,
  HEALTH_CAP,
  HEALTH_MAX,
  INVENTORY_SLOTS,
  LIGHT_MAX,
  STORY_BLURB_MAX,
  SIGN_LINE_CHARS,
  SIGN_LINES_MAX,
  SIGN_TEXT_MAX,
  SIGN_TEXTS_MAX,
  SIGN_TITLE_MAX,
  STORY_NEWEST_MAX,
  STORY_SIGNS_MAX,
  STORY_TASK_MIN,
  STORY_TRIGGERS_MAX,
  WORLD_HEIGHT,
  WORLD_NAME_MAX,
  SEA_LEVEL,
} from '../game/config';
import { CAMP_SLOTS } from '../creatures/camps';
import { SpeciesId, speciesById } from '../creatures/species';
import { getItemDef, stackSizeOf } from '../items/items';
import { storyChestCell } from './chests';
import { SIDES, farSpots } from '../health/rest';
import { isFood } from '../hunting/food';
import { checkTables } from '../progress/check';
import { FEATURES, LEVELS, PROGRESS_TABLES, type Unlock } from '../progress/tables';
import { getRecipe } from '../items/recipes';
import { getTerrain } from '../world/generation/terrain';
import { isTerrainShape, isTreeDensity } from '../world/generation/worldOptions';
import { AreaIndex, type CellBox, inBox, normalBox } from './areas';
import { gridCells } from '../enemies/darkGrid';
import { layoutOf } from './baseLayout';
import { inGround } from '../creatures/ground';
import { feedCells } from './feeds';
import { cupCells } from './flames';
import { lockCells, lockCode, lockOfCode } from './locks';
import { type StoryCamp, campCell, groundOf } from './camps';
import { markerCells } from './lights';
import { travelStand } from '../health/respawn';
import { MARK_SYMBOLS, markCell } from './mapItems';
import { layerByKey } from '../radar/layers/catalogue';
import { siteOf } from './buildSites';
import { type Condition, eachCondition, isTimeRange } from './conditions';
import { type StoryLayout, overlayBlockAt, refCell } from './layout';
import { type SignVariant, signCell } from './signs';
import {
  BLOCK_TARGETABLE,
  Block,
  BLOCKS,
  isLever,
  isPlaceable,
  isSign,
  isSolid,
} from '../world/blocks';
import type { Text } from '../text/text';
import { TEMPLATE_NAME } from './templates/template';
import {
  FIRE_NEAR_SAID_FLAG,
  FIRE_NEAR_USED_FLAG,
  MIDNIGHT_COLD_FLAG,
  MIDNIGHT_DONE_FLAG,
  campBeatenFlag,
  isFlagName,
  onceFlag,
  roadFlag,
  seenFlag,
} from './flags';
import { settableFlags, storyTables, type Story, type StoryStart } from './story';
import { type Trigger, onlySpeaks } from './triggers';
import { germanProblems } from './texts';

export interface StoryCheck {
  readonly ok: boolean;
  /** One line per problem; any error refuses the story. */
  readonly errors: string[];
  /** Flags set that nothing reads and no task names (the story's test pins this empty). */
  readonly warnings: string[];
}

const STORY_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const STORY_ID_MAX = 24;
/** Story 1b: a story world is named after its story, so a name fits a world's name. */
const STORY_NAME_MAX = WORLD_NAME_MAX;
/** Story 1a: a notice is one line of printable characters (no control characters). */
// eslint-disable-next-line no-control-regex
const SAY_TEXT = /^[^\u0000-\u001f\u007f-\u009f\u2028\u2029]+$/;

/** Guide 1a: `guide.*` flags (opened hints) are written only by the hint path. */
export function isGuideFlag(flag: string): boolean {
  return flag.startsWith('guide.');
}

/** Whether a trigger's `say` is a valid notice (Story 1a). */
export function isSayText(text: string): boolean {
  return text.length <= STORY_SAY_MAX && SAY_TEXT.test(text) && text.trim().length > 0;
}

/**
 * Story rooms a: the leaves that read one player (its feet, inventory or record). In a room a
 * trigger holds when it holds for one player, so a negated one would mean "some player is
 * not …" (decision 4); a camp belongs to the world (decision 10).
 */
const PLAYER_LEAVES = ['inArea', 'hasItem', 'level', 'feature', 'playerRing'] as const;

/** The player leaf kinds a condition reads, in visiting order, each once. */
function playerLeaves(rule: Condition): string[] {
  const out = new Set<string>();
  eachCondition(rule, (r) => {
    for (const kind of PLAYER_LEAVES) if (kind in r) out.add(kind);
  });
  return [...out];
}

/** The player leaf kinds under a `not` anywhere in a condition, each once. */
function negatedPlayerLeaves(rule: Condition): string[] {
  const out = new Set<string>();
  eachCondition(rule, (r) => {
    if ('not' in r) for (const kind of playerLeaves(r.not)) out.add(kind);
  });
  return [...out];
}

/** Story 3 H5: whether a condition can hold only while a lever is pulled. */
function needsPull(rule: Condition): boolean {
  return 'pulled' in rule || ('all' in rule && rule.all.some(needsPull));
}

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
 * Kit 1b (plan 6.6, 6.11): ids, count, every placed box inside the world's height, no two
 * placements overlapping.
 */
function checkPlacements(story: Story, layout: StoryLayout, errors: string[]): void {
  const placements = story.placements ?? [];
  if (placements.length > STORY_PLACEMENTS_MAX) {
    errors.push(`more than ${STORY_PLACEMENTS_MAX} placements`);
  }
  const ids = new Set<string>();
  for (const p of placements) {
    if (!TEMPLATE_NAME.test(p.id)) errors.push(`bad placement id "${p.id}"`);
    if (ids.has(p.id)) errors.push(`placement "${p.id}" is listed twice`);
    ids.add(p.id);
  }
  layout.placed.forEach((p, i) => {
    if (p.box.from[1] < 0 || p.box.to[1] >= WORLD_HEIGHT) {
      errors.push(`placement "${p.id}" lies outside the world`);
    }
    for (const q of layout.placed.slice(i + 1)) {
      if (boxesOverlap(p.box, q.box)) {
        errors.push(`placements "${p.id}" and "${q.id}" overlap`);
      }
    }
  });
  checkMargins(layout, errors);
}

function boxesOverlap(a: CellBox, b: CellBox): boolean {
  return [0, 1, 2].every((k) => a.from[k] <= b.to[k] && b.from[k] <= a.to[k]);
}

/**
 * The margin rule (plan 6.10): the boxes of areas with `protect` must cover every closed
 * marker grown by `STORY_MARGIN` cells horizontally, from its bottom up to the world top.
 * The physics behind the number: `src/story/margin.test.ts`.
 */
function checkMargins(layout: StoryLayout, errors: string[]): void {
  const boxes = layout.areas.filter((a) => a.protect !== undefined).flatMap((a) => a.boxes);
  for (const [name, m] of layout.markers) {
    if (!m.closed) continue;
    const need: CellBox = {
      from: [m.from[0] - STORY_MARGIN, m.from[1], m.from[2] - STORY_MARGIN],
      to: [m.to[0] + STORY_MARGIN, WORLD_HEIGHT - 1, m.to[2] + STORY_MARGIN],
    };
    if (!covered(need, boxes)) {
      errors.push(
        `closed region "${name}": protection does not reach ${STORY_MARGIN} cells around it up to the world top`,
      );
    }
  }
}

/** Whether the use input already does something with a block. */
function hasOwnUse(block: number): boolean {
  return block === Block.CHEST || block === Block.CAMPFIRE || isSign(block) || isLever(block);
}

/** The box around some boxes. */
function boxAround(boxes: readonly CellBox[]): CellBox {
  const all = boxes.map(normalBox);
  const edge = (k: number, of: (...v: number[]) => number, end: 'from' | 'to'): number =>
    of(...all.map((b) => b[end][k]));
  return {
    from: [edge(0, Math.min, 'from'), edge(1, Math.min, 'from'), edge(2, Math.min, 'from')],
    to: [edge(0, Math.max, 'to'), edge(1, Math.max, 'to'), edge(2, Math.max, 'to')],
  };
}

function eachCell(box: CellBox, see: (x: number, y: number, z: number) => void): void {
  const { from, to } = normalBox(box);
  for (let y = from[1]; y <= to[1]; y++)
    for (let z = from[2]; z <= to[2]; z++) for (let x = from[0]; x <= to[0]; x++) see(x, y, z);
}

/** Whether every cell of `need` lies in one of `boxes`. */
function covered(need: CellBox, boxes: readonly CellBox[]): boolean {
  const near = boxes.filter((b) => boxesOverlap(b, need));
  if (near.length === 0) return false;
  for (let y = need.from[1]; y <= need.to[1]; y++) {
    for (let z = need.from[2]; z <= need.to[2]; z++) {
      for (let x = need.from[0]; x <= need.to[0]; x++) {
        if (!near.some((b) => inBox(b, x, y, z))) return false;
      }
    }
  }
  return true;
}

/** Story 2a (plan 6.2): a story world has guard camps on base 4 with natural camps. */
export function storyHasGuards(story: Story): boolean {
  return story.base.version === 4 && story.naturalCamps;
}

/**
 * Story 2a (plan 6.1): a story's own unlock table names known recipes and features once
 * each, levels of the adventure's level table and tasks of the story's book.
 */
function checkUnlocks(story: Story, taskIds: ReadonlySet<number>, errors: string[]): void {
  const own = story.recipes;
  if (own === 'all' || own === 'adventureLevels') return;
  const levels = PROGRESS_TABLES.levels.length;
  const unlockOk = (where: string, unlock: Unlock): void => {
    if ('level' in unlock) {
      if (!Number.isInteger(unlock.level) || unlock.level < 1 || unlock.level > levels) {
        errors.push(`${where}: level ${unlock.level} is not 1–${levels}`);
      }
    } else if ('task' in unlock && !taskIds.has(unlock.task)) {
      errors.push(`${where}: task ${unlock.task} is not in the book`);
    }
  };
  const recipes = new Set<number>();
  for (const { recipe, unlock } of own.unlocks) {
    const where = `unlock of recipe ${recipe}`;
    if (!getRecipe(recipe)) errors.push(`${where}: unknown recipe`);
    if (recipes.has(recipe)) errors.push(`${where}: named twice`);
    recipes.add(recipe);
    unlockOk(where, unlock);
  }
  const features = new Set<string>();
  for (const { feature, unlock } of own.features ?? []) {
    const where = `unlock of feature "${feature}"`;
    if (!FEATURES.includes(feature)) errors.push(`${where}: unknown feature`);
    if (features.has(feature)) errors.push(`${where}: named twice`);
    features.add(feature);
    unlockOk(where, unlock);
  }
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
  if (story.name.en.length === 0 || story.name.en.length > STORY_NAME_MAX)
    errors.push('bad story name');
  const blurb = story.blurb?.en;
  if (
    blurb !== undefined &&
    (blurb.length > STORY_BLURB_MAX || !SAY_TEXT.test(blurb) || blurb.trim().length === 0)
  )
    errors.push(`story blurb must be 1–${STORY_BLURB_MAX} printable characters`);
  if (story.listed && story.blurb === undefined) errors.push('a listed story needs a blurb');
  // Language 1c: a listed story is there in both languages; the others may be English only.
  if (story.listed) errors.push(...germanProblems(story));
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
  // Kit 1b: placements, markers and resolved boxes (the layout over the base terrain).
  const layout = layoutOf(story);
  for (const e of layout.errors) errors.push(e);
  checkPlacements(story, layout, errors);
  const [sx, sy, sz] = layout.start;
  if (![sx, sy, sz].every(Number.isInteger) || sy < 1 || sy >= WORLD_HEIGHT - 1) {
    errors.push('bad start cell');
  }
  if (!Number.isFinite(story.start.yaw)) errors.push('bad start yaw');

  // Areas.
  if (story.areas.length > STORY_AREAS_MAX) errors.push(`more than ${STORY_AREAS_MAX} areas`);
  const areaIds = new Set<string>();
  for (const area of layout.areas) {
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

  for (const field of ['campsKeepOut', 'enemiesKeepOut', 'mapNarrow'] as const) {
    for (const id of story[field] ?? []) {
      if (!areaIds.has(id)) errors.push(`${field}: unknown area "${id}"`);
    }
  }
  if (story.outlinesSeen) {
    for (const { id } of story.areas) {
      if (!isFlagName(seenFlag(id))) errors.push(`area "${id}": id too long for its flag`);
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
  // Trial 1b: written only when the camp is beaten.
  const beatable = new Set(
    (story.camps ?? []).filter((c) => c.ground !== undefined).map((c) => campBeatenFlag(c.id)),
  );
  for (const task of story.book.tasks) {
    if (task.flag !== undefined && isGuideFlag(task.flag)) {
      errors.push(`task ${task.id}: flag "${task.flag}" is reserved (guide.)`);
    }
    if (task.type === 'flag' && task.flag !== undefined && !settable.has(task.flag)) {
      errors.push(`task ${task.id}: flag "${task.flag}" is never set`);
    }
  }
  // Story 1a: a hunt task needs a camp of its species where the generator has none.
  if (!story.naturalCamps) {
    for (const task of story.book.tasks) {
      if (task.type !== 'hunt') continue;
      if (!(story.camps ?? []).some((c) => c.species === task.target)) {
        errors.push(`task ${task.id}: no story camp of species ${task.target} to hunt`);
      }
    }
  }
  checkUnlocks(story, taskIds, errors);
  // Story 2a (plan 6.2): the Cragkeeper lives only in guard camps (a chamber).
  const guards = storyHasGuards(story);
  for (const task of story.book.tasks) {
    if (task.type === 'hunt' && task.target === SpeciesId.CRAGKEEPER && !guards) {
      errors.push(`task ${task.id}: no guard camps to hunt species ${task.target}`);
    }
    if (task.mapTarget?.kind === 'buildSite' && !siteOf(story, task.id)) {
      errors.push(`task ${task.id}: mapTarget buildSite on a task without a building site`);
    }
    if (task.mapTarget?.kind === 'guardCamp' && !guards) {
      errors.push(`task ${task.id}: mapTarget guardCamp in a story without guard camps`);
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
      if (isGuideFlag(f)) errors.push(`trigger "${t.id}": flag "${f}" is reserved (guide.)`);
      if (beatable.has(f)) errors.push(`trigger "${t.id}": flag "${f}" is a beaten camp's`);
    }
    if ((t.set ?? []).length === 0 && (t.clear ?? []).length === 0 && !t.once) {
      // Story 3 H5: an asking lever's answer may be words alone.
      if (!onlySpeaks(t) || !needsPull(t.when)) errors.push(`trigger "${t.id}" changes no flag`);
    }
    // Story 1a: one printable line (a trigger that only clears may speak too).
    if (t.say !== undefined && !isSayText(t.say.en)) {
      errors.push(`trigger "${t.id}": say must be 1–${STORY_SAY_MAX} printable characters`);
    }
    checkRule(`trigger "${t.id}"`, t.when);
    for (const kind of negatedPlayerLeaves(t.when)) {
      errors.push(`trigger "${t.id}": not over a player leaf (${kind})`);
    }
  }
  // Kit 1b: protection conditions read flags and name areas, tasks and items like triggers.
  for (const area of story.areas) {
    if (area.protect) {
      checkRule(`area "${area.id}" protect`, area.protect);
      noBlockAt(`area "${area.id}" protect`, area.protect);
    }
  }
  checkCamps(story, layout);
  checkDark(story, layout);
  checkMarks(story, layout);
  checkSigns(story, layout);
  checkNewest(story);
  checkStart(story.start);
  checkChests(story, layout);
  checkKeepsakes(story);
  checkOpenCells(layout);
  checkAppearing(story, layout);
  checkFeeds(story, layout);
  checkFlames(story, layout);
  checkLevers(story, layout);
  checkResettle(story, layout);
  checkNews(story);
  checkLocks(story, layout);
  checkRoad(story, layout);
  checkMapLayers(story);
  checkRules(story.rules ?? {});
  checkTriggerRules(story.triggers, errors);
  return finish();

  // Kit 1b: map marks.
  function checkMarks(s: Story, l: StoryLayout): void {
    const marks = s.marks ?? [];
    if (marks.length > STORY_MARKS_MAX) errors.push(`more than ${STORY_MARKS_MAX} marks`);
    const ids = new Set<string>();
    for (const mark of marks) {
      const where = `mark "${mark.id}"`;
      if (!isFlagName(mark.id)) errors.push(`bad mark id "${mark.id}"`);
      if (ids.has(mark.id)) errors.push(`${where} is listed twice`);
      ids.add(mark.id);
      if (!MARK_SYMBOLS.includes(mark.symbol)) errors.push(`${where}: unknown symbol`);
      if (!markCell(mark, l)) errors.push(`${where}: unknown marker "${String(mark.at)}"`);
      if (mark.tasks === undefined && mark.reveal === undefined) {
        errors.push(`${where}: needs tasks or a reveal rule`);
      }
      if (mark.show !== undefined && mark.tasks === undefined) {
        errors.push(`${where}: show needs tasks`);
      }
      if (mark.show !== undefined && mark.show !== 'tracked' && mark.show !== 'open') {
        errors.push(`${where}: unknown show "${String(mark.show)}"`);
      }
      for (const id of mark.tasks ?? []) {
        if (!taskIds.has(id)) errors.push(`${where}: unknown task ${id}`);
      }
      if (mark.reveal) {
        checkRule(where, mark.reveal);
        noBlockAt(where, mark.reveal);
      }
    }
  }

  /** Story 3 H5: the story's own rules for layers of the map's catalogue. */
  function checkMapLayers(s: Story): void {
    for (const [key, rule] of Object.entries(s.mapLayers ?? {})) {
      const where = `map layer "${key}"`;
      const layer = layerByKey(key);
      if (!layer) errors.push(`${where}: no such layer`);
      if (layer?.forced) errors.push(`${where}: it does not follow a reveal rule`);
      checkRule(where, rule);
      noBlockAt(where, rule);
    }
  }

  /**
   * Story 1a: `blockAt` only where the session evaluates with the world's blocks. Camps are
   * looked at on flag changes only; marks and protected boxes are drawn by the map, which
   * has no block reader. A trigger that sets a flag stands in.
   */
  function noBlockAt(where: string, rule: Condition): void {
    eachCondition(rule, (r) => {
      if ('blockAt' in r) errors.push(`${where}: blockAt only in triggers and signs`);
      if ('pressed' in r) errors.push(`${where}: pressed only in triggers, signs and appearing`);
      for (const kind of ['covered', 'blockIn', 'foodIn', 'lightAt', 'anyIn'])
        if (kind in r) errors.push(`${where}: ${kind} only where the session looks`);
    });
  }

  /** Story 3 A2: feeds and sleep are judged on the screen too, which knows neither light nor crowd. */
  function noLight(where: string, rule: Condition): void {
    eachCondition(rule, (r) => {
      for (const kind of ['lightAt', 'anyIn'])
        if (kind in r) errors.push(`${where}: ${kind} only through a trigger's flag`);
    });
  }

  /** Trial 1a: named cells lie in their protected area, once each, with placeable blocks. */
  function checkOpenCells(l: StoryLayout): void {
    for (const area of l.areas) {
      const seen = new Set<string>();
      for (const o of area.open ?? []) {
        const [x, y, z] = o.at;
        const where = `area "${area.id}": open cell ${o.at.join(',')}`;
        if (!area.protect) errors.push(`${where}: the area is not protected`);
        if (!area.boxes.some((b) => inBox(b, x, y, z))) errors.push(`${where} lies outside it`);
        if (seen.has(o.at.join(','))) errors.push(`${where} is listed twice`);
        seen.add(o.at.join(','));
        if (o.blocks === 'any') continue;
        if (o.blocks.length === 0 || !o.blocks.every(isPlaceable)) {
          errors.push(`${where}: needs placeable blocks`);
        }
      }
    }
  }

  /**
   * Trial 1a: appearing blocks: cells a template writes, in protected areas, no cell twice nor
   * where a player may build (nor right below), never on a plate; world leaves only, and a
   * `blockAt` leaf reads a template's cell that is not an appearing one itself.
   */
  function checkAppearing(s: Story, l: StoryLayout): void {
    const list = s.appearing ?? [];
    if (list.length > STORY_APPEARING_MAX)
      errors.push(`more than ${STORY_APPEARING_MAX} appearing`);
    const guarded = l.areas.filter((a) => a.protect !== undefined);
    const open = new Set(guarded.flatMap((a) => (a.open ?? []).map((o) => o.at.join(','))));
    const ids = new Set<string>();
    const taken = new Map<string, string>();
    for (const entry of list) {
      const where = `appearing "${entry.id}"`;
      if (!isFlagName(entry.id)) errors.push(`bad appearing id "${entry.id}"`);
      if (ids.has(entry.id)) errors.push(`${where} is listed twice`);
      ids.add(entry.id);
      if (!BLOCKS[entry.block] || entry.block === Block.CHEST || entry.block === Block.WATER) {
        errors.push(`${where}: cannot show block ${entry.block}`);
      }
      const cells = appearingCells(entry, l);
      if (!cells) errors.push(`${where}: unknown marker "${String(entry.at)}"`);
      if ((cells?.length ?? 0) > STORY_APPEARING_CELLS_MAX) {
        errors.push(`${where}: more than ${STORY_APPEARING_CELLS_MAX} cells`);
        continue;
      }
      for (const [x, y, z] of cells ?? []) {
        const key = `${x},${y},${z}`;
        const base = overlayBlockAt(l, x, y, z);
        if (base === null || base === Block.CHEST) {
          errors.push(`${where}: no template block to show again at ${key}`);
        }
        if (!guarded.some((a) => a.boxes.some((b) => inBox(b, x, y, z)))) {
          errors.push(`${where}: ${key} is not in a protected area`);
        }
        if (taken.has(key)) errors.push(`${where}: ${key} also belongs to "${taken.get(key)}"`);
        taken.set(key, entry.id);
        if (open.has(key) || open.has(`${x},${y + 1},${z}`)) {
          errors.push(`${where}: ${key} is in or under an open cell`);
        }
        if (overlayBlockAt(l, x, y - 1, z) === Block.PLATE) {
          errors.push(`${where}: ${key} would press a plate`);
        }
      }
    }
    for (const entry of list) {
      const where = `appearing "${entry.id}"`;
      checkRule(where, entry.when);
      for (const kind of playerLeaves(entry.when)) {
        errors.push(`${where}: when reads a player leaf (${kind})`);
      }
      eachCondition(entry.when, (r) => {
        // Unknown light must change nothing: triggers keep their flags, a block would go back.
        if ('lightAt' in r) errors.push(`${where}: lightAt only through a trigger's flag`);
        const cell = 'blockAt' in r ? refCell(r.blockAt, l) : null;
        if (!cell) return;
        if (taken.has(cell.join(','))) errors.push(`${where}: blockAt reads an appearing cell`);
        if (overlayBlockAt(l, cell[0], cell[1], cell[2]) === null) {
          errors.push(`${where}: blockAt reads a cell outside every template`);
        }
      });
    }
  }

  /**
   * Story 3 H4: a feed's cells lie in a protected area (so they take nothing else) and are free
   * after stamping; its flags are ordinary ones.
   */
  function checkFeeds(s: Story, l: StoryLayout): void {
    const guarded = l.areas.filter((a) => a.protect !== undefined).flatMap((a) => a.boxes);
    for (const feed of s.feeds ?? []) {
      const where = `feed "${feed.at}"`;
      if (!isPlaceable(feed.block)) errors.push(`${where}: needs a placeable block`);
      checkRule(where, feed.when);
      noLight(where, feed.when);
      const flags = [...(feed.sets ?? []), ...(feed.clears ?? [])];
      if (flags.length === 0) errors.push(`${where} changes no flag`);
      for (const f of flags)
        if (!isFlagName(f) || isGuideFlag(f)) errors.push(`${where}: bad flag "${f}"`);
      const cells = feedCells(feed, l);
      if (!cells) {
        errors.push(`${where}: unknown marker`);
        continue;
      }
      if (!covered(cells, guarded)) errors.push(`${where}: not all in a protected area`);
      eachCell(cells, (x, y, z) => {
        const block = overlayBlockAt(l, x, y, z);
        if (block !== Block.AIR && block !== Block.CAMPFIRE)
          errors.push(`${where}: ${x},${y},${z} is not free`);
      });
    }
  }

  /**
   * Story 3 A2: at least two cups, one open cell each that takes the block, in one flame only and
   * no appearing cell; at most one burns after stamping, or a new world would start with two.
   */
  function checkFlames(s: Story, l: StoryLayout): void {
    const shown = (s.appearing ?? []).flatMap((a) => appearingCells(a, l) ?? []);
    const taken = new Set(shown.map((c) => c.join(',')));
    const zones = new AreaIndex(l.areas);
    (s.oneFlame ?? []).forEach((flame, i) => {
      const where = `one flame ${i}`;
      if (!isPlaceable(flame.block) || flame.block === Block.CHEST)
        errors.push(`${where}: cannot burn block ${flame.block}`);
      if (s.keepsakes?.some((k) => k.item === flame.block))
        errors.push(`${where}: its block is a keepsake, and what goes out is used up`);
      if (flame.cups.length < 2) errors.push(`${where}: needs two cups or more`);
      for (const cup of flame.cups) {
        const cells = markerCells(cup, l);
        if (cells.length !== 1) {
          errors.push(`${where}: "${cup}" is no marker of one cell`);
          continue;
        }
        const [cell] = cells;
        if (!zones.isOpen(...cell, flame.block))
          errors.push(`${where}: "${cup}" is no open cell for its block`);
        if (taken.has(cell.join(','))) errors.push(`${where}: the cell of "${cup}" is taken`);
        taken.add(cell.join(','));
      }
      const lit = cupCells(flame, l).filter((c) => overlayBlockAt(l, ...c) === flame.block);
      if (lit.length > 1) errors.push(`${where}: more than one burns in a new world`);
    });
  }

  /**
   * Story 3 H5: a lever block in each cell after stamping, once each; one that springs back is down,
   * has a marker's name for `pulled` and is no appearing cell. In place of one that stays a solid
   * block may appear (B6a): it can be pulled no more.
   */
  function checkLevers(s: Story, l: StoryLayout): void {
    const levers = s.levers ?? [];
    if (levers.length > STORY_LEVERS_MAX) errors.push(`more than ${STORY_LEVERS_MAX} levers`);
    const shown = new Map(
      (s.appearing ?? []).flatMap((a) =>
        (appearingCells(a, l) ?? []).map((c) => [c.join(','), a.block] as const),
      ),
    );
    const seen = new Set<string>();
    for (const lever of levers) {
      const where = `lever "${String(lever.at)}"`;
      const cell = refCell(lever.at, l);
      if (!cell) {
        errors.push(`${where}: unknown marker`);
        continue;
      }
      const block = overlayBlockAt(l, cell[0], cell[1], cell[2]);
      if (block === null || !isLever(block)) errors.push(`${where}: no lever after stamping`);
      const over = shown.get(cell.join(','));
      const gives = !lever.springs && over !== undefined && isSolid(over) && !isLever(over);
      if (seen.has(cell.join(',')) || (over !== undefined && !gives))
        errors.push(`${where}: its cell is taken`);
      seen.add(cell.join(','));
      if (!lever.springs) continue;
      if (typeof lever.at !== 'string') errors.push(`${where}: springs needs a marker`);
      if (block === Block.LEVER_UP) errors.push(`${where}: springs back, so it starts down`);
    }
  }

  /**
   * Story 3 A1: a lock's cells show a block one can aim at that does nothing else, once each and
   * where nobody edits; a key belongs to flags that only this lock sets; the last answer always holds.
   */
  function checkLocks(s: Story, l: StoryLayout): void {
    const locks = s.locks ?? [];
    if (locks.length > STORY_LOCKS_MAX) errors.push(`more than ${STORY_LOCKS_MAX} locks`);
    const guarded = l.areas.filter((a) => a.protect !== undefined);
    const open = new Set(guarded.flatMap((a) => (a.open ?? []).map((o) => o.at.join(','))));
    const others = new Set([
      ...settableFlags({ ...s, locks: [] }),
      ...s.triggers.flatMap((t) => t.clear ?? []),
      ...(s.feeds ?? []).flatMap((f) => f.clears ?? []),
    ]);
    const always = guarded.filter((a) => a.protect && 'always' in a.protect);
    const shows = (s.appearing ?? []).flatMap((a) =>
      (appearingCells(a, l) ?? []).map((c) => [c.join(','), a.block] as const),
    );
    const ids = new Set<string>();
    const taken = new Set<string>();
    for (const lock of locks) {
      const where = `lock "${lock.id}"`;
      // A room tells an answer by its code, which travels as a flag's name does.
      const code = lockCode(lock.id, Math.max(0, lock.answers.length - 1));
      if (!isFlagName(code) || lockOfCode(code) === null) errors.push(`${where}: bad id`);
      if (ids.has(lock.id)) errors.push(`${where} is listed twice`);
      ids.add(lock.id);
      const cells = lockCells(lock, l);
      if (!cells) errors.push(`${where}: unknown marker "${lock.at}"`);
      else {
        if (
          !covered(
            cells,
            guarded.flatMap((a) => a.boxes),
          )
        )
          errors.push(`${where}: not all in a protected area`);
        eachCell(cells, (x, y, z) => {
          const key = `${x},${y},${z}`;
          const block = overlayBlockAt(l, x, y, z);
          if (block === null || BLOCK_TARGETABLE[block] !== 1 || hasOwnUse(block))
            errors.push(`${where}: ${key} shows no block to use`);
          else if (
            BLOCKS[block].breakable &&
            !always.some((a) => a.boxes.some((b) => inBox(b, x, y, z)))
          )
            errors.push(`${where}: ${key} can be broken while the protection is off`);
          // Covered is what shows another block.
          if (shows.some(([k, id]) => k === key && id === block))
            errors.push(`${where}: ${key} is covered by its own block`);
          if (open.has(key)) errors.push(`${where}: ${key} is an open cell`);
          if (taken.has(key)) errors.push(`${where}: ${key} belongs to another lock`);
          taken.add(key);
        });
      }
      const sets = lock.sets ?? [];
      if (lock.item === undefined) {
        if (sets.length > 0 || lock.when) errors.push(`${where}: sets and when need an item`);
      } else {
        if (!getItemDef(lock.item)) errors.push(`${where}: unknown item ${lock.item}`);
        else if (!s.keepsakes?.some((k) => k.item === lock.item))
          warnings.push(`${where}: its item is no keepsake, so it can get lost`);
        if (sets.length === 0) errors.push(`${where}: its item changes no flag`);
      }
      for (const f of sets) {
        if (!isFlagName(f) || isGuideFlag(f)) errors.push(`${where}: bad flag "${f}"`);
        // Set means opened, for good: nothing else may say so or take it back.
        if (others.has(f)) errors.push(`${where}: flag "${f}" is also changed elsewhere`);
        others.add(f);
      }
      if (lock.when) {
        checkRule(where, lock.when);
        // The screen judges it too, for the hint under the crosshair.
        noBlockAt(where, lock.when);
      }
      if (lock.answers.length > STORY_LOCK_ANSWERS_MAX)
        errors.push(`${where}: more than ${STORY_LOCK_ANSWERS_MAX} answers`);
      lock.answers.forEach((answer, i) => {
        if (!isSayText(answer.say.en)) errors.push(`${where}: bad answer ${i}`);
        if (answer.if) checkRule(`${where} answer ${i}`, answer.if);
      });
      const last = lock.answers.at(-1);
      if (!last || last.if) errors.push(`${where}: the last answer must always hold`);
    }
  }

  /**
   * Story 3 A3: two bowls or more, a burning cell each that nobody can break and that has room beside
   * it, told by the world alone; nothing but the use of a bowl sets its flag.
   */
  function checkRoad(s: Story, l: StoryLayout): void {
    const road = s.fireRoad;
    if (!road) return;
    if (s.campfires === false) errors.push('fire road: the story allows no campfires');
    if (road.stops.length < 2 || road.stops.length > STORY_STOPS_MAX)
      errors.push(`fire road: needs 2–${STORY_STOPS_MAX} stops`);
    checkWorldRule('fire road', 'when', road.when);
    if (road.ended) {
      checkWorldRule('fire road', 'ended', road.ended.when);
      if (!isSayText(road.ended.say.en)) errors.push('fire road: bad words for its end');
    }
    const { fireRoad: _, ...rest } = s;
    const others = new Set([
      ...settableFlags(rest),
      ...s.triggers.flatMap((t) => t.clear ?? []),
      ...(s.feeds ?? []).flatMap((f) => f.clears ?? []),
    ]);
    const guarded = l.areas.filter((a) => a.protect !== undefined).flatMap((a) => a.boxes);
    const lit = new Set(
      (s.appearing ?? [])
        .filter((a) => a.block === Block.CAMPFIRE)
        .flatMap((a) => appearingCells(a, l) ?? [])
        .map(String),
    );
    const ids = new Set<string>();
    const cells = new Set<string>();
    for (const stop of road.stops) {
      const where = `stop "${stop.id}"`;
      const flag = roadFlag(stop.id);
      if (!isFlagName(stop.id) || !isFlagName(flag)) errors.push(`${where}: bad id`);
      if (ids.has(stop.id)) errors.push(`${where} is listed twice`);
      ids.add(stop.id);
      read.add(flag);
      if (others.has(flag)) errors.push(`${where}: only the use of its bowl sets "${flag}"`);
      if (!isSayText(stop.name.en) || stop.name.en.length > STORY_STOP_NAME_MAX)
        errors.push(`${where}: its name must be 1–${STORY_STOP_NAME_MAX} printable characters`);
      if (stop.known) checkWorldRule(where, 'known', stop.known);
      const [cell, more] = markerCells(stop.at, l);
      if (!cell || more) {
        errors.push(`${where}: "${stop.at}" is no marker of one cell`);
        continue;
      }
      if (cells.has(String(cell))) errors.push(`${where}: another stop has the same bowl`);
      cells.add(String(cell));
      if (overlayBlockAt(l, ...cell) !== Block.CAMPFIRE && !lit.has(String(cell)))
        errors.push(`${where}: no fire at "${stop.at}"`);
      if (!guarded.some((b) => inBox(b, ...cell)))
        errors.push(`${where}: its bowl is not in a protected area`);
      // Beyond the template is open land.
      const stand = travelStand(cell, {
        getBlock: (x, y, z) =>
          overlayBlockAt(l, x, y, z) ?? (y < cell[1] ? Block.STONE : Block.AIR),
      });
      if (!stand) errors.push(`${where}: no room beside its bowl`);
    }
    // Read by a stop's `known`, or by nobody: the fire rules write it.
    read.add(FIRE_NEAR_USED_FLAG).add(FIRE_NEAR_SAID_FLAG);
  }

  /** Story 3 A5: a known area, a version older worlds are below of, and firm ground outside of it. */
  function checkResettle(s: Story, l: StoryLayout): void {
    const all = s.resettle ?? [];
    all.forEach((r, i) => {
      const where = `resettle ${i + 1}`;
      const area = l.areas.find((a) => a.id === r.area);
      if (!area) errors.push(`${where}: unknown area "${r.area}"`);
      if (!isLaterVersion(r.below)) errors.push(`${where}: bad version ${r.below}`);
      const to = refCell(r.to, l);
      if (!to || !to.every(Number.isInteger) || to[1] < 1 || to[1] >= WORLD_HEIGHT - 1) {
        errors.push(`${where}: no cell "${String(r.to)}"`);
        return;
      }
      if (all.some((o) => l.areas.find((a) => a.id === o.area)?.boxes.some((b) => inBox(b, ...to))))
        errors.push(`${where}: "${String(r.to)}" lies on ground that is gone`);
      const [x, y, z] = to;
      const land = getTerrain(s.seed, s.base);
      const block = (at: number): number =>
        overlayBlockAt(l, x, at, z) ?? (at <= land.heightAt(x, z) ? Block.STONE : Block.AIR);
      const wet = y <= SEA_LEVEL && land.isUnderWater(x, z) && overlayBlockAt(l, x, y, z) === null;
      if (wet || !isSolid(block(y - 1)) || [y, y + 1].some((at) => block(at) !== Block.AIR))
        errors.push(`${where}: nobody can stand at "${String(r.to)}"`);
    });
  }

  function isLaterVersion(version: number): boolean {
    return Number.isInteger(version) && version >= 2 && version <= story.version;
  }

  /** Story 3 A5: known chapters with an introduction, and layers the story lets appear itself. */
  function checkNews(s: Story): void {
    for (const n of s.news ?? []) {
      const where = `news of version ${n.version}`;
      if (!isLaterVersion(n.version)) errors.push(`${where}: bad version`);
      for (const id of n.chapters ?? []) {
        if (s.book.chapters.find((c) => c.id === id)?.intro === undefined)
          errors.push(`${where}: no chapter ${id} with an introduction`);
      }
      for (const key of n.layers ?? []) {
        if (!Object.hasOwn(s.mapLayers ?? {}, key))
          errors.push(`${where}: "${key}" is no layer of the story's own`);
      }
    }
  }

  /** Trial 1a: the body rules' numbers. */
  function checkRules(rules: StoryRules): void {
    const count = (name: string, n: number | undefined): void => {
      if (n !== undefined && (!Number.isInteger(n) || n < 1)) errors.push(`bad ${name}`);
    };
    const text = (name: string, value: Text): void => {
      if (!isSayText(value.en)) errors.push(`bad ${name}`);
    };
    for (const key of [
      'regenIntervalMs',
      'toolDamage',
      'stuckMs',
      'healthPerLevel',
      'foodMax',
    ] as const) {
      count(key, rules[key]);
    }
    // Trial 1c: the save holds no more health than the cap, so no level may be worth more.
    const each = rules.healthPerLevel ?? 0;
    if (HEALTH_MAX + each * (LEVELS.length - 1) > HEALTH_CAP) errors.push('bad healthPerLevel');
    if (rules.fire) {
      count('fire.healMs', rules.fire.healMs);
      if (!getItemDef(rules.fire.fuel)) errors.push('bad fire.fuel');
      if (isFood(rules.fire.fuel)) errors.push('bad fire.fuel');
      text('fire.hint', rules.fire.hint);
      const { firstPiece, wake, near } = rules.fire;
      if (firstPiece) text('fire.firstPiece', firstPiece);
      if (wake) text('fire.wake', wake);
      if (near) {
        text('fire.near', near.say);
        if (!layout.markers.has(near.at)) errors.push(`fire.near: unknown marker "${near.at}"`);
      }
    }
    if (rules.death) {
      count('death.historyMs', rules.death.historyMs);
      count('death.minHealth', rules.death.minHealth);
      if (rules.death.minHealth > HEALTH_MAX) errors.push('bad death.minHealth');
      const { food, plain, atFire } = rules.death.says;
      text('death.says.food', food);
      text('death.says.plain', plain);
      text('death.says.atFire', atFire);
      const { foodFirst } = rules.death.says;
      if (foodFirst) text('death.says.foodFirst', foodFirst);
    }
    for (const row of rules.lessons ?? []) {
      for (const line of row.lines) text(`lesson ${line.id}`, line.text);
    }
    if (rules.sleep) checkSleep(rules.sleep, text);
  }

  // Story 3 H3: a part of health, a home that exists, marks of a night there.
  function checkSleep(sleep: SleepRules, text: (name: string, value: Text) => void): void {
    if (!(sleep.part >= 0 && sleep.part <= 1)) errors.push('bad sleep.part');
    if (sleep.home !== undefined && !areaIds.has(sleep.home))
      errors.push(`sleep: unknown area "${sleep.home}"`);
    if (sleep.home === undefined && (sleep.full || sleep.marks))
      errors.push('sleep: full and marks need a home');
    if (sleep.full) {
      checkRule('sleep full', sleep.full);
      noLight('sleep full', sleep.full);
    }
    if ((sleep.full === undefined) !== (sleep.says.full === undefined))
      errors.push('sleep: full and its notice go together');
    for (const mark of sleep.marks ?? []) {
      checkRule('sleep mark', mark.when);
      noLight('sleep mark', mark.when);
      if (mark.sets.length === 0) errors.push('sleep mark: sets nothing');
      for (const f of mark.sets)
        if (!isFlagName(f) || isGuideFlag(f)) errors.push(`sleep mark: bad flag "${f}"`);
    }
    checkMidnight(sleep, text);
    text('sleep.says.part', sleep.says.part);
    text('sleep.says.dark', sleep.says.dark);
    const at = sleep.says.darkAt;
    for (const side of at ? SIDES : []) {
      for (const spot of farSpots(side))
        if (at) text(`sleep.says.darkAt.${side}`, { en: at.en(spot), de: at.de(spot) });
    }
    if (sleep.says.danger) text('sleep.says.danger', sleep.says.danger);
    if (sleep.says.day) text('sleep.says.day', sleep.says.day);
    if (sleep.says.full) text('sleep.says.full', sleep.says.full);
  }

  /**
   * Story 3 H4: a sleep that ends at midnight needs a home, its two notices, a log that lights the
   * bowl again and a fire that goes out; nothing but the rule sets its flags.
   */
  function checkMidnight(sleep: SleepRules, text: (name: string, value: Text) => void): void {
    const { midnight, home, says } = sleep;
    if ((says.midnight === undefined) !== (midnight === undefined) || !says.midnight !== !says.cold)
      errors.push('sleep: midnight and its two notices go together');
    if (says.midnight) text('sleep.says.midnight', says.midnight);
    if (says.cold) text('sleep.says.cold', says.cold);
    if (!midnight) return;
    checkRule('sleep midnight', midnight.when);
    noLight('sleep midnight', midnight.when);
    read.add(MIDNIGHT_DONE_FLAG);
    if (home === undefined) errors.push('sleep: midnight needs a home');
    if (
      !(story.feeds ?? []).some((f) => heldByCold(f.when) && f.clears?.includes(MIDNIGHT_COLD_FLAG))
    )
      errors.push('sleep: midnight needs a feed that lights the bowl');
    const goesOut = (story.appearing ?? []).some((a) => {
      if (a.block === Block.CAMPFIRE) return endedByCold(a.when);
      if (a.block !== Block.AIR || !heldByCold(a.when) || !layout) return false;
      return (appearingCells(a, layout) ?? []).some(
        ([x, y, z]) => overlayBlockAt(layout, x, y, z) === Block.CAMPFIRE,
      );
    });
    if (!goesOut) errors.push('sleep: midnight needs a fire that goes out while the bowl is cold');
    const own = [MIDNIGHT_DONE_FLAG, MIDNIGHT_COLD_FLAG];
    const others = [
      ...(story.triggers ?? []).flatMap((t) => [...(t.set ?? []), ...(t.clear ?? [])]),
      ...(sleep.marks ?? []).flatMap((m) => m.sets),
      ...(story.feeds ?? []).flatMap((f) => f.sets ?? []),
    ];
    for (const f of own) if (others.includes(f)) errors.push(`only the sleep sets "${f}"`);
  }

  /** A sign's text or a newest word: its lines within the limits, its condition. */
  function checkText(where: string, text: SignVariant): void {
    const lines = text.lines.en;
    if (lines.length === 0 || lines.length > SIGN_LINES_MAX) {
      errors.push(`${where}: 1–${SIGN_LINES_MAX} lines`);
    }
    if (lines.some((line) => line.length > SIGN_LINE_CHARS)) {
      errors.push(`${where}: a line longer than ${SIGN_LINE_CHARS}`);
    }
    if (lines.reduce((n, line) => n + line.length, 0) > SIGN_TEXT_MAX) {
      errors.push(`${where}: more than ${SIGN_TEXT_MAX} characters`);
    }
    if (text.if) checkRule(where, text.if);
  }

  // Trial 1f: the slates' second page: texts within a sign's limits, the last for every case.
  function checkNewest(s: Story): void {
    if (s.newest === undefined) return;
    if (s.newest.length > STORY_NEWEST_MAX) errors.push(`more than ${STORY_NEWEST_MAX} newest`);
    s.newest.forEach((text, i) => checkText(`newest word ${i}`, text));
    const last = s.newest[s.newest.length - 1];
    if (!last) errors.push('newest has no text');
    else if (last.if !== undefined) errors.push('the last newest word has a condition');
  }

  // Trial 1f: what a new player has: points, items that fit, known recipes.
  function checkStart(start: StoryStart): void {
    const xp = start.xp ?? 0;
    if (!Number.isInteger(xp) || xp < 0) errors.push('bad start xp');
    const items = start.items ?? [];
    if (items.length > INVENTORY_SLOTS) errors.push(`more than ${INVENTORY_SLOTS} start items`);
    for (const { item, count } of items) {
      if (!getItemDef(item)) errors.push(`start: unknown item ${item}`);
      else if (!Number.isInteger(count) || count < 1 || count > stackSizeOf(item)) {
        errors.push(`start: ${count} of item ${item} is not one stack`);
      }
    }
    const crafted = start.crafted ?? [];
    if (new Set(crafted).size !== crafted.length) errors.push('start: a recipe is listed twice');
    for (const id of crafted) {
      if (!getRecipe(id)) errors.push(`start: unknown recipe ${id}`);
    }
  }

  // Kit 1c: signs (plan 6.14): a sign block in the cell after stamping, text limits.
  function checkSigns(s: Story, l: StoryLayout): void {
    const signs = s.signs ?? [];
    if (signs.length > STORY_SIGNS_MAX) errors.push(`more than ${STORY_SIGNS_MAX} signs`);
    const ids = new Set<string>();
    const cells = new Set<string>();
    for (const sign of signs) {
      const where = `sign "${sign.id}"`;
      if (!isFlagName(sign.id)) errors.push(`bad sign id "${sign.id}"`);
      if (ids.has(sign.id)) errors.push(`${where} is listed twice`);
      ids.add(sign.id);
      const cell = signCell(sign, l);
      if (!cell) {
        errors.push(`${where}: unknown marker "${String(sign.at)}"`);
      } else {
        const key = cell.join(',');
        if (cells.has(key)) errors.push(`${where}: another sign has the same cell`);
        cells.add(key);
        const block = overlayBlockAt(l, cell[0], cell[1], cell[2]);
        if (block === null || !isSign(block)) {
          errors.push(`${where}: no sign block at ${key} after stamping`);
        }
      }
      if (
        sign.title !== undefined &&
        (sign.title.en.length === 0 || sign.title.en.length > SIGN_TITLE_MAX)
      ) {
        errors.push(`${where}: bad title`);
      }
      // Story rooms a: a room names the variant by its index.
      if (sign.texts.length > SIGN_TEXTS_MAX) {
        errors.push(`${where}: more than ${SIGN_TEXTS_MAX} texts`);
      }
      if (sign.texts.length === 0) errors.push(`${where} has no text`);
      sign.texts.forEach((text, i) => checkText(`${where} text ${i}`, text));
      const last = sign.texts[sign.texts.length - 1];
      if (last && last.if !== undefined) warnings.push(`${where}: the last text has a condition`);
      for (const f of sign.sets ?? []) {
        if (!isFlagName(f)) errors.push(`${where}: bad flag name "${f}"`);
        if (isGuideFlag(f)) errors.push(`${where}: flag "${f}" is reserved (guide.)`);
        if (beatable.has(f)) errors.push(`${where}: flag "${f}" is a beaten camp's`);
      }
    }
  }

  // Story 1a: story chests: a chest block in the cell after stamping, items that fit.
  function checkChests(s: Story, l: StoryLayout): void {
    const chests = s.chests ?? [];
    if (chests.length > STORY_CHESTS_MAX) errors.push(`more than ${STORY_CHESTS_MAX} chests`);
    const ids = new Set<string>();
    const cells = new Set<string>();
    for (const chest of chests) {
      const where = `chest "${chest.id}"`;
      if (!isFlagName(chest.id)) errors.push(`bad chest id "${chest.id}"`);
      if (ids.has(chest.id)) errors.push(`${where} is listed twice`);
      ids.add(chest.id);
      const cell = storyChestCell(chest, l);
      if (!cell) {
        errors.push(`${where}: unknown marker "${String(chest.at)}"`);
      } else {
        const key = cell.join(',');
        if (cells.has(key)) errors.push(`${where}: another chest has the same cell`);
        cells.add(key);
        if (overlayBlockAt(l, cell[0], cell[1], cell[2]) !== Block.CHEST) {
          errors.push(`${where}: no chest block at ${key} after stamping`);
        }
      }
      if (chest.items.length === 0 || chest.items.length > CHEST_SLOTS) {
        errors.push(`${where}: 1–${CHEST_SLOTS} stacks`);
      }
      for (const { item, count } of chest.items) {
        if (!getItemDef(item)) {
          errors.push(`${where}: unknown item ${item}`);
        } else if (!Number.isInteger(count) || count < 1 || count > stackSizeOf(item)) {
          errors.push(`${where}: ${count} of item ${item} is not one stack`);
        }
      }
    }
  }

  // Story 3 A2: a known marker, one bound that not every light meets, lit where a room looks.
  function checkLight(where: string, r: Extract<Condition, { readonly lightAt: string }>): void {
    const cells = markerCells(r.lightAt, layout);
    if (cells.length === 0) errors.push(`${where}: lightAt names an unknown marker "${r.lightAt}"`);
    if (cells.length > STORY_LIGHT_CELLS_MAX)
      errors.push(`${where}: "${r.lightAt}" has more than ${STORY_LIGHT_CELLS_MAX} cells`);
    if ('atMost' in r && 'atLeast' in r) errors.push(`${where}: lightAt takes one bound`);
    // A bound that every light meets would hold for ever.
    const ok =
      'atMost' in r
        ? Number.isInteger(r.atMost) && r.atMost >= 0 && r.atMost < LIGHT_MAX
        : Number.isInteger(r.atLeast) && r.atLeast > 0 && r.atLeast <= LIGHT_MAX;
    if (!ok) errors.push(`${where}: lightAt needs atMost 0–14 or atLeast 1–15`);
    if (story.rooms === false) return;
    // Far from the host only the dark areas are lit, and only those that are there now.
    const lit = (story.dark ?? [])
      .filter((d) => d.when === undefined)
      .flatMap((d) => {
        const boxes = layout.areas.find((a) => a.id === d.area)?.boxes ?? [];
        return boxes.length > 0 ? [boxAround(boxes)] : [];
      });
    if (!lit.some((b) => cells.every(([x, y, z]) => inBox(b, x, y, z))))
      errors.push(`${where}: "${r.lightAt}" is in no dark area, so a room would not see its light`);
  }

  // Story 3 H1: keepsakes: known items, chests of the story with room for all of them.
  function checkKeepsakes(s: Story): void {
    const keepsakes = s.keepsakes ?? [];
    for (const { item, chest } of keepsakes) {
      if (!getItemDef(item)) errors.push(`keepsake: unknown item ${item}`);
      // Story 3 H5: a death takes food, a feed uses its block up; a keepsake is never lost.
      if (isFood(item)) errors.push(`keepsake ${item} is food`);
      if (s.feeds?.some((f) => f.block === item)) errors.push(`keepsake ${item}: a feed takes it`);
      if (!s.chests?.some((c) => c.id === chest)) {
        errors.push(`keepsake ${item}: unknown chest "${chest}"`);
      }
      if (keepsakes.filter((k) => k.chest === chest).length > CHEST_SLOTS) {
        errors.push(`chest "${chest}": more than ${CHEST_SLOTS} keepsakes`);
      }
    }
  }

  // Kit 1b: story camps (looked at on load and when flags change, so no time or area rules).
  function checkCamps(s: Story, l: StoryLayout): void {
    const camps = s.camps ?? [];
    if (camps.length > STORY_CAMPS_MAX) errors.push(`more than ${STORY_CAMPS_MAX} camps`);
    const ids = new Set<string>();
    for (const camp of camps) {
      const where = `camp "${camp.id}"`;
      if (!isFlagName(camp.id)) errors.push(`bad camp id "${camp.id}"`);
      if (ids.has(camp.id)) errors.push(`${where} is listed twice`);
      ids.add(camp.id);
      if (!speciesById(camp.species)) errors.push(`${where}: unknown species ${camp.species}`);
      // Story 2a: a story camp has no chamber to hold a Cragkeeper.
      if (camp.species === SpeciesId.CRAGKEEPER)
        errors.push(`${where}: species 4 needs a guard camp`);
      if (!Number.isInteger(camp.count) || camp.count < 1 || camp.count > CAMP_SLOTS) {
        errors.push(`${where}: count must be 1–${CAMP_SLOTS}`);
      }
      if (camp.species === SpeciesId.MURKLING)
        errors.push(`${where}: species 5 lives in dark areas only`);
      if (!campCell(camp, l)) errors.push(`${where}: unknown marker "${String(camp.at)}"`);
      checkGround(where, camp, l);
      if (!camp.while) continue;
      checkWorldRule(where, 'while', camp.while);
    }
  }

  /** A rule of the world (camps, dark areas): looked at on load and when flags change. */
  function checkWorldRule(where: string, name: string, rule: Condition): void {
    checkRule(where, rule);
    eachCondition(rule, (r) => {
      if ('time' in r || 'inArea' in r) errors.push(`${where}: time and inArea are not watched`);
    });
    noBlockAt(where, rule);
    for (const kind of playerLeaves(rule)) {
      errors.push(`${where}: ${name} reads a player leaf (${kind})`);
    }
  }

  // Trial 1d: a dark area names an area whose box fits the grid.
  function checkDark(s: Story, l: StoryLayout): void {
    const dark = s.dark ?? [];
    if (dark.length > STORY_DARK_MAX) errors.push(`more than ${STORY_DARK_MAX} dark areas`);
    const ids = new Set<string>();
    for (const d of dark) {
      const where = `dark area "${d.id}"`;
      if (!isFlagName(d.id)) errors.push(`bad dark area id "${d.id}"`);
      if (ids.has(d.id)) errors.push(`${where} is listed twice`);
      ids.add(d.id);
      if (!Number.isInteger(d.count) || d.count < 1 || d.count > MURKLING_AWAKE_MAX)
        errors.push(`${where}: count must be 1–${MURKLING_AWAKE_MAX}`);
      if (d.when) checkWorldRule(where, 'when', d.when);
      const area = l.areas.find((a) => a.id === d.area);
      if (!area) {
        errors.push(`${where}: unknown area "${d.area}"`);
        continue;
      }
      if (area.boxes.length > 0 && gridCells(area.boxes.map(normalBox)) > DARK_GRID_MAX)
        errors.push(`${where}: the box around its area has more than ${DARK_GRID_MAX} cells`);
    }
  }

  // Trial 1b: a closed ground is an area around the camp's centre, for a hostile species.
  function checkGround(where: string, camp: StoryCamp, l: StoryLayout): void {
    if (camp.ground === undefined) return;
    const ground = groundOf(camp, l);
    if (!ground) {
      errors.push(`${where}: unknown ground "${camp.ground}"`);
      return;
    }
    if (speciesById(camp.species)?.hostile !== true) {
      errors.push(`${where}: a ground needs a hostile species`);
    }
    if (!isFlagName(campBeatenFlag(camp.id))) errors.push(`${where}: id too long for its flag`);
    const at = campCell(camp, l);
    if (at && !inGround(ground, at.x, at.y, at.z)) {
      errors.push(`${where}: stands outside its ground`);
    }
  }

  function checkRule(where: string, rule: Condition): void {
    eachCondition(rule, (r) => {
      if ('flag' in r) {
        read.add(r.flag);
        if (isGuideFlag(r.flag)) errors.push(`${where}: flag "${r.flag}" is reserved (guide.)`);
        if (!settable.has(r.flag)) errors.push(`${where}: unknown flag "${r.flag}" (never set)`);
      }
      if ('campBeaten' in r) {
        read.add(campBeatenFlag(r.campBeaten));
        if (!beatable.has(campBeatenFlag(r.campBeaten))) {
          errors.push(`${where}: no camp "${r.campBeaten}" with a ground`);
        }
      }
      if ('inArea' in r && !areaIds.has(r.inArea))
        errors.push(`${where}: unknown area "${r.inArea}"`);
      if ('anyIn' in r && !areaIds.has(r.anyIn)) errors.push(`${where}: unknown area "${r.anyIn}"`);
      if ('lightAt' in r) checkLight(where, r);
      if ('not' in r) {
        // Unknown light makes both bounds false, so a `not` would hold by it.
        eachCondition(r.not, (inner) => {
          if ('lightAt' in inner) errors.push(`${where}: not over lightAt (use the other bound)`);
        });
      }
      if ('taskDone' in r && !taskIds.has(r.taskDone))
        errors.push(`${where}: unknown task ${r.taskDone}`);
      if ('chapterReached' in r && !chapterIds.has(r.chapterReached)) {
        errors.push(`${where}: unknown chapter ${r.chapterReached}`);
      }
      if ('huntReached' in r && !speciesById(r.huntReached))
        errors.push(`${where}: unknown species ${r.huntReached}`);
      if ('hasItem' in r && !getItemDef(r.hasItem))
        errors.push(`${where}: unknown item ${r.hasItem}`);
      if ('feature' in r && !FEATURES.includes(r.feature)) errors.push(`${where}: unknown feature`);
      if ('time' in r && !isTimeRange(r.time)) errors.push(`${where}: bad time range`);
      if ('tracked' in r || 'inRoom' in r || 'hasTarget' in r) {
        errors.push(`${where}: a map-only condition`);
      }
      // Trial 1a: a plate block after stamping, with a free cell above it.
      if ('pressed' in r) {
        const plate = layout.markers.get(r.pressed)?.from;
        if (!plate) {
          errors.push(`${where}: pressed names an unknown marker "${r.pressed}"`);
        } else {
          const [x, y, z] = plate;
          if (overlayBlockAt(layout, x, y, z) !== Block.PLATE) {
            errors.push(`${where}: no plate at "${r.pressed}" after stamping`);
          }
          const above = overlayBlockAt(layout, x, y + 1, z);
          if (above !== null && isSolid(above)) {
            errors.push(`${where}: the plate "${r.pressed}" is covered`);
          }
        }
      }
      // Story 3 H5: a pull is over with its settle, so only a trigger can see it.
      if ('pulled' in r) {
        if (!where.startsWith('trigger')) errors.push(`${where}: pulled only in triggers`);
        if (!story.levers?.some((v) => v.springs && v.at === r.pulled))
          errors.push(`${where}: no springing lever "${r.pulled}"`);
      }
      // Story 3 H3: cells of a known marker, and blocks somebody can place in a known area.
      if ('covered' in r) {
        const cells = layout.markers.get(r.covered);
        const n = cells ? [0, 1, 2].reduce((v, k) => v * (cells.to[k] - cells.from[k] + 1), 1) : 0;
        if (!cells) errors.push(`${where}: covered names an unknown marker "${r.covered}"`);
        else if (!Number.isInteger(r.atLeast) || r.atLeast < 1 || r.atLeast > n)
          errors.push(`${where}: covered needs atLeast 1–${n}`);
        if (!Number.isInteger(r.up) || r.up < 1 || r.up > STORY_ROOF_UP_MAX)
          errors.push(`${where}: covered needs up 1–${STORY_ROOF_UP_MAX}`);
      }
      if ('blockIn' in r) {
        if (!areaIds.has(r.blockIn)) errors.push(`${where}: unknown area "${r.blockIn}"`);
        if (!Number.isInteger(r.block) || !isPlaceable(r.block))
          errors.push(`${where}: blockIn needs a placeable block, not ${r.block}`);
      }
      if ('foodIn' in r) {
        if (!areaIds.has(r.foodIn)) errors.push(`${where}: unknown area "${r.foodIn}"`);
        if (!Number.isInteger(r.atLeast) || r.atLeast < 1 || r.atLeast > STORY_FOOD_MAX)
          errors.push(`${where}: foodIn needs atLeast 1–${STORY_FOOD_MAX}`);
      }
      // Story 1a: a known cell or marker and a placeable block.
      if ('blockAt' in r) {
        if (!refCell(r.blockAt, layout)) {
          errors.push(`${where}: blockAt names an unknown marker "${String(r.blockAt)}"`);
        }
        if (isLever(r.block)) {
          const cell = refCell(r.blockAt, layout)?.join();
          if (!story.levers?.some((v) => !v.springs && refCell(v.at, layout)?.join() === cell))
            errors.push(`${where}: blockAt reads no lever that stays`);
        } else if (!Number.isInteger(r.block) || !isPlaceable(r.block)) {
          errors.push(`${where}: blockAt needs a placeable block, not ${r.block}`);
        }
      }
    });
  }

  function finish(): StoryCheck {
    const named = new Set(story.book.tasks.flatMap((t) => (t.flag ? [t.flag] : [])));
    for (const f of settable) {
      if (f.startsWith('once.')) continue;
      // Story 3 H5: the map reads what was seen.
      if (story.outlinesSeen && f.startsWith('seen.')) continue;
      if (!read.has(f) && !named.has(f)) warnings.push(`flag "${f}" is set but never read`);
    }
    return { ok: errors.length === 0, errors, warnings };
  }
}

/** Whether a condition holds whenever the bowl is cold since midnight, whatever else is so (Story 3 H4). */
function heldByCold(c: Condition): boolean {
  if ('flag' in c) return c.flag === MIDNIGHT_COLD_FLAG;
  if ('any' in c) return c.any.some(heldByCold);
  if ('all' in c) return c.all.length > 0 && c.all.every(heldByCold);
  return 'not' in c && endedByCold(c.not);
}

/** Whether a condition never holds while the bowl is cold. */
function endedByCold(c: Condition): boolean {
  if ('all' in c) return c.all.some(endedByCold);
  if ('any' in c) return c.any.every(endedByCold);
  return 'not' in c && heldByCold(c.not);
}
