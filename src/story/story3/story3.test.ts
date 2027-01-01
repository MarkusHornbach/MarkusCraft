// Story 3's first half, H7: the shore, the Brow, the Stone Seat, ground kept for later, the newest word, the night walkers.
import { CLEFT_CROSSED } from './works';
import { campBeatenFlag } from '../flags';
import { describe, expect, it } from 'vitest';
import { type Camp, CampPlanner, campPlanner } from '../../creatures/camps';
import { creatureWorldOf } from '../../creatures/creaturePhysics';
import { CREATURE_TICK_MS, CreatureSim } from '../../creatures/CreatureSim';
import { isHostileCampId } from '../../enemies/hostileCamps';
import {
  CHUNK_SIZE,
  NIGHT_SECONDS,
  PLAYER_EYE_HEIGHT,
  STORY3_CALM_RADIUS,
  STORY3_HOME_RADIUS,
  WORLD_HEIGHT,
} from '../../game/config';
import { createPlayerRecord } from '../../actions/playerRecord';
import { Item } from '../../items/items';
import { EMPTY_PROGRESS, levelOf, recipeUnlocked } from '../../progress/progress';
import { RECIPES } from '../../items/recipes';
import {
  type Cell,
  blockedAt,
  landMarker,
  landReader,
  landWorld,
  openBelow,
  shoreRig,
} from '../../testing/landSite';
import { mapContext } from '../../testing/mapContext';
import { Block } from '../../world/blocks';
import { getTerrain } from '../../world/generation/terrain';
import type { Place } from '../../world/generation/terrain';
import { inBox } from '../areas';
import { layoutOf } from '../baseLayout';
import { storyCampId } from '../camps';
import { checkStory } from '../check';
import { evalCondition } from '../conditions';
import { overlayBlockAt, overlayWrites } from '../layout';
import { layersOf } from '../mapLayers';
import { plainTextIssues } from '../plainText';
import { FIRST_HALF } from './half1';
import { STORY_3 } from './story3';
import { RESERVED, RESERVED_AREAS } from './reserved';
import { STORY_3_TRIAL } from './trial';
import { germanProblems, storyTexts } from '../texts';
import { storyTables } from '../story';
import { HALF1_NEWEST } from './voicesHalf1';

/**
 * Texts of the second half with one English sentence over the limit (16 to 20 words), found by the swap,
 * which changes no text (docs/story-3-b10-report.md). No new one joins them.
 */
const LONG_ENGLISH = [
  'sign bar-stone-left text 0',
  'trigger hall-lever say',
  'trigger hall-bowl say',
  'task 2002 about',
  'task 2003 about',
];

const layout = layoutOf(STORY_3);
const gen = { version: 5, story: STORY_3.id, base: STORY_3.base } as const;

describe('the story (H7)', () => {
  it('AC7.1: passes the check without a warning; listed (H13); rooms are open', () => {
    expect(checkStory(STORY_3)).toEqual({ ok: true, errors: [], warnings: [] });
    expect(STORY_3.listed).toBe(true);
    expect(STORY_3.rooms).toBeUndefined();
    expect(STORY_3.name).toEqual({ en: 'The Second Hand', de: 'Die zweite Handschrift' });
  });

  it('every text is there in German, within its limits, and follows the writing rule', () => {
    expect(germanProblems(STORY_3)).toEqual([]);
    const long: string[] = [];
    for (const { where, text } of storyTexts(STORY_3)) {
      if (plainTextIssues(text.en).length > 0) long.push(where);
      expect(plainTextIssues(text.de, 'de'), where).toEqual([]);
    }
    expect(long).toEqual(LONG_ENGLISH);
  });

  it("the gate is the trial's without the slate that began it, by the same markers", () => {
    const trial = layoutOf(STORY_3_TRIAL);
    const [x, y, z] = [122, 53, 61];
    expect(overlayBlockAt(trial, x, y, z)).toBe(Block.SLATE);
    expect(overlayBlockAt(layout, x, y, z)).toBe(Block.AIR);
    expect(overlayBlockAt(layout, x, y - 1, z)).toBe(Block.AIR);
    for (const [name, m] of trial.markers) expect(layout.markers.get(name), name).toEqual(m);
  });

  it("the storybook's table: stone at level 2, torches with the yard door, iron later", () => {
    const tables = storyTables(STORY_3);
    const open = (name: string, xp: number, done: number[] = []): boolean => {
      const recipe = RECIPES.find((r) => r.name === name);
      if (!recipe) throw new Error(name);
      return recipeUnlocked(
        recipe.id,
        { ...createPlayerRecord('gathering'), xp },
        { ...EMPTY_PROGRESS, done },
        tables,
      );
    };
    expect([open('chest', 0), open('stone_sword', 49), open('stone_sword', 50)]).toEqual([
      true,
      false,
      true,
    ]);
    expect([open('torch', 460), open('torch', 0, [1203])]).toEqual([false, true]);
    expect([open('iron_ingot', 9999), open('glass', 9999)]).toEqual([false, false]);
    expect(levelOf(75, tables)).toBe(2);
  });
});

