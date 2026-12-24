// Edge-fired story triggers (Kit 1a): a condition turning true sets and clears flags. Pure.
import { STORY_TRIGGER_PASSES } from '../game/config';
import { type Condition, type ConditionContext, evalCondition } from './conditions';
import { onceFlag } from './flags';
import type { HelpText } from '../text/text';

/**
 * A trigger (plan 6.5): fires when `when` turns from false to true. Story 3 H5: one that waits for
 * a pull (`pulled`) may change no flag and only `say`, each time; `checkStory` allows no other.
 */
export interface Trigger {
  readonly id: string;
  readonly when: Condition;
  readonly set?: readonly string[];
  readonly clear?: readonly string[];
  /** Fires at most once per world: the implicit flag `once.<id>` remembers it. */
  readonly once?: true;
  /**
   * Story 1a: a notice the shell shows when the trigger fires and changes a flag (one line,
   * at most `STORY_SAY_MAX`). A reload changes no flag, so it never repeats a notice.
   */
  readonly say?: HelpText;
}

/**
 * The story state of a world: its flags and each trigger's value at its last evaluation
 * (`last[i]` for trigger `i`; in memory only, all false after a load). Immutable.
 */
export interface StoryState {
  readonly flags: ReadonlySet<string>;
  readonly last: readonly boolean[];
}

/** One flag that a step set (`set: true`) or cleared, against the flags before it. */
export interface FlagChange {
  readonly flag: string;
  readonly set: boolean;
}

export interface StoryStep {
  readonly state: StoryState;
  /** The flags that differ from before the step, sorted by name. */
  readonly changes: readonly FlagChange[];
  /** The ids of the triggers that fired, in firing order. */
  readonly fired: readonly string[];
  /** True if the chain still changed flags after `STORY_TRIGGER_PASSES` passes. */
  readonly overflow: boolean;
  /** Story 1a: the `say` texts of the triggers that fired and changed a flag, in order. */
  readonly said: readonly HelpText[];
  /** Story rooms a: the ids of the triggers of `said`, in the same order (the `flags` message). */
  readonly saidIds: readonly string[];
}

const NO_CHANGES: readonly FlagChange[] = Object.freeze([]);
const NO_FIRED: readonly string[] = Object.freeze([]);
const NO_SAID: readonly HelpText[] = Object.freeze([]);

/** The state after a world load: the saved flags, every trigger's previous value false. */
export function loadedState(flags: Iterable<string>, triggers: readonly Trigger[]): StoryState {
  return { flags: new Set(flags), last: new Array<boolean>(triggers.length).fill(false) };
}

/**
 * A trigger's condition with its `once` rule: the implicit flag must be unset. Story rooms
 * a: with several contexts (the players of a room) it holds when it holds in one of them.
 */
function holds(trigger: Trigger, ctxs: readonly ConditionContext[]): boolean {
  if (ctxs.length === 0) return false;
  if (trigger.once && ctxs[0].flags.has(onceFlag(trigger.id))) return false;
  for (const ctx of ctxs) if (evalCondition(trigger.when, ctx)) return true;
  return false;
}

/** The contexts with the step's flags (the same array when they already carry them). */
function withFlags(
  ctxs: readonly ConditionContext[],
  flags: ReadonlySet<string>,
): readonly ConditionContext[] {
  return ctxs.every((c) => c.flags === flags) ? ctxs : ctxs.map((c) => ({ ...c, flags }));
}

/** The flags after firing a trigger: `clear`, then `set` (and its `once` flag). */
function fire(trigger: Trigger, flags: Set<string>): void {
  for (const f of trigger.clear ?? []) flags.delete(f);
  for (const f of trigger.set ?? []) flags.add(f);
  if (trigger.once) flags.add(onceFlag(trigger.id));
}

/** Story 3 H5: a trigger that changes no flag and only speaks (an asking lever's wrong answer). */
export function onlySpeaks(trigger: Trigger): boolean {
  return trigger.say !== undefined && !trigger.set && !trigger.clear && !trigger.once;
}

/** Whether firing a trigger would change the flags. */
function changes(trigger: Trigger, flags: ReadonlySet<string>): boolean {
  if (trigger.once && !flags.has(onceFlag(trigger.id))) return true;
  if ((trigger.clear ?? []).some((f) => flags.has(f))) return true;
  return (trigger.set ?? []).some((f) => !flags.has(f));
}

