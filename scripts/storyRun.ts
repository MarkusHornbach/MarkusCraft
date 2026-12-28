// Dev tool (Story 3 H12, B4b, B7): the test players play Story 3's first half; prints their tables.
// Run: npx vite-node scripts/storyRun.ts [--runs 40] [--seed 1346] [--players careful,hasty] [--jobs 4] [--until cleft] [--story story-3-full] [--json file]
// With `--from morning` each goes on from its own first half in story-3-full; the tables tell what comes after it:
// npx vite-node scripts/storyRun.ts -- --from morning [--runs 40] [--pairs 20] [--until fire-room] [--starts file: up to the fire room]
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { HALF_PLAYERS, type HalfRun, SECTION_OF, runHalf } from '../src/bot/halfPlayer';
import type { HalfGoal } from '../src/bot/skimmer';
import { runPair } from '../src/testing/halfPair';
import { formatHalf } from '../src/bot/halfReport';
import { runEnd } from '../src/bot/endPlayer';
import { formatEnd } from '../src/bot/endReport';
import { TOR_GOALS } from '../src/bot/torPlayer';
import { formatTor, torStarts } from '../src/bot/torReport';
import { storyById } from '../src/story/story';

function arg(name: string): string | null {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
}

/** The whole way is played, the tables begin with the first morning. */
const onwards = arg('--from') === 'morning';
if (arg('--from') !== null && !onwards) throw new Error('--from knows only "morning"');
const runs = Number(arg('--runs') ?? 40);
const seed = Number(arg('--seed') ?? 1346);
const named = arg('--players')?.split(',');
const players = [...HALF_PLAYERS, 'pair' as const].filter((p) => named?.includes(p) ?? true);
/** The pair costs more: half as many, unless told. */
const pairs = Number(arg('--pairs') ?? Math.ceil(runs / 2));
const jobs = Math.max(1, Number(arg('--jobs') ?? Math.min(4, availableParallelism())));
const goal =
  arg('--until') ?? (onwards ? (arg('--starts') === null ? 'after' : 'fire-room') : null);
const until = Object.keys(SECTION_OF).find((g) => g === goal) as HalfGoal | undefined;
if (goal !== null && !until) throw new Error(`no goal "${goal}"`);
if (onwards !== TOR_GOALS.some((g) => g === until))
  throw new Error(`${TOR_GOALS.join(', ')} go with --from morning`);
const storyId = arg('--story') ?? (onwards ? 'story-3-full' : 'story-3');
const story = storyById(storyId);
if (!story || !['story-3', 'story-3-full'].includes(story.id))
  throw new Error(`These players know story-3 and story-3-full, not "${storyId}"`);
if (onwards && story.id !== 'story-3-full') throw new Error('the morning is in story-3-full');
if (arg('--starts') !== null && until !== 'fire-room')
  throw new Error('--starts needs --from morning --until fire-room');
const part = arg('--part');

/** The runs of one process, one JSON line each. */
async function playPart(k: number): Promise<void> {
  let i = 0;
  for (let index = 0; index < runs; index++) {
    for (const player of players) {
      if (player === 'pair' && index >= pairs) continue;
      // Shifted by a place each run: else one process gets one kind of player, and some are slow.
      if ((i++ + index) % jobs !== k) continue;
      const run =
        player === 'pair'
          ? await runPair(seed, index, until, story)
          : (onwards ? runEnd : runHalf)(player, seed, index, until, story);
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
  const began = performance.now();
  const parts = await Promise.all(Array.from({ length: jobs }, (_, k) => spawnPart(k)));
  // Whatever process played them, the tables stay the same.
  const all = parts
    .flat()
    .sort((a, b) => a.index - b.index || players.indexOf(a.player) - players.indexOf(b.player));
  const file = arg('--json');
  if (file) writeFileSync(file, JSON.stringify(all));
  console.log(
    `${onwards ? 'From the first morning in' : 'First half of'} ${story.id}: seed ${seed}, ${runs} runs a player, ${until ? `up to "${until}"` : 'the whole way'}\n`,
  );
  if (until === 'after') console.log(formatEnd(all));
  else if (onwards) {
    console.log(formatTor(all));
    const starts = arg('--starts');
    if (starts) writeFileSync(starts, JSON.stringify(torStarts(all)));
  } else console.log(formatHalf(all));
  const minutes = (performance.now() - began) / 60_000;
  console.error(`${minutes.toFixed(1)} minutes with ${jobs} processes`);
}