describe('what is seen from where (AC7.2)', () => {
  const read = landReader();
  const eyeOn = (marker: string) => {
    const [x, y, z] = landMarker(marker).from;
    return [x + 0.5, y + PLAYER_EYE_HEIGHT, z + 0.5] as const;
  };
  const middle = (c: readonly number[]) => [c[0] + 0.5, c[1] + 0.5, c[2] + 0.5] as const;

  it("from where one wakes, at the bowl and at the slate, the Brow's cairn", () => {
    const cairn = middle(landMarker('brow.slate').from);
    const [bx, by, bz] = landMarker('shore.fire').from;
    expect(landMarker('shore.start').from).toEqual([bx, by, bz + 3]);
    const free = [
      [bx, bz + 3],
      [bx, bz - 2],
      [bx + 2, bz],
      [bx + 2, bz + 1],
      [bx, bz + 4],
    ].filter(([x, z]) => !blockedAt(read, [x + 0.5, by + PLAYER_EYE_HEIGHT, z + 0.5], cairn));
    expect(free.length).toBe(5);
  });

  it("from the Brow's top both lamps of the gate, and the tower", () => {
    const eye = eyeOn('brow.stand');
    // The lanterns' middles (`waygate.ts`): 12 above the gate's floor.
    for (const z of [55, 63])
      expect(blockedAt(read, eye, [123, 65, z + 0.5]), `lamp ${z}`).toBeNull();
    const { from, to } = landMarker('seat.tower');
    for (const y of [to[1], from[1] + 7])
      expect(blockedAt(read, eye, [from[0] + 0.5, y + 0.5, from[2] + 1.5], 2.5), `${y}`).toBeNull();
  });

  it('a player walks up the tower: twelve steps of one block, room for the head', () => {
    const [tx, top, tz] = landMarker('seat.top').from;
    expect(read(tx, top, tz)).toBe(Block.AIR);
    expect(read(tx, top - 1, tz)).toBe(Block.STONE);
    // From the last step beside the platform down to the ground.
    const steps: number[] = [];
    for (let y = top - 1; y > top - 13; y--) {
      const at = [-2, -1, 0, 1, 2].flatMap((dx) =>
        [-2, -1, 0, 1, 2]
          .filter((dz) => Math.max(Math.abs(dx), Math.abs(dz)) === 2)
          .filter((dz) => read(tx + dx, y, tz + dz) === Block.STONE)
          .map((dz) => [tx + dx, tz + dz]),
      );
      expect(at, `height ${y}`).toHaveLength(1);
      for (const up of [1, 2, 3]) expect(read(at[0][0], y + up, at[0][1])).toBe(Block.AIR);
      steps.push(y);
    }
    expect(steps).toHaveLength(12);
  });
});

