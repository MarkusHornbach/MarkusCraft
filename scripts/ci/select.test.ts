// Unit tests of the gate's selection and of the area map against the repository (AC-A3):
// every tracked file is matched, every spec is reachable, the replay of the 11 self-inflicted
// failures is pinned, and each rule of docs/test-2-plan.md, section 6.3 is shown on small data.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { replay } from './replay.mjs';
import {
  MAX_SHARDS,
  changedScenarios,
  globToRegExp,
  importers,
  isDocsOnly,
  localImports,
  matchesAny,
  pack,
  scenarioBlocks,
  select,
  shardArgs,
} from './select.mjs';
import { listTests as listSuite } from './specList.mjs';

type Ctx = Parameters<typeof select>[1];
type Test = Ctx['tests'][number];

function t(file: string, title: string, project = 'game', tags: string[] = []): Test {
  return { project, file, title, tags };
}

const TESTS: Test[] = [
  t('smoke.spec.ts', 'renders'),
  t('crafting.spec.ts', 'one'),
  t('crafting.spec.ts', 'two'),
  t('radar.spec.ts', 'circle'),
  t('ui.spec.ts', 'pause'),
  t('soak.spec.ts', 'long', 'game', ['nightly']),
  t('lab.spec.ts', 'AC3.1: lab=fall without test=1 opens'),
  t('lab.spec.ts', 'AC3.2: test=1&lab=fall opens'),
  t('lab.spec.ts', 'AC3.1: lab=hunting without test=1 opens'),
  t('lab.spec.ts', 'AC3.2: test=1&lab=hunting opens'),
  t('mpRooms.spec.ts', 'join', 'multiplayer'),
  t('mpMenus.spec.ts', 'notices', 'multiplayer'),
];

const CTX: Ctx = {
  tests: TESTS,
  areas: {
    nothing: ['**/*.md', 'docs/**'],
    rules: [
      { area: 'shared', paths: ['src/game/Game.ts'], selects: 'shell', rank: 1 },
      { area: 'items', paths: ['src/items/**'], specs: ['e2e/crafting.spec.ts'], rank: 1 },
      { area: 'radar', paths: ['src/radar/**'], specs: ['e2e/radar.spec.ts'], rank: 1 },
      { area: 'net', paths: ['src/net/**'], selects: 'rooms', rank: 1 },
      { area: 'ui', paths: ['src/ui/**'], specs: ['e2e/ui.spec.ts'], rank: 2 },
      { area: 'e2e', paths: ['e2e/*.ts', 'e2e/screenshots/**'], rank: 1 },
      { area: 'ci', paths: ['scripts/ci/**'], rank: 1 },
    ],
  },
  gate: {
    budgetSeconds: { core: 100, shell: 100 },
    core: ['e2e/smoke.spec.ts'],
    shell: ['e2e/ui.spec.ts'],
  },
  timings: {
    generated: '2026-12-21',
    reports: 1,
    defaults: { game: 60, multiplayer: 120 },
    patterns: [],
    tests: [],
  },
  importers: new Map(),
  specSources: new Map(),
  quarantined: new Set(),
  scenarioIds: null,
};

function files(result: ReturnType<typeof select>): string[] {
  return [...new Set(result.picks.map((pick) => pick.test.file))].sort();
}

describe('globs', () => {
  it('matches * inside a folder and ** across folders', () => {
    expect(globToRegExp('src/world/*.ts').test('src/world/World.ts')).toBe(true);
    expect(globToRegExp('src/world/*.ts').test('src/world/meshing/mesher.ts')).toBe(false);
    expect(matchesAny('src/world/meshing/mesher.ts', ['src/world/**'])).toBe(true);
    expect(matchesAny('docs/a/b.md', ['**/*.md'])).toBe(true);
    expect(matchesAny('README.md', ['**/*.md'])).toBe(true);
  });
});

