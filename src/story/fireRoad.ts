// The fire road (Story 3 A3): fixed fire bowls a player travels between: which are known, and whether it is open. Pure.
import type { Stand } from '../health/respawn';
import type { HelpText } from '../text/text';
import { Block } from '../world/blocks';
import type { Condition } from './conditions';
import { roadFlag } from './flags';
import type { StoryLayout } from './layout';
import type { Cell3 } from './templates/template';

/** A bowl of the road. */
export interface FireStop {
  /** Its flag is `road.<id>`: somebody used the bowl. */
  readonly id: string;
  /** The marker of the bowl's fire cell. */
  readonly at: string;
  /** What the list calls it. */
  readonly name: HelpText;
  /** Known without a use while this holds: bowls used in worlds older than the road. */
  readonly known?: Condition;
}

/**
 * The bowls lead to each other while `when` holds, for good or until `ended.when` does: then each
 * is an ordinary fire again, and the first use of one says so, once in a world.
 */
export interface StoryFireRoad {
  readonly when: Condition;
  readonly ended?: { readonly when: Condition; readonly say: HelpText };
  readonly stops: readonly FireStop[];
}

/** What the road is read with: the conditions, the world's flags, and a cell also in an unloaded chunk. */
export interface RoadReader {
  holds(rule: Condition): boolean;
  hasFlag(flag: string): boolean;
  block(x: number, y: number, z: number): number | null;
}

export type RoadState = 'closed' | 'open' | 'ended';

export function roadState(road: StoryFireRoad, read: RoadReader): RoadState {
  if (!read.holds(road.when)) return 'closed';
  return road.ended && read.holds(road.ended.when) ? 'ended' : 'open';
}

/** The fire cell of a stop; null for an unknown marker. */
export function stopCell(stop: FireStop, layout: StoryLayout): Cell3 | null {
  return layout.markers.get(stop.at)?.from ?? null;
}

/** The stop whose bowl is in this cell; a player's own campfire is none. */
export function stopAt(
  road: StoryFireRoad,
  layout: StoryLayout,
  x: number,
  y: number,
  z: number,
): FireStop | null {
  return (
    road.stops.find((stop) => {
      const at = stopCell(stop, layout);
      return at !== null && at[0] === x && at[1] === y && at[2] === z;
    }) ?? null
  );
}

/** Whether somebody used the bowl, or the story knows that somebody did. */
export function isKnown(stop: FireStop, read: RoadReader): boolean {
  return read.hasFlag(roadFlag(stop.id)) || (stop.known !== undefined && read.holds(stop.known));
}

/** The known stops whose bowl burns, in the story's order. */
export function burningStops(
  road: StoryFireRoad,
  layout: StoryLayout,
  read: RoadReader,
): readonly FireStop[] {
  return road.stops.filter((stop) => {
    const at = stopCell(stop, layout);
    return at !== null && isKnown(stop, read) && read.block(...at) === Block.CAMPFIRE;
  });
}

/** Where a journey ends: the bowl and the place beside it; null: there is no room. */
export interface Journey {
  readonly bowl: Cell3;
  readonly stand: Stand | null;
}

/** What a player at a bowl may choose from; `here` is one of `stops`, in the story's order. */
export interface RoadList {
  readonly here: FireStop;
  readonly stops: readonly FireStop[];
}

/**
 * Story 3 A4: the list a use of the bowl in this cell opens; null where the use does what it does at
 * every fire: no bowl of the road, the road is not open, or no other stop is known.
 */
export function roadList(
  road: StoryFireRoad,
  layout: StoryLayout,
  read: RoadReader,
  x: number,
  y: number,
  z: number,
): RoadList | null {
  const here = stopAt(road, layout, x, y, z);
  if (!here || roadState(road, read) !== 'open') return null;
  const burning = burningStops(road, layout, read);
  // The bowl in front of the player is known by this very use.
  const stops = road.stops.filter((stop) => stop === here || burning.includes(stop));
  return stops.length > 1 ? { here, stops } : null;
}
