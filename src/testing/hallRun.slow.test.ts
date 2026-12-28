// The player of the plain hall against the dark-run simulator, and a few whole runs (Story 3 A6).
import { describe, expect, it } from 'vitest';
import { darkReadout } from '../combat/darkRun';
import { HALL_ROWS, type HallRow } from '../story/story3/half2/hall';
import { Item } from '../items/items';
import { HALL_PLAYERS } from './hallBody';
import { runHallPair, runRealHallPair } from './hallPair';
import { type HallSpec, runCrossing, runGallery, runHall, runRealHall } from './hallRun';
import {
  type Line,
  UNITS,
  type Unit,
  doorUnits,
  formatLines,
  hallLine,
  playUnit,
} from './hallTables';
import { NICHE_SHIFTS, plainHall } from './plainHall';

const SEED = 1346;
const mean = (list: readonly number[]): number => list.reduce((n, x) => n + x, 0) / list.length;
const START = { health: 32, food: 3, heartwood: 0 };

// Armed the plain hall differs: there the cost hangs on where the niches lie (the report's table).
describe('single stretches (AC6.1)', () => {
  it.each([4, 7, 9] as const)(
    '%i dark steps in the old dark hall cost what the dark-run simulator says',
    (steps) => {
      for (const weapon of [null, Item.STONE_SWORD, Item.IRON_SWORD]) {
        const runs = Array.from({ length: 40 }, (_, i) =>
          runCrossing({ steps, weapon, way: 'lit', old: true }, SEED, i),
        );
        expect(new Set(runs.map((r) => r.dark))).toEqual(new Set([steps]));
        const known = darkReadout({ steps, gait: 'sprint', weapon }, SEED, 40).meanLost;
        expect(Math.abs(mean(runs.map((r) => r.lost)) - known)).toBeLessThanOrEqual(0.5);
      }
    },
  );

  it.each([4, 7, 9] as const)('%i dark steps cost the same in the plain hall unarmed', (steps) => {
    const known = darkReadout({ steps, gait: 'sprint', weapon: null }, SEED, 40).meanLost;
    const runs = Array.from({ length: 2 * NICHE_SHIFTS.length }, (_, i) =>
      runCrossing({ steps, weapon: null, way: 'there' }, SEED, i),
    );
    expect(Math.abs(mean(runs.map((r) => r.lost)) - known)).toBeLessThanOrEqual(0.5);
  });
});

describe('a whole run', () => {
  it('goes through the door, bitten in the dark only, and leaves the light right', () => {
    for (const player of HALL_PLAYERS) {
      const spec: HallSpec = { rows: ['middle 2 × 9 + moss', 'aisle 3 × 6'], player, start: START };
      const run = runHall(spec, SEED, 1);
      expect(run.through).toBe(true);
      expect(run.end?.health).toBeGreaterThan(0);
      expect(run.safeBites).toBe(0);
      // Two cups of the second half stay dark behind the one flame, and the last torch comes along.
      expect(run.torches).toBeGreaterThan(0);
      expect(plainHall(...spec.rows, 1).world.verifyLight()).toBe(0);
    }
  });

  it('starts at the rest room again after a death in the second half, and gives up in the end', () => {
    const spec: HallSpec = {
      ...{ rows: ['aisle 4 × 4', 'aisle 4 × 4'], player: 'runs' },
      start: { health: 16, food: 0, heartwood: 0 },
    };
    const run = runHall(spec, SEED, 0);
    expect(run.deaths[0]).toBe(0);
    expect(run.deaths[1]).toBeGreaterThan(0);
    expect(run.rest).not.toBeNull();
  });

  it('is the same twice, whatever ran before it (AC6.3)', () => {
    const spec: HallSpec = {
      ...{ rows: ['aisle 3 × 6', 'middle 2 × 7'], player: 'hasty' },
      start: { health: 16, food: 6, heartwood: 2 },
    };
    const first = hallLine(spec, SEED, 6);
    expect(runHall(spec, SEED, 5)).toEqual(runHall(spec, SEED, 5));
    runGallery('runs', { health: 28, food: 3, heartwood: 0 }, SEED, 3);
    expect(hallLine(spec, SEED, 6)).toEqual(first);
  });
});

it('the gallery is walked in with stone and out with iron', () => {
  const run = runGallery('careful', { health: 28, food: 6, heartwood: 0 }, SEED, 0);
  expect(run).toMatchObject({ arrived: true, diedOut: false });
  expect(run.lost[0]).toBeGreaterThan(0);
});

