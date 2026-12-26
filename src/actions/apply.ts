// applyAction: validates one action against the world and the acting player. Pure.
import {
  BREAK_TOLERANCE_MS,
  CHEST_SLOTS,
  HOTBAR_SLOTS,
  INVENTORY_SLOTS,
  PLAYER_EYE_HEIGHT,
  REACH,
  REACH_TOLERANCE,
  DROWN_DAMAGE,
  WORLD_HEIGHT,
} from '../game/config';
import { type DamageCause, applyDamage, fallDamage, feedFire, heal } from '../health/health';
import { maxHealthOf } from '../health/maxHealth';
import { speciesById } from '../creatures/species';
import {
  type CreatureReader,
  checkHit,
  hitLimitOf,
  hitDamageOf,
  meleeOf,
  huntDropsOf,
  tooEarly,
} from '../hunting/attack';
import { healOf } from '../hunting/food';
import { allowedCount, foodAllowed, foodCount } from '../hunting/foodLimit';
import { FRESH_VITALS, type Vitals } from '../health/vitals';
import {
  type DarkNear,
  type DarkSpot,
  type FireOutcome,
  type RestOutcome,
  darkSpot,
  inDanger,
  isNight,
} from '../health/rest';
import { breakTimeMs, dropOf } from '../items/hardness';
import { type BlockReader, breakResult, leftBehind } from '../player/interaction';
import { playerIntersectsBlock } from '../player/physics';
import {
  type Slots,
  addItems,
  countItems,
  addItemsInOrder,
  takeItems,
  emptySlot,
  fitsAll,
  moveSome,
  moveStack,
  removeItems,
  roomForSome,
  setSlot,
  transferStack,
} from '../items/inventory';
import { getItemDef } from '../items/items';
import { getRecipe, stationsNear, takeIngredients } from '../items/recipes';
import { type WorldProgress, openChapter, recipeUnlocked } from '../progress/progress';
import { getTask, type ProgressTables } from '../progress/tables';
import { HINT_LEVELS, chapterReached, hintLevelsOpen } from '../progress/guide';
import {
  BLOCK_NEEDS_SUPPORT,
  BLOCK_REPLACEABLE,
  BLOCK_SOLID,
  Block,
  isLever,
  isSign,
  isSupport,
} from '../world/blocks';
import {
  type ChestState,
  type StateChange,
  type StateReader,
  emptyChest,
  isEmptyState,
} from '../world/blockState';
import { decayedLeaves } from '../world/leafDecay';
import { feetInGround } from '../creatures/ground';
import type { CellEdit } from '../story/areas';
import type { LeverWay } from '../story/levers';
import type { LockUse } from '../story/locks';
import type { Journey } from '../story/fireRoad';
import type { Stand } from '../health/respawn';
import type { StoryRules } from '../story/rules';
import type { Cell3 } from '../story/templates/template';
import type { Action, ChestMoveAction, ChestMoveSomeAction } from './actions';
import { type GameMode, type ItemStack, type PlayerRecord, TRACK_HIDDEN } from './playerRecord';

/**
 * Why an action was refused. Short identifiers; the user interface maps them to texts.
 * `missing` also stands for an empty slot and for ingredients a recipe is short of;
 * `station` for a recipe whose workbench or furnace is not within reach; `support` for a
 * block that needs a solid cube below it (the torch); `rate` for a guest that sent too
 * many actions within a second (the host's rule, Phase 6 part C; no text on screen);
 * `locked` for a recipe the player has not unlocked yet (Phase 8); `notEmpty` for a chest
 * that Creative may not break while it holds items (Phase 8 part B3a); `gone` for a hit
 * on a creature that is not there or is dying (no text), `healthy` for eating at full
 * health (Phase 9 part C); `protected` for an edit in a protected area of a story world
 * (Kit 1b); `food` for food beyond what a story lets a player carry (Trial 1c); `noRoad`,
 * `noStop`, `danger` and `noRoom` for a journey between fire bowls (Story 3 A3, `TravelAction`).
 */
export type RejectReason =
  | 'reach'
  | 'unbreakable'
  | 'occupied'
  | 'full'
  | 'early'
  | 'missing'
  | 'station'
  | 'locked'
  | 'support'
  | 'mode'
  | 'rate'
  | 'notEmpty'
  | 'gone'
  | 'healthy'
  | 'protected'
  | 'done'
  | 'food'
  | 'keepsake'
  | 'noRoad'
  | 'noStop'
  | 'danger'
  | 'noRoom'
  | 'invalid';

export interface BlockChange {
  x: number;
  y: number;
  z: number;
  id: number;
}

/** Position of a player's feet centre; the collision box is derived from it. */
export interface PlayerPose {
  x: number;
  y: number;
  z: number;
}

