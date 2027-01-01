// Story 3, second half, B6a: the open valley: every sentence the storybook says of it, with what shows it true (AC6a.2), and its four dark places by night and by day (AC6a.4).
import { beforeAll, describe, expect, it } from 'vitest';
import type { CreatureWorld } from '../../../creatures/creaturePhysics';
import { creatureWorldOf } from '../../../creatures/creaturePhysics';
import { CHUNK_SIZE } from '../../../game/config';
import { safeLight } from '../../../enemies/safeLight';
import { Item } from '../../../items/items';
import { BAR_FLAGS } from '../../../testing/endingSite';
import { EVENING_FLAGS } from '../../../testing/homeGround';
import { DAY, NIGHT, ground, simOf } from '../../../testing/homeNights';
import { type Cell, landMarker, landWorld } from '../../../testing/landSite';
import { mapContext } from '../../../testing/mapContext';
import { type AfterLever, afterLever, cellsOf, pageOf } from '../../../testing/valleySite';
import { Block, isSolid } from '../../../world/blocks';
import type { World } from '../../../world/World';
import { darkAreasOf } from '../../dark';
import { fullStory } from './full';
import { HOME_SLEPT } from '../night';
import { FIRST_HALF } from '../half1';
import { STORY_3 } from '../story3';
import { inBox } from '../../areas';
import type { Story } from '../../story';
import { HALF2, type OpenDark } from './values';
import { CHOSEN, END_OPEN } from './voicesEnd';

/** With coverage on a busy runner the hook's ordinary limit was too short once (nightly 52459081666). */
const SETUP_MS = 60_000;

const OPEN = [...BAR_FLAGS, ...EVENING_FLAGS, HOME_SLEPT, END_OPEN, CHOSEN];
const awakeIn = (flags: readonly string[], story = STORY_3): readonly (string | undefined)[] => {
  const ctx = mapContext({ flags: new Set(flags), gen: 5 });
  return darkAreasOf(story, ctx).map((p) => p.area);
};
const PLACES: readonly OpenDark[] = ['brow', 'works', 'stones', 'tor'];

