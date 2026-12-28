// Story 3, second half, B4: played. From full stores through the court down to the fire room and home, alone and as two, and a night by the bowl under the Tor.
import { describe, expect, it } from 'vitest';
import { levelOf } from '../../../progress/progress';
import { fightEntry } from '../../../bot/fight';
import { countItems } from '../../../items/inventory';
import { Item } from '../../../items/items';
import { playCourt, playCourtPair } from '../../../testing/courtRun';
import { bowlOf } from '../../../testing/roadRun';
import { landWorld, shoreRig } from '../../../testing/landSite';
import { Block } from '../../../world/blocks';
import { roadFlag } from '../../flags';
import { storyTables } from '../../story';
import { TASK_2 } from './book';
import { STORY_3_FULL } from './full';
import { HALF2 } from './values';
import { GATE_OPEN } from './voicesTor';

/** Nothing hostile this near to the bowl (AC4.6). */
const QUIET = 12;
const HOME_MS = 20_000;

describe('from the stores to the fire room and home (AC4.6)', () => {
  it.each([1, 2, 3, 4, 5])(
    'beginning %i: the fight, two pieces of heartwood, the gate, the bowl, home; saved there it is quiet, and by night one sleeps',
    (seed) => {
      const walker = playCourt(seed);
      const { bot } = walker;
      const { session } = bot;
      const fight = fightEntry(bot.enemies, bot.task);
      expect([fight.kills >= HALF2.court.count, fight.giveUps]).toEqual([true, 0]);
      expect(walker.heartwood).toBe(2);
      expect(session.record.xp).toBe(470);
      expect(levelOf(session.record.xp, storyTables(STORY_3_FULL))).toBe(7);
      expect(session.progress.done).toContain(TASK_2.gate);
      expect(session.flags.has(roadFlag('tor'))).toBe(true);

      // Saved and loaded: the same place, the gate open, no key; a minute of quiet.
      const pose = { ...bot.pose };
      const world = landWorld(bot.world, STORY_3_FULL);
      for (let cz = -5; cz <= 0; cz++) for (let cx = 15; cx <= 21; cx++) world.generate(cx, cz);
      const again = shoreRig({
        ...{ world, story: STORY_3_FULL, record: session.record, progress: session.progress },
        flags: [...session.flags],
      });
      Object.assign(again.pose, pose);
      again.at(0.75);
      expect({ ...again.pose }).toEqual(pose);
      expect([again.has(GATE_OPEN), again.said]).toEqual([true, []]);
      expect(world.getBlock(...bowlOf('tor'))).toBe(Block.CAMPFIRE);
      expect(countItems(again.session.record.slots, Item.TOR_KEY)).toBe(0);
      const [x, y, z] = bowlOf('tor');
      // The list opens with a use that only binds; "Sleep" on it is the plain rest.
      expect(again.submit({ kind: 'rest', x, y, z, bind: true })).toBe('ok');
      expect(again.submit({ kind: 'rest', x, y, z })).toBe('ok');
      expect(again.rests.at(-1)).toBe('resting');
      for (let s = 0; s < 60; s++) {
        bot.pass(1000);
        const sim = bot.startCreatures();
        for (const c of sim.creatures.slice(0, sim.count))
          if (c.species.hostile) expect(Math.hypot(c.x - x, c.z - z)).toBeGreaterThan(QUIET);
      }

      expect(walker.timeHome()).toBeLessThanOrEqual(HOME_MS);
      expect(bot.world.verifyLight()).toBe(0);
    },
    60_000,
  );

  it.each([1, 2, 3])(
    'as two, beginning %i: both fight, both use the bowl, both are at home',
    async (seed) => {
      const { runner, rig, guest } = await playCourtPair(seed);
      const { client } = guest;
      expect(guest.ends).toEqual([]);
      expect(rig.host.progress.done).toContain(TASK_2.gate);
      expect([rig.host.local.record.xp, client.record.xp]).toEqual([470, 470]);
      for (const flag of [GATE_OPEN, roadFlag('tor')])
        expect([rig.host.flags.has(flag), client.flags.has(flag)]).toEqual([true, true]);
      const last = guest.answers.at(-1)?.result;
      if (!last?.ok || !last.travel) throw new Error('the guest does not get home');
      const struck = guest.answers.filter((a) => a.result.ok && a.result.creature);
      expect(struck.length).toBeGreaterThan(0);
      runner.travel('shore');
      const [x, , z] = bowlOf('shore');
      expect(Math.hypot(last.travel.x - x, last.travel.z - z)).toBeLessThan(3);
      expect(runner.bot.world.verifyLight()).toBe(0);
    },
    60_000,
  );
});