/** Read access to everything an action is validated against. */
export interface ActionContext {
  world: BlockReader;
  mode: GameMode;
  /** The acting player. */
  pose: PlayerPose;
  record: PlayerRecord;
  /** All players in the world (one today): a block cannot be placed into any of them. */
  players: readonly PlayerPose[];
  /** The world's task book; with the record it decides which recipes are unlocked. */
  progress: WorldProgress;
  /**
   * Block states (a chest's slots, Phase 8 part B3a). The sessions always pass it; without
   * it every chest reads as empty (tests of actions that never meet a chest).
   */
  states?: StateReader;
  /**
   * The acting player's vitals (Phase 9 part B), held by the session; without them a
   * player has no damage and no protection behind it.
   */
  vitals?: Vitals;
  /**
   * The creatures of the actor's world (Phase 9 part C). Without it every `hit` is refused
   * `gone` (a host page without animals, tests that never meet a creature).
   */
  creatures?: CreatureReader;
  /**
   * The world's progress tables (Kit 1a): a story world's own book; without them the
   * adventure's (`PROGRESS_TABLES`).
   */
  tables?: ProgressTables;
  /**
   * Whether a cell lies in a protected area now (Kit 1b, plan 6.10): `break`, `startBreak`
   * and `place` there answer `protected`. Only the sessions build it (`pipeline.test.ts`);
   * without it nothing is protected. `edit` (Trial 1a) names the block placed or taken, which
   * a named open cell of the area allows.
   */
  protectedAt?: (x: number, y: number, z: number, edit?: CellEdit) => boolean;
  /**
   * Story 3 H4: whether a cell of the story takes this block now and uses it up (a log for a fire
   * bowl). Only the sessions build it; asked before `protectedAt`.
   */
  feeds?: (x: number, y: number, z: number, block: number) => boolean;
  /** Trial 1a: the story's own body rules; absent: the adventure's. */
  rules?: StoryRules;
  /**
   * The flags of a story world (Guide 1a): the opened hints live in them. Absent in a world
   * without a story: `hint` is then refused `invalid`. Only the sessions build it.
   */
  storyFlags?: ReadonlySet<string>;
  /**
   * Cells whose leaves never decay when a log is broken (Camp 1a): placed leaves (the world's
   * edits) and cells inside a story placement. Only the sessions build it, like `protectedAt`;
   * without it only protection and torches keep a leaf.
   */
  keepLeaf?: (x: number, y: number, z: number) => boolean;
  /** The time of day now (Camp 1b): `rest` rests only at night; absent: it only binds. */
  time?: number;
  /** Whether a hostile creature targets the acting player (Camp 1b): no rest then. */
  targeted?: boolean;
  /**
   * Story 3 H3: whether (H13: and where) a Murkling could stand too near a fire for a sleep; only the sessions
   * build it, in a story with `sleep` rules. Asked at most once per `rest`.
   */
  darkNear?: (x: number, y: number, z: number) => DarkNear;
  /** Story 3 H4: whether no fire here lets anybody rest: the home's bowl is cold since midnight. */
  coldFire?: (x: number, y: number, z: number) => boolean;
  /** Story 3 A2: the cells a placed block empties in the same step (`Story.oneFlame`). */
  goesOut?: (x: number, y: number, z: number, block: number) => readonly Cell3[];
  /**
   * Story 3 H5: whether the burning lamp of a cell comes off by hand, at once (built only by the
   * sessions); absent: no lamp does.
   */
  handLamp?: (x: number, y: number, z: number) => boolean;
  /** Story 3 H5: whether an item is a keepsake of the story, which nothing destroys. */
  keepsake?: (item: number) => boolean;
  /**
   * Story 3 H5: what a pull at a cell does. Only the sessions build it; absent: every lever does
   * nothing.
   */
  lever?: (x: number, y: number, z: number) => LeverWay;
  /**
   * Story 3 A1: what the use of a cell does for the actor: open its lock, or an answer; null: no lock
   * to use. Only the sessions build it.
   */
  lock?: (x: number, y: number, z: number) => LockUse | null;
  /**
   * Story 3 A3: the journey from the bowl in a cell to a stop of the fire road, or why there is none.
   * Only the sessions build it; absent: no fire leads anywhere.
   */
  journey?: (x: number, y: number, z: number, to: string) => Journey | 'noRoad' | 'noStop';
  /** Whether the world's story allows campfires (Camp 1b); absent or true: yes. */
  campfires?: boolean;
}

/**
 * What an accepted `hit` decided, for the session to hand to its creature simulation: the
 * damage, whether it kills, and where the hitter stood (the push goes away from there).
 */
export interface CreatureHitResult {
  id: number;
  damage: number;
  killed: boolean;
  /** Polish 3: the creature's health after the hit (0 on a kill), as `CreatureSim.applyHit` sets it. */
  health: number;
  fromX: number;
  fromZ: number;
}

/** A pickup: `count` items of one kind went into the inventory. */
export interface Notice {
  item: number;
  count: number;
}

export type ActionResult =
  | {
      ok: true;
      /** Blocks to set, in order. */
      blocks: BlockChange[];
      /** The acting player's new record, or null if it did not change. */
      player: PlayerRecord | null;
      /** Items the acting player picked up; the screen shows them ("+1 Stone"). */
      notices: Notice[];
      /** Block states to set after the blocks; absent if none changed (Phase 8 part B3a). */
      states?: StateChange[];
      /** `hurt` (Phase 9 part B): the actor's vitals after it, for the session to keep. */
      vitals?: Vitals;
      /**
       * `hurt`: the player died (the record is already as it wakes); `foodLost` (Trial 1c): the
       * death took food it carried.
       */
      death?: { cause: DamageCause; foodLost?: true };
      /** `hit` (Phase 9 part C): what happens to the creature. */
      creature?: CreatureHitResult;
      /** A kill's drops did not all fit: the rest is lost ("Inventory full"). */
      lost?: true;
      /** Trial 1c: food stayed behind (in the chest) or was lost (a kill's): the limit. */
      foodLeft?: true;
      /** `rest` (Camp 1b): what the use of the campfire did besides binding the point. */
      rest?: RestOutcome;
      /** `rest` refused as `dark` (Story 3 H13): the dark place that wants a torch, if known. */
      dark?: DarkSpot;
      /** `rest` with a story's fuel in the hand (Trial 1c): what feeding the fire did. */
      fire?: FireOutcome;
      /** `place` (Story 3 H4): the block was not set but fed to the story's cell. */
      fed?: { x: number; y: number; z: number; block: number };
      /** `use` (Story 3 A1): the lock it opened with the actor's item, or the answer it gave. */
      lock?: LockUse;
      /** `travel` (Story 3 A3): where the actor stands now; its screen moves itself there. */
      travel?: Stand;
      /** `break` (Camp 1b): cells whose campfire this break removed (bindings to them end). */
      campfires?: [number, number, number][];
    }
  | { ok: false; reason: RejectReason };

function reject(reason: RejectReason): ActionResult {
  return { ok: false, reason };
}

/** The answer to an action that only rearranged the player's items. */
function changed(record: PlayerRecord, slots: PlayerRecord['slots']): ActionResult {
  // Other items in the hand: a break in progress starts over.
  return { ok: true, blocks: [], player: { ...record, slots, breaking: null }, notices: [] };
}

/** The item in the selected bar slot, or null for an empty hand. */
export function heldItem(record: PlayerRecord): number | null {
  return record.slots[record.selectedSlot]?.item ?? null;
}

/** Trial 1c: the pieces of food the actor may carry; undefined: no limit. */
function foodMaxOf(ctx: ActionContext): number | undefined {
  return ctx.mode === 'gathering' ? ctx.rules?.foodMax : undefined;
}

/** Trial 1c: whether a chest's contents would bring more food than the actor may carry. */
function tooMuchFood(ctx: ActionContext, contents: Slots): boolean {
  const max = foodMaxOf(ctx);
  if (max === undefined) return false;
  const more = foodCount(contents);
  return more > 0 && foodCount(ctx.record.slots) + more > max;
}