describe('ground kept for the second half (AC7.3)', () => {
  const terrain = getTerrain(STORY_3.seed, gen);

  // In the first half: what a player could never have built or dug there is what the second half opens (B10).
  it('nobody places or breaks there, and it is no word on the map', () => {
    const { session } = shoreRig({ story: FIRST_HALF });
    for (const [id, boxes] of Object.entries(RESERVED)) {
      expect(RESERVED_AREAS.find((a) => a.id === `kept-${id}`)).toMatchObject({ secret: true });
      for (const { from, to } of boxes)
        for (const [x, y, z] of gridOf(from, to)) {
          expect(session.protectedAt(x, y, z), id).toBe(true);
          expect(session.protectedAt(x, y, z, { kind: 'place', block: Block.STONE })).toBe(true);
        }
    }
  });

  it('AC7.3: a player who stands there and tries is refused, both ways', () => {
    const rig = shoreRig({ story: FIRST_HALF, items: [{ item: Block.STONE, count: 1 }] });
    for (const [id, boxes] of Object.entries(RESERVED)) {
      const { from, to } = boxes[0];
      const [x, z] = [Math.floor((from[0] + to[0]) / 2), Math.floor((from[2] + to[2]) / 2)];
      const top = Math.min(to[1], terrain.heightAt(x, z) + 1);
      for (let cz = -1; cz <= 1; cz++)
        for (let cx = -1; cx <= 1; cx++)
          rig.world.generate(Math.floor(x / CHUNK_SIZE) + cx, Math.floor(z / CHUNK_SIZE) + cz);
      Object.assign(rig.pose, { x: x + 0.5, y: top + 1, z: z + 0.5 });
      expect(rig.submit({ kind: 'break', x, y: top - 1, z }), id).toBe('protected');
      expect(rig.submit({ kind: 'startBreak', x, y: top - 1, z }), id).toBe('protected');
      if (rig.world.getBlock(x, top, z) === Block.AIR)
        expect(rig.place([x, top, z]), id).toBe('protected');
    }
  });

  it('no cave is left in it, up to the surface, and no natural place is', () => {
    const world = landWorld();
    const read = landReader(world);
    const places: Place[] = [];
    for (const [id, boxes] of Object.entries(RESERVED)) {
      let open = 0;
      for (const { from, to } of boxes) {
        for (let x = from[0]; x <= to[0]; x++)
          for (let z = from[2]; z <= to[2]; z++)
            for (let y = from[1]; y <= Math.min(to[1], terrain.heightAt(x, z)); y++)
              // What the places of the first half draw (the broken road's cleft, H8) is no cave.
              if (openBelow(read(x, y, z)) && !overlayWrites(layout, x, y, z)) open++;
        const found: Place[] = [];
        terrain.placesIn?.(from[0], from[2], to[0], to[2], found);
        places.push(...found.filter((p) => inBox({ from, to }, p.x, p.y, p.z)));
      }
      expect(open, id).toBe(0);
    }
    expect(places).toEqual([]);
  });

  it('the land above the gallery and the Tor can be dug, and the shaft with the chest beside it', () => {
    const { session } = shoreRig();
    const free = (x: number, y: number, z: number): boolean => !session.protectedAt(x, y, z);
    for (const [x, z] of [
      [140, -100],
      [130, -52],
    ])
      expect(free(x, terrain.heightAt(x, z), z)).toBe(true);
    // Above the shell under the Tor.
    const high = terrain.heightAt(310, -43);
    expect(high).toBeGreaterThan(61);
    expect(free(310, high, -43)).toBe(true);
    // The natural shaft the gallery's box was cut round: its chest and its mouth.
    expect([free(136, 10, -52), free(139, 53, -55)]).toEqual([true, true]);
    const found: Place[] = [];
    terrain.placesIn?.(126, -130, 156, -49, found);
    expect(found.map((p) => p.kind).sort()).toEqual(['chest', 'shaft']);
  });
});

/** Every fourth cell of a box each way, and its far sides. */
function gridOf(from: Cell, to: Cell): Cell[] {
  const steps = (i: 0 | 1 | 2): number[] => {
    const out: number[] = [];
    for (let v = from[i]; v < to[i]; v += 4) out.push(v);
    return [...out, to[i]];
  };
  return steps(0).flatMap((x) => steps(1).flatMap((y) => steps(2).map((z): Cell => [x, y, z])));
}

