// World flags (Kit 1a): names, limits and the immutable sorted flag list of a world.
import { FLAG_NAME_MAX, FLAGS_MAX } from '../game/config';

/** A flag name: lower-case words of letters and digits joined by `.` or `-`. */
const FLAG_NAME = /^[a-z0-9]+([.-][a-z0-9]+)*$/;

/** Whether a value is a valid flag name (also used for area and trigger ids). */
export function isFlagName(value: unknown): value is string {
  return typeof value === 'string' && value.length <= FLAG_NAME_MAX && FLAG_NAME.test(value);
}

/** The implicit flag of a `once` trigger (plan 6.5). */
export function onceFlag(triggerId: string): string {
  return `once.${triggerId}`;
}

/** The flag a camp of a closed ground sets when all of it is dead at once (Trial 1b). */
export function campBeatenFlag(campId: string): string {
  return `camp.${campId}.beaten`;
}

/** Set at the first use of a fire with the fuel carried: its hint was said (Trial 1c). */
export const FIRE_HINT_FLAG = 'fire.hint-said';

/** Story 3 H6: the first piece of fuel was told of. */
export const FIRE_PIECE_FLAG = 'fire.piece-said';
/** Story 3 H6: a fire of this kind was used in the world: where one wakes was said. */
export function fireKindFlag(kind: 'bowl' | 'camp'): string {
  return `fire.wake-${kind}`;
}
/** Story 3 H6: the bowl near which one is told of it (`FireRules.near`) was used, or told. */
export const FIRE_NEAR_USED_FLAG = 'fire.near-used';
export const FIRE_NEAR_SAID_FLAG = 'fire.near-said';

/** Story 3 A3: somebody used this bowl of the fire road; written at every use, by the runner alone. */
export function roadFlag(stop: string): string {
  return `road.${stop}`;
}
/** Story 3 A3: the end of the fire road was told, at the first use of a bowl after it. */
export const ROAD_ENDED_FLAG = 'fire.road-said';

/** Set at the first sleep that gave a part only; its notice was said (Story 3 H3). */
export const SLEEP_PART_FLAG = 'sleep.part-said';

/** Story 3 H4: the sleep that ended at midnight was had, once in a world. */
export const MIDNIGHT_DONE_FLAG = 'midnight.done';
/** Story 3 H4: since then the bowl is out, until a log, a death or the morning lights it. */
export const MIDNIGHT_COLD_FLAG = 'midnight.cold';

/** Story 3 H6: a lesson's line was said for the `n`th time (1 or 2), in a world. */
export function lessonFlag(line: string, n: number): string {
  return `lesson.${line}.${n}`;
}

/** Story 3 H6: the first loss of food in a world was told, with where food is safe. */
export const FOOD_LOST_FLAG = 'food.lost-said';

/** The flag that a player was near a closed place (`Story.outlinesSeen`). */
export function seenFlag(area: string): string {
  return `seen.${area}`;
}

/**
 * A world's flags as stored (`WorldMeta.flags`): sorted, distinct, valid names, at most
 * `FLAGS_MAX`. Null if the list does not check out.
 */
export function decodeFlags(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > FLAGS_MAX) return null;
  for (let i = 0; i < value.length; i++) {
    const name: unknown = value[i];
    if (!isFlagName(name)) return null;
    if (i > 0 && !((value[i - 1] as string) < name)) return null;
  }
  return [...(value as string[])];
}

/** A flag set as a sorted list (the stored form). */
export function sortedFlags(flags: Iterable<string>): string[] {
  return [...new Set(flags)].sort();
}

/** Whether two flag sets hold the same names. */
export function sameFlags(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  if (a.size !== b.size) return false;
  for (const f of a) if (!b.has(f)) return false;
  return true;
}
