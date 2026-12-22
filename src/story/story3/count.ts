// The morning count (Trial 1a): the one source of the pattern of lamps, plates and stones.

/**
 * The morning count, as the player walking in from the gate sees it: rows far to near, `X` a
 * keeper who stood (a glowing lamp, a plate to press). It has no symmetry, so only the iron
 * posts' corner tells how it lies over the plates.
 */
export const MORNING_COUNT: readonly string[] = ['X.X', '.XX', '..X'];

/** The nine places of the square, 1 to 9: far row first, each row left to right. */
export const COUNT_PLACES: readonly { place: number; row: number; col: number; stood: boolean }[] =
  MORNING_COUNT.flatMap((line, row) =>
    [...line].map((c, col) => ({ place: row * 3 + col + 1, row, col, stood: c === 'X' })),
  );