describe('the shore (AC7.4)', () => {
  const log = { item: Block.LOG, count: 2 };
  const bowl = landMarker('shore.fire').from;

  it('one log lights the bowl and is used up; the next one is refused and kept', () => {
    const rig = shoreRig({ items: [log] });
    expect(rig.world.getBlock(...bowl)).toBe(Block.AIR);
    // Anywhere on the square of stone.
    expect(rig.place([bowl[0] + 1, bowl[1], bowl[2] - 1])).toBe('ok');
    expect(rig.has('bowl.fed')).toBe(true);
    expect(rig.world.getBlock(...bowl)).toBe(Block.CAMPFIRE);
    expect(rig.world.getBlock(bowl[0] + 1, bowl[1], bowl[2] - 1)).toBe(Block.AIR);
    expect(rig.session.record.slots[0]?.count).toBe(1);
    expect(rig.place([bowl[0] - 1, bowl[1], bowl[2]])).toBe('protected');
    expect(rig.session.record.slots[0]?.count).toBe(1);
    expect(rig.world.verifyLight()).toBe(0);
  });

  it("the boat's chest is no chest at home; a bench and a chest a player sets are", () => {
    const [cx, cy, cz] = landMarker('shore.locker').from;
    const rig = shoreRig({
      items: [
        { item: Block.WORKBENCH, count: 1 },
        { item: Block.CHEST, count: 1 },
      ],
    });
    expect(rig.world.getBlock(cx, cy, cz)).toBe(Block.CHEST);
    const home = layout.areas.find((a) => a.id === 'home')?.boxes ?? [];
    expect(home.some((b) => inBox(b, cx, cy, cz))).toBe(true);
    const [x, y, z] = [bowl[0] + 2, bowl[1], bowl[2] + 1];
    expect(rig.place([x, y, z], 0)).toBe('ok');
    rig.at(0.3);
    expect(rig.has('home.stage-1')).toBe(false);
    expect(rig.place([x, y, z + 1], 1)).toBe('ok');
    rig.at(0.3);
    expect(rig.has('home.stage-1')).toBe(true);
  });

  it('only the bowl, the slate and the posts are closed: the old house is the player’s', () => {
    const { session } = shoreRig();
    const closed = (name: string): boolean => session.protectedAt(...landMarker(name).from);
    expect(['bowl-all', 'slate', 'post-1', 'post-2'].map((n) => closed(`shore.${n}`))).toEqual([
      true,
      true,
      true,
      true,
    ]);
    expect(['house', 'floor', 'locker', 'boat'].map((n) => closed(`shore.${n}`))).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });

  it('10 of the 30 roof cells are left; the home ground is twelve blocks round the bowl', () => {
    const read = landReader();
    const { from, to } = landMarker('shore.floor');
    let roof = 0;
    let cells = 0;
    for (let x = from[0]; x <= to[0]; x++)
      for (let z = from[2]; z <= to[2]; z++) {
        cells++;
        expect(read(x, from[1], z)).toBe(Block.AIR);
        if (read(x, from[1] + 3, z) === Block.PLANKS) roof++;
      }
    expect([cells, roof]).toEqual([30, 10]);
    const home = layout.areas.find((a) => a.id === 'home')?.boxes[0];
    expect(home?.to[0]).toBe(bowl[0] + STORY3_HOME_RADIUS);
    // The whole house, the bowl and the boat lie on it.
    for (const name of ['shore.house', 'shore.boat'])
      for (const c of [landMarker(name).from, landMarker(name).to])
        expect(home && inBox(home, ...c), name).toBe(true);
  });
});