/** Rules shared by all block actions: inside the height range and within reach. */
function checkCell(ctx: ActionContext, x: number, y: number, z: number): RejectReason | null {
  if (y < 0 || y >= WORLD_HEIGHT) return 'invalid';
  const dx = x + 0.5 - ctx.pose.x;
  const dy = y + 0.5 - (ctx.pose.y + PLAYER_EYE_HEIGHT);
  const dz = z + 0.5 - ctx.pose.z;
  const limit = REACH + REACH_TOLERANCE;
  if (dx * dx + dy * dy + dz * dz > limit * limit) return 'reach';
  return null;
}

/** Story 3 H5: whether the cell holds a burning lamp that comes off by hand. */
function isHandLamp(ctx: ActionContext, x: number, y: number, z: number): boolean {
  if (ctx.world.getBlock(x, y, z) !== Block.KEEPERS_LAMP_LIT) return false;
  return ctx.handLamp?.(x, y, z) === true;
}

/**
 * Whether breaking cell (x, y, z) touches a protected cell (Kit 1b): the cell itself, or the
 * cell above when the support rule would carry its block away. A hand lamp's own cell was asked
 * already.
 */
function breakProtected(
  ctx: ActionContext,
  x: number,
  y: number,
  z: number,
  lamp: boolean,
): boolean {
  const at = ctx.protectedAt;
  if (!at) return false;
  if (!lamp && at(x, y, z, { kind: 'take', block: ctx.world.getBlock(x, y, z) })) return true;
  if (y + 1 >= WORLD_HEIGHT) return false;
  const above = ctx.world.getBlock(x, y + 1, z);
  return BLOCK_NEEDS_SUPPORT[above] === 1 && at(x, y + 1, z, { kind: 'take', block: above });
}

/**
 * Leaf decay (Camp 1a): after an accepted break of a log, the generated leaves it held go in the
 * same change, after the broken and carried cells. They drop nothing and count for nothing.
 */
function addDecay(
  ctx: ActionContext,
  blocks: BlockChange[],
  x: number,
  y: number,
  z: number,
): void {
  const keep = (kx: number, ky: number, kz: number): boolean =>
    ctx.protectedAt?.(kx, ky, kz) === true || ctx.keepLeaf?.(kx, ky, kz) === true;
  const cells = decayedLeaves(ctx.world, x, y, z, keep);
  for (let i = 0; i < cells.length; i += 3) {
    const [lx, ly, lz] = [cells[i], cells[i + 1], cells[i + 2]];
    blocks.push({ x: lx, y: ly, z: lz, id: breakResult(ctx.world, lx, ly, lz) ?? 0 });
  }
}

/** The chest in a cell: the cell's rules, then the block; or why there is none. */
function chestAt(ctx: ActionContext, x: number, y: number, z: number): ChestState | RejectReason {
  const problem = checkCell(ctx, x, y, z);
  if (problem) return problem;
  if (ctx.world.getBlock(x, y, z) !== Block.CHEST) return 'invalid';
  const state = ctx.states ? ctx.states.getState(x, y, z) : emptyChest();
  return state && state.kind === 'chest' ? state : 'invalid';
}

/** Whether a slot index exists on its side: a chest's 27, or the player's (Creative: the bar). */
function slotExists(ctx: ActionContext, slot: number, chest: boolean): boolean {
  if (chest) return slot < CHEST_SLOTS;
  return slot < (ctx.mode === 'creative' ? HOTBAR_SLOTS : INVENTORY_SLOTS);
}

/** Where a quick move puts items into a player: the 27 inventory slots, then the bar. */
const ADVENTURE_ORDER: readonly number[] = [
  ...Array.from({ length: INVENTORY_SLOTS - HOTBAR_SLOTS }, (_, i) => HOTBAR_SLOTS + i),
  ...Array.from({ length: HOTBAR_SLOTS }, (_, i) => i),
];
const BAR_ORDER: readonly number[] = Array.from({ length: HOTBAR_SLOTS }, (_, i) => i);
const CHEST_ORDER: readonly number[] = Array.from({ length: CHEST_SLOTS }, (_, i) => i);

function playerOrder(mode: GameMode): readonly number[] {
  return mode === 'creative' ? BAR_ORDER : ADVENTURE_ORDER;
}

/**
 * The answer to an accepted chest action: the chest's new slots (stored explicitly, also
 * when empty) and the player's, if they changed. Other items in the hand: a break in
 * progress starts over.
 */
function chestChanged(
  ctx: ActionContext,
  x: number,
  y: number,
  z: number,
  chest: Slots,
  player: Slots | null,
): Extract<ActionResult, { ok: true }> {
  return {
    ok: true,
    blocks: [],
    player: player ? { ...ctx.record, slots: player, breaking: null } : null,
    notices: [],
    states: [{ x, y, z, state: { kind: 'chest', slots: chest } }],
  };
}

/** The filled slots of a chest in a cell (none for any other block). */
function contentsAt(
  ctx: ActionContext,
  block: number,
  x: number,
  y: number,
  z: number,
): ItemStack[] {
  if (block !== Block.CHEST || !ctx.states) return [];
  const state = ctx.states.getState(x, y, z);
  if (!state) return [];
  return state.slots.filter((slot): slot is ItemStack => slot !== null);
}

/** Adds a pickup to the notices, one per item kind. */
function noteItem(notices: Notice[], item: number, count: number): void {
  const known = notices.find((n) => n.item === item);
  if (known) known.count += count;
  else notices.push({ item, count });
}

/**
 * Story 3 H5: actions that move a keepsake elsewhere: into a chest, or as a block into the world
 * (fed to a cell it would be gone). A death may not be refused: `checkStory` takes no food.
 */
const KEEPS_ITEMS: ReadonlySet<Action['kind']> = new Set([
  'chestMove',
  'chestMoveSome',
  'quickMove',
  'takeAll',
  'place',
  'hurt',
]);

