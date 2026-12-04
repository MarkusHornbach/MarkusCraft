// Food (Phase 9 part C): which items can be eaten and how much health one piece gives back.
import { ITEMS, getItemDef } from '../items/items';

/** The items that are food, in id order (raw and cooked meat). */
export const FOODS: readonly number[] = ITEMS.filter((item) => item.food !== null).map(
  (item) => item.id,
);

/** Health points one piece gives back; 0 for anything that is no food (and an empty hand). */
export function healOf(item: number | null): number {
  return item === null ? 0 : (getItemDef(item)?.food?.heal ?? 0);
}

export function isFood(item: number | null): boolean {
  return healOf(item) > 0;
}
