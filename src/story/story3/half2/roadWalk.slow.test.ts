// Story 3, second half, B3: played. From the sword to full stores, from every bowl to every other one, alone and as two, and the ways home.
import { describe, expect, it } from 'vitest';
import { levelOf } from '../../../progress/progress';
import { bowlOf, OTHER_ROUND, playRoad, playRoadPair, ROUND } from '../../../testing/roadRun';
import { storyTables } from '../../story';
import { roadFlag } from '../../flags';
import { landMarker } from '../../../testing/landSite';
import { TASK_2 } from './book';
import { STORY_3_FULL } from './full';
import { HALF2 } from './values';

/** AC3.2. The tunnel, the gallery and the ore hall lie farther: their times are in the report. */
const HOME_MS = 20_000;
const WAKES_WITHIN = 48;
const STOPS = HALF2.road.stops;

describe('the fire road, walked (AC3.2, AC3.4, AC3.5)', () => {
  it('alone: 395 points, level 6, six journeys, quiet at home by day, each way home in 20 s', () => {
    const walker = playRoad(1);
    const { bot } = walker;
    const { session } = bot;
    expect(session.record.xp).toBe(395);
    expect(levelOf(session.record.xp, storyTables(STORY_3_FULL))).toBe(6);
    expect(session.progress.done).toContain(TASK_2.stores);
    expect(walker.landings.map((l) => l.id)).toEqual(ROUND);
    // Every ordered pair of stops, once.
    const ways = ROUND.map((to, i) => `${ROUND[i - 1] ?? STOPS[0]} ${to}`);
    expect(new Set(ways).size).toBe(STOPS.length * (STOPS.length - 1));
    expect(ways).toHaveLength(STOPS.length * (STOPS.length - 1));
    for (const { off, health } of walker.landings) {
      expect(off).toBeLessThan(2);
      expect(health).toBe(bot.fullHealth);
    }

    // Beside the bowl for a minute, by day.
    const [bx, , bz] = bowlOf('shore');
    let seen = 0;
    for (let s = 0; s < 60; s++) {
      bot.pass(1000);
      const sim = bot.startCreatures();
      for (const c of sim.creatures.slice(0, sim.count)) {
        seen++;
        if (Math.hypot(c.x - bx, c.z - bz) > WAKES_WITHIN) continue;
        expect([c.species.hostile, c.x, c.z]).toEqual([false, c.x, c.z]);
      }
    }
    expect(seen).toBeGreaterThan(0);

    const times: Record<string, number> = {};
    const home = (from: string): void => {
      times[from] = Math.max(times[from] ?? 0, walker.timeHome());
    };
    for (let i = 1; i <= 8; i++) {
      walker.standRound('delve.slate', i, 8, 24);
      home('round the wheel tower');
      walker.standRound('gate.start', i, 4, 24);
      home('round the Waygate');
    }
    walker.standAt(landMarker('shaft.foot', STORY_3_FULL).from);
    home('the foot of the shaft');
    for (const [from, ms] of Object.entries(times))
      expect([from, ms <= HOME_MS]).toEqual([from, true]);
    expect(bot.world.verifyLight()).toBe(0);
  }, 60_000);

  it('as two in a room: each travels alone, the bowls one used are known to both', async () => {
    const { runner, rig, guest, visits } = await playRoadPair(1);
    expect(runner.landings.map((l) => l.id)).toEqual(ROUND);
    expect(visits.map((v) => v.id)).toEqual(OTHER_ROUND);
    for (const { off } of [...visits, ...runner.landings]) expect(off).toBeLessThan(2);
    for (const { health } of runner.landings) expect(health).toBe(runner.bot.fullHealth);
    expect(guest.answers.filter((a) => !a.result.ok)).toEqual([]);
    for (const id of STOPS.slice(1)) expect(guest.client.flags.has(roadFlag(id))).toBe(true);
    expect(rig.host.progress.done).toContain(TASK_2.stores);
    expect(rig.host.local.record.xp).toBe(395);
    expect(guest.client.record.xp).toBe(395);
    expect(runner.bot.world.verifyLight()).toBe(0);
  }, 60_000);
});