describe('what the storybook says of the open valley (AC6a.2)', () => {
  let after: AfterLever;
  beforeAll(() => {
    after = afterLever('right');
  }, SETUP_MS);
  const blocks = (name: string): number[] => after.blocks(name);
  const walks = (from: Cell, to: Cell): boolean => after.walks(from, to);
  const beside = (name: string, dx: number, dz: number): Cell => after.beside(name, dx, dz);

  // [the sentence, what shows it]
  const table: readonly (readonly [string, () => void])[] = [
    [
      '14: The bars are gone, the last door stands open.',
      () => {
        for (const name of ['bar-room.bars', 'bar-room.last-door'])
          expect(new Set(blocks(name)), name).toEqual(new Set([Block.AIR]));
        const inside = beside('bar-room.pack', 0, 1);
        expect(walks(beside('bar-room.fire', 0, 2), inside)).toBe(true);
      },
    ],
    [
      '14: The chamber is empty: the bed, the cold fire ring, Merrin’s pack (8 emberglass, 2 salve moss, her stone pickaxe).',
      () => {
        const all = blocks('bar-room.chamber');
        expect(all).toContain(Block.TUFT_BLOCK);
        expect(all.filter((b) => b === Block.CHEST)).toHaveLength(1);
        expect(all).not.toContain(Block.CAMPFIRE);
        const [x, y, z] = after.r.cell('bar-room.pack');
        const slots = (after.s.world.getState(x, y, z)?.slots ?? []).filter((v) => v !== null);
        expect(slots.map((v) => [v.item, v.count])).toEqual([
          [Block.EMBERGLASS, 8],
          [Item.SALVE_MOSS, 2],
          [Item.STONE_PICKAXE, 1],
        ]);
        after.r.goTo('bar-room.pack', 0, 1);
        expect(after.r.rig.submit({ kind: 'openChest', x, y, z })).toBe('ok');
      },
    ],
    [
      '14: A stair grows from the Bar Room up to the Tor’s crown (the lever takes the stone away).',
      () => {
        expect(walks(beside('bar-room.fire', 0, 2), beside('tor-crown.before-door', 0, 0))).toBe(
          true,
        );
      },
    ],
    [
      '14: There, in the sun, stands a fresh cairn of the Works’ cut stone, and a slate beside it. 8: A cairn stands in the sun on the Tor.',
      () => {
        for (const part of ['cairn-foot', 'cairn-middle', 'cairn-top'])
          expect(new Set(blocks(`tor-crown.${part}`)), part).toEqual(new Set([Block.STONE_BRICKS]));
        expect(blocks('tor-crown.slate')).toEqual([Block.SLATE]);
        const [x, y, z] = after.r.cell('tor-crown.cairn-top');
        expect(((after.s.world.getLight(x, y + 1, z) ?? 0) >> 4) & 15).toBe(15);
        expect(after.s.world.verifyLight()).toBe(0);
      },
    ],
    [
      '14: "I carried her up … Outside I have no need of words." is the newest word on every slate from now on.',
      () => {
        const word = pageOf('court.slate', OPEN).newest;
        expect(word?.en.join(' ')).toBe(
          'I carried her up, stone by stone, as I promised. She is in the light now. Thank you. I will not write again. Outside I have no need of words.',
        );
        // Its own slate says it once.
        const own = pageOf('tor-crown.slate', OPEN);
        expect([own.lines, own.newest]).toEqual([word, undefined]);
        // Before the lever it is nowhere.
        const before = OPEN.filter((f) => f !== END_OPEN && f !== CHOSEN);
        expect(pageOf('court.slate', before).newest).not.toEqual(word);
      },
    ],
    [
      '14: Murklings now come at night to five places. 8: around Lowfire, the Brow, the Works’ gate, the Eight Stones and the foot of the Tor. (The player’s lamps are the wall, Merrin’s emberglass the first of them: "none where it is lit" below.)',
      () => {
        const before = OPEN.filter((f) => f !== END_OPEN);
        const more = awakeIn(OPEN).filter((id) => !awakeIn(before).includes(id));
        expect(more).toEqual(PLACES.map((p) => `night-${p}`));
        expect(awakeIn(OPEN)).toContain('home-night');
        // Who asks for none keeps Lowfire's.
        const none = { ...fullStory({ ...HALF2, darkAfterOpen: [] }), id: 'story-3-no-night' };
        expect(awakeIn(OPEN, none)).toEqual(awakeIn(before, none));
      },
    ],
    [
      '14: The lamp posts stay dead. The fire road stays open.',
      () => {
        for (const id of ['post-a', 'post-b', 'post-c'])
          expect(blocksIn(`${id}.post`)).not.toContain(Block.KEEPERS_LAMP_LIT);
        expect(STORY_3.appearing?.filter((a) => String(a.at).startsWith('post-'))).toEqual([]);
        expect(after.r.rig.session.fireRoad()?.state).toBe('open');
      },
    ],
    [
      '8: The player’s house is the one place that was already safe.',
      () => {
        // The nights at Lowfire are the first half's own, unchanged: who has lit them needs nothing more.
        const home = (story: Story) =>
          darkAreasOf(story, mapContext({ flags: new Set(OPEN), gen: 5 })).filter((d) =>
            d.area?.startsWith('home-'),
          );
        expect(home(STORY_3)).toEqual(home(FIRST_HALF));
        expect(home(STORY_3)).toHaveLength(1);
        const lowfire = landMarker('shore.fire', STORY_3).from;
        for (const place of darkAreasOf(STORY_3).filter((d) => d.area?.startsWith('night-')))
          for (const box of place.ground) expect(inBox(box, ...lowfire)).toBe(false);
      },
    ],
    [
      '8: The Hall can be walked to the end, the chamber stands open.',
      () => {
        // The door's own rule: `half2/duskDoor.test.ts`. Open, it is one way from the bowl to the pack.
        const door = cellsOf(after.s.marker('hall-2.door'));
        const was = door.map((c) => after.s.world.getBlock(...c));
        for (const c of door) after.s.world.setBlock(...c, Block.AIR);
        expect(walks(beside('fire-room.fire', 0, 2), beside('bar-room.pack', 0, 1))).toBe(true);
        door.forEach((c, i) => after.s.world.setBlock(...c, was[i]));
      },
    ],
  ];
  it.each(table)('%s', (_, shows) => shows());

  const land = landWorld(undefined, STORY_3);
  function blocksIn(name: string): number[] {
    return cellsOf(landMarker(name, STORY_3)).map(([x, y, z]) => {
      land.generate(Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE));
      return land.getBlock(x, y, z);
    });
  }
});

