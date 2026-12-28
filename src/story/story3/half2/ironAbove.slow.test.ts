// Story 3, second half, B2 (AC2.2, AC2.3): chapter 8 past the gallery, dug down from above; what the built gallery costs.
import { describe, expect, it } from 'vitest';
import { Item } from '../../../items/items';
import { GALLERY_HEALTH } from '../../../testing/hallRun';
import { galleryLine } from '../../../testing/hallTables';
import { playIron } from '../../../testing/ironRun';
import { TASK_2 } from './book';

const SEED = 1346;
const RUNS = 40;

describe('down from above (AC2.2)', () => {
  it.each([1, 2, 3, 4, 5])(
    'beginning %i: a shaft beside the hall, a torch before each step, the sword, up again',
    (seed) => {
      const { bot, points } = playIron(seed, 'above');
      expect(bot.session.progress.done).toContain(TASK_2.sword);
      expect(bot.count(Item.IRON_SWORD)).toBe(1);
      expect(bot.health.died).toBeNull();
      expect(points[1]).toBeGreaterThanOrEqual(390);
      expect(bot.world.verifyLight()).toBe(0);
    },
    60_000,
  );
});

describe('what the built gallery costs (AC2.3)', () => {
  const line = (food: number, real?: true) =>
    galleryLine('careful', { health: GALLERY_HEALTH, food, heartwood: 0 }, SEED, RUNS, real);

  it('with six pieces of food the careful come out; as much is lost as in the plain gallery', () => {
    const [built, plain] = [line(6, true), line(6)];
    expect(built.arrived).toBe(1);
    expect(Math.max(built.deathsIn, built.diedOut)).toBeLessThanOrEqual(0.1);
    built.lost.forEach((lost, i) =>
      expect(Math.abs(lost - (plain.lost[i] ?? NaN))).toBeLessThanOrEqual(3),
    );
  }, 60_000);

  it('without food most turn back or die', () => {
    const { deathsIn, diedOut } = line(0, true);
    expect(deathsIn + diedOut).toBeGreaterThanOrEqual(0.6);
  }, 60_000);
});
