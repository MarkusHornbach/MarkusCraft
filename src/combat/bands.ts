// The target bands of Balance 1 (plan 6.8, set A) as data: the rows, their duels and what they must show.
import { Item } from '../items/items';
import type { DuelReadout, DuelSpec } from './duel';

/** The seed of the band table: the same seed prints the same table. */
export const BAND_SEED = 1337;
/** Duels per row. */
export const BAND_DUELS = 100;

/** A band row: a duel spec and its limits (percent; absent: not checked). */
export interface BandRow {
  id: string;
  label: string;
  spec: DuelSpec;
  /** Median health lost (%), inclusive. */
  lost?: [number, number];
  /** Death rate (%), inclusive. */
  deaths?: [number, number];
  /** Median time to kill per foe (s), inclusive. */
  perFoeS?: [number, number];
}

const camp = (tier: 1 | 2, weapon: number, style: DuelSpec['style'], food = 0): DuelSpec => ({
  foe: 'snarl',
  tier,
  count: 'camp',
  weapon,
  style,
  food,
});
const crag = (tier: 1 | 2, style: DuelSpec['style'], food = 0): DuelSpec => ({
  foe: 'crag',
  tier,
  count: 1,
  weapon: Item.IRON_SWORD,
  style,
  food,
});

/** B1–B7 (plan 6.8). */
export const BAND_ROWS: readonly BandRow[] = [
  {
    id: 'B1',
    label: 'tier-1 camp of 2–3 (stone sword), attentive',
    spec: camp(1, Item.STONE_SWORD, 'attentive'),
    lost: [30, 50],
    // Owner, 2026-12-13: at most 2 % (one duel in 100 is a camp of 3 against the slowest
    // reaction; the plan's 0 % could not hold with a median of 30–50 %, Balance 1a report).
    deaths: [0, 2],
    perFoeS: [2, 4],
  },
  {
    id: 'B2',
    label: 'tier-1 camp of 2–3 (stone sword), careless',
    spec: camp(1, Item.STONE_SWORD, 'careless'),
    lost: [60, 100],
    deaths: [20, 60],
  },
  {
    id: 'B3',
    label: 'tier-1 camp of 2–3 (spear), attentive',
    spec: camp(1, Item.ANTLER_SPEAR, 'attentive'),
    lost: [40, 65],
    deaths: [0, 5],
  },
  {
    id: 'B4',
    label: 'tier-2 camp of 2–3 (iron sword), attentive',
    spec: camp(2, Item.IRON_SWORD, 'attentive'),
    lost: [35, 60],
    deaths: [0, 5],
  },
  {
    id: 'B5',
    label: 'Cragkeeper tier 1 (iron sword), attentive',
    spec: crag(1, 'attentive'),
    // Owner, 2026-12-15: a closed-room Cragkeeper fight felt like a boss fight; less damage,
    // so the bands move down (Fix Crag 1 report).
    lost: [35, 65],
    deaths: [0, 10],
    perFoeS: [12, 25],
  },
  {
    id: 'B6',
    label: 'Cragkeeper tier 1 (iron sword), careless',
    spec: crag(1, 'careless'),
    deaths: [50, 100],
  },
  {
    id: 'B7',
    label: 'Cragkeeper tier 2 (iron sword), attentive',
    spec: crag(2, 'attentive'),
    lost: [45, 75],
    deaths: [0, 15],
  },
];

/** F1: rows B1, B3, B4, B5, B7 with 2 cooked meat and eating: no death. */
export const FOOD_ROWS: readonly BandRow[] = BAND_ROWS.filter((r) =>
  ['B1', 'B3', 'B4', 'B5', 'B7'].includes(r.id),
).map((r) => ({
  id: `F1-${r.id}`,
  label: `${r.id} with 2 cooked meat`,
  spec: { ...r.spec, food: 2 },
  deaths: [0, 0],
}));

/** K1: B1 with the kiter: no death; its total time is checked against B1 (`kitingHolds`). */
export const KITE_ROW: BandRow = {
  id: 'K1',
  label: 'B1 with the kiter',
  spec: camp(1, Item.STONE_SWORD, 'kiter'),
  deaths: [0, 0],
};

/** O1: one tier-1 Snarlstump, attentive, per item; time to kill falls along the list. */
export const ORDER_ROWS: readonly BandRow[] = (
  [
    ['hand', null],
    ['tool', Item.STONE_PICKAXE],
    ['spear', Item.ANTLER_SPEAR],
    ['stone sword', Item.STONE_SWORD],
    ['iron sword', Item.IRON_SWORD],
  ] as const
).map(([name, weapon]) => ({
  id: `O1-${name}`,
  label: `one tier-1 Snarlstump (${name}), attentive`,
  spec: { foe: 'snarl', tier: 1, count: 1, weapon, style: 'attentive', food: 0 },
}));

/** Whether a value lies in an inclusive band (a missing band holds). */
export function inBand(value: number, band: [number, number] | undefined): boolean {
  return band === undefined || (value >= band[0] - 1e-9 && value <= band[1] + 1e-9);
}

/** The failures of a row's readout against its bands (empty: it holds). */
export function rowFailures(row: BandRow, r: DuelReadout): string[] {
  const out: string[] = [];
  if (!inBand(r.lostMedianPct, row.lost))
    out.push(`${row.id}: lost ${r.lostMedianPct.toFixed(0)} %`);
  if (!inBand(r.deathPct, row.deaths)) out.push(`${row.id}: deaths ${r.deathPct.toFixed(0)} %`);
  if (!inBand(r.perFoeMedianS, row.perFoeS)) {
    out.push(`${row.id}: per foe ${r.perFoeMedianS.toFixed(1)} s`);
  }
  // A timeout in a band row counts as a failure (plan 6.8).
  if (r.timeoutPct > 0) out.push(`${row.id}: ${r.timeoutPct.toFixed(0)} % timeouts`);
  return out;
}

/** K1: at least 1.5× B1's median total time. */
export function kitingHolds(kite: DuelReadout, b1: DuelReadout): boolean {
  return kite.totalMedianS >= 1.5 * b1.totalMedianS;
}

/** O1: the median time to kill strictly falls along the order rows. */
export function orderHolds(order: readonly DuelReadout[]): boolean {
  for (let i = 1; i < order.length; i++) {
    if (!(order[i].totalMedianS < order[i - 1].totalMedianS)) return false;
  }
  return true;
}
