// Dev tool (Story 3 A6): what each pair of rows of a plain hall costs which player; prints the tables.
// Run: npx vite-node scripts/hallRun.ts [--runs 40] [--seed 1346] [--jobs 4] [--only hall,gallery,crossing,pair] [--real gallery,hall] [--json file]
// or, from what the test players bring to its door (B4b): npx vite-node scripts/hallRun.ts -- --starts file
// `--real`: the place as it is built in `story-3-full`, instead of all the plain ones (B2 on).
import { type ChildProcess, spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import type { TorStarts } from '../src/bot/torReport';
import {
  type Line,
  REAL_UNITS,
  UNITS,
  type Unit,
  doorUnits,
  formatLines,
  playUnit,
} from '../src/testing/hallTables';

function arg(name: string): string | null {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
}

const runs = Number(arg('--runs') ?? 40);
const seed = Number(arg('--seed') ?? 1346);
const jobs = Math.max(1, Number(arg('--jobs') ?? Math.min(4, availableParallelism())));
const only = arg('--only')?.split(',');
const part = arg('--part');
const real = arg('--real')?.split(',');
const starts = arg('--starts');
const units: readonly Unit[] = starts
  ? doorUnits(JSON.parse(readFileSync(starts, 'utf8')) as TorStarts[])
  : real
    ? real.flatMap((place) => REAL_UNITS[place] ?? [])
    : UNITS.filter((u) => only?.includes(u.kind) ?? true);
if (units.length === 0) throw new Error('nothing to play');

const children: ChildProcess[] = [];

function spawnPart(k: number): Promise<Line[]> {
  const args = [...process.argv.slice(2), '--jobs', String(jobs), '--part', String(k)];
  return new Promise((resolve, reject) => {
    const child = spawn(
      'node',
      ['node_modules/.bin/vite-node', 'scripts/hallRun.ts', '--', ...args],
      {
        stdio: ['ignore', 'pipe', 'inherit'],
      },
    );
    children.push(child);
    let text = '';
    child.stdout.on('data', (d: Buffer) => (text += d.toString()));
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) {
        // The others would go on for minutes.
        for (const c of children) c.kill();
        return reject(new Error(`part ${k} ended with ${code}`));
      }
      // One JSON list a unit.
      const done = text.split('\n').filter((l) => l.startsWith('['));
      resolve(done.flatMap((l) => JSON.parse(l) as Line[]));
    });
  });
}

if (part !== null) {
  for (const [i, unit] of units.entries())
    if (i % jobs === Number(part)) console.log(JSON.stringify(await playUnit(unit, seed, runs)));
} else {
  const began = performance.now();
  const parts = await Promise.all(Array.from({ length: jobs }, (_, k) => spawnPart(k)));
  const file = arg('--json');
  if (file) writeFileSync(file, JSON.stringify(parts.flat()));
  console.log(`# ${real ? 'As built' : 'Plain hall'}: seed ${seed}, ${runs} runs a line\n`);
  console.log(formatLines(parts.flat()));
  const minutes = (performance.now() - began) / 60_000;
  console.error(`${minutes.toFixed(1)} minutes with ${jobs} processes`);
}
