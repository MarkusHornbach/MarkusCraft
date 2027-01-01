// Dev tool (Story 3 A5, B10): the bot plays Story 3's first half and saves it at many moments, for the tests of a story that goes on.
// Run: npx vite-node scripts/oldWorlds.ts (about a minute). Only on a build whose `story-3` is still version 1. It writes the worlds that are missing: one that is there is an old world, never made anew.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { buildBeside, buildOnSlope } from '../src/testing/builtWorlds';
import {
  OLD_WORLDS,
  type OldWorldId,
  type StoredWorld,
  playAlone,
  playAsTwo,
  playChapters,
  playInRoom,
} from '../src/testing/oldWorlds';
import { STORY_3 } from '../src/story/story3/story3';

const DIR = 'src/testing/saved';
const file = (id: OldWorldId): string => `${DIR}/${id}.json`;
const missing = (...ids: readonly OldWorldId[]): boolean => ids.some((id) => !existsSync(file(id)));
if (STORY_3.version !== 1)
  throw new Error('These are worlds of version 1: keep the ones there are');
mkdirSync(DIR, { recursive: true });

function write(id: OldWorldId, world: StoredWorld): void {
  if (!missing(id)) return;
  const text = `${JSON.stringify(world)}\n`;
  writeFileSync(file(id), text);
  console.log(id, world.chunks.length, 'chunks,', text.length, 'bytes');
}

if (missing('finished', 'chapter4', 'midnight')) playAlone(1).forEach((w, id) => write(id, w));
if (missing('room')) write('room', await playInRoom(2));
if (OLD_WORLDS.some((id) => id.startsWith('at-') && missing(id)))
  playChapters(6).forEach((w, id) => write(id, w));
if (missing('two')) write('two', await playAsTwo(3));
const finished = JSON.parse(readFileSync(file('finished'), 'utf8')) as StoredWorld;
if (missing('beside')) write('beside', buildBeside(finished, STORY_3));
if (missing('slope')) write('slope', buildOnSlope(finished, STORY_3));
