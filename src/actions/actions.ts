// Actions: every change to the world or to a player's items, as plain serialisable data.
import { HOTBAR_SLOTS, INVENTORY_SLOTS, STACK_SIZE, VOID_Y, WORLD_HEIGHT } from '../game/config';
import { isDamageCause } from '../health/health';
import { isFlagName } from '../story/flags';

/** Selects a bar slot (0-based). */
export interface SelectSlotAction {
  kind: 'selectSlot';
  slot: number;
}

/** Breaks the block in a cell. */
export interface BreakAction {
  kind: 'break';
  x: number;
  y: number;
  z: number;
}

/** Gathering: begins breaking the block in a cell; `break` follows when its time is up. */
export interface StartBreakAction {
  kind: 'startBreak';
  x: number;
  y: number;
  z: number;
}

/** Places the block held in a bar slot (0-based) into a cell. */
export interface PlaceAction {
  kind: 'place';
  x: number;
  y: number;
  z: number;
  slot: number;
}

/** Moves the stack of one inventory slot (0-based) to another: move, merge or swap. */
export interface MoveStackAction {
  kind: 'moveStack';
  from: number;
  to: number;
}

/** Empties an inventory slot (the bin). */
export interface DiscardAction {
  kind: 'discard';
  slot: number;
}

/**
 * Adventure: moves `count` items of one inventory slot to another (Language 1a): into an empty
 * slot or onto the same item, never a swap. `item` is what the screen showed in `from`.
 */
export interface MoveSomeAction {
  kind: 'moveSome';
  from: number;
  to: number;
  item: number;
  count: number;
}

/** Adventure: throws away `count` items of an inventory slot (Language 1a). */
export interface DiscardSomeAction {
  kind: 'discardSome';
  slot: number;
  item: number;
  count: number;
}

/** Creative only: puts a block into a bar slot (the palette). */
export interface SetBarSlotAction {
  kind: 'setBarSlot';
  slot: number;
  item: number;
}

/** Gathering: makes the result of a recipe (by its id) from the player's items, once. */
export interface CraftAction {
  kind: 'craft';
  recipe: number;
}

/**
 * Adventure: the task the HUD tracker shows (Polish 2): an open task of the open chapter,
 * or `-1` to hide the tracker. The screen decides what a press on a row means.
 */
export interface TrackAction {
  kind: 'track';
  task: number;
}

/**
 * Moves the stack of one slot to another, inside a chest, inside the player's slots or
 * between the two (Phase 8 part B3a). `item` is what the screen showed in `from`: if the
 * slot holds something else by now, the answer is `missing`.
 */
export interface ChestMoveAction {
  kind: 'chestMove';
  x: number;
  y: number;
  z: number;
  from: number;
  fromChest: boolean;
  to: number;
  toChest: boolean;
  item: number;
}

/** Adventure: `moveSome` inside a chest, inside the player's slots or between the two (Language 1a). */
export interface ChestMoveSomeAction {
  kind: 'chestMoveSome';
  x: number;
  y: number;
  z: number;
  from: number;
  fromChest: boolean;
  to: number;
  toChest: boolean;
  item: number;
  count: number;
}

/** Moves a stack to the other side: onto stacks of its item first, then into free slots. */
export interface QuickMoveAction {
  kind: 'quickMove';
  x: number;
  y: number;
  z: number;
  slot: number;
  fromChest: boolean;
  item: number;
}

/** Moves every stack of a chest into the player's slots, by the quick move rule. */
export interface TakeAllAction {
  kind: 'takeAll';
  x: number;
  y: number;
  z: number;
}

/** The player opens the chest in a cell; changes nothing, the room learns who looks. */
export interface OpenChestAction {
  kind: 'openChest';
  x: number;
  y: number;
  z: number;
}

/** The player closes its chest. */
export interface CloseChestAction {
  kind: 'closeChest';
}

/**
 * Adventure: what the screen that steps a player's physics saw happen (Phase 9 part B): a
 * fall of `blocks`, a drowning tick, a fall out of the world. The session decides the
 * damage (`src/health/CLAUDE.md`).
 */
export type HurtAction =
  | { kind: 'hurt'; cause: 'fall'; blocks: number }
  | { kind: 'hurt'; cause: 'drown' }
  | { kind: 'hurt'; cause: 'void' };

/**
 * Hits a creature by its id (Phase 9 part C): the damage comes from the selected slot, the
 * session decides reach, cooldown and a kill (`src/hunting/CLAUDE.md`).
 */
export interface HitAction {
  kind: 'hit';
  creature: number;
}

/** Adventure: eats one piece of the food in a slot (0-based); `item` is what the screen showed. */
export interface EatAction {
  kind: 'eat';
  slot: number;
  item: number;
}

/**
 * Reads the sign in a cell (Kit 1c): changes no block; in a story world the session sets
 * the sign's flags and reports its text (`onSign`).
 */
