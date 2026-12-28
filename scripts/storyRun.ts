// Dev tool (Story 3 H12): the test players play Story 3's first half; prints their tables.
// Run: npx vite-node scripts/storyRun.ts [--runs 40] [--seed 1346] [--players careful,hasty] [--jobs 4] [--until cleft] [--story story-3-full] [--json file]
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { HALF_PLAYERS, type HalfRun, SECTION_OF, runHalf } from '../src/bot/halfPlayer';
import type { HalfGoal } from '../src/bot/skimmer';
import { runPair } from '../src/testing/halfPair';
import { formatHalf } from '../src/bot/halfReport';
import { storyById } from '../src/story/story';

function arg(name: string): string | null {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
}

const runs = Number(arg('--runs') ?? 40);
const seed = Number(arg('--seed') ?? 1346);
const named = arg('--players')?.split(',');
const players = [...HALF_PLAYERS, 'pair' as const].filter((p) => named?.includes(p) ?? true);
/** The pair costs more: half as many, unless told. */
const pairs = Number(arg('--pairs') ?? Math.ceil(runs / 2));
const jobs = Math.max(1, Number(arg('--jobs') ?? Math.min(4, availableParallelism())));
const until = Object.keys(SECTION_OF).find((g) => g === arg('--until')) as HalfGoal | undefined;
const storyId = arg('--story') ?? 'story-3';
const story = storyById(storyId);
if (!story || !['story-3', 'story-3-full'].includes(story.id))
  throw new Error(`These players know story-3 and story-3-full, not "${storyId}"`);
const part = arg('--part');

/** The runs of one process, one JSON line each. */
async function playPart(k: number): Promise<void> {
  let i = 0;
  for (let index = 0; index < runs; index++) {
    for (const player of players) {
      if (player === 'pair' && index >= pairs) continue;
      if (i++ % jobs !== k) continue;
      const run =
        player === 'pair'
          ? await runPair(seed, index, until, story)
          : runHalf(player, seed, index, until, story);
      console.log(JSON.stringify(run));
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
  await playPart(Number(part));
} else {
  const parts = await Promise.all(Array.from({ length: jobs }, (_, k) => spawnPart(k)));
  const all = parts.flat();
  const file = arg('--json');
  if (file) writeFileSync(file, JSON.stringify(all));
  console.log(
    `First half of ${story.id}: seed ${seed}, ${runs} runs a player, ${until ? `up to "${until}"` : 'the whole way'}\n`,
  );
  console.log(formatHalf(all));
}