/** Story 3 H5: whether an accepted action would destroy a keepsake the player carries. */
function losesKeepsake(ctx: ActionContext, action: Action, result: ActionResult): boolean {
  const isKeepsake = ctx.keepsake;
  if (!isKeepsake || !result.ok || !result.player) return false;
  if (KEEPS_ITEMS.has(action.kind) && !result.fed) return false;
  const { slots: before } = ctx.record;
  const { slots: after } = result.player;
  if (after === before) return false;
  // Story 3 A1: the one way a keepsake goes: its lock takes one.
  const { lock } = result;
  const spent = lock && 'item' in lock ? lock.item : null;
  return before.some(
    (s) =>
      s &&
      isKeepsake(s.item) &&
      countItems(after, s.item) < countItems(before, s.item) - (s.item === spent ? 1 : 0),
  );
}

/**
 * Decides whether `action` is allowed and what it changes (`decide`); one that would destroy a
 * story's keepsake is refused (`keepsake`).
 */
export function applyAction(ctx: ActionContext, action: Action, nowMs: number): ActionResult {
  const result = decide(ctx, action, nowMs);
  return losesKeepsake(ctx, action, result) ? reject('keepsake') : result;
}

/**
 * Decides whether `action` is allowed and what it changes. Changes nothing itself: the
 * caller sets the blocks and stores the record. `nowMs` is the simulation time, which
 * timed breaking is measured on.
 */
