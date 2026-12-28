// Story 3, second half, B1: the open Delve, the empty court and the broken road: ways in and out, what is closed, what the map shows and when.
import { describe, expect, it } from 'vitest';
import { FALL_FREE_BLOCKS, HEALTH_MAX } from '../../../game/config';
import { fallDamage } from '../../../health/health';
import { Item } from '../../../items/items';
import { bridgeCells, walkDelve, walkDelvePair } from '../../../testing/delveRun';
import { type Cell, landMarker, landReader, landWorld, shoreRig } from '../../../testing/landSite';
import { mapContext } from '../../../testing/mapContext';
import { reached } from '../../../testing/worksSite';
import { walkTo } from '../../../bot/walk';
import { BLOCK_SOLID, Block } from '../../../world/blocks';
import { layoutOf } from '../../baseLayout';
import { evalCondition } from '../../conditions';
import { KEY_FOUND } from '../eightStones';
import { STORY_3 } from '../story3';
import { DELVE_FLOOR } from './delve';
import { STORY_3_FULL } from './full';
import { HALF2 } from './values';

const at = (name: string) => landMarker(name, STORY_3_FULL);
const world = landWorld(undefined, STORY_3_FULL);
const read = landReader(world);
const ground = { block: read };
const free = (x: number, y: number, z: number): boolean => BLOCK_SOLID[read(x, y, z)] === 0;
const stands = (x: number, y: number, z: number): boolean =>
  !free(x, y - 1, z) && free(x, y, z) && free(x, y + 1, z);

/** Every cell of a box where somebody can stand, and so land. */
function standing({ from, to }: { from: Cell; to: Cell }): Cell[] {
  const out: Cell[] = [];
  for (let x = from[0]; x <= to[0]; x++)
    for (let z = from[2]; z <= to[2]; z++)
      for (let y = from[1]; y <= to[1]; y++) if (stands(x, y, z)) out.push([x, y, z]);
  return out;
}

describe('the way down (AC1.1)', () => {
  it.each([1, 2, 3, 4, 5])('beginning %i: to the mouth and back by the stair, unhurt', (seed) => {
    const { bot, full, lowest } = walkDelve(seed);
    expect(lowest).toBe(full);
    // Nothing was set or dug but the bridge.
    const edits = [...bot.world.edits.values()].flatMap((chunk) => [...chunk.values()]);
    // (Before it the cold bowl of the shore, the grille of the Tor Gate and the hidden slate on the crown, all far away.)
    expect(edits).toEqual([
      Block.AIR,
      Block.IRON_BLOCK,
      Block.AIR,
      ...bridgeCells().map(() => Block.STONE),
    ]);
    for (const cell of bridgeCells()) expect(bot.block(cell)).toBe(Block.STONE);
    expect(bot.world.verifyLight()).toBe(0);
  });

  it('two in a room: both lay the bridge, both read the stone, both worlds are the same', async () => {
    const { bot, rig, guest } = await walkDelvePair(1);
    for (const cell of bridgeCells()) {
      expect(bot.block(cell)).toBe(Block.STONE);
      guest.world?.generate(Math.floor(cell[0] / 16), Math.floor(cell[2] / 16));
      expect(guest.world?.getBlock(...cell)).toBe(Block.STONE);
    }
    expect([guest.ends, guest.deaths]).toEqual([[], []]);
    expect(guest.answers.map((a) => a.result.ok)).not.toContain(false);
    expect(rig.hostAnswers.map((a) => a.result.ok)).not.toContain(false);
    expect(guest.signs.at(-1)?.view).not.toBeNull();
    expect([...guest.client.flags].sort()).toEqual([...rig.host.flags].sort());
    expect(rig.guestHash(guest)).toBe(rig.hostHash());
    expect(bot.world.verifyLight()).toBe(0);
  });
});

