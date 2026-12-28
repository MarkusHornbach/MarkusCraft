// Lanes, lamp cups and niches drawn from a row of numbers (B2): how many dark runs, how many dark steps in each.

/** A column of the floor. */
export type Spot = readonly [x: number, z: number];

/** A row of lamp cups: so many runs from light to light, each with so many dark steps. */
export interface Row {
  readonly runs: number;
  readonly steps: number;
}

/**
 * Cups stand a step beside the middle of the way, on the floor's level: a torch lights five steps of
 * the way before and five behind it safely. So lights lie this many steps more apart than are dark.
 */
export const LIT_STEPS = 11;
/** A niche: its depth from the lane's wall on. Less than five gives a Murkling no place to wait. */
export const NICHE_DEEP = 5;
/** Tried from the middle of the run on, until the niche fits. */
const NICHE_OFFSETS = [0, 1, -1, 2, -2, 3, -3, 4, -4] as const;

/** Steps from a row's first light to its last. */
export const rowLength = (row: Row): number => row.runs * (row.steps + LIT_STEPS);

/** How wide a run's niche is along the lane. */
export const nicheWidth = (row: Row): number => (row.steps < 5 ? 2 : 3);

/** The step at which a run's niche begins, so that it lies in the middle of the run. */
export const nicheStart = (row: Row, run: number): number => {
  const spacing = row.steps + LIT_STEPS;
  return run * spacing + (spacing + 1 - nicheWidth(row)) / 2;
};

/** The columns of a way through corners, each once: a step a column. */
export function wayThrough(...corners: readonly Spot[]): Spot[] {
  const [first, ...others] = corners;
  if (!first) return [];
  const out: Spot[] = [first];
  let [x, z] = first;
  for (const [tx, tz] of others)
    while (x !== tx || z !== tz) {
      x += Math.sign(tx - x);
      z += Math.sign(tz - z);
      out.push([x, z]);
    }
  return out;
}

/** A light of a row: the step of the way it stands beside, and its column. */
export interface RowLight {
  readonly at: number;
  readonly spot: Spot;
}

/** The lights of a row along its way, all on its left (−1) or its right (1). */
export function rowLights(row: Row, way: readonly Spot[], side: 1 | -1): RowLight[] {
  return Array.from({ length: row.runs + 1 }, (_, k) => {
    const at = k * (row.steps + LIT_STEPS);
    const here = way[at];
    const before = way[Math.max(0, at - 1)];
    const after = at === 0 ? way[1] : here;
    if (!here || !before || !after) throw new Error(`the way ends before light ${k}`);
    const [dx, dz] = [after[0] - before[0], after[1] - before[1]];
    return { at, spot: [here[0] - dz * side, here[1] + dx * side] as const };
  });
}

/**
 * The columns of a side niche beside a run, room for Murklings to wait in: `wide` along the lane and
 * `NICHE_DEEP` deep, as near to step `middle` as it fits, on the side away from the lights (beside
 * a cup its mouth is lighter, and a short run costs nothing). `free`: a column of rock that may be
 * dug out or must stay as the niche's wall, so a niche never breaks into anything.
 */
export function nicheBeside(
  way: readonly Spot[],
  middle: number,
  wide: number,
  lights: readonly Spot[],
  free: (x: number, z: number) => boolean,
): Spot[] {
  const boxAt = (at: number, side: number): Spot[] | null => {
    const [a, b] = [way[at], way[at + wide - 1]];
    if (!a || !b || (a[0] !== b[0] && a[1] !== b[1])) return null;
    const alongX = a[0] !== b[0];
    const across = (k: number): Spot[] =>
      Array.from({ length: wide + 2 }, (_, i): Spot => {
        const along = Math.min(alongX ? a[0] : a[1], alongX ? b[0] : b[1]) - 1 + i;
        return alongX ? [along, a[1] + side * k] : [a[0] + side * k, along];
      });
    // The lane is three wide: its wall is two steps from the middle. Rock stays round the niche.
    const deep = Array.from({ length: NICHE_DEEP }, (_, i) => 2 + i);
    const clear = [...deep, 2 + NICHE_DEEP].flatMap(across).every(([x, z]) => free(x, z));
    return clear ? deep.flatMap((k) => across(k).slice(1, -1)) : null;
  };
  const away = (box: readonly Spot[]): number =>
    Math.min(...box.flatMap(([x, z]) => lights.map(([lx, lz]) => Math.hypot(x - lx, z - lz))));
  for (const off of NICHE_OFFSETS) {
    const boxes = [1, -1].flatMap((side) => {
      const box = boxAt(Math.floor(middle) + off, side);
      return box ? [box] : [];
    });
    const [best] = boxes.sort((a, b) => away(b) - away(a));
    if (best) return best;
  }
  throw new Error('no room for a niche');
}

/** The rectangle round some columns. */
export function around(spots: readonly Spot[]): { readonly from: Spot; readonly to: Spot } {
  const [xs, zs] = [spots.map(([x]) => x), spots.map(([, z]) => z)];
  return { from: [Math.min(...xs), Math.min(...zs)], to: [Math.max(...xs), Math.max(...zs)] };
}
