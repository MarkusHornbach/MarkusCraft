// Story 3, second half, B4: played. From full stores through the court down to the fire room and home, alone and as two, and a night by the bowl under the Tor.
import { describe, expect, it } from 'vitest';
import { levelOf } from '../../../progress/progress';
import { fightEntry } from '../../../bot/fight';
import { countItems } from '../../../items/inventory';
import { Item } from '../../../items/items';
import { playCourt, playCourtPair } from '../../../testing/courtRun';
import { bowlOf } from '../../../testing/roadRun';
import { shoreRig } from '../../../testing/landSite';
import { mapContext } from '../../../testing/mapContext';
import { saved } from '../../../testing/oldWorlds';
import { decoded, openOld } from '../../../testing/openOld';
import { encodeMeta } from '../../../save/saveFormat';
import { NO_TARGET } from '../../../creatures/brain';
import { SpeciesId } from '../../../creatures/species';
import { campPlanner } from '../../../creatures/camps';
import { CREATURE_TICK_MS, CreatureSim } from '../../../creatures/CreatureSim';
import { creatureWorldOf } from '../../../creatures/creaturePhysics';
import { layoutOf } from '../../baseLayout';
import { storyCampsHolding } from '../../camps';
import { darkAreasOf } from '../../dark';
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
const NIGHT = 0.75;

/** The land round the court, wider than anything hostile there looks. */
function eachChunk(ring: number, visit: (cx: number, cz: number) => void): void {
  for (let cz = -5 - ring; cz <= ring; cz++)
    for (let cx = 14 - ring; cx <= 21 + ring; cx++) visit(cx, cz);
}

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

      // Saved, and loaded by night: the same place, the gate open, no key.
      const stored = saved('court', bot, [], STORY_3_FULL);
      const meta = encodeMeta({ ...decoded(stored).meta, time: NIGHT });
      const loaded = openOld({ ...stored, meta }, STORY_3_FULL);
      expect(loaded.pose).toEqual({ x: bot.pose.x, y: bot.pose.y, z: bot.pose.z });
      expect([loaded.notices, loaded.page]).toEqual([[], null]);
      const { world, session: later, pose } = loaded;
      expect(later.flags.has(GATE_OPEN)).toBe(true);
      expect(countItems(later.record.slots, Item.TOR_KEY)).toBe(0);
      const [x, y, z] = bowlOf('tor');
      expect(loaded.block(x, y, z)).toBe(Block.CAMPFIRE);

      // A minute of quiet there, with every camp and dark area of the story.
      eachChunk(1, (cx, cz) => world.generate(cx, cz));
      eachChunk(0, (cx, cz) => {
        world.light(cx, cz);
      });
      const context = mapContext({ gen: 5, flags: later.flags });
      const sim = new CreatureSim(campPlanner(STORY_3_FULL.seed, world.gen));
      sim.setTime(NIGHT);
      sim.setStoryCamps(
        storyCampsHolding(STORY_3_FULL.camps ?? [], layoutOf(STORY_3_FULL), context),
      );
      sim.setDarkAreas(darkAreasOf(STORY_3_FULL, context));
      const view = creatureWorldOf(world);
      for (let ms = 0; ms < 60_000; ms += CREATURE_TICK_MS) {
        sim.tick([{ ...pose, id: 0, target: true }], view);
        for (const c of sim.creatures.slice(0, sim.count))
          if (c.species.hostile) {
            // The Hall's own pack waits in its dark (B5a): it comes no nearer, and is after nobody here.
            expect(c.targetId).toBe(NO_TARGET);
            if (c.species.id !== SpeciesId.MURKLING)
              expect(Math.hypot(c.x - x, c.z - z)).toBeGreaterThan(QUIET);
          }
      }

      const again = shoreRig({
        ...{ world, story: STORY_3_FULL, record: later.record, progress: later.progress },
        flags: [...later.flags],
      });
      Object.assign(again.pose, pose);
      again.at(NIGHT);
      expect(again.said).toEqual([]);
      // The list opens with a use that only binds; "Sleep" on it is the plain rest.
      expect(again.submit({ kind: 'rest', x, y, z, bind: true })).toBe('ok');
      expect(again.submit({ kind: 'rest', x, y, z })).toBe('ok');
      expect(again.rests.at(-1)).toBe('resting');

      expect(walker.timeHome()).toBeLessThanOrEqual(HOME_MS);
      expect(bot.world.verifyLight()).toBe(0);
    },
    60_000,
  );

  it.each([1, 2, 3])(
    'as two, beginning %i: both fight, both use the bowl, both are at home',
    async (seed) => {
      const { runner, rig, guest, companion } = await playCourtPair(seed);
      const { client } = guest;
      expect(guest.ends).toEqual([]);
      expect(companion.deaths).toEqual([]);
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