function decide(ctx: ActionContext, action: Action, nowMs: number): ActionResult {
  switch (action.kind) {
    case 'selectSlot': {
      // Selecting another item cancels a running break.
      const player: PlayerRecord = { ...ctx.record, selectedSlot: action.slot, breaking: null };
      return { ok: true, blocks: [], player, notices: [] };
    }
    case 'startBreak': {
      // Creative breaks at once and has nothing to start.
      if (ctx.mode !== 'gathering') return reject('mode');
      const { x, y, z } = action;
      const problem = checkCell(ctx, x, y, z);
      if (problem) return reject(problem);
      const lamp = isHandLamp(ctx, x, y, z);
      if (breakProtected(ctx, x, y, z, lamp)) return reject('protected');
      const block = ctx.world.getBlock(x, y, z);
      if (!lamp && breakTimeMs(block) === null) return reject('unbreakable');
      // Nothing may get lost: a block whose item has no room is not broken at all. A block
      // that yields nothing without the right tool breaks whatever the inventory holds.
      const drop = lamp ? { item: block, count: 1 } : dropOf(block, heldItem(ctx.record));
      // A chest's contents come out with it: all of it fits, or the break does not start.
      const out = [...(drop ? [drop] : []), ...contentsAt(ctx, block, x, y, z)];
      if (!fitsAll(ctx.record.slots, out)) return reject('full');
      if (tooMuchFood(ctx, out)) return reject('food');
      const player: PlayerRecord = { ...ctx.record, breaking: { x, y, z, startMs: nowMs } };
      return { ok: true, blocks: [], player, notices: [] };
    }
    case 'break': {
      const { x, y, z } = action;
      const problem = checkCell(ctx, x, y, z);
      if (problem) return reject(problem);
      const lamp = isHandLamp(ctx, x, y, z);
      if (breakProtected(ctx, x, y, z, lamp)) return reject('protected');
      // A hole next to water fills with water (Phase 1 rule).
      const replacement = lamp ? leftBehind(ctx.world, x, y, z) : breakResult(ctx.world, x, y, z);
      if (replacement === null) return reject('unbreakable');
      const block = ctx.world.getBlock(x, y, z);
      const contents = contentsAt(ctx, block, x, y, z);
      // A chest's state goes with its block.
      const states: StateChange[] | undefined =
        block === Block.CHEST ? [{ x, y, z, state: null }] : undefined;
      const blocks: BlockChange[] = [{ x, y, z, id: replacement }];
      // A block standing on this one (a torch) comes off with it, after it.
      const above = y + 1 < WORLD_HEIGHT ? ctx.world.getBlock(x, y + 1, z) : 0;
      const carried = BLOCK_NEEDS_SUPPORT[above] === 1;
      if (carried) {
        blocks.push({ x, y: y + 1, z, id: breakResult(ctx.world, x, y + 1, z) ?? 0 });
      }
      // Camp 1b: a campfire that goes (itself or carried) ends the bindings to its cell.
      const campfires: [number, number, number][] = [];
      if (block === Block.CAMPFIRE) campfires.push([x, y, z]);
      if (carried && above === Block.CAMPFIRE) campfires.push([x, y + 1, z]);
      const gone = campfires.length > 0 ? { campfires } : {};
      if (ctx.mode === 'creative') {
        // Nothing may get lost, and Creative has no room to put a chest's items.
        if (contents.length > 0) return reject('notEmpty');
        if (block === Block.LOG) addDecay(ctx, blocks, x, y, z);
        return {
          ok: true,
          blocks,
          player: null,
          notices: [],
          ...gone,
          ...(states ? { states } : {}),
        };
      }
      // Gathering: the same cell as the last `startBreak` (selecting another slot or
      // rearranging items cleared it), and held for the block's break time.
      const started = ctx.record.breaking;
      if (!started || started.x !== x || started.y !== y || started.z !== z) return reject('early');
      // The tool in the hand decides the time and whether the block yields its item.
      const held = heldItem(ctx.record);
      const required = breakTimeMs(block, held) ?? 0;
      if (nowMs - started.startMs < required - BREAK_TOLERANCE_MS) return reject('early');
      const drop = lamp ? { item: block, count: 1 } : dropOf(block, held);
      if (tooMuchFood(ctx, contents)) return reject('food');
      let slots = ctx.record.slots;
      const notices: Notice[] = [];
      // The block's item and a chest's contents: all of them, or the block stays.
      for (const stack of [...(drop ? [drop] : []), ...contents]) {
        const added = addItems(slots, stack.item, stack.count);
        if (added.left > 0) return reject('full');
        slots = added.slots;
        noteItem(notices, stack.item, stack.count);
      }
      // The carried block goes into the inventory if it fits; otherwise it is lost. It
      // never stops the break.
      const carriedDrop = carried ? dropOf(above) : null;
      if (carriedDrop) {
        const added = addItems(slots, carriedDrop.item, carriedDrop.count);
        if (added.left === 0) {
          slots = added.slots;
          notices.push({ item: carriedDrop.item, count: carriedDrop.count });
        }
      }
      const player: PlayerRecord = { ...ctx.record, slots, breaking: null };
      if (block === Block.LOG) addDecay(ctx, blocks, x, y, z);
      return { ok: true, blocks, player, notices, ...gone, ...(states ? { states } : {}) };
    }
    case 'place': {
      const { x, y, z } = action;
      const problem = checkCell(ctx, x, y, z);
      if (problem) return reject(problem);
      const stack = ctx.record.slots[action.slot];
      const block = stack ? (getItemDef(stack.item)?.block ?? null) : null;
      if (stack && block !== null && ctx.feeds?.(x, y, z, block)) {
        // As below: Creative blocks are never used up.
        const slots =
          ctx.mode === 'gathering'
            ? removeItems(ctx.record.slots, action.slot, 1)
            : ctx.record.slots;
        if (!slots) return reject('missing');
        const player = { ...ctx.record, slots, breaking: null };
        return { ok: true, blocks: [], player, notices: [], fed: { x, y, z, block } };
      }
      const edit: CellEdit | undefined = block === null ? undefined : { kind: 'place', block };
      if (ctx.protectedAt?.(x, y, z, edit)) return reject('protected');
      if (!stack || stack.count < 1) return reject('missing');
      if (block === null) return reject('invalid');
      if (BLOCK_REPLACEABLE[ctx.world.getBlock(x, y, z)] !== 1) return reject('occupied');
      if (BLOCK_NEEDS_SUPPORT[block] === 1 && !isSupport(ctx.world.getBlock(x, y - 1, z))) {
        return reject('support');
      }
      // Only blocks the player collides with are kept out of the cells players stand in.
      if (BLOCK_SOLID[block] === 1) {
        for (const player of ctx.players) {
          if (playerIntersectsBlock(player, x, y, z)) return reject('occupied');
        }
      }
      // Creative blocks are never used up; in Gathering one item leaves the slot.
      let player: PlayerRecord | null = null;
      if (ctx.mode === 'gathering') {
        const slots = removeItems(ctx.record.slots, action.slot, 1);
        if (!slots) return reject('missing');
        player = { ...ctx.record, slots, breaking: null };
      }
      const out = ctx.goesOut?.(x, y, z, block) ?? [];
      const placed: BlockChange[] = [
        { x, y, z, id: block },
        ...out.map(([cx, cy, cz]) => ({ x: cx, y: cy, z: cz, id: Block.AIR })),
      ];
      // A placed chest stores its empty state explicitly (a later generator never fills it).
      if (block === Block.CHEST) {
        return {
          ok: true,
          blocks: placed,
          player,
          notices: [],
          states: [{ x, y, z, state: emptyChest() }],
        };
      }
      return { ok: true, blocks: placed, player, notices: [] };
    }
    case 'moveStack': {
      const { from, to } = action;
      if (from === to) return reject('invalid');
      if (!ctx.record.slots[from]) return reject('missing');
      // Creative counts mean nothing, so equal blocks swap instead of adding up.
      const slots = moveStack(ctx.record.slots, from, to, ctx.mode === 'gathering');
      return changed(ctx.record, slots);
    }
    case 'discard': {
      if (!ctx.record.slots[action.slot]) return reject('missing');
      return changed(ctx.record, emptySlot(ctx.record.slots, action.slot));
    }
    case 'moveSome': {
      // Creative counts mean nothing: there is no part of a stack.
      if (ctx.mode !== 'gathering') return reject('mode');
      const { from, to, item, count } = action;
      if (!slotExists(ctx, from, false) || !slotExists(ctx, to, false) || from === to) {
        return reject('invalid');
      }
      const mine = ctx.record.slots;
      if (!holdsSome(mine[from], item, count)) return reject('missing');
      const moving = roomForSome(mine[to], item, count);
      if (typeof moving === 'string') return reject(moving);
      return changed(ctx.record, moveSome(mine, from, mine, to, moving).target);
    }
    case 'discardSome': {
      if (ctx.mode !== 'gathering') return reject('mode');
      const { slot, item, count } = action;
      if (!slotExists(ctx, slot, false)) return reject('invalid');
      if (!holdsSome(ctx.record.slots[slot], item, count)) return reject('missing');
      const slots = removeItems(ctx.record.slots, slot, count);
      return slots ? changed(ctx.record, slots) : reject('missing');
    }
    case 'setBarSlot': {
      if (ctx.mode !== 'creative') return reject('mode');
      if ((getItemDef(action.item)?.block ?? null) === null) return reject('invalid');
      const slots = setSlot(ctx.record.slots, action.slot, { item: action.item, count: 1 });
      return changed(ctx.record, slots);
    }
    case 'craft': {
      // Creative has every block already and counts mean nothing there.
      if (ctx.mode !== 'gathering') return reject('mode');
      const recipe = getRecipe(action.recipe);
      if (!recipe) return reject('invalid');
      if (!recipeUnlocked(recipe.id, ctx.record, ctx.progress, ctx.tables)) return reject('locked');
      if (recipe.station && !stationsNear(ctx.world, ctx.pose)[recipe.station]) {
        return reject('station');
      }
      const taken = takeIngredients(ctx.record.slots, recipe);
      if (!taken) return reject('missing');
      const { item, count } = recipe.result;
      if (allowedCount(taken, item, count, foodMaxOf(ctx)) < count) return reject('food');
      // Nothing may get lost: the whole result must fit, or nothing is made.
      const added = addItems(taken, item, count);
      if (added.left > 0) return reject('full');
      return changed(ctx.record, added.slots);
    }
    case 'track': {
      // Creative has no task book.
      if (ctx.mode !== 'gathering') return reject('mode');
      if (action.task !== TRACK_HIDDEN && !trackable(action.task, ctx.progress, ctx.tables)) {
        return reject('invalid');
      }
      // Only the choice changes; a break in progress goes on.
      const player: PlayerRecord = { ...ctx.record, track: action.task };
      return { ok: true, blocks: [], player, notices: [] };
    }
    case 'chestMove': {
      const { x, y, z, from, fromChest, to, toChest } = action;
      const chest = chestAt(ctx, x, y, z);
      if (typeof chest === 'string') return reject(chest);
      if (!slotExists(ctx, from, fromChest) || !slotExists(ctx, to, toChest)) {
        return reject('invalid');
      }
      if (fromChest === toChest && from === to) return reject('invalid');
      const source = fromChest ? chest.slots : ctx.record.slots;
      // Another player may have taken the stack the screen showed.
      if (source[from]?.item !== action.item) return reject('missing');
      // Creative counts mean nothing, so equal items swap instead of adding up.
      const merge = ctx.mode === 'gathering';
      if (fromChest && toChest) {
        return chestChanged(ctx, x, y, z, moveStack(chest.slots, from, to, merge), null);
      }
      if (!fromChest && !toChest) {
        const player = moveStack(ctx.record.slots, from, to, merge);
        return chestChanged(ctx, x, y, z, chest.slots, player);
      }
      const target = toChest ? chest.slots : ctx.record.slots;
      const moved = transferStack(source, from, target, to, merge);
      const [chestAfter, mine] = fromChest
        ? [moved.source, moved.target]
        : [moved.target, moved.source];
      if (foodAllowed(ctx.record.slots, mine, foodMaxOf(ctx))) {
        return chestChanged(ctx, x, y, z, chestAfter, mine);
      }
      return fromChest
        ? takeSomeFood(ctx, action, chest.slots, source[from] as ItemStack)
        : reject('food');
    }
    case 'chestMoveSome':
      return chestMoveSome(ctx, action);
    case 'quickMove': {
      const { x, y, z, slot, fromChest } = action;
      const chest = chestAt(ctx, x, y, z);
      if (typeof chest === 'string') return reject(chest);
      if (!slotExists(ctx, slot, fromChest)) return reject('invalid');
      const source = fromChest ? chest.slots : ctx.record.slots;
      const stack = source[slot];
      if (!stack || stack.item !== action.item) return reject('missing');
      const target = fromChest ? ctx.record.slots : chest.slots;
      const order = fromChest ? playerOrder(ctx.mode) : CHEST_ORDER;
      // Trial 1c: food beyond the limit stays in the chest.
      const max = fromChest ? foodMaxOf(ctx) : undefined;
      const count = allowedCount(target, stack.item, stack.count, max);
      if (count === 0) return reject('food');
      const added = addItemsInOrder(target, stack.item, count, order);
      if (added.left === count) return reject('full');
      // What does not fit stays where it was.
      const stays = stack.count - count + added.left;
      const left = setSlot(source, slot, stays > 0 ? { item: stack.item, count: stays } : null);
      const more = count < stack.count ? { foodLeft: true as const } : {};
      return fromChest
        ? { ...chestChanged(ctx, x, y, z, left, added.slots), ...more }
        : chestChanged(ctx, x, y, z, added.slots, left);
    }
    case 'takeAll': {
      const { x, y, z } = action;
      const chest = chestAt(ctx, x, y, z);
      if (typeof chest === 'string') return reject(chest);
      if (isEmptyState(chest)) return reject('missing');
      let player = ctx.record.slots;
      let slots: Slots = chest.slots;
      let moved = false;
      let foodLeft = false;
      const order = playerOrder(ctx.mode);
      for (let i = 0; i < CHEST_SLOTS; i++) {
        const stack = slots[i];
        if (!stack) continue;
        const count = allowedCount(player, stack.item, stack.count, foodMaxOf(ctx));
        if (count < stack.count) foodLeft = true;
        const added = addItemsInOrder(player, stack.item, count, order);
        if (added.left === count) continue;
        moved = true;
        player = added.slots;
        const stays = stack.count - count + added.left;
        slots = setSlot(slots, i, stays > 0 ? { item: stack.item, count: stays } : null);
      }
      if (!moved) return reject(foodLeft ? 'food' : 'full');
      return {
        ...chestChanged(ctx, x, y, z, slots, player),
        ...(foodLeft ? { foodLeft: true as const } : {}),
      };
    }
    case 'openChest': {
      const chest = chestAt(ctx, action.x, action.y, action.z);
      if (typeof chest === 'string') return reject(chest);
      return { ok: true, blocks: [], player: null, notices: [] };
    }
    case 'closeChest':
      return { ok: true, blocks: [], player: null, notices: [] };
    case 'pull': {
      const { x, y, z } = action;
      const problem = checkCell(ctx, x, y, z);
      if (problem) return reject(problem);
      const block = ctx.world.getBlock(x, y, z);
      const way = ctx.lever?.(x, y, z) ?? 'none';
      if (!isLever(block) || way === 'busy') return reject('gone');
      const id = block === Block.LEVER_UP ? Block.LEVER_DOWN : Block.LEVER_UP;
      const blocks = way === 'none' ? [] : [{ x, y, z, id }];
      return { ok: true, blocks, player: null, notices: [] };
    }
    case 'use': {
      const { x, y, z } = action;
      const problem = checkCell(ctx, x, y, z);
      if (problem) return reject(problem);
      const lock = ctx.lock?.(x, y, z) ?? null;
      if (!lock) return reject('gone');
      // As a fed block: Creative items are never used up.
      if (!('item' in lock) || ctx.mode === 'creative') {
        return { ok: true, blocks: [], player: null, notices: [], lock };
      }
      const slots = takeItems(ctx.record.slots, lock.item, 1);
      if (!slots) return reject('missing');
      const player = { ...ctx.record, slots, breaking: null };
      return { ok: true, blocks: [], player, notices: [], lock };
    }
    case 'read': {
      // Kit 1c: the cell's rules, then the block must be a sign; both modes.
      const problem = checkCell(ctx, action.x, action.y, action.z);
      if (problem) return reject(problem);
      if (!isSign(ctx.world.getBlock(action.x, action.y, action.z))) return reject('invalid');
      return { ok: true, blocks: [], player: null, notices: [] };
    }
    case 'rest': {
      // Camp 1b: the cell's rules, then the block must be a campfire; both modes.
      const { x, y, z } = action;
      const problem = checkCell(ctx, x, y, z);
      if (problem) return reject(problem);
      if (ctx.world.getBlock(x, y, z) !== Block.CAMPFIRE) return reject('invalid');
      if (ctx.campfires === false) return reject('locked');
      const at = ctx.record.respawn;
      const same = at !== null && at[0] === x && at[1] === y && at[2] === z;
      const player: PlayerRecord | null = same ? null : { ...ctx.record, respawn: [x, y, z] };
      // Story 3 A3: whoever only wants to travel neither falls asleep nor burns anything.
      if (action.bind) return { ok: true, blocks: [], player, notices: [] };
      const fuel = ctx.mode === 'gathering' ? ctx.rules?.fire?.fuel : undefined;
      if (fuel !== undefined && heldItem(ctx.record) === fuel) return feed(ctx, player, nowMs);
      let rest: RestOutcome = 'day';
      let near: DarkNear = false;
      if (ctx.time !== undefined && isNight(ctx.time)) {
        // Creative has no health and no danger.
        // Story 3 H4: what has to be done comes first, whatever else is in the way.
        const cold = ctx.coldFire?.(x, y, z) === true;
        const danger =
          !cold &&
          ctx.mode === 'gathering' &&
          inDanger(ctx.vitals ?? FRESH_VITALS, nowMs, ctx.targeted === true);
        if (!cold && !danger && ctx.mode === 'gathering') near = ctx.darkNear?.(x, y, z) ?? false;
        rest = cold ? 'cold' : danger ? 'danger' : near !== false ? 'dark' : 'resting';
      }
      const dark =
        typeof near === 'boolean'
          ? {}
          : { dark: darkSpot(near.at[0] - x, near.at[1] - y, near.at[2] - z, near.sides) };
      return { ok: true, blocks: [], player, notices: [], rest, ...dark };
    }
    case 'travel': {
      // Story 3 A3: from bowl to bowl; it heals nothing and takes nothing.
      const { x, y, z, to } = action;
      const problem = checkCell(ctx, x, y, z);
      if (problem) return reject(problem);
      const journey = ctx.journey?.(x, y, z, to) ?? 'noRoad';
      if (typeof journey === 'string') return reject(journey);
      if (
        ctx.mode === 'gathering' &&
        inDanger(ctx.vitals ?? FRESH_VITALS, nowMs, ctx.targeted === true)
      )
        return reject('danger');
      if (!journey.stand) return reject('noRoom');
      const [bx, by, bz] = journey.bowl;
      const player = { ...ctx.record, respawn: [bx, by, bz] as const, breaking: null };
      return { ok: true, blocks: [], player, notices: [], travel: journey.stand };
    }
    case 'hint': {
      // Guide 1a: story worlds only; the session's story runner sets the flag.
      const tables = ctx.tables;
      const task = tables?.tasks.find((x) => x.id === action.task);
      if (!ctx.storyFlags || !tables || !task || task.hints === undefined) return reject('invalid');
      if (!chapterReached(task.chapter, ctx.progress, tables)) return reject('locked');
      if (hintLevelsOpen(ctx.storyFlags, task.id) >= HINT_LEVELS) return reject('done');
      return { ok: true, blocks: [], player: null, notices: [] };
    }
    case 'hurt': {
      if (ctx.mode !== 'gathering') return reject('mode');
      const amount =
        action.cause === 'fall'
          ? fallDamage(action.blocks)
          : action.cause === 'drown'
            ? DROWN_DAMAGE
            : ctx.record.health;
      const out = applyDamage(
        ctx.record,
        ctx.vitals ?? FRESH_VITALS,
        { cause: action.cause, amount },
        nowMs,
        ctx.rules,
      );
      return {
        ok: true,
        blocks: [],
        player: out.record === ctx.record ? null : out.record,
        notices: [],
        vitals: out.vitals,
        ...(out.died
          ? { death: { cause: out.died, ...(out.foodLost ? { foodLost: true as const } : {}) } }
          : {}),
      };
    }
    case 'hit':
      return applyHit(ctx, action.creature, nowMs);
    case 'eat': {
      if (ctx.mode !== 'gathering') return reject('mode');
      const points = healOf(action.item);
      if (points <= 0) return reject('invalid');
      if (ctx.record.slots[action.slot]?.item !== action.item) return reject('missing');
      if (ctx.record.health >= maxHealthOf(ctx.record, ctx.rules)) return reject('healthy');
      const slots = removeItems(ctx.record.slots, action.slot, 1);
      if (!slots) return reject('missing');
      // Only the slot and the health change: a break in progress goes on.
      const player = heal({ ...ctx.record, slots }, points, ctx.rules);
      return { ok: true, blocks: [], player, notices: [] };
    }
  }
}

