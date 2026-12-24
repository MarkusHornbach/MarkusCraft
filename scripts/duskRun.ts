// Dev tool (Story 3 H11): what the first dusk at home costs, by who is there and how many Murklings are awake.
// Run: npx vite-node scripts/duskRun.ts [--runs 100] [--seed 1346] [--awake 1] [--notice 58]
import { DAY_SECONDS, HOME_FIRST_MURKLINGS, STORY3_DUSK } from '../src/game/config';
import { EVENINGS, duskReadout } from '../src/testing/duskRun';
import { LOWFIRE_GROUND } from '../src/testing/homeGround';

function arg(name: string, fallback: number): number {
  const i = process.argv.indexOf(name);
  return i >= 0 ? Number(process.argv[i + 1] ?? fallback) : fallback;
}

const runs = arg('--runs', 100);
const seed = arg('--seed', 1346);
const values = {
  noticeS: arg('--notice', Math.round((0.5 - STORY3_DUSK) * 2 * DAY_SECONDS)),
  awake: arg('--awake', HOME_FIRST_MURKLINGS),
};
const site = LOWFIRE_GROUND.site();

console.log(
  `First dusk at home: seed ${seed}, ${runs} runs a row, notice ${values.noticeS} s before, ${values.awake} awake`,
);
console.log('| Player | Bitten | Lost: median | nine in ten | max | Within 2 s: median | Deaths |');
console.log('| --- | ---: | ---: | ---: | ---: | ---: | ---: |');
for (const who of EVENINGS) {
  const r = duskReadout(site, who, seed, runs, values);
  console.log(
    `| ${who} | ${r.bitten} | ${r.medianLost} | ${r.p90Lost} | ${r.maxLost} | ${r.medianBurst} | ${Math.round(r.deaths * 100)} % |`,
  );
}
