// Design 1: the number tables of the element catalogue match the game's own tables.
import { readFileSync } from 'node:fs';
import { format, resolveConfig } from 'prettier';
import { describe, expect, it } from 'vitest';
import { DESIGN_TABLES, fillTables, markedTables } from './designTables';

const FILE = 'docs/design/catalogue.md';

describe('the element catalogue (Design 1)', () => {
  const doc = readFileSync(FILE, 'utf8');

  it('holds every generated table once', () => {
    expect(markedTables(doc).sort()).toEqual(Object.keys(DESIGN_TABLES).sort());
  });

  // The fight table is left out: it plays thousands of duels (`src/combat/bands.slow.test.ts`
  // guards the fights themselves). On a failure run `npx vite-node scripts/designTables.ts`.
  it('has up-to-date numbers', async () => {
    const options = { ...(await resolveConfig(FILE)), parser: 'markdown' };
    expect(doc).toBe(await format(fillTables(doc, ['fights']), options));
  });
});