/** Whether a slot holds at least `count` of the item the screen showed (Language 1a). */
function holdsSome(stack: ItemStack | null | undefined, item: number, count: number): boolean {
  return stack?.item === item && stack.count >= count;
}

/**
 * `chestMoveSome` (Language 1a): a chosen number of items, on either side or across; never a
 * swap. The check that the source still holds that many is what keeps two players at one chest
 * from doubling items. Food beyond a story's limit stays in the chest (Trial 1c).
 */
function chestMoveSome(ctx: ActionContext, action: ChestMoveSomeAction): ActionResult {
  if (ctx.mode !== 'gathering') return reject('mode');
  const { x, y, z, from, fromChest, to, toChest, item, count } = action;
  const chest = chestAt(ctx, x, y, z);
  if (typeof chest === 'string') return reject(chest);
  if (!slotExists(ctx, from, fromChest) || !slotExists(ctx, to, toChest)) return reject('invalid');
  if (fromChest === toChest && from === to) return reject('invalid');
  const mine = ctx.record.slots;
  const source = fromChest ? chest.slots : mine;
  const target = toChest ? chest.slots : mine;
  if (!holdsSome(source[from], item, count)) return reject('missing');
  const room = roomForSome(target[to], item, count);
  if (typeof room === 'string') return reject(room);
  const allowed = fromChest && !toChest ? allowedCount(mine, item, count, foodMaxOf(ctx)) : count;
  if (allowed === 0) return reject('food');
  const moved = moveSome(source, from, target, to, Math.min(room, allowed));
  const chestAfter = fromChest ? moved.source : toChest ? moved.target : chest.slots;
  const mineAfter = fromChest ? (toChest ? null : moved.target) : moved.source;
  const result = chestChanged(ctx, x, y, z, chestAfter, mineAfter);
  return allowed < count ? { ...result, foodLeft: true } : result;
}

