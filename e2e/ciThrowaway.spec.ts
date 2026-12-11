// THROWAWAY (Test 1a, AC1.5): fails on its first attempt, passes on the retry.
import { expect, test } from './fixtures';

test('throwaway: passes only on the retry', async ({}, testInfo) => {
  expect(testInfo.retry).toBeGreaterThanOrEqual(1);
});
