// Unused reference screenshots: a file in e2e/screenshots that no spec names (the `report` job
// fails on one), and, given the merged run, one whose specs ran no test.
// @ts-check
import { readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/**
 * The template names (`gen2-${a}-${b}.png`) a source builds, as regular expressions.
 * @param {string} source
 * @returns {RegExp[]}
 */
export function templatePatterns(source) {
  const patterns = [];
  for (const match of source.matchAll(/`([^`$]*\$\{[^`]*?\.png)`/g)) {
    const parts = match[1]
      .split(/\$\{[^}]*\}/)
      .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    patterns.push(new RegExp(`^${parts.join('[a-z0-9-]+')}$`));
  }
  return patterns;
}

/**
 * For each reference the spec files that name it, literally or through a template.
 * @param {readonly string[]} references file names such as `tasks-tab.png`
 * @param {Readonly<Record<string, string>>} sources file name → source text
 * @returns {Map<string, string[]>}
 */
export function usersOf(references, sources) {
  const patterns = new Map(
    Object.entries(sources).map(([file, text]) => [file, templatePatterns(text)]),
  );
  return new Map(
    references.map((reference) => [
      reference,
      Object.entries(sources)
        .filter(
          ([file, text]) =>
            text.includes(reference) || (patterns.get(file) ?? []).some((re) => re.test(reference)),
        )
        .map(([file]) => file),
    ]),
  );
}

/**
 * The references no spec names, and (with `ranSpecs`, the spec files with at least one
 * test that was not skipped) the ones whose specs all ran nothing.
 * @param {readonly string[]} references
 * @param {Readonly<Record<string, string>>} sources
 * @param {ReadonlySet<string> | null} [ranSpecs]
 * @returns {string[]}
 */
export function unusedReferences(references, sources, ranSpecs = null) {
  const unused = [];
  for (const [reference, users] of usersOf(references, sources)) {
    const named = users.filter((file) => file.endsWith('.spec.ts'));
    if (named.length === 0) unused.push(reference);
    else if (ranSpecs && !named.some((file) => ranSpecs.has(file))) unused.push(reference);
  }
  return unused;
}

/**
 * Spec files (base names) with at least one test whose status is not skipped, in a merged
 * Playwright JSON report.
 * @param {{ suites?: any[] }} report
 * @returns {Set<string>}
 */
export function specsThatRan(report) {
  const ran = new Set();
  /** @param {any} suite */
  const walk = (suite) => {
    for (const spec of suite.specs ?? []) {
      if ((spec.tests ?? []).some((/** @type {any} */ test) => test.status !== 'skipped')) {
        ran.add(
          String(spec.file ?? suite.file ?? '')
            .split('/')
            .pop(),
        );
      }
    }
    for (const child of suite.suites ?? []) walk(child);
  };
  for (const suite of report.suites ?? []) walk(suite);
  return ran;
}

function main() {
  const references = readdirSync('e2e/screenshots').filter((name) => name.endsWith('.png'));
  /** @type {Record<string, string>} */
  const sources = {};
  for (const name of readdirSync('e2e')) {
    if (name.endsWith('.ts')) sources[name] = readFileSync(`e2e/${name}`, 'utf8');
  }
  const mergedPath = process.argv[2];
  const ran = mergedPath ? specsThatRan(JSON.parse(readFileSync(mergedPath, 'utf8'))) : null;
  const unused = unusedReferences(references, sources, ran);
  for (const reference of unused) console.log(`unused reference: e2e/screenshots/${reference}`);
  if (unused.length > 0) process.exit(1);
  console.log(`${references.length} references, all used.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