export interface ReadAction {
  kind: 'read';
  x: number;
  y: number;
  z: number;
}

/**
 * Opens the next hint level of a task (Guide 1a; story worlds only): the story runner sets
 * the level's `guide.` flag (`hintFlag`). Refused `invalid` (no story world, no hints, a task
 * outside the book), `locked` (its chapter is not reached) and `done` (all levels open).
 */
export interface HintAction {
  kind: 'hint';
  task: number;
}

/**
 * Uses the campfire in a cell (Camp 1b): binds the player's respawn point to it and, at night,
 * starts a rest. Refused `reach`, `invalid` (no campfire there), `locked` (a story without
 * campfires). With `bind` (Story 3 A3) it does nothing but bind: no rest, no feeding, whatever the
 * time of day and the hand.
 */
export interface RestAction {
  kind: 'rest';
  x: number;
  y: number;
  z: number;
  bind?: true;
}

/**
 * Travels from the fire bowl in a cell to another stop of the story's fire road (Story 3 A3), by its
 * id. Refused `reach`, `noRoad` (no bowl of an open road there), `noStop` (unknown, cold, or this
 * one), `danger` and `noRoom`.
 */
export interface TravelAction {
  kind: 'travel';
  x: number;
  y: number;
  z: number;
  to: string;
}

/**
 * Pulls the lever in a cell (Story 3 H5): the story says whether it stays or springs back.
 * Refused `reach` and `gone` (no lever there, or it was pulled just now).
 */
export interface PullAction {
  kind: 'pull';
  x: number;
  y: number;
  z: number;
}

/**
 * Uses the lock in a cell (Story 3 A1): the story's key in the bag opens it, else it says why it
 * is shut. Refused `reach` and `gone` (no lock to use there: none, covered, or open already).
 */
export interface UseAction {
  kind: 'use';
  x: number;
  y: number;
  z: number;
}

/** The longest drop a `hurt` may report: from the top of the world to the void. */
export const HURT_BLOCKS_MAX = WORLD_HEIGHT - VOID_Y;

/** An action survives JSON unchanged. */
export type Action =
  | SelectSlotAction
  | BreakAction
  | PlaceAction
  | StartBreakAction
  | MoveStackAction
  | DiscardAction
  | MoveSomeAction
  | DiscardSomeAction
  | SetBarSlotAction
  | CraftAction
  | TrackAction
  | ChestMoveAction
  | ChestMoveSomeAction
  | QuickMoveAction
  | TakeAllAction
  | OpenChestAction
  | CloseChestAction
  | HurtAction
  | HitAction
  | EatAction
  | ReadAction
  | RestAction
  | HintAction
  | PullAction
  | UseAction
  | TravelAction;
export type ActionKind = Action['kind'];

export type DecodeResult = { ok: true; action: Action } | { ok: false; error: string };

/** Coordinates are 32-bit integers, so every piece of arithmetic on them stays exact. */
export const COORD_LIMIT = 0x7fffffff;

type Check = (value: unknown) => boolean;

const isCoord: Check = (value) =>
  typeof value === 'number' && Number.isInteger(value) && Math.abs(value) <= COORD_LIMIT;
const isBarSlot: Check = (value) =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < HOTBAR_SLOTS;
const isSlot: Check = (value) =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < INVENTORY_SLOTS;
/** Whether the id names an item is a rule about the game and checked by `applyAction`. */
const isItemId: Check = (value) =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 0xffff;

/** A chosen number of items; whether the slot holds that many is a rule of `applyAction`. */
const isStackCount: Check = (value) =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= STACK_SIZE;

const isBool: Check = (value) => typeof value === 'boolean';

/** Creature ids are non-negative integers below 2⁵³ (`CreatureSim`'s ids). */
const isCreatureId: Check = (value) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

/** Whether the id names a recipe is checked by `applyAction`. */
const isRecipeId: Check = isItemId;

/** A task id or -1 (hide); whether the task is open is checked by `applyAction`. */
const isTrackTask: Check = (value) =>
  typeof value === 'number' && Number.isInteger(value) && value >= -1 && value <= 0xffff;

/** A task id: a positive integer (whether the book has it is a rule of `applyAction`). */
const isTaskId: Check = (value) =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 0xffff;

