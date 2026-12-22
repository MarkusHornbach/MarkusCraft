// Dev tool (Trial 1d): bites and health lost on a dark run, by its length, the gait and the weapon.
// Run: npx vite-node scripts/darkRun.ts [--runs 200] [--seed 1346]
import { type DarkSpec, darkReadout } from '../src/combat/darkRun';
import { MURKLING_BITE } from '../src/game/config';
import { Item } from '../src/items/items';

function arg(name: string, fallback: number): number {
  const i = process.argv.indexOf(name);
  return i >= 0 ? Number(process.argv[i + 1] ?? fallback) : fallback;
}

const runs = arg('--runs', 200);
const seed = arg('--seed', 1346);
const weapons: [string, number | null][] = [
  ['none', null],
  ['stone sword', Item.STONE_SWORD],
  ['iron sword', Item.IRON_SWORD],
];

console.log(`Dark runs: seed ${seed}, ${runs} runs per row`);
console.log('');
console.log(
  '| Dark steps | Gait | Weapon | Bites (median) | Lost: median | min | p90 | max | Kills |',
);
console.log('| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |');
for (const steps of [4, 7, 9] as const) {
  for (const gait of ['sprint', 'walk'] as const) {
    for (const [name, weapon] of weapons) {
      const spec: DarkSpec = { steps, gait, weapon };
      const r = darkReadout(spec, seed, runs);
      console.log(
        `| ${steps} | ${gait} | ${name} | ${r.medianLost / MURKLING_BITE} | ${r.medianLost} | ` +
          `${r.minLost} | ${r.p90Lost} | ${r.maxLost} | ${r.kills.toFixed(1)} |`,
      );
    }
  }
}
