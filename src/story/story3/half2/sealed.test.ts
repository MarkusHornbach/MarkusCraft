// Story 3, second half, B6b: the sealed valley: every sentence the storybook says of it, with what shows it true (AC6b.2), and the bowls that only warm (AC6b.4).
import { beforeAll, describe, expect, it } from 'vitest';
import { CampPlanner, campPlanner } from '../../../creatures/camps';
import { CreatureSim } from '../../../creatures/CreatureSim';
import { creatureWorldOf } from '../../../creatures/creaturePhysics';
import { safeLight } from '../../../enemies/safeLight';
import { CHUNK_SIZE } from '../../../game/config';
import { Item } from '../../../items/items';
import { BAR_FLAGS } from '../../../testing/endingSite';
import { EVENING_FLAGS } from '../../../testing/homeGround';
import { type Cell, landMarker, shoreRig } from '../../../testing/landSite';
import { mapContext } from '../../../testing/mapContext';
import { roadRig, roadWorld } from '../../../testing/roadSite';
import { type AfterLever, afterLever, cellsOf, pageOf } from '../../../testing/valleySite';
import { Block, isSolid } from '../../../world/blocks';
import { blockOf } from '../../../world/light/lightRules';
import { layoutOf } from '../../baseLayout';
import { darkAreasOf } from '../../dark';
import { ROAD_ENDED_FLAG, roadFlag } from '../../flags';
import { overlayBlockAt } from '../../layout';
import { ROAD_ENDED, tellOf } from '../../tells';
import { HOME_SLEPT } from '../night';
import { STORY_3 } from '../story3';
import { DOOR_DARK, HALL_IN } from './hall';
import { HALF2 } from './values';
import { CHOSEN, END_OPEN, END_SEALED, ONLY_WARMS } from './voicesEnd';
import { HOME_STAGE_4 } from './voicesRoad';

/** With coverage on a busy runner the hook's ordinary limit was too short once (nightly 52459081666). */
const SETUP_MS = 60_000;

const BEFORE = [...BAR_FLAGS, ...EVENING_FLAGS, HOME_SLEPT];
const SEALED = [...BEFORE, END_SEALED, CHOSEN];
const layout = layoutOf(STORY_3);
const at = (name: string): Cell => landMarker(name, STORY_3).from;
const awakeAreas = (flags: readonly string[]): (string | undefined)[] =>
  darkAreasOf(STORY_3, mapContext({ flags: new Set(flags), gen: 5 })).map((p) => p.area);

/** Every dead lamp above the ground: those of the Delve, the ore hall and the Hall are the dark's, and a player's to light. */
const DEAD_LAMPS: readonly Cell[] = layout.placed
  .filter((p) => !/^(gallery|ore-hall|hall)/.test(p.id))
  .flatMap((p) => cellsOf(p.box))
  .filter((c) => overlayBlockAt(layout, ...c) === Block.KEEPERS_LAMP);
const CUPS = new Set(
  layout.areas.flatMap((a) =>
    (a.open ?? []).filter((o) => o.blocks !== 'any').map((o) => String(o.at)),
  ),
);
const isCup = ([x, y, z]: Cell): boolean => CUPS.has(String([x, y + 1, z]));

/** The land between Lowfire and the Tor, brought in line as the session does it. */
function landWith(flags: readonly string[]): (cell: Cell) => number {
  const { world } = shoreRig({ story: STORY_3, flags });
  const seen = new Set<string>();
  return ([x, y, z]) => {
    const [cx, cz] = [Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE)];
    if (!seen.has(`${cx},${cz}`)) world.generate(cx, cz);
    seen.add(`${cx},${cz}`);
    return world.getBlock(x, y, z);
  };
}

