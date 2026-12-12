// Reveal rules of the map's layers (Map 1a): since Kit 1a an alias of the shared condition
// language (`src/story/conditions.ts`); the exports stay so the map code reads as before.
import {
  type Condition,
  type ConditionContext,
  eachCondition,
  evalCondition,
} from '../../story/conditions';

/** A layer's reveal rule (plan 6.3): a `Condition`. Plain data, no closures. */
export type MapRule = Condition;

/** An element filter (not a layer rule): an element's ring at most `elementRing`. */
export interface ElementFilter {
  readonly elementRing: number;
}

/** Everything a rule may look at: the condition context (Kit 1a adds flags, time, areas). */
export type MapContext = ConditionContext;

/**
 * Whether a rule holds. With `complete` (Creative, from `layerStates`) the book rules
 * (feature, task, chapter, level) hold: a world without a book counts as having it all.
 */
export function evalRule(rule: MapRule, ctx: MapContext, complete = false): boolean {
  return evalCondition(rule, ctx, complete);
}

/** Whether an element (a camp, a target) in ring `ring` passes a filter. */
export function passesFilter(filter: ElementFilter | undefined, ring: number): boolean {
  return filter === undefined || ring <= filter.elementRing;
}

/** Every rule nested in a rule, itself first (for the static check). */
export function eachRule(rule: MapRule, visit: (r: MapRule) => void): void {
  eachCondition(rule, visit);
}