it('gallery, single runs and the pair are the same twice as well (AC6.3)', async () => {
  const units = UNITS.filter((u) => u.kind !== 'hall');
  const play = async (list: readonly Unit[]): Promise<Line[]> => {
    const lines: Line[] = [];
    for (const u of list) lines.push(...(await playUnit(u, SEED, 1)));
    return lines;
  };
  const one = formatLines(await play(units));
  // In any order, as several processes hand them in.
  expect(formatLines(await play([...units].reverse()))).toBe(one);
});

it('a careful host and a hasty guest pass the rows of the storybook (AC6.5)', async () => {
  for (const row of ['aisle 4 × 4', 'middle 2 × 9'] as const)
    for (let i = 0; i < 2; i++)
      expect(await runHallPair([row, row], START, SEED, i)).toMatchObject({
        host: true,
        guest: true,
      });
});

it('the tables name every row pair, player and start they were given', async () => {
  const lines = await playUnit(
    { kind: 'hall', rows: ['aisle 4 × 4', 'aisle 4 × 4'], player: 'careful' },
    SEED,
    2,
  );
  expect(lines).toHaveLength(13);
  const text = formatLines(lines);
  expect(text).toContain('### careful: 32 health, 6 food, 2 heartwood');
  expect(text).toContain('### careful: 26 health, 3 food');
  expect(text).toContain('Bites in safe light in the hall: 0');
});

it('plays the planned rows from what test players bring, alone and as two (Story 3 B4b, AC4b.3)', async () => {
  const median = { health: 32, food: 3, heartwood: 4, torches: 17 };
  const poorest = { health: 32, food: 0, heartwood: 2, torches: 9 };
  const units = doorUnits([
    { kind: 'careful', runs: 20, median, poorest },
    { kind: 'pair', runs: 10, median, poorest },
  ]);
  expect(units).toHaveLength(4);
  const lines: Line[] = [];
  for (const u of units) lines.push(...(await playUnit(u, SEED, 2)));
  // Alone each start is played by a careful and a hasty player.
  expect(lines.map((l) => l.kind)).toEqual([
    ...['door', 'door', 'door', 'door', 'door-pair', 'door-pair'],
  ]);
  for (const l of lines)
    if (l.kind === 'door') expect(l.hall.torchesMost).toBeLessThanOrEqual(l.torches);
  const text = formatLines(lines);
  expect(text).toMatch(/\| careful, poorest quarter \| 32 health, 0 food, 2 heartwood \| hasty \|/);
  expect(text).toMatch(/\| pair, poorest quarter \| 32 health, 0 food, 2 heartwood \| 2 \|/);
});

describe('the Hall as built, from the fire room through its door (Story 3 B5a, AC5a.3; B5b, AC5b.6)', () => {
  const FED = { health: 32, food: 6, heartwood: 0 };
  // Forty runs a line are the report's; here each beginning once.
  const lost = (player: 'careful' | 'hasty', row: HallRow): number => {
    const runs = [0, 1, 2, 3, 4].map((i) =>
      runRealHall({ rows: [row, row], player, start: FED }, SEED, i),
    );
    for (const run of runs) {
      expect(run).toMatchObject({ through: true, deaths: [0, 0], safeBites: 0 });
      expect(run.lost[0]).toBeGreaterThan(0);
      expect(run.lost[1]).toBeGreaterThan(0);
    }
    // The stretch to the door with the last torch in the bag.
    const door = mean(runs.map((r) => r.lost[2]));
    expect(door).toBeGreaterThanOrEqual(6);
    expect(door).toBeLessThanOrEqual(11);
    return mean(runs.map((r) => r.lost[0] + r.lost[1]));
  };

  it('nobody dies from 32 health with 6 food, and both rows cost the careful about the same', () => {
    for (const row of HALL_ROWS) lost('hasty', row);
    const [middle, aisle] = HALL_ROWS.map((row) => lost('careful', row));
    expect(Math.abs(middle - aisle)).toBeLessThanOrEqual(5);
  });

  it('a careful host and a hasty guest pass both rows', async () => {
    for (const row of HALL_ROWS)
      expect(await runRealHallPair([row, row], START, SEED, 0)).toMatchObject({
        host: true,
        guest: true,
      });
  });

  it('its tables name the rows, the players and who died', async () => {
    const units: Unit[] = [
      { kind: 'real-hall', rows: ['aisle', 'middle'], player: 'careful' },
      { kind: 'real-pair', row: 'aisle' },
    ];
    const lines: Line[] = [];
    for (const u of units) lines.push(...(await playUnit(u, SEED, 1)));
    const text = formatLines(lines);
    expect(text).toContain('### careful, the Hall as built: 32 health, 6 food');
    expect(text).toContain('Died on the way: aisle / middle 0 %');
    expect(text).toContain('## A pair in the Hall as built');
  });
});