/** The fields of every kind, besides `kind` itself, with their checks. */
const FIELDS: Record<Exclude<ActionKind, 'hurt'>, Record<string, Check>> = {
  selectSlot: { slot: isBarSlot },
  break: { x: isCoord, y: isCoord, z: isCoord },
  place: { x: isCoord, y: isCoord, z: isCoord, slot: isBarSlot },
  startBreak: { x: isCoord, y: isCoord, z: isCoord },
  moveStack: { from: isSlot, to: isSlot },
  discard: { slot: isSlot },
  moveSome: { from: isSlot, to: isSlot, item: isItemId, count: isStackCount },
  discardSome: { slot: isSlot, item: isItemId, count: isStackCount },
  setBarSlot: { slot: isBarSlot, item: isItemId },
  craft: { recipe: isRecipeId },
  track: { task: isTrackTask },
  // Chest slots are 0–26; which side may use which slot is a rule of `applyAction`.
  chestMove: {
    x: isCoord,
    y: isCoord,
    z: isCoord,
    from: isSlot,
    fromChest: isBool,
    to: isSlot,
    toChest: isBool,
    item: isItemId,
  },
  chestMoveSome: {
    x: isCoord,
    y: isCoord,
    z: isCoord,
    from: isSlot,
    fromChest: isBool,
    to: isSlot,
    toChest: isBool,
    item: isItemId,
    count: isStackCount,
  },
  quickMove: {
    x: isCoord,
    y: isCoord,
    z: isCoord,
    slot: isSlot,
    fromChest: isBool,
    item: isItemId,
  },
  takeAll: { x: isCoord, y: isCoord, z: isCoord },
  openChest: { x: isCoord, y: isCoord, z: isCoord },
  closeChest: {},
  hit: { creature: isCreatureId },
  eat: { slot: isSlot, item: isItemId },
  read: { x: isCoord, y: isCoord, z: isCoord },
  hint: { task: isTaskId },
  rest: { x: isCoord, y: isCoord, z: isCoord },
  pull: { x: isCoord, y: isCoord, z: isCoord },
  use: { x: isCoord, y: isCoord, z: isCoord },
  travel: { x: isCoord, y: isCoord, z: isCoord, to: isFlagName },
};

/** The fields a kind may leave out; what stands there is checked as any other. */
const OPTIONAL: Partial<Record<ActionKind, Record<string, Check>>> = {
  rest: { bind: (value) => value === true },
};
const NO_FIELDS: Record<string, Check> = {};

function fail(error: string): DecodeResult {
  return { ok: false, error };
}

const isDrop: Check = (value) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= HURT_BLOCKS_MAX;

/** `hurt`: its fields depend on the cause; an unknown cause (a newer build) is refused. */
function decodeHurt(source: Record<string, unknown>): DecodeResult {
  const cause = source.cause;
  if (!isDamageCause(cause)) return fail('invalid field cause');
  // A screen cannot report a creature's hit: the sim's owner applies it (Phase 9 part D).
  if (cause === 'creature') return fail('invalid field cause');
  const keys = Object.keys(source);
  const fields = cause === 'fall' ? ['kind', 'cause', 'blocks'] : ['kind', 'cause'];
  for (const key of keys) if (!fields.includes(key)) return fail(`unexpected field ${key}`);
  if (cause !== 'fall') return { ok: true, action: { kind: 'hurt', cause } };
  if (!Object.hasOwn(source, 'blocks')) return fail('missing field blocks');
  if (!isDrop(source.blocks)) return fail('invalid field blocks');
  return { ok: true, action: { kind: 'hurt', cause, blocks: source.blocks as number } };
}

/**
 * Turns an arbitrary value (parsed JSON, a message from another device) into an action.
 * Checks the kind, the type and range of every field and rejects extra fields. Never
 * throws; the returned action is a fresh object with exactly the known fields.
 */
export function decodeAction(value: unknown): DecodeResult {
  try {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return fail('not an object');
    }
    const source = value as Record<string, unknown>;
    const kind = source.kind;
    if (kind === 'hurt') return decodeHurt(source);
    if (typeof kind !== 'string' || !Object.hasOwn(FIELDS, kind)) return fail('unknown kind');
    const fields = FIELDS[kind as Exclude<ActionKind, 'hurt'>];
    const optional = OPTIONAL[kind as ActionKind] ?? NO_FIELDS;
    const keys = Object.keys(source);
    for (const key of keys) {
      if (key !== 'kind' && !Object.hasOwn(fields, key) && !Object.hasOwn(optional, key))
        return fail(`unexpected field ${key}`);
    }
    const action: Record<string, unknown> = { kind };
    for (const name of Object.keys(fields)) {
      if (!Object.hasOwn(source, name)) return fail(`missing field ${name}`);
      const field = source[name];
      if (!fields[name](field)) return fail(`invalid field ${name}`);
      action[name] = field;
    }
    for (const name of Object.keys(optional)) {
      if (!Object.hasOwn(source, name)) continue;
      const field = source[name];
      if (!optional[name](field)) return fail(`invalid field ${name}`);
      action[name] = field;
    }
    return { ok: true, action: action as unknown as Action };
  } catch {
    // Hostile objects (throwing getters, proxies) must not take the caller down.
    return fail('unreadable value');
  }
}

/**
 * Whether an action moves a stack within the player's own slots while a chest is open. It leaves the
 * chest as it is, so the sessions store no state for it: an untouched chest stays one (Story 3 A3).
 */
export function movesWithinBag(action: Action): boolean {
  return (
    (action.kind === 'chestMove' || action.kind === 'chestMoveSome') &&
    !action.fromChest &&
    !action.toChest
  );
}
