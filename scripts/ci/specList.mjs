// Every browser test Playwright knows (project, spec file, full title, tags), from `--list`, with
// the tagged and the quarantined tests included: the data the gate lists, the selection and the
// nightly plan are checked against.
// @ts-check
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { collectTests } from './timings.mjs';

/**
 * @typedef {{ project: string, file: string, title: string, tags: string[] }} ListedTest
 */

/**
 * @param {string} [cwd] the repository root
 * @returns {ListedTest[]}
 */
export function listTests(cwd = process.cwd()) {
  const dir = mkdtempSync(join(tmpdir(), 'mc-list-'));
  const out = join(dir, 'list.json');
  try {
    execFileSync('npx', ['playwright', 'test', '--list', '--reporter=json'], {
      cwd,
      stdio: ['ignore', 'ignore', 'inherit'],
      env: {
        ...process.env,
        MC_NIGHTLY: '1',
        MC_QUARANTINE: 'run',
        PLAYWRIGHT_JSON_OUTPUT_FILE: out,
      },
    });
    const report = JSON.parse(readFileSync(out, 'utf8'));
    return collectTests(report).map(({ project, file, title, tags }) => ({
      project,
      file,
      title,
      tags,
    }));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** @param {ListedTest} test */
export function isNightly(test) {
  return test.tags.includes('nightly');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.stdout.write(JSON.stringify(listTests(), null, 1) + '\n');
}
