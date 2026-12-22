// How much food a player may carry (Trial 1c, `StoryRules.foodMax`): all kinds together. Pure.
import type { Slots } from '../items/inventory';
import { isFood } from './food';

/** Pieces of food in the slots, of any kind. */
export function foodCount(slots: Slots): number {
  let total = 0;
  for (const stack of slots) if (stack && isFood(stack.item)) total += stack.count;
  return total;
}

/**
 * How many of `count` pieces of `item` the player may take: all of anything that is no food or
 * without a limit (`max` undefined), else what is missing to `max`.
 */
export function allowedCount(
  slots: Slots,
  item: number,
  count: number,
  max: number | undefined,
): number {
  if (max === undefined || !isFood(item)) return count;
  return Math.min(count, Math.max(0, max - foodCount(slots)));
}

/** Whether slots may change to `after`: within the limit, or at least no more food than before. */
export function foodAllowed(before: Slots, after: Slots, max: number | undefined): boolean {
  if (max === undefined) return true;
  const count = foodCount(after);
  return count <= max || count <= foodCount(before);
}

/** The slots without any food (a death takes it); the same slots if there is none. */
export function withoutFood(slots: Slots): Slots {
  if (foodCount(slots) === 0) return slots;
  return slots.map((stack) => (stack && isFood(stack.item) ? null : stack));
}
