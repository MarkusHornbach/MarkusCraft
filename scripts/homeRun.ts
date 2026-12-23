// Dev tool (Story 3 H4): what the midnight at home costs, by how the home was lit and who wakes in it.
// Run: npx vite-node scripts/homeRun.ts [--runs 100] [--seed 1346] [--grace 10000] [--awake 3] [--home ring]
import { MIDNIGHT } from '../src/story/midnight';
import { HOMES, WAKERS, buildHome, homeReadout } from '../src/testing/homeRun';

function arg(name: string, fallback: number): number {
  const i = process.argv.indexOf(name);
  return i >= 0 ? Number(process.argv[i + 1] ?? fallback) : fallback;
}

const runs = arg('--runs', 100);
const seed = arg('--seed', 1346);
const values = {
  on: true,
  graceMs: arg('--grace', MIDNIGHT.graceMs),
  awake: arg('--awake', MIDNIGHT.awake),
};
const only = process.argv.indexOf('--home');

console.log(
  `Midnight at home: seed ${seed}, ${runs} runs a row, grace ${values.graceMs} ms, ${values.awake} awake`,
);
console.log(
  '| Home | Torches | Player | Bitten | Lost: median | max | Deaths | To the next rest: median | max | Never |',
);
console.log('| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
for (const kind of HOMES) {
  if (only >= 0 && process.argv[only + 1] !== kind) continue;
  const home = buildHome(kind);
  if (!home) {
    console.log(`| ${kind} | – | nobody can sleep in it |`);
    continue;
  }
  for (const waker of WAKERS) {
    const r = homeReadout(home, waker, seed, runs, values);
    console.log(
      `| ${kind} | ${home.torches.length - (home.gone ? 1 : 0)} | ${waker} | ${r.bitten} | ${r.medianLost} | ${r.maxLost} | ` +
        `${Math.round(r.deaths * 100)} % | ${r.medianRestS.toFixed(0)} s | ${r.maxRestS.toFixed(0)} s | ${r.unslept} |`,
    );
  }
}
