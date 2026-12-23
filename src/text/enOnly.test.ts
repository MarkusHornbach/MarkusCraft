// Language 1c: where English-only texts may stand: the developer tools, the test stories and Story 1.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '..', '..');

/** The developer tools, the test stories and Story 1; the last three hold single texts of the developer's. */
const ALLOWED = [
  'src/story/story1/story1.ts',
  'src/story/testStories.ts',
  'src/testing/startingTables.ts',
  'src/text/text.ts',
  'src/ui/devElements.ts',
  'src/game/Game.ts',
  'src/ui/PauseScreen.ts',
  'src/ui/WorldMenu.ts',
  'src/ui/padGlyphs.ts',
];

describe('English-only texts', () => {
  it('stand only where the plan allows them', () => {
    const files = readdirSync(join(ROOT, 'src'), { recursive: true, encoding: 'utf8' })
      .map((file) => `src/${file.replaceAll('\\', '/')}`)
      .filter((file) => /\.ts$/.test(file) && !/\.test\.ts$/.test(file))
      .filter((file) => /\benOnly(Text|Lines)?\(/.test(readFileSync(join(ROOT, file), 'utf8')));
    expect(files.sort()).toEqual([...ALLOWED].sort());
  });
});
