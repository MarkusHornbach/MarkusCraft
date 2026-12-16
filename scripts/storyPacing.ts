// Dev tool (Story 2a, plan 6.3): runs the story bot through a story's book and prints its
// pacing report (`formatPacing`): bot time, estimated player minutes at both factors,
// level-ups, chapters and the criteria of `docs/story-2-plan.md` section 8 checked.
// Run: npx vite-node scripts/storyPacing.ts <story id>
import { formatPacing } from '../src/bot/pacing';
import { runStoryBot } from '../src/bot/story';
import { storyById, storyTables } from '../src/story/story';

const id = process.argv[2];
const story = id ? storyById(id) : undefined;
if (!story) {
  console.error('Usage: npx vite-node scripts/storyPacing.ts <story id>');
  process.exit(1);
}
const run = runStoryBot(story.id);
if (run.error) console.log(`The run failed: ${run.error}\n`);
console.log(formatPacing(story.id, run, storyTables(story)));