describe('what the storybook says of the sealed valley (AC6b.2)', () => {
  let after: AfterLever;
  beforeAll(() => {
    after = afterLever('left');
  }, SETUP_MS);
  const lampsIn = (from: number, to: number): readonly Cell[] =>
    DEAD_LAMPS.filter(([x]) => x >= from && x <= to);

  // [the sentence, what shows it]
  const table: readonly (readonly [string, () => void])[] = [
    [
      '14: Stone fills the chamber (its side of the bars, not yours).',
      () => {
        const { s } = after;
        const bars = s.marker('bar-room.bars').from[2];
        const inside = cellsOf(s.marker('bar-room.chamber')).filter(([, , z]) => z < bars);
        const pack = String(s.marker('bar-room.pack').from);
        for (const c of inside)
          if (String(c) !== pack) expect(isSolid(s.world.getBlock(...c)), String(c)).toBe(true);
        expect(after.blocks('bar-room.bars')).toContain(Block.IRON_BLOCK);
        expect(new Set(after.blocks('bar-room.last-door'))).toEqual(new Set([Block.WARDSTONE]));
        expect(s.world.verifyLight()).toBe(0);
      },
    ],
    [
      '14: The window goes black.',
      () => {
        // Right behind every pane stands stone, so no cell of the chamber is seen; and little light falls on it.
        for (const [x, y, z] of cellsOf(after.s.marker('bar-room.window'))) {
          expect(after.s.world.getBlock(x, y, z)).toBe(Block.GLASS);
          expect(after.s.world.getBlock(x + 1, y, z)).toBe(Block.STONE);
          expect(blockOf(after.s.world.getLight(x, y, z) ?? 15)).toBeLessThanOrEqual(6);
        }
      },
    ],
    [
      '14: The same stair grows up to the Tor’s crown. (No cairn and no slate there.)',
      () => {
        const fire = after.beside('bar-room.fire', 0, 2);
        expect(after.walks(fire, after.beside('tor-crown.before-door', 0, 0))).toBe(true);
        for (const part of ['cairn-foot', 'cairn-middle', 'cairn-top', 'slate'])
          expect(new Set(after.blocks(`tor-crown.${part}`)), part).toEqual(new Set([Block.AIR]));
      },
    ],
    [
      '14: Every lamp post of the Tor road burns; the lamps of the Works and the two posts at Lowfire burn too. 8: The lamp road burns from the Tor down to the Works, and the posts at Lowfire burn.',
      () => {
        const [before, now] = [landWith(BEFORE), landWith(SEALED)];
        const lamps = DEAD_LAMPS.filter((c) => !isCup(c));
        // Lowfire's two, the gate's four, the yard's nine, the bunkhouse's, the road's three.
        expect(lamps).toHaveLength(2 + 4 + 9 + 1 + 3);
        for (const c of lamps) {
          expect([String(c), before(c)]).toEqual([String(c), Block.KEEPERS_LAMP]);
          expect([String(c), now(c)]).toEqual([String(c), Block.KEEPERS_LAMP_LIT]);
        }
        expect(lampsIn(200, 260).filter((c) => !isCup(c))).toHaveLength(3);
      },
    ],
    [
      '14: No Murkling is left anywhere: the nights at Lowfire are quiet again, and the Undercroft, the gallery and the Hall are empty. 8: No Murkling anywhere.',
      () => {
        for (const half of [[], [HALL_IN[1]], [HALL_IN[2]], [HALL_IN[1], HALL_IN[2]]])
          expect(awakeAreas([...SEALED, ...half])).toEqual([DOOR_DARK]);
        for (const area of ['home-night', 'undercroft', 'window-ledge', 'gallery', 'ore-hall'])
          expect(awakeAreas(BEFORE)).toContain(area);
      },
    ],
    [
      '14: … and can be walked. 8: The dark places can be walked.',
      () => {
        // From the bowl through the Hall and the door, which stays open, into the Bar Room.
        const fire = after.beside('fire-room.fire', 0, 2);
        const { world } = after.s;
        const doors = ['hall-2.door'].flatMap((m) => cellsOf(after.s.marker(m)));
        for (const c of doors) expect(world.getBlock(...c)).toBe(Block.AIR);
        expect(after.walks(fire, after.beside('bar-room.fire', 0, 2))).toBe(true);
      },
    ],
    [
      '14: In the last stretch before the Dusk Door two old lamps burn.',
      () => {
        const { world } = after.s;
        const ground = ['hall-2.stretch', 'hall-2.before-door'].flatMap((m) =>
          cellsOf(after.s.marker(m)),
        );
        const feet = ground.filter(([x, y, z]) => isSolid(world.getBlock(x, y - 1, z)));
        expect(feet.length).toBeGreaterThan(30);
        const dark = feet.filter((c) => !safeLight(world.getLight(...c) ?? 0, false));
        expect(dark).toEqual([]);
        const lit = feet.filter(
          ([x, y, z]) => world.getBlock(x, y - 1, z) === Block.KEEPERS_LAMP_LIT,
        );
        // Two rows of three.
        expect(lit).toHaveLength(6);
      },
    ],
    [
      '14: The fire road ends: a bowl only warms now ("The fire only warms you now. You walk."). 8: The way home is walked.',
      () => {
        expect(after.r.rig.session.fireRoad()?.state).toBe('ended');
        const { rules, locks, fireRoad } = STORY_3;
        expect(tellOf(ROAD_ENDED).text(rules, locks, fireRoad)).toEqual(ONLY_WARMS);
        expect(ONLY_WARMS.en).toBe('The fire only warms you now. You walk.');
      },
    ],
    [
      '14: The newest word on every slate: "You chose her. I do not hate you. It is dark here. Sit by the slate sometimes."',
      () => {
        for (const slate of ['shore.slate', 'delve.slate', 'court.slate', 'fire-room.slate'])
          expect(pageOf(slate, SEALED).newest?.en.join(' '), slate).toBe(
            'You chose her. I do not hate you. It is dark here. Sit by the slate sometimes.',
          );
      },
    ],
    [
      '8: The nights are free again, also at Lowfire. (None of the open valley’s nights.)',
      () => {
        const night = (flags: readonly string[]) =>
          awakeAreas(flags).filter((id) => id?.startsWith('night-') || id?.startsWith('home-'));
        expect(night(SEALED)).toEqual([]);
        expect(night([...BEFORE, END_OPEN])).toHaveLength(1 + HALF2.darkAfterOpen.length);
      },
    ],
  ];
  it.each(table)('%s', (_, shows) => shows());
});