describe('nobody is caught (AC1.2)', () => {
  const [ox, , oz] = at('delve.firm').from;
  const outside = (x: number, y: number, z: number): boolean => x === ox && z === oz && y === 54;
  const out = ([x, y, z]: Cell): boolean =>
    walkTo(ground, { x, y, z }, outside, { maxDrop: FALL_FREE_BLOCKS }) !== null;

  it('from every cell of shaft, near tunnel and gap one walks out without a tool', () => {
    const [, , far] = at('shaft.far').from;
    const cells = ['shaft.shaft', 'shaft.gap', 'shaft.tunnel'].flatMap((m) => standing(at(m)));
    expect(cells.length).toBeGreaterThan(60);
    // Beyond the gap one jumps down into it: four blocks cost nothing.
    expect(cells.some(([, , z]) => z <= far)).toBe(true);
    expect(cells.filter((c) => !out(c))).toEqual([]);
  });

  it('the gap is not crossed without a block, and no fall in the shaft kills somebody with full health', () => {
    const [x, y, z] = at('shaft.near').from;
    const far = at('shaft.far').from[2];
    const below = { allowed: (_x: number, cy: number) => cy <= y };
    const across = walkTo(ground, { x, y, z }, (_x, _y, cz) => cz <= far, below);
    expect(across).toBeNull();
    const { from, to } = at('shaft.gap');
    expect([to[2] - from[2] + 1, to[1] - from[1] + 1]).toEqual([
      HALF2.delve.gapWide,
      HALF2.delve.gapDeep,
    ]);
    // Straight down from the rim (feet a block above the paving) or any cell below it.
    const shaft = at('shaft.shaft');
    for (let cx = shaft.from[0]; cx <= shaft.to[0]; cx++)
      for (let cz = shaft.from[2]; cz <= shaft.to[2]; cz++) {
        let feet = shaft.to[1] + 2;
        for (let cy = feet - 1; cy >= DELVE_FLOOR; cy--) {
          if (free(cx, cy, cz)) continue;
          expect(fallDamage(feet - cy - 1), `${cx},${cy},${cz}`).toBeLessThan(HEALTH_MAX);
          feet = cy;
        }
      }
  });

  it('from every cell of the court and of the broken road too', () => {
    const [cx, cy, cz] = at('court.firm').from;
    for (const c of [...standing(at('court.stones')), ...standing(at('court.way-in'))]) {
      const [x, y, z] = c;
      const way = walkTo(ground, { x, y, z }, (ax, ay, az) => ax === cx && ay === cy && az === cz);
      expect(way, String(c)).not.toBeNull();
    }
    const { from, to } = at('broken.cleft');
    const inside = (x: number, z: number): boolean =>
      x >= from[0] && x <= to[0] && z >= from[2] && z <= to[2];
    for (const c of standing({ from, to })) {
      const [x, y, z] = c;
      const way = walkTo(ground, { x, y, z }, (ax, ay, az) => !inside(ax, az) && ay >= 50);
      expect(way, String(c)).not.toBeNull();
    }
  });

  it('nothing but its old wall stands in the court, and its gate and its walls are shut', () => {
    const { from, to } = at('court.stones');
    for (let x = from[0]; x <= to[0]; x++)
      for (let z = from[2]; z <= to[2]; z++)
        for (let y = from[1]; y <= 63; y++) {
          const old = read(x, y, z) === Block.STONE_BRICKS && y < from[1] + HALF2.court.wallHeight;
          expect(old || read(x, y, z) === 0, `${x},${y},${z}`).toBe(true);
        }
    // Its walls keep in: on foot one reaches no column of them but the way in.
    const box = { from: [262, 0, -42] as const, to: [284, 0, -20] as const };
    const seen = reached(world, { x: from[0], y: from[1], z: from[2] }, box);
    expect(seen.length).toBeGreaterThan(400);
    const walls = seen.filter(([x, , z]) => x === 262 || x === 284 || z === -42 || z === -20);
    expect(walls.length).toBeGreaterThan(0);
    expect(walls.filter(([x, , z]) => x !== 262 || z < -33 || z > -29)).toEqual([]);
  });

  it('nothing opens into shaft, tunnel or gap but the gallery’s mouth', () => {
    const cells = new Set<string>();
    for (const m of ['shaft.shaft', 'shaft.gap', 'shaft.tunnel', 'shaft.chamber']) {
      const { from, to } = at(m);
      for (let x = from[0]; x <= to[0]; x++)
        for (let y = from[1]; y <= to[1]; y++)
          for (let z = from[2]; z <= to[2]; z++) if (free(x, y, z)) cells.add(`${x},${y},${z}`);
    }
    // There `gallery.test.ts` goes on.
    const { from, to } = at('gallery.lane-1');
    for (let z = from[2]; z <= to[2]; z++)
      for (let y = from[1]; y <= to[1]; y++) cells.add(`${from[0]},${y},${z}`);
    for (const cell of cells) {
      if (cell.startsWith(`${from[0]},`)) continue;
      const [x, y, z] = cell.split(',').map(Number) as [number, number, number];
      for (const [dx, dy, dz] of [
        ...[[1, 0, 0] as const, [-1, 0, 0] as const, [0, -1, 0] as const],
        ...[[0, 0, 1] as const, [0, 0, -1] as const],
      ]) {
        const next = `${x + dx},${y + dy},${z + dz}`;
        if (!cells.has(next)) expect(free(x + dx, y + dy, z + dz), next).toBe(false);
      }
    }
  });
});