describe('select', () => {
  it('runs nothing for a change of Markdown only', () => {
    const result = select(['docs/x.md', 'CLAUDE.md'], CTX);
    expect(result.docsOnly).toBe(true);
    expect(result.picks).toEqual([]);
    expect(isDocsOnly(['a.md'])).toBe(true);
    expect(isDocsOnly([])).toBe(false);
  });

  it('always holds the core, and a change of a CI file selects nothing beyond it', () => {
    expect(files(select(['scripts/ci/select.mjs'], CTX))).toEqual(['smoke.spec.ts']);
  });

  it('selects the specs of the area a source file belongs to, with the reason', () => {
    const result = select(['src/radar/layers/catalogue.ts'], CTX);
    expect(files(result)).toEqual(['radar.spec.ts', 'smoke.spec.ts']);
    const pick = result.picks.find((p) => p.test.file === 'radar.spec.ts');
    expect(pick?.reasons).toEqual(['src/radar/layers/catalogue.ts (radar)']);
    expect(pick?.rank).toBe(1);
  });

  it('selects a changed spec file itself', () => {
    expect(files(select(['e2e/crafting.spec.ts'], CTX))).toEqual([
      'crafting.spec.ts',
      'smoke.spec.ts',
    ]);
  });

  it('selects the specs that import a changed helper, directly or through another helper', () => {
    const sources = new Map([
      ['helper.ts', ''],
      ['mid.ts', "import { a } from './helper';"],
      ['crafting.spec.ts', "import { b } from './mid';"],
      ['radar.spec.ts', "import { a } from './helper';"],
      ['ui.spec.ts', ''],
    ]);
    expect(localImports("import { a } from './helper';")).toEqual(['helper.ts']);
    const graph = importers(sources);
    expect([...(graph.get('helper.ts') ?? [])].sort()).toEqual([
      'crafting.spec.ts',
      'radar.spec.ts',
    ]);
    const result = select(['e2e/helper.ts'], { ...CTX, importers: graph });
    expect(files(result)).toEqual(['crafting.spec.ts', 'radar.spec.ts', 'smoke.spec.ts']);
    expect(result.picks.find((p) => p.test.file === 'radar.spec.ts')?.rank).toBe(2);
  });

  it('selects the specs that name a changed reference screenshot', () => {
    const specSources = new Map([
      ['ui.spec.ts', "await expect(page).toHaveScreenshot('pause-screen.png');"],
    ]);
    const result = select(['e2e/screenshots/pause-screen.png'], { ...CTX, specSources });
    expect(files(result)).toContain('ui.spec.ts');
  });

  it('selects the lab tests of a changed scenario, and all of them for shared text', () => {
    const one = select(['src/scenarios/registry.ts'], { ...CTX, scenarioIds: ['fall'] });
    expect(one.picks.filter((p) => p.test.file === 'lab.spec.ts').map((p) => p.test.title)).toEqual(
      ['AC3.1: lab=fall without test=1 opens', 'AC3.2: test=1&lab=fall opens'],
    );
    const all = select(['src/scenarios/registry.ts'], { ...CTX, scenarioIds: ['*'] });
    expect(all.picks.filter((p) => p.test.file === 'lab.spec.ts')).toHaveLength(4);
  });

  it('selects the shell set for a shared file', () => {
    expect(files(select(['src/game/Game.ts'], CTX))).toEqual(['smoke.spec.ts', 'ui.spec.ts']);
  });

  it('selects every room spec for network code', () => {
    const result = select(['src/net/protocol.ts'], CTX);
    expect(files(result)).toEqual(['mpMenus.spec.ts', 'mpRooms.spec.ts', 'smoke.spec.ts']);
  });

  it('falls back to the shell set for a file the map does not know, and names it', () => {
    const result = select(['brand-new/file.ts'], CTX);
    expect(result.unmapped).toEqual(['brand-new/file.ts']);
    expect(files(result)).toContain('ui.spec.ts');
  });

  it('never selects a @nightly or quarantined test', () => {
    const ctx: Ctx = {
      ...CTX,
      areas: {
        ...CTX.areas,
        rules: [
          {
            area: 'x',
            paths: ['src/x/**'],
            specs: ['e2e/soak.spec.ts', 'e2e/radar.spec.ts'],
            rank: 1,
          },
        ],
      },
      quarantined: new Set(['e2e/radar.spec.ts › circle']),
    };
    expect(files(select(['src/x/a.ts'], ctx))).toEqual(['smoke.spec.ts']);
  });

  it('ranks a test by its best rule and collects every reason', () => {
    const result = select(['src/ui/Hud.ts', 'e2e/ui.spec.ts'], CTX);
    const pick = result.picks.find((p) => p.test.file === 'ui.spec.ts');
    expect(pick?.rank).toBe(1);
    expect(pick?.reasons).toHaveLength(2);
  });

  it('defers the least related tests beyond the cap of shards, never the core', () => {
    const many = Array.from({ length: 40 }, (_, i) => t(`big${i}.spec.ts`, 'x'));
    const ctx: Ctx = {
      ...CTX,
      timings: { ...CTX.timings, defaults: { game: 360, multiplayer: 180 } },
      tests: [...TESTS, ...many],
      areas: {
        ...CTX.areas,
        rules: [
          {
            area: 'a',
            paths: ['src/a/**'],
            specs: many.slice(0, 4).map((m) => `e2e/${m.file}`),
            rank: 1,
          },
          {
            area: 'b',
            paths: ['src/b/**'],
            specs: many.slice(4).map((m) => `e2e/${m.file}`),
            rank: 2,
          },
        ],
      },
    };
    const result = select(['src/a/x.ts', 'src/b/y.ts'], ctx);
    expect(result.shards.length).toBeLessThanOrEqual(MAX_SHARDS);
    expect(result.deferred.length).toBeGreaterThan(0);
    expect(result.deferred.every((pick) => pick.rank === 2)).toBe(true);
    expect(result.picks.some((pick) => pick.test.file === 'smoke.spec.ts')).toBe(true);
  });
});

