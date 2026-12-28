// Dev tool: the band table of Balance 1 (plan 6.8): every row's duel readout beside its band.
// Run: npx vite-node scripts/duelRun.ts [--rows B1,B5,K1,O1] [--duels 100] [--seed 1337]
//      npx vite-node scripts/duelRun.ts --yard [--duels 200] (Trial 1b: the real Count Yard)
//      npx vite-node scripts/duelRun.ts --oak (Story 3 H8: the Old Oak); --thorn (H9: the Thorn Heart); --court (B4: the Gate Court)
// `--rows` takes row ids or their prefixes (O1 names the five order rows, F1 the food rows).
import {
  BAND_DUELS,
  BAND_ROWS,
  BAND_SEED,
  type BandRow,
  FOOD_ROWS,
  KITE_ROW,
  ORDER_ROWS,
  kitingHolds,
  orderHolds,
  rowFailures,
} from '../src/combat/bands';
import {
  COURT_DUELS,
  COURT_ROWS,
  OAK_ROWS,
  THORN_ROWS,
  YARD_DUELS,
  YARD_ROWS,
} from '../src/combat/yardRows';
import { type DuelReadout, runRow } from '../src/combat/duel';

function arg(name: string): string | null {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
}

const oak = process.argv.includes('--oak');
const thorn = process.argv.includes('--thorn');
const court = process.argv.includes('--court');
const yard = oak || thorn || process.argv.includes('--yard');
const duels = Number(arg('--duels') ?? (court ? COURT_DUELS : yard ? YARD_DUELS : BAND_DUELS));
const seed = Number(arg('--seed') ?? BAND_SEED);
const wanted = arg('--rows')?.split(',') ?? null;
const all: BandRow[] = oak
  ? [...OAK_ROWS]
  : thorn
    ? [...THORN_ROWS]
    : court
      ? [...COURT_ROWS]
      : yard
        ? [...YARD_ROWS]
        : [...BAND_ROWS, ...FOOD_ROWS, KITE_ROW, ...ORDER_ROWS];
const rows = wanted ? all.filter((r) => wanted.some((w) => r.id.startsWith(w))) : all;

const band = (b: [number, number] | undefined, unit: string): string =>
  b ? `${b[0]}–${b[1]}${unit}` : '–';
const f1 = (n: number): string => (Number.isNaN(n) ? '–' : n.toFixed(1));

console.log(`Duel table: seed ${seed}, ${duels} duels per row`);
console.log('');
console.log(
  '| Row | Fight | Lost (median) | Band | Deaths | Band | Per foe s (median / p90) | Total s (median / p90) | Hits | Slams taken / dodged | Lunges taken / dodged | Eats | Fails |',
);
console.log(
  '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |',
);
const results = new Map<string, DuelReadout>();
for (const row of rows) {
  const r = runRow(row.spec, seed, duels);
  results.set(row.id, r);
  const fails = rowFailures(row, r);
  console.log(
    `| ${row.id} | ${row.label} | ${r.lostMedianPct.toFixed(0)} % | ${band(row.lost, ' %')} | ` +
      `${r.deathPct.toFixed(0)} % | ${band(row.deaths, ' %')} | ` +
      `${f1(r.perFoeMedianS)} / ${f1(r.perFoeP90S)}${row.perFoeS ? ` (${band(row.perFoeS, '')})` : ''} | ` +
      `${f1(r.totalMedianS)} / ${f1(r.totalP90S)} | ${r.hits.toFixed(1)} | ` +
      `${r.slamsTaken.toFixed(1)} / ${r.slamsDodged.toFixed(1)} | ` +
      `${r.lungesTaken.toFixed(1)} / ${r.lungesDodged.toFixed(1)} | ${r.eats.toFixed(1)} | ` +
      `${fails.length === 0 ? 'holds' : fails.join('; ')} |`,
  );
}
const kite = results.get('K1');
const b1 = results.get('B1');
if (kite && b1) {
  console.log('');
  console.log(
    `K1: total ${f1(kite.totalMedianS)} s against B1's ${f1(b1.totalMedianS)} s ` +
      `(at least 1.5×: ${kitingHolds(kite, b1) ? 'holds' : 'fails'})`,
  );
}
const order = ORDER_ROWS.map((r) => results.get(r.id));
if (order.every((r) => r !== undefined)) {
  console.log(
    `O1: ${order.map((r) => f1(r.totalMedianS)).join(' > ')} s ` +
      `(${orderHolds(order) ? 'holds' : 'fails'})`,
  );
}
