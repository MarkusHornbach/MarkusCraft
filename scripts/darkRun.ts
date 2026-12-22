// Dev tool (Trial 1d): bites and health lost on a dark run, by its length, the gait and the weapon.
// Run: npx vite-node scripts/darkRun.ts [--runs 200] [--seed 1346] [--undercroft]
import { type DarkSpec, darkReadout, stretchReadout } from '../src/combat/darkRun';
import { MURKLING_BITE } from '../src/game/config';
import { Item } from '../src/items/items';
import { undercroftSite } from '../src/testing/worksSite';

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

/** Trial 1e: the real Undercroft, cup to sun to cup, by day and by night, both cups lit. */
function undercroft(): void {
  console.log('| Undercroft | Stretch | Weapon | Dark cells | Lost: median | min | max |');
  console.log('| --- | ---: | --- | ---: | ---: | ---: | ---: |');
  for (const [name, time] of [
    ['day', 0.2],
    ['night', 0.7],
  ] as const) {
    const site = undercroftSite(['works.under-cup-1', 'works.under-cup-2'], time);
    for (const index of [0, 1]) {
      for (const [weaponName, weapon] of weapons) {
        const r = stretchReadout({ site, index, gait: 'sprint', weapon }, seed, runs);
        console.log(
          `| ${name} | ${index + 1} | ${weaponName} | ${r.medianDark} | ${r.medianLost} | ${r.minLost} | ${r.maxLost} |`,
        );
      }
    }
  }
}

function hall(): void {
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
}

if (process.argv.includes('--undercroft')) undercroft();
else hall();