/** The changes from `before` to `after`, sorted by flag name. */
export function flagChanges(
  before: ReadonlySet<string>,
  after: ReadonlySet<string>,
): readonly FlagChange[] {
  const out: FlagChange[] = [];
  for (const f of after) if (!before.has(f)) out.push({ flag: f, set: true });
  for (const f of before) if (!after.has(f)) out.push({ flag: f, set: false });
  if (out.length === 0) return NO_CHANGES;
  return out.sort((a, b) => (a.flag < b.flag ? -1 : a.flag > b.flag ? 1 : 0));
}

/**
 * One story step (plan 6.5): evaluates the triggers in table order and fires each whose
 * condition is true now and was false at its previous evaluation; a trigger sees the flags
 * of the triggers fired before it. A changed flag set evaluates again, at most
 * `STORY_TRIGGER_PASSES` passes. `ctx.flags` is ignored: the state's flags count. Never
 * mutates its inputs; returns `state` itself when nothing changed. Story rooms a: `ctx` may
 * be a list (one context per player of a room); a condition holds when it holds in one.
 */
export function stepStory(
  triggers: readonly Trigger[],
  state: StoryState,
  ctx: ConditionContext | readonly ConditionContext[],
): StoryStep {
  const base: readonly ConditionContext[] = Array.isArray(ctx) ? ctx : [ctx as ConditionContext];
  let flags: Set<string> | null = null;
  let last: boolean[] | null = null;
  let fired: string[] | null = null;
  let said: HelpText[] | null = null;
  let saidIds: string[] | null = null;
  let current = withFlags(base, state.flags);
  let overflow = false;
  for (let pass = 0; ; pass++) {
    let changed = false;
    for (let i = 0; i < triggers.length; i++) {
      const trigger = triggers[i];
      const now = holds(trigger, current);
      const before = (last ?? state.last)[i] ?? false;
      if (now !== before) {
        if (!last) last = state.last.slice(0, triggers.length);
        while (last.length < triggers.length) last.push(false);
        last[i] = now;
      }
      if (!now || before) continue;
      (fired ??= []).push(trigger.id);
      if (trigger.say !== undefined && onlySpeaks(trigger)) {
        (said ??= []).push(trigger.say);
        (saidIds ??= []).push(trigger.id);
      }
      if (changes(trigger, flags ?? state.flags)) {
        if (!flags) flags = new Set(state.flags);
        fire(trigger, flags);
        changed = true;
        if (trigger.say !== undefined) {
          (said ??= []).push(trigger.say);
          (saidIds ??= []).push(trigger.id);
        }
        current = withFlags(base, flags);
        // A fired trigger's own value is taken after its effect (a `once` turns false).
        if (last) last[i] = holds(trigger, current);
      }
    }
    if (!changed) break;
    if (pass + 1 >= STORY_TRIGGER_PASSES) {
      overflow = true;
      break;
    }
  }
  if (!flags && !last) {
    return {
      state,
      changes: NO_CHANGES,
      fired: NO_FIRED,
      overflow: false,
      said: NO_SAID,
      saidIds: NO_FIRED,
    };
  }
  const nextFlags: ReadonlySet<string> = flags ?? state.flags;
  return {
    state: { flags: nextFlags, last: last ?? state.last },
    changes: flags ? flagChanges(state.flags, flags) : NO_CHANGES,
    fired: fired ?? NO_FIRED,
    overflow,
    said: said ?? NO_SAID,
    saidIds: saidIds ?? NO_FIRED,
  };
}

/**
 * Sets and clears flags directly (a sign read in 1c, the lab's flag door): `clear`, then
 * `set`. The triggers' previous values stay; the next `stepStory` sees the new flags.
 */
export function applyFlags(
  state: StoryState,
  set: readonly string[],
  clear: readonly string[] = [],
): StoryStep {
  const flags = new Set(state.flags);
  for (const f of clear) flags.delete(f);
  for (const f of set) flags.add(f);
  const changes = flagChanges(state.flags, flags);
  if (changes.length === 0) {
    return { state, changes, fired: NO_FIRED, overflow: false, said: NO_SAID, saidIds: NO_FIRED };
  }
  return {
    state: { flags, last: state.last },
    changes,
    fired: NO_FIRED,
    overflow: false,
    said: NO_SAID,
    saidIds: NO_FIRED,
  };
}