/**
 * A `chestMove` out of the chest that would bring more food than the actor may carry (Trial 1c):
 * into an empty slot or onto the same food as much as is allowed moves and the rest stays in the
 * chest; a swap is refused whole.
 */
function takeSomeFood(
  ctx: ActionContext,
  { x, y, z, from, to }: ChestMoveAction,
  chest: Slots,
  stack: ItemStack,
): ActionResult {
  const there = ctx.record.slots[to];
  const count = allowedCount(ctx.record.slots, stack.item, stack.count, foodMaxOf(ctx));
  if (count === 0 || (there && there.item !== stack.item)) return reject('food');
  const some = setSlot(chest, from, { item: stack.item, count });
  const moved = transferStack(some, from, ctx.record.slots, to);
  const stays = stack.count - count + (moved.source[from]?.count ?? 0);
  const left = setSlot(moved.source, from, { item: stack.item, count: stays });
  return { ...chestChanged(ctx, x, y, z, left, moved.target), foodLeft: true };
}

/**
 * `rest` with the story's fuel in the hand (Trial 1c): binds the respawn point like any use
 * (`bound`: the record with it, null if it was bound already) and burns one piece, which heals
 * the player to full over `rules.fire.healMs`. Nothing is spent at full health, while a fed fire
 * still heals, or with an enemy after the player.
 */
