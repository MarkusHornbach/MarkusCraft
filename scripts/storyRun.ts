// Dev tool (Story 3 H12): the test players play Story 3's first half; prints their tables.
// Run: npx vite-node scripts/storyRun.ts [--runs 40] [--seed 1346] [--players careful,hasty] [--jobs 4] [--leg whole] [--json file]
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import {
  HALF_LEGS,
  HALF_PLAYERS,
  type HalfPlayerId,
  type HalfRun,
  runHalf,
} from '../src/bot/halfPlayer';
import { formatHalf } from '../src/bot/halfReport';

function arg(name: string): string | null {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
}

const runs = Number(arg('--runs') ?? 40);
const seed = Number(arg('--seed') ?? 1346);
const named = arg('--players')?.split(',');
const players: readonly HalfPlayerId[] = HALF_PLAYERS.filter((p) => named?.includes(p) ?? true);
const jobs = Math.max(1, Number(arg('--jobs') ?? Math.min(4, availableParallelism())));
const leg = HALF_LEGS.find((l) => l === (arg('--leg') ?? 'whole')) ?? 'whole';
const part = arg('--part');

/** The runs of one process, one JSON line each. */
function playPart(k: number): void {
  let i = 0;
  for (let index = 0; index < runs; index++) {
    for (const player of players) {
      if (i++ % jobs === k) console.log(JSON.stringify(runHalf(player, seed, index, leg)));
    }
  }
}

function spawnPart(k: number): Promise<HalfRun[]> {
  const args = [...process.argv.slice(2), '--jobs', String(jobs), '--part', String(k)];
  return new Promise((resolve, reject) => {
    const child = spawn('npx', ['vite-node', 'scripts/storyRun.ts', '--', ...args], {
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    let text = '';
    child.stdout.on('data', (d: Buffer) => (text += d.toString()));
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) return reject(new Error(`part ${k} ended with ${code}`));
      const lines = text.split('\n').filter((l) => l.startsWith('{'));
      resolve(lines.map((l) => JSON.parse(l) as HalfRun));
    });
  });
}

if (part !== null) {
  playPart(Number(part));
} else {
  const parts = await Promise.all(Array.from({ length: jobs }, (_, k) => spawnPart(k)));
  const all = parts.flat();
  const file = arg('--json');
  if (file) writeFileSync(file, JSON.stringify(all));
  console.log(`First half: seed ${seed}, ${runs} runs a player, leg "${leg}"\n`);
  console.log(formatHalf(all));
}
