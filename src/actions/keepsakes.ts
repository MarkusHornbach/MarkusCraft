// Keepsakes (Story 3 H1): a story's own things never leave a room in a guest's bag; they go back into their chest.
import { CHEST_SLOTS } from '../game/config';
import { addItems, countItems, setSlot, takeItems } from '../items/inventory';
import { storyChestCell } from '../story/chests';
import type { Story } from '../story/story';
import { layoutOf } from '../story/baseLayout';
import type { BlockState, StateChange } from '../world/blockState';
import type { PlayerRecord } from './playerRecord';

/** One keepsake of a story with the cell of the chest it belongs in. */
export interface KeepsakePlace {
  readonly item: number;
  readonly cell: readonly [x: number, y: number, z: number];
}

/** A story's keepsakes with their chests' cells (`checkStory` refuses an unknown chest). */
export function keepsakePlaces(story: Story): KeepsakePlace[] {
  const layout = layoutOf(story);
  const places: KeepsakePlace[] = [];
  for (const { item, chest } of story.keepsakes ?? []) {
    const entry = story.chests?.find((c) => c.id === chest);
    const cell = entry && storyChestCell(entry, layout);
    if (cell) places.push({ item, cell });
  }
  return places;
}

/** What a sweep changed: the guest's and the host's record, and the chests. */
export interface KeepsakeSweep {
  readonly record: PlayerRecord;
  readonly host: PlayerRecord;
  readonly states: readonly StateChange[];
}

/** The chest after one `item` went in, and the ordinary stack that gave way for it. */
function putInto(
  slots: BlockState['slots'],
  item: number,
  isKeepsake: (item: number) => boolean,
): { slots: BlockState['slots']; out: { item: number; count: number } | null } | null {
  const added = addItems(slots, item, 1);
  if (added.left === 0) return { slots: added.slots, out: null };
  for (let i = CHEST_SLOTS - 1; i >= 0; i--) {
    const stack = slots[i];
    if (stack && !isKeepsake(stack.item)) {
      return { slots: setSlot(slots, i, { item, count: 1 }), out: stack };
    }
  }
  return null;
}

/**
 * Takes a story's keepsakes out of the record of a guest who is not in the room any more and
 * puts them into their chests; null if it carries none. Each entry of the list stands for one
 * thing: a chest never gets more of an item than the list gives it, so a save torn between
 * chest and record cannot double one. In a full chest the last ordinary stack gives way, into
 * the host's bag as far as it fits. A chest that is gone: the host's bag takes the thing
 * itself, and only if that is full too the guest keeps it.
 */
export function sweepKeepsakes(
  places: readonly KeepsakePlace[],
  record: PlayerRecord,
  host: PlayerRecord,
  stateAt: (x: number, y: number, z: number) => BlockState | null,
): KeepsakeSweep | null {
  const isKeepsake = (item: number): boolean => places.some((p) => p.item === item);
  const chests = new Map<string, StateChange & { state: BlockState }>();
  let bag = record.slots;
  let hostBag = host.slots;
  for (const item of new Set(places.map((p) => p.item))) {
    let left = countItems(bag, item);
    if (left === 0) continue;
    bag = takeItems(bag, item, left) ?? bag;
    for (const place of places) {
      if (left === 0) break;
      if (place.item !== item) continue;
      const [x, y, z] = place.cell;
      const key = place.cell.join(',');
      const state = chests.get(key)?.state ?? stateAt(x, y, z);
      if (!state) {
        const kept = addItems(hostBag, item, 1);
        hostBag = kept.slots;
        if (kept.left > 0) bag = addItems(bag, item, 1).slots;
        left--;
        continue;
      }
      const wanted = places.filter((p) => p.item === item && p.cell.join(',') === key).length;
      if (countItems(state.slots, item) >= wanted) continue;
      const put = putInto(state.slots, item, isKeepsake);
      if (!put) continue;
      chests.set(key, { x, y, z, state: { kind: 'chest', slots: put.slots } });
      if (put.out) hostBag = addItems(hostBag, put.out.item, put.out.count).slots;
      left--;
    }
  }
  if (bag === record.slots) return null;
  return {
    record: { ...record, slots: bag },
    host: hostBag === host.slots ? host : { ...host, slots: hostBag },
    states: [...chests.values()],
  };
}
