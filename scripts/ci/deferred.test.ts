// Tests of the deferred rule's dispatch (Chain 1).
import { describe, expect, it } from 'vitest';
import { deferredLines, shardsFor } from './deferred.mjs';

const test = (file: string, title: string, tags: string[] = []) => ({ file, title, tags });
const SUITE = [
  test('a.spec.ts', 'one'),
  test('a.spec.ts', 'two'),
  test('b.spec.ts', 'one'),
  test('b.spec.ts', 'two'),
  test('c.spec.ts', 'one'),
  test('c.spec.ts', 'two'),
  test('c.spec.ts', 'soak', ['nightly']),
];
const all = (file: string) => [`e2e/${file} › one`, `e2e/${file} › two`];

describe('deferredLines', () => {
  it('names a whole file once, a part of a file and a file with nightly tests by title', () => {
    const deferred = [...all('a.spec.ts'), 'e2e/b.spec.ts › two', ...all('c.spec.ts')];
    expect(deferredLines(deferred, SUITE)).toEqual([
      'e2e/a.spec.ts',
      'e2e/b.spec.ts › two',
      'e2e/c.spec.ts › one',
      'e2e/c.spec.ts › two',
    ]);
  });

  it('refuses a test this checkout does not have (a plan of another commit)', () => {
    expect(() => deferredLines(['e2e/a.spec.ts › gone'], SUITE)).toThrow('not in this checkout');
  });
});

it('shardsFor: one shard for ten minutes of tests, sixteen at most', () => {
  expect([0, 600, 601, 1e6].map(shardsFor)).toEqual([1, 1, 2, 16]);
});