describe('the four dark places (AC6a.4)', () => {
  /** The chunks a player at a column sees, lit. */
  function siteAt([x, z]: readonly [number, number]): { world: World; view: CreatureWorld } {
    const world = landWorld(undefined, STORY_3);
    const [cx, cz] = [Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE)];
    for (let dz = -4; dz <= 4; dz++)
      for (let dx = -4; dx <= 4; dx++) world.generate(cx + dx, cz + dz);
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) world.light(cx + dx, cz + dz);
    return { world, view: creatureWorldOf(world) };
  }
  /** Where somebody comes by: before the slate, the gate, in the ring, before the court. */
  const STANDS: Readonly<Record<OpenDark, readonly [number, number]>> = {
    brow: [53, 14],
    works: [108, 59],
    stones: [243, 55],
    tor: [254, -26],
  };
  const TICKS = 200;

  it.each(PLACES)('%s: Murklings by night, none by day, none where it is lit', (place) => {
    const stand = STANDS[place];
    const { world, view } = siteAt(stand);
    const dark =
      darkAreasOf(STORY_3).find((p) => p.area === `night-${place}`) ?? expect.fail(place);
    const { from: a, to: b } = dark.ground[0];
    expect([b[0] - a[0] + 1, b[2] - a[2] + 1].every((n) => n <= 61) && b[1] - a[1] < 16).toBe(true);
    const p = {
      x: stand[0] + 0.5,
      y: ground(world, ...stand),
      z: stand[1] + 0.5,
      id: 1,
      target: false,
    };
    /** The most there were at once, and where one stood in safe light. */
    const watch = (time: number): { most: number; lit: string[] } => {
      const sim = simOf(world, time, dark);
      let most = 0;
      const lit: string[] = [];
      for (let i = 0; i < TICKS; i++) {
        sim.tick([p], view);
        most = Math.max(most, sim.count);
        // While they come up and until they have fled from a light it does not count.
        if (i < TICKS / 2) continue;
        for (const c of sim.creatures.slice(0, sim.count)) {
          const cell: Cell = [Math.floor(c.x), Math.floor(c.y + 1e-6), Math.floor(c.z)];
          if (safeLight(world.getLight(...cell) ?? 0, false)) lit.push(String(cell));
        }
      }
      return { most, lit };
    };
    const { most, lit } = watch(NIGHT);
    expect(most).toBe(dark.count);
    expect(lit).toEqual([]);
    expect(watch(DAY).most).toBe(0);
    // Merrin's emberglass, every five steps: nobody is left within it.
    for (let x = stand[0] - 30; x <= stand[0] + 30; x += 5)
      for (let z = stand[1] - 30; z <= stand[1] + 30; z += 5) {
        const y = ground(world, x, z);
        if (isSolid(world.getBlock(x, y - 1, z)) && world.getBlock(x, y, z) === Block.AIR)
          world.setBlock(x, y, z, Block.EMBERGLASS);
      }
    expect(watch(NIGHT).lit).toEqual([]);
    const near = simOf(world, NIGHT, dark);
    for (let i = 0; i < TICKS; i++) near.tick([p], view);
    const close = near.creatures
      .slice(0, near.count)
      .filter((c) => Math.hypot(c.x - p.x, c.z - p.z) < 12);
    expect(close.map((c) => `${c.x},${c.z}`)).toEqual([]);
  });

  it('a value may leave any of them out, and the story stays sound', () => {
    const one = { ...fullStory({ ...HALF2, darkAfterOpen: ['stones'] }), id: 'story-3-one-night' };
    const added = awakeIn(OPEN, one).filter((id) => id?.startsWith('night-'));
    expect(added).toEqual(['night-stones']);
  });
});
