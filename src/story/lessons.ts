// Story 3 H6: after a death one lesson: what a death remembers, and the lines walked down (pure).
import { SpeciesId } from '../creatures/species';
import type { Attacker, DamageCause } from '../health/health';
import { getItemDef } from '../items/items';
import type { PlayerRecord } from '../actions/playerRecord';
import type { HelpText } from '../text/text';
import { lessonFlag } from './flags';

/** How often one line is said in a world, at most. */
export const LESSON_SAYS = 2;

export type Killer = 'murkling' | 'snarlstump' | 'fall' | 'water';

/** What a weapon was at the death: none carried, carried in the bag, or in the hand. */
export type WeaponState = 'none' | 'carried' | 'held';

/** What a death's record keeps of the death. */
export interface DeathRecord {
  /** Null: nothing to teach (the void, a creature without a lesson). */
  readonly killer: Killer | null;
  readonly weapon: WeaponState;
  /** On closed ground, one of the camp had fallen already. */
  readonly closedFallen: boolean;
  readonly night: boolean;
  /** The dark area the killer belongs to. */
  readonly area: string | null;
}

/** Every line a story may teach: each is a tell code `lesson.<id>` (`src/story/tells.ts`). */
export type LessonId =
  | 'murkling'
  | 'undercroft-night'
  | 'no-weapon'
  | 'weapon-away'
  | 'rear-up'
  | 'eat'
  | 'ground'
  | 'fall'
  | 'water';

export interface LessonLine {
  readonly id: LessonId;
  readonly text: HelpText;
}

/** One row of a story's table: the death it fits, and its lines. The first fitting row counts. */
export interface LessonRow {
  readonly killer: Killer;
  readonly night?: true;
  readonly area?: string;
  readonly weapon?: WeaponState;
  readonly closedFallen?: true;
  readonly lines: readonly LessonLine[];
}

const KILLERS: Readonly<Record<number, Killer>> = {
  [SpeciesId.MURKLING]: 'murkling',
  [SpeciesId.SNARLSTUMP]: 'snarlstump',
};

function weaponOf(record: PlayerRecord): WeaponState {
  const isWeapon = (item: number | undefined): boolean =>
    item !== undefined && getItemDef(item)?.weapon != null;
  if (isWeapon(record.slots[record.selectedSlot]?.item)) return 'held';
  return record.slots.some((s) => isWeapon(s?.item)) ? 'carried' : 'none';
}

/** The death of `record`, which keeps its weapons through a death, as it is remembered. */
export function deathRecord(
  record: PlayerRecord,
  cause: DamageCause,
  by: Attacker | undefined,
  night: boolean,
): DeathRecord {
  const killer: Killer | null =
    cause === 'fall'
      ? 'fall'
      : cause === 'drown'
        ? 'water'
        : cause === 'creature' && by
          ? (KILLERS[by.species] ?? null)
          : null;
  return {
    killer,
    weapon: weaponOf(record),
    closedFallen: by?.closedFallen === true,
    night,
    area: by?.area ?? null,
  };
}

function fits(row: LessonRow, death: DeathRecord): boolean {
  return (
    row.killer === death.killer &&
    (!row.night || death.night) &&
    (row.area === undefined || row.area === death.area) &&
    (row.weapon === undefined || row.weapon === death.weapon) &&
    (!row.closedFallen || death.closedFallen)
  );
}

/** How often a line has been said in this world. */
function saidTimes(flags: ReadonlySet<string>, id: LessonId): number {
  let n = 0;
  while (n < LESSON_SAYS && flags.has(lessonFlag(id, n + 1))) n++;
  return n;
}

/**
 * The line a death teaches and the flag that counts it: the row's line said least often (the
 * first of those), so a row is walked down line by line. Null: no row fits, or every line of
 * it was said twice; then the game is silent.
 */
export function lessonDue(
  rows: readonly LessonRow[],
  death: DeathRecord,
  flags: ReadonlySet<string>,
): { readonly id: LessonId; readonly flag: string } | null {
  const row = rows.find((r) => fits(r, death));
  if (!row) return null;
  let best: LessonId | null = null;
  let least = LESSON_SAYS;
  for (const { id } of row.lines) {
    const n = saidTimes(flags, id);
    if (n < least) {
      best = id;
      least = n;
    }
  }
  return best ? { id: best, flag: lessonFlag(best, least + 1) } : null;
}