describe('what is closed (AC1.5)', () => {
  const rig = shoreRig({ world: landWorld(undefined, STORY_3_FULL), story: STORY_3_FULL });
  const closed = ([x, y, z]: Cell): boolean => rig.session.protectedAt(x, y, z);

  it('tower, bowl, stones, posts and court; not the shaft, the tunnel and the road', () => {
    const [bx, by, bz] = at('delve-bowl.fire').from;
    const shut: Cell[] = [
      at('delve.slate').from,
      [137, 60, -32],
      at('delve.mouth').from,
      [bx, by, bz],
      [bx - 1, by - 1, bz - 1],
      at('delve-bowl.words').from,
      at('shaft.words').from,
      at('shaft.mouth').from,
      at('broken.words').from,
      at('post-a.post').from,
      at('court.slate').from,
      at('court.stones').from,
      [284, 50, -31],
    ];
    expect(shut.filter((c) => !closed(c))).toEqual([]);
    const [sx, sy, sz] = at('shaft.stair').from;
    const open: Cell[] = [
      // Beside the stair, the step itself, the foot, the tunnel's wall and floor, the gap.
      [sx, sy, sz + 1],
      [sx, sy - 1, sz],
      at('shaft.foot').from,
      [138, 22, -34],
      [141, DELVE_FLOOR, -34],
      ...bridgeCells(),
      [bx - 4, by - 1, bz],
      [234, 53, 8],
      [229, 53, 0],
    ];
    expect(open.filter(closed)).toEqual([]);
  });

  it('from the arch at the tunnel’s end on nothing is dug or built', () => {
    const { from, to } = at('shaft.mouth');
    for (let x = from[0]; x <= to[0]; x++)
      for (let y = from[1]; y <= to[1]; y++)
        for (let z = from[2]; z <= to[2]; z++)
          expect(closed([x, y, z]), `${x},${y},${z}`).toBe(true);
    const { to: end } = at('shaft.tunnel');
    expect(closed([end[0], end[1], to[2] + 1])).toBe(false);
  });

  it('there is room for a fire at the foot, and it can be lit', () => {
    const lit = shoreRig({
      world: landWorld(undefined, STORY_3_FULL),
      story: STORY_3_FULL,
      items: [{ item: Block.CAMPFIRE, count: 1 }],
    });
    const [x, y, z] = at('shaft.foot').from;
    for (let cz = -4; cz <= 0; cz++) for (let cx = 7; cx <= 10; cx++) lit.world.generate(cx, cz);
    Object.assign(lit.pose, { x: x + 1.5, y, z: z + 0.5 });
    expect(lit.place([x, y, z])).toBe('ok');
    lit.at(0.3);
    expect(lit.submit({ kind: 'rest', x, y, z })).toBe('ok');
  });
});

describe('with the key (AC1.4)', () => {
  /** What the player has done, step by step up to the key; `seen.` flags aside. */
  const BEFORE = ['bowl.fed', 'brow.seen', 'home.stage-1', 'sketch.read', 'yard.open'];
  const LATER = ['cleft.crossed', 'cut.known', 'home.stage-2', 'vault.open', 'vault.read'];
  const shown = (flags: readonly string[]): string[] => {
    const ctx = mapContext({ flags: new Set(flags) });
    const { mapLayers = {}, marks = [] } = STORY_3_FULL;
    const layers = ['iron', 'chest'].filter((l) => {
      const rule = mapLayers[l];
      return rule !== undefined && evalCondition(rule, ctx);
    });
    const mark = marks.find((m) => m.id === 'delve');
    return mark?.reveal && evalCondition(mark.reveal, ctx) ? [...layers, 'mark'] : layers;
  };

  it('the iron layer, filled chests and the mark appear, and not one step before', () => {
    const steps = [...BEFORE, ...LATER];
    for (let i = 0; i <= steps.length; i++) expect(shown(steps.slice(0, i))).toEqual([]);
    expect(shown([...steps, KEY_FOUND])).toEqual(['iron', 'chest', 'mark']);
  });

  it('the rest of the map is as in the first half', () => {
    const { iron: _i, chest: _c, ...rest } = STORY_3_FULL.mapLayers ?? {};
    const { iron: _i1, chest: _c1, ...first } = STORY_3.mapLayers ?? {};
    expect(rest).toEqual(first);
  });

  it('iron lies in the open ground beside the shaft, for who digs', () => {
    const [x, , z] = at('shaft.foot').from;
    let ore = 0;
    for (let cx = x - 10; cx <= x + 10; cx++)
      for (let cz = z - 18; cz <= z + 10; cz++)
        for (let y = DELVE_FLOOR - 6; y <= DELVE_FLOOR + 20; y++)
          if (read(cx, y, cz) === Block.IRON_ORE) ore++;
    expect(ore).toBeGreaterThanOrEqual(20);
  });

  it('the sword is chapter 8, whichever iron it is made of', () => {
    const task = STORY_3_FULL.book.tasks.find((t) => t.id === 1801);
    expect(task).toMatchObject({ type: 'craft', target: Item.IRON_SWORD, count: 1, xp: 40 });
    expect(STORY_3_FULL.book.ending).not.toEqual(STORY_3.book.ending);
    expect(layoutOf(STORY_3_FULL).errors).toEqual([]);
  });
});