describe('the bowls after the left lever (AC6b.4)', () => {
  const STOPS = STORY_3.fireRoad?.stops ?? [];
  const KNOWN = [...BEFORE, HOME_STAGE_4, ...STOPS.map((s) => roadFlag(s.id))];
  const ENDED = [...KNOWN, END_SEALED, CHOSEN];

  /** Beside a bowl with two pieces of heartwood, all creatures of the land awake round it. */
  function beside(name: string, flags: readonly string[], time: number) {
    const world = roadWorld(undefined, STORY_3, name);
    const [x, y, z] = at(name);
    const [cx, cz] = [Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE)];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) world.light(cx + dx, cz + dz);
    const natural = campPlanner(world.seed, world.gen);
    const sim = new CreatureSim(new CampPlanner(natural.terrain, natural.spawn, undefined, false));
    sim.setTime(time);
    const rig = roadRig({
      ...{ world, story: STORY_3, flags, time, at: name, creatures: sim },
      items: [{ item: Item.HEARTWOOD, count: 2 }],
    });
    rig.goTo(name, 1, 1);
    rig.steps(3);
    sim.setDarkAreas(darkAreasOf(STORY_3, rig.session.conditionContext()));
    const view = creatureWorldOf(world);
    for (let i = 0; i < 60; i++) sim.tick([{ ...rig.pose, id: 0, target: true }], view);
    return { ...rig, use: { kind: 'rest', x, y, z } as const, cell: [x, y, z] as const };
  }
  const empty = { selectedSlot: 5 };

  it.each(STOPS.map((s) => [s.id, s.at] as const))(
    '%s: no journey, said once; it binds, warms and gives sleep as before',
    (id, name) => {
      const [x, y, z] = at(name);
      const other = STOPS.find((s) => s.id !== id)?.id ?? '';
      const before = beside(name, KNOWN, 0.2);
      expect(before.session.fireRoad()?.state).toBe('open');
      const r = beside(name, ENDED, 0.2);
      expect(r.session.fireRoad()?.state).toBe('ended');
      expect(r.submit({ kind: 'travel', x, y, z, to: other })).toEqual({
        ok: false,
        reason: 'noRoad',
      });
      expect(r.told).not.toContain(ROAD_ENDED);

      // Heartwood in the hand feeds it, as with the road.
      r.session.replaceRecord({ ...r.session.record, health: 5 });
      before.session.replaceRecord({ ...before.session.record, health: 5 });
      const fed = r.submit(r.use);
      expect(fed).toEqual(before.submit(before.use));
      expect(fed).toMatchObject({ ok: true, fire: 'fed' });
      expect(r.session.record.respawn).toEqual([x, y, z]);
      expect(r.told.filter((code) => code === ROAD_ENDED)).toHaveLength(1);
      expect(before.told).not.toContain(ROAD_ENDED);
      expect(r.has(ROAD_ENDED_FLAG)).toBe(true);
      r.submit(r.use);
      expect(r.told.filter((code) => code === ROAD_ENDED)).toHaveLength(1);

      // By night one lies down, with an empty hand; also at home, where no lamp of the player stands.
      const night = beside(name, ENDED, 0.6);
      night.session.replaceRecord({ ...night.session.record, ...empty });
      expect(night.submit(night.use)).toMatchObject({ ok: true, rest: 'resting' });
    },
  );

  it('the night at home asks for no ring of light any more', () => {
    const rests = (flags: readonly string[]) => {
      const r = beside('shore.fire', flags, 0.6);
      r.session.replaceRecord({ ...r.session.record, ...empty });
      return r.submit(r.use);
    };
    expect(rests(KNOWN)).toMatchObject({ ok: true, rest: 'dark' });
    expect(rests(ENDED)).toMatchObject({ ok: true, rest: 'resting' });
  });
});