function feed(ctx: ActionContext, bound: PlayerRecord | null, nowMs: number): ActionResult {
  const record = bound ?? ctx.record;
  const vitals = ctx.vitals ?? FRESH_VITALS;
  const keep = (fire: FireOutcome): ActionResult => {
    return { ok: true, blocks: [], player: bound, notices: [], fire };
  };
  if (record.health >= maxHealthOf(record, ctx.rules)) return keep('full');
  if (vitals.fed) return keep('burning');
  if (ctx.targeted) return keep('danger');
  const slots = removeItems(record.slots, record.selectedSlot, 1);
  if (!slots || !ctx.rules) return reject('missing');
  return {
    ok: true,
    blocks: [],
    player: { ...record, slots, breaking: null },
    notices: [],
    vitals: feedFire(record, vitals, nowMs, ctx.rules),
    fire: 'fed',
  };
}

/**
 * A killed creature's drops, `times` over, into a player's slots: the killer's, and in a room
 * of a story with `shareDrops` everyone else's who hit it (Story 3 H1). What does not fit is
 * lost, since nothing lies on the ground.
 */
export function takeDrops(
  from: PlayerRecord['slots'],
  creature: { readonly species: number; readonly tier?: number },
  times: number,
  foodMax: number | undefined,
): { slots: PlayerRecord['slots']; notices: Notice[]; lost: boolean; foodLeft: boolean } {
  let slots = from;
  const notices: Notice[] = [];
  let lost = false;
  let foodLeft = false;
  if (times === 0) return { slots, notices, lost, foodLeft };
  for (const drop of huntDropsOf(creature.species, creature.tier)) {
    const count = drop.count * times;
    // Trial 1c: food beyond the limit is lost too.
    const take = allowedCount(slots, drop.item, count, foodMax);
    if (take < count) foodLeft = true;
    const added = addItems(slots, drop.item, take);
    if (added.left > 0) lost = true;
    if (added.left < take) noteItem(notices, drop.item, take - added.left);
    slots = added.slots;
  }
  return { slots, notices, lost, foodLeft };
}

/**
 * `hit` (Phase 9 part C): the creature must be there and not dying (`gone`), its box within
 * reach of the eye (`reach`), the last hit at least the cooldown minus the slack ago
 * (`early`). Adventure: the held item's damage, the drops into the inventory on a kill
 * (what does not fit is lost). Creative: every hit kills, nothing drops.
 */
function applyHit(ctx: ActionContext, id: number, nowMs: number): ActionResult {
  const target = ctx.creatures?.get(id) ?? null;
  const species = target ? speciesById(target.species) : null;
  if (!target || target.dying || !species) return reject('gone');
  const eye = { x: ctx.pose.x, y: ctx.pose.y + PLAYER_EYE_HEIGHT, z: ctx.pose.z };
  const vitals = ctx.vitals ?? FRESH_VITALS;
  const box = { ...target, width: species.box.width, height: species.box.height };
  // Trial 1b: a creature of a closed ground cannot answer a hitter outside it: no hit counts.
  if (target.ground && !feetInGround(target.ground, ctx.pose)) return reject('reach');
  // Trial 1d: nobody strikes a Murkling out of safe light.
  if (target.shelters?.(ctx.pose)) return reject('reach');
  // A room's host checks against recent positions too (9C2); else the current one decides.
  const within = ctx.creatures?.within;
  // Balance 1: reach and cooldown are the held item's.
  const held = heldItem(ctx.record);
  const melee = meleeOf(held);
  const limit = hitLimitOf(held);
  if (within && !within(id, eye, limit)) return reject('reach');
  const problem = within
    ? tooEarly(vitals.hitReadyMs, nowMs, ctx.creatures?.earlySlackMs)
      ? 'early'
      : null
    : checkHit(eye, box, limit, vitals.hitReadyMs, nowMs);
  if (problem) return reject(problem);
  const after: Vitals = { ...vitals, hitReadyMs: nowMs + melee.cooldownMs };
  const from = { fromX: ctx.pose.x, fromZ: ctx.pose.z };
  if (ctx.mode === 'creative') {
    return {
      ok: true,
      blocks: [],
      player: null,
      notices: [],
      vitals: after,
      creature: { id, damage: target.health, killed: true, health: 0, ...from },
    };
  }
  const damage = hitDamageOf(held, target.species, ctx.rules);
  const killed = damage >= target.health;
  const times = killed ? (target.drops ?? 1) : 0;
  const { slots, notices, lost, foodLeft } = takeDrops(
    ctx.record.slots,
    target,
    times,
    foodMaxOf(ctx),
  );
  // A hit ends a break in progress, like any other use of the hand.
  const player: PlayerRecord = { ...ctx.record, slots, breaking: null };
  return {
    ok: true,
    blocks: [],
    player,
    notices,
    vitals: after,
    creature: {
      id,
      damage,
      killed,
      health: killed ? 0 : Math.max(1, target.health - damage),
      ...from,
    },
    ...(lost ? { lost: true as const } : {}),
    ...(foodLeft ? { foodLeft: true as const } : {}),
  };
}

/** Whether a task can be chosen for the tracker: a task of the open chapter, not done. */
function trackable(id: number, progress: WorldProgress, tables?: ProgressTables): boolean {
  const task = tables ? tables.tasks.find((t) => t.id === id) : getTask(id);
  const chapter = openChapter(progress, tables);
  return (
    task !== undefined &&
    chapter !== null &&
    task.chapter === chapter.id &&
    !progress.done.includes(id)
  );
}