describe('the newest word (AC7.5)', () => {
  const FED = 'bowl.fed';
  const HOME = 'home.stage-1';
  const word = (flags: string[]): string => {
    const ctx = mapContext({ flags: new Set(flags) });
    const first = HALF1_NEWEST.find((v) => v.if === undefined || evalCondition(v.if, ctx));
    return first?.lines.en.join(' ').slice(0, 26) ?? '';
  };
  const COLD = 'The bowl at your shore is ';
  const HILL = 'You have not looked from t';
  const THINGS = 'Your bowl burns, but your ';
  const BOAT = 'Your boat broke on old sto';
  const FAR = 'I am far from you and unde';
  const WARM = 'Warm? I feel the bowl. I d';

  it.each([
    [[], COLD],
    [['yard.open', 'locker.seen', HOME], COLD],
    [[FED, 'midnight.cold', HOME, 'brow.seen', 'yard.open'], COLD],
    [[FED], THINGS],
    [[FED, 'yard.open'], HILL],
    [[FED, 'yard.open', 'brow.seen'], THINGS],
    [[FED, 'bowl.morning', 'locker.seen'], THINGS],
    [[FED, HOME], WARM],
    [[FED, HOME, 'bowl.morning'], FAR],
    [[FED, HOME, 'bowl.morning', 'locker.seen'], BOAT],
  ])('%j', (flags, expected) => {
    expect(word(flags)).toBe(expected);
  });

  it('the Writer writes on the first morning after the bowl was fed', () => {
    const rig = shoreRig({ items: [{ item: Block.LOG, count: 1 }] });
    rig.at(0.7);
    rig.at(0.02);
    expect(rig.has('bowl.morning')).toBe(false);
    rig.place(landMarker('shore.fire').from);
    rig.at(0.3);
    expect(rig.has('bowl.morning')).toBe(false);
    rig.at(0.6);
    rig.at(0.02);
    expect(rig.has('bowl.morning')).toBe(true);
  });
});

describe('the night (AC7.6)', () => {
  const WALKERS = storyCampId(STORY_3.camps?.findIndex((c) => c.id === 'night-walkers') ?? -1);

  it('two stumps walk at the edge of the wood by night, 60 from the bowl, and are gone by day', () => {
    const rig = shoreRig();
    expect(rig.camps()).not.toContain(WALKERS);
    rig.at(0.55);
    expect(rig.camps()).toContain(WALKERS);
    const camp = rig.session.storyCamps()?.find((c) => c.id === WALKERS);
    const [bx, , bz] = landMarker('shore.fire').from;
    const far = Math.hypot((camp?.x ?? 0) - bx, (camp?.z ?? 0) - bz);
    expect(far).toBeGreaterThan(50);
    expect(far).toBeLessThan(65);
    expect(camp).toMatchObject({ count: 2, tier: 1 });
    rig.at(0.01);
    expect(rig.camps()).not.toContain(WALKERS);
  });

  it('a world loaded by night has them, one loaded by day has not', () => {
    const night = shoreRig({ flags: ['night.now'] });
    // The first story step of the page: the saved time.
    night.at(0.8);
    expect(night.camps()).toContain(WALKERS);
    const day = shoreRig({ flags: ['night.now'] });
    expect(day.camps()).not.toContain(WALKERS);
    const never = shoreRig();
    never.at(0.8);
    expect(never.camps()).toContain(WALKERS);
  });

  it('both walk on the ground the whole night, never on a tree', () => {
    const camp = STORY_3.camps?.find((c) => c.id === 'night-walkers');
    if (!camp || typeof camp.at === 'string') throw new Error('no camp');
    const [x, , z] = camp.at;
    const world = landWorld();
    const [cx, cz] = [Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE)];
    for (let dz = -3; dz <= 3; dz++)
      for (let dx = -3; dx <= 3; dx++) world.generate(cx + dx, cz + dz);
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) world.light(cx + dx, cz + dz);
    const { terrain, spawn } = campPlanner(STORY_3.seed, gen);
    const sim = new CreatureSim(new CampPlanner(terrain, spawn, undefined, false));
    sim.setTime(0.7);
    sim.setStoryCamps([
      { id: WALKERS, species: camp.species, x, z, count: camp.count, tier: camp.tier ?? 1 },
    ]);
    const feet = (a: number, b: number): number => terrain.heightAt(a, b) + 1;
    const looks = { x: x + 16.5, y: feet(x + 16, z), z: z + 0.5, id: 1, target: false };
    const view = creatureWorldOf(world);
    const high: string[] = [];
    const seen = new Set<number>();
    for (let i = 0; i < (NIGHT_SECONDS * 1000) / CREATURE_TICK_MS; i++) {
      sim.tick([looks], view);
      for (let k = 0; k < sim.count; k++) {
        const c = sim.creatures[k];
        seen.add(c.id);
        // A jump over a step is no tree.
        if (c.y > feet(Math.floor(c.x), Math.floor(c.z)) + 2) high.push(`${c.x},${c.y},${c.z}`);
      }
    }
    expect(seen.size).toBe(2);
    expect(high).toEqual([]);
  });

  it('nothing haunts the home before the key', () => {
    const rig = shoreRig();
    for (const t of [0.55, 0.9, 0.1, 0.6]) rig.at(t);
    expect(rig.has('home.haunted')).toBe(false);
  });
});

