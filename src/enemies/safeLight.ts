// Safe light (Trial 1d): the one rule that says where a Murkling may be and where nothing bites.
import { SAFE_LIGHT, SAFE_LIGHT_DAY_END } from '../game/config';
import { blockOf, skyOf } from '../world/light/lightRules';

/** Whether sky light counts at this time of day (0 sunrise, 0.5 sunset). */
export function isDay(timeOfDay: number): boolean {
  return timeOfDay < SAFE_LIGHT_DAY_END;
}

/**
 * Whether a cell of packed light `light` (`packLight`) is safe: block light, or by day sky
 * light, of `SAFE_LIGHT` or more. A torch in the hand is not in the world's light: it never counts.
 */
export function safeLight(light: number, day: boolean): boolean {
  return blockOf(light) >= SAFE_LIGHT || (day && skyOf(light) >= SAFE_LIGHT);
}