describe('pack and shardArgs', () => {
  const timings = CTX.timings;
  it('packs longest first onto as many shards as the capacity needs', () => {
    const shards = pack(
      [
        t('a.spec.ts', '1'),
        t('b.spec.ts', '2'),
        t('c.spec.ts', '3'),
        t('mpA.spec.ts', 'x', 'multiplayer'),
      ],
      { ...timings, tests: [{ project: 'game', file: 'a.spec.ts', title: '1', seconds: 300 }] },
    );
    expect(shards.map((s) => [s.project, s.tests.length])).toEqual([
      ['game', 1],
      ['game', 2],
      ['multiplayer', 1],
    ]);
  });

  it('names a whole file by its prefix and a part of a file by each title', () => {
    const [shard] = pack([TESTS[1], TESTS[3]], timings);
    const args = shardArgs(shard, TESTS);
    expect(args.files).toEqual(['e2e/crafting.spec.ts', 'e2e/radar.spec.ts']);
    expect(args.grep).toBe(
      '^ ?game crafting\\.spec\\.ts one(?: @[\\w-]+)*$|^ ?game radar\\.spec\\.ts ',
    );
    // A tagged test is still matched: its title string ends in the tag.
    const one = new RegExp(args.grep.split('|')[0]);
    expect(one.test('game crafting.spec.ts one @nightly')).toBe(true);
    expect(one.test('game crafting.spec.ts one more')).toBe(false);
  });
});

describe('scenario ids', () => {
  const block = (id: string, name: string) => `  {\n    id: '${id}',\n    name: '${name}',\n  },\n`;
  const file = (...blocks: string[]) =>
    `const A = 1;\nexport const SCENARIOS = [\n${blocks.join('')}];\n`;

  it('finds the entries that changed, and every scenario when the text around them did', () => {
    const before = file(block('a', 'A'), block('b', 'B'));
    expect(scenarioBlocks(before).blocks.size).toBe(2);
    expect(changedScenarios(before, file(block('a', 'A'), block('b', 'B2')))).toEqual(['b']);
    expect(
      changedScenarios(before, file(block('a', 'A'), block('b', 'B'), block('c', 'C'))),
    ).toEqual(['c']);
    expect(changedScenarios(before, file(block('a', 'A')))).toEqual(['b']);
    expect(changedScenarios(before, before.replace('A = 1', 'A = 2'))).toEqual(['*']);
    expect(changedScenarios(null, before)).toEqual(['*']);
  });
});

describe('the area map against the repository', () => {
  const areas = JSON.parse(readFileSync('tests/areas.json', 'utf8')) as Ctx['areas'];
  const gate = JSON.parse(readFileSync('tests/gate.json', 'utf8')) as Ctx['gate'];
  const tracked = execFileSync('git', ['ls-files'], { encoding: 'utf8' })
    .split('\n')
    .filter(Boolean);

  it('matches every tracked file: a rule or a "nothing" glob', () => {
    const lost = tracked.filter(
      (path) =>
        !matchesAny(path, areas.nothing) &&
        !areas.rules.some((rule) => matchesAny(path, rule.paths)),
    );
    expect(lost).toEqual([]);
  });

  it('reaches every spec file from a rule or a gate list', () => {
    const named = new Set<string>();
    for (const entry of [
      ...areas.rules.flatMap((rule) => rule.specs ?? []),
      ...gate.core,
      ...gate.shell,
    ]) {
      named.add(entry.split(' › ')[0].replace(/^e2e\//, ''));
    }
    const specs = readdirSync('e2e').filter((name) => name.endsWith('.spec.ts'));
    // A spec that is only a changed file of its own selects itself; the ones below are the
    // nightly tier, which the gate never runs.
    const nightlyOnly = new Set([
      'soak.spec.ts',
      'padSoak.spec.ts',
      'torchSoak.spec.ts',
      'bench.spec.ts',
    ]);
    expect(specs.filter((spec) => !named.has(spec) && !nightlyOnly.has(spec))).toEqual([]);
  });

  it('names real spec files only', () => {
    const specs = new Set(readdirSync('e2e'));
    const missing = areas.rules
      .flatMap((rule) => rule.specs ?? [])
      .map((entry) => entry.split(' › ')[0].replace(/^e2e\//, ''))
      .filter((spec) => !specs.has(spec));
    expect(missing).toEqual([]);
  });
});

describe('the replay of the 11 self-inflicted failures (tests/replay-11.json)', () => {
  const results = replay(listSuite());

  it('selects the failing test of at least 8 of the 11', () => {
    expect(results).toHaveLength(11);
    expect(results.filter((result) => result.caught).length).toBeGreaterThanOrEqual(8);
  });

  it('pins the attempts it catches', () => {
    expect(results.filter((r) => r.caught).map((r) => r.run)).toEqual([
      898, 904, 925, 929, 954, 963, 967, 983,
    ]);
  });
});
