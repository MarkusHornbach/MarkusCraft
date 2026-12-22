// Dev tool: writes the generated number tables of `docs/design/catalogue.md` (Design 1).
// Run: npx vite-node scripts/designTables.ts [--quick]
// `--quick` leaves the fight table alone (it plays thousands of duels, about a minute).
import { readFileSync, writeFileSync } from 'node:fs';
import { format, resolveConfig } from 'prettier';
import { fillTables } from './ci/designTables';

const FILE = 'docs/design/catalogue.md';
const skip = process.argv.includes('--quick') ? ['fights'] : [];
const before = readFileSync(FILE, 'utf8');
const after = await format(fillTables(before, skip), {
  ...(await resolveConfig(FILE)),
  parser: 'markdown',
});
if (after !== before) writeFileSync(FILE, after);
console.log(after === before ? `${FILE}: up to date` : `${FILE}: tables written`);
