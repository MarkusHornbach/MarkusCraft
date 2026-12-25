// Dev tool: lists every sentence, list item and table row of the named files' old text that stands
// word for word in no rule file any more, so that a rule cannot get lost when text moves.
// Usage: node scripts/docsMoved.mjs <base> <file>…   (e.g. origin/main src/net/CLAUDE.md)
// Searched: every CLAUDE.md and the files in docs/ that a CLAUDE.md names, except the reports
// (a report lists the missing sentences, and would hide them). It compares words, not places: a row
// under another table header or a sentence under another heading counts as found.
// @ts-check
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { findClaudeFiles, findPathRefs } from './ci/docsBudget.mjs';

/**
 * A sentence ends at `.`, `!` or `?` (closing marks included) before white space; not at `:`,
 * because a label belongs to its rule (`**Guest:** never saves.`).
 */
const SENTENCE_END = /(?<=[.!?][)*_"”`]*)\s+/;

/** A sentence does not end after these. */
const ABBREVIATION = /(?:^|[\s(])(?:e\.g|i\.e|etc|vs|cf|approx|z\.B|No)\.$/;

/**
 * The sentences of one block of prose, white space reduced to single spaces.
 * @param {string} prose
 * @returns {string[]}
 */
function sentences(prose) {
  /** @type {string[]} */
  const found = [];
  let open = '';
  for (const part of prose.replace(/\s+/g, ' ').trim().split(SENTENCE_END)) {
    open = open === '' ? part : `${open} ${part}`;
    if (ABBREVIATION.test(open)) continue;
    found.push(open);
    open = '';
  }
  if (open !== '') found.push(open);
  return found.filter((sentence) => /[\p{L}\p{N}]/u.test(sentence));
}

/**
 * Cuts a Markdown text into units: headings, sentences (of paragraphs and list items), table rows
 * and lines of code. The cut depends only on the unit's own surroundings, so moved text gives the
 * same units; line breaks, indentation, list marks, heading levels and column widths do not count.
 * @param {string} text
 * @returns {string[]}
 */
export function cutUnits(text) {
  /** @type {string[]} */
  const units = [];
  /** @type {string[]} */
  let block = [];
  const flush = () => {
    units.push(...sentences(block.join(' ')));
    block = [];
  };
  let fence = '';
  for (const line of text.split(/\r?\n/)) {
    const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1] ?? '';
    if (fence !== '') {
      if (mark.startsWith(fence)) fence = '';
      else if (line.trim() !== '') units.push(line.replace(/\s+/g, ' ').trim());
    } else if (mark !== '') {
      flush();
      fence = mark;
    } else if (line.trim() === '') {
      flush();
    } else if (/^\s*\|/.test(line)) {
      flush();
      const row = line.replace(/\s+/g, ' ').trim();
      if (!/^[|\s:-]+$/.test(row)) units.push(row);
    } else if (/^\s*#{1,6}\s/.test(line)) {
      flush();
      units.push(line.replace(/^\s*#+\s+/, '').trim());
    } else {
      const item = /^\s*(?:[-*+]|\d+[.)])\s+(.*)$/.exec(line);
      if (item) flush();
      block.push(item ? item[1] : line);
    }
  }
  flush();
  return units;
}

/**
 * The old text's units that are a unit of no searched text, each once, in the old order. Whole
 * units are compared, so a sentence that gained or lost words is listed too.
 * @param {string} oldText
 * @param {readonly string[]} searched
 * @returns {string[]}
 */
export function missingUnits(oldText, searched) {
  const present = new Set(searched.flatMap(cutUnits));
  return [...new Set(cutUnits(oldText))].filter((unit) => !present.has(unit));
}

/**
 * The files to search: every CLAUDE.md and what they name in docs/, without the reports.
 * @param {readonly string[]} claudeFiles
 * @param {(path: string) => string} read
 * @returns {string[]}
 */
export function searchedFiles(claudeFiles, read) {
  const named = claudeFiles
    .flatMap((file) => findPathRefs(read(file)))
    .filter((path) => /^docs\/.*\.md$/.test(path) && !path.endsWith('-report.md'));
  return [...new Set([...claudeFiles, ...named])];
}

function main() {
  const [base, ...files] = process.argv.slice(2);
  if (!base || files.length === 0) {
    console.error('usage: node scripts/docsMoved.mjs <base> <file>…');
    process.exitCode = 2;
    return;
  }
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  /** @param {string} path */
  const read = (path) =>
    existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : '';
  const claudeFiles = findClaudeFiles((dir) =>
    readdirSync(join(root, dir), { withFileTypes: true }).map((entry) => ({
      name: entry.name,
      dir: entry.isDirectory(),
    })),
  );
  const searched = searchedFiles(claudeFiles, read);
  const texts = searched.map(read);
  const docs = searched.length - claudeFiles.length;
  console.log(
    `searched: ${claudeFiles.length} CLAUDE.md files and ${docs} files in docs/ they name`,
  );
  for (const file of files) {
    // A wrong base or path must fail loudly: an empty old text would look like "nothing lost".
    const old = execFileSync('git', ['show', `${base}:${file}`], { cwd: root, encoding: 'utf8' });
    const missing = missingUnits(old, texts);
    console.log(`\n${file}: ${cutUnits(old).length} units at ${base}, ${missing.length} not found`);
    for (const unit of missing) console.log(`  ${unit}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
