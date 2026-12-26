// Dev tool (Story 3 A5): the bot plays Story 3's first half and saves it at four moments, for the tests of a story that goes on.
// Run: npx vite-node scripts/oldWorlds.ts (about a minute). Only on a build whose `story-3` is still version 1: the files are old worlds, never made anew.
import { mkdirSync, writeFileSync } from 'node:fs';
import { OLD_WORLDS, playAlone, playInRoom } from '../src/testing/oldWorlds';
import { STORY_3 } from '../src/story/story3/story3';

const DIR = 'src/testing/saved';
if (STORY_3.version !== 1)
  throw new Error('These are worlds of version 1: keep the ones there are');
const worlds = playAlone(1);
worlds.set('room', await playInRoom(2));
mkdirSync(DIR, { recursive: true });
for (const id of OLD_WORLDS) {
  const world = worlds.get(id);
  if (!world) throw new Error(`no world ${id}`);
  const text = `${JSON.stringify(world)}\n`;
  writeFileSync(`${DIR}/${id}.json`, text);
  console.log(id, world.chunks.length, 'chunks,', text.length, 'bytes');
}