describe('who lives where', () => {
  it('no natural enemy within 30 of a place, no animal among the plates or on kept ground', () => {
    const planner = campPlanner(STORY_3.seed, gen);
    const all: Camp[] = [];
    planner.campsIn(-60, -140, 360, 200, all);
    const near = all.filter((c) => isHostileCampId(c.id));
    expect(near.length).toBeGreaterThan(0);
    const places = [
      [-9, 10],
      [55, 11],
      [109, -48],
      [20, -50],
      [123, 59],
      [249, 94],
      [243, 59],
    ];
    for (const c of near)
      for (const [x, z] of places)
        expect(Math.max(Math.abs(c.x - x), Math.abs(c.z - z)), `${c.x},${c.z}`).toBeGreaterThan(
          STORY3_CALM_RADIUS,
        );
    const animals: Camp[] = [];
    planner.animalCampsIn(-60, -140, 360, 200, animals);
    expect(animals.length).toBeGreaterThan(3);
    const closed = layout.areas.filter((a) => STORY_3.campsKeepOut?.includes(a.id));
    for (const c of animals)
      for (const a of closed)
        for (const b of a.boxes) expect(inBox(b, c.x, b.from[1], c.z), a.id).toBe(false);
  });

  it('the map shows only what fits the progress', () => {
    const shown = (flags: string[]): string[] => {
      const ctx = mapContext({ flags: new Set(flags), gen: 5 });
      return layersOf(STORY_3)
        .filter((l) => STORY_3.mapLayers && l.key in STORY_3.mapLayers)
        .filter((l) => evalCondition(l.reveal, ctx))
        .map((l) => l.key);
    };
    expect(shown([])).toEqual([]);
    expect(shown(['home.stage-1'])).toEqual(['animal1', 'animal2']);
    expect(shown(['yard.open'])).toEqual(['coal']);
    // H8: the camps with either yard, caves and shafts beyond the cleft.
    expect(shown([campBeatenFlag('count-yard')])).toEqual(['camp']);
    expect(shown([campBeatenFlag('oak-yard')])).toEqual(['camp']);
    expect(shown([CLEFT_CROSSED]).sort()).toEqual(['cave', 'shaft']);
    expect(STORY_3.mapNarrow).toEqual([
      ...['undercroft', 'gallery', 'hall', 'hall-stair', 'bar-room'],
    ]);
  });

  it("the locker holds what the storybook says, and the world's top stays free", () => {
    expect(STORY_3.chests?.find((c) => c.id === 'locker')?.items).toEqual([
      { item: Block.PLANKS, count: 6 },
      { item: Item.COOKED_MEAT, count: 2 },
      { item: Item.COAL, count: 2 },
      { item: Item.WOODEN_AXE, count: 1 },
    ]);
    for (const p of layout.placed) expect(p.box.to[1], p.id).toBeLessThan(WORLD_HEIGHT);
  });
});
