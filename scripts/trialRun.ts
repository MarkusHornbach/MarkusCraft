// Dev tool (Trial 1g): five test players play Story 3's trial; prints their tables beside the duels and dark runs.
// Run: npx vite-node scripts/trialRun.ts [--runs 40] [--seed 1346] [--players careful,hasty] [--jobs 4]
// About a minute and a half for all 200 runs on four cores: the runs are split over `--jobs` processes.
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { TRIAL_PLAYERS, type TrialPlayerId, type TrialRun, runTrial } from '../src/bot/trialPlayer';
import { formatTrial } from '../src/bot/trialReport';
import { BAND_SEED } from '../src/combat/bands';
import { stretchReadout } from '../src/combat/darkRun';
import { runRow } from '../src/combat/duel';
import { TRIAL_ROWS, YARD_DUELS } from '../src/combat/yardRows';
import { REACH } from '../src/game/config';
import { Item } from '../src/items/items';
import { undercroftSite } from '../src/testing/worksSite';

function arg(name: string): string | null {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
}

const runs = Number(arg('--runs') ?? 40);
const seed = Number(arg('--seed') ?? 1346);
const named = arg('--players')?.split(',');
const players: readonly TrialPlayerId[] = TRIAL_PLAYERS.filter((p) => named?.includes(p) ?? true);
const jobs = Math.max(1, Number(arg('--jobs') ?? Math.min(4, availableParallelism())));
const part = arg('--part');

/** The runs of one process, one JSON line each. */
function playPart(k: number): void {
  let i = 0;
  for (let index = 0; index < runs; index++) {
    for (const player of players) {
      if (i++ % jobs === k) console.log(JSON.stringify(runTrial(player, seed, index)));
    }
  }
}

function spawnPart(k: number): Promise<TrialRun[]> {
  const args = [...process.argv.slice(1), '--jobs', String(jobs), '--part', String(k)];
  return new Promise((resolve, reject) => {
    const child = spawn('npx', ['vite-node', 'scripts/trialRun.ts', ...args.slice(1)], {
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    let text = '';
    child.stdout.on('data', (d: Buffer) => (text += d.toString()));
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) return reject(new Error(`part ${k} ended with ${code}`));
      const lines = text.split('\n').filter((l) => l.startsWith('{'));
      resolve(lines.map((l) => JSON.parse(l) as TrialRun));
    });
  });
}

function duels(): void {
  console.log(`\n### The yard's fights alone (${YARD_DUELS} duels a row, 22 health)\n`);
  console.log('| Row | Fight | Lost, median | Deaths | Seconds, median |');
  console.log('| --- | --- | --- | --- | --- |');
  for (const { id, label, spec } of TRIAL_ROWS) {
    const r = runRow(spec, BAND_SEED, YARD_DUELS);
    const lost = (r.lostMedianPct / 100) * (spec.health ?? 0);
    const time = Number.isNaN(r.totalMedianS) ? '–' : r.totalMedianS.toFixed(0);
    console.log(`| ${id} | ${label} | ${lost.toFixed(0)} | ${r.deathPct.toFixed(1)} % | ${time} |`);
  }
}

function darks(): void {
  console.log('\n### The Undercroft alone (40 runs a row, stone sword, at a sprint)\n');
  console.log('| Time | Cups lit | Run | Dark steps | Lost, median | Most |');
  console.log('| --- | --- | --- | --- | --- | --- |');
  for (const [name, time] of [
    ['day', 0.2],
    ['night', 0.7],
  ] as const) {
    for (const cups of [1, 2]) {
      const lit = (['works.under-cup-1', 'works.under-cup-2'] as const).slice(0, cups);
      const site = undercroftSite(lit, time);
      const row = (index: number, how: string, lightsFrom?: number): void => {
        const spec = { site, index, gait: 'sprint', weapon: Item.STONE_SWORD, lightsFrom } as const;
        const r = stretchReadout(spec, seed, 40);
        console.log(
          `| ${name} | ${how} | ${index + 1} | ${r.medianDark} | ${r.medianLost} | ${r.maxLost} |`,
        );
      };
      row(0, `${cups}`);
      if (cups === 1) row(1, '1, the second in passing', REACH - 1);
      row(1, `${cups}`);
    }
  }
}

if (part !== null) {
  playPart(Number(part));
} else {
  console.log(`Trial runs: seed ${seed}, ${runs} runs a player\n`);
  const parts = await Promise.all(Array.from({ length: jobs }, (_, k) => spawnPart(k)));
  console.log(formatTrial(parts.flat()));
  duels();
  darks();
}
