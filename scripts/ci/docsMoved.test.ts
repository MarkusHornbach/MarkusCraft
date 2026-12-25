// Unit tests of the tool that lists sentences lost while docs are moved (Setup 1).
import { describe, expect, it } from 'vitest';
import { cutUnits, missingUnits, searchedFiles } from '../docsMoved.mjs';

const OLD = `# Camps

Camps are planned per region. Never move a camp
after its world was saved.

- **Rings:** the inner ring sleeps; the outer ring
  wakes at 24 blocks. See \`docs/camps.md\`.
- A camp needs land, e.g. a meadow.

| Tier | Health | Note     |
| ---- | -----: | -------- |
| 1    |     10 | the weak |
| 2    |     20 | the bold |
`;

describe('missingUnits', () => {
  it('reports nothing for text that only moved', () => {
    const moved = `## Details

1. A camp needs land,
   e.g. a meadow.
2. **Rings:** the inner ring sleeps; the outer ring wakes at 24 blocks. See
   \`docs/camps.md\`.

### Camps

Camps are planned per region.
`;
    const kept = `Never move a camp after its world was saved.

  | Tier | Health | Note |
  | --- | --- | --- |
  | 2 | 20 | the bold |
  | 1 | 10 | the weak |
`;
    expect(missingUnits(OLD, [moved, kept])).toEqual([]);
  });

  it('finds a removed sentence', () => {
    const now = OLD.replace('Never move a camp\nafter its world was saved.', '');
    expect(missingUnits(OLD, [now])).toEqual(['Never move a camp after its world was saved.']);
  });

  it('finds a changed word', () => {
    const now = OLD.replace('24 blocks', '32 blocks');
    expect(missingUnits(OLD, [now])).toEqual([
      '**Rings:** the inner ring sleeps; the outer ring wakes at 24 blocks.',
    ]);
  });

  it('keeps a label and its rule together, so swapped rules are found', () => {
    const old = '- **Host:** always saves.\n- **Guest:** never saves.';
    const now = '- **Host:** never saves.\n- **Guest:** always saves.';
    expect(missingUnits(old, [now])).toHaveLength(2);
  });

  it('finds a dropped table row', () => {
    const now = OLD.replace('| 2    |     20 | the bold |\n', '');
    expect(missingUnits(OLD, [now])).toEqual(['| 2 | 20 | the bold |']);
  });

  it('finds a sentence that only gained words, although its old words are still there', () => {
    const now = OLD.replace('Camps are planned', 'Old camps are planned').replace(
      'A camp needs land, e.g. a meadow.',
      'A camp needs land, e.g. a meadow. Or not',
    );
    expect(missingUnits(OLD, [now])).toEqual(['Camps are planned per region.']);
    expect(missingUnits('- Never push', ['- Never push on Fridays'])).toEqual(['Never push']);
  });
});

describe('cutUnits', () => {
  it('cuts lines of code one by one and leaves their fences out', () => {
    expect(cutUnits('Run:\n\n```bash\nnpm  test\n\n# all. of it\n```\nDone.')).toEqual([
      'Run:',
      'npm test',
      '# all. of it',
      'Done.',
    ]);
  });

  it('does not cut inside a path, a number or after an abbreviation', () => {
    expect(cutUnits('Use `a.b` at 1.5 (e.g. here). Then (stop.) Go on')).toEqual([
      'Use `a.b` at 1.5 (e.g. here).',
      'Then (stop.)',
      'Go on',
    ]);
  });
});

describe('searchedFiles', () => {
  it('takes the docs that a CLAUDE.md names, once, but no report and no code', () => {
    const texts: Record<string, string> = {
      'CLAUDE.md': '`docs/a.md`, `docs/a-report.md`, `src/x.ts`, `docs/design/`',
      'src/net/CLAUDE.md': '`docs/a.md` and `docs/b.md`',
    };
    expect(searchedFiles(Object.keys(texts), (path) => texts[path] ?? '')).toEqual([
      'CLAUDE.md',
      'src/net/CLAUDE.md',
      'docs/a.md',
      'docs/b.md',
    ]);
  });
});
