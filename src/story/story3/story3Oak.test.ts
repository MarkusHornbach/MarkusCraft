// Story 3 H8: the Old Oak's yard, its root door and box, the later places and their newest words.
import { describe, expect, it } from 'vitest';
import { LocalSession, SOLO_PLAYER } from '../../actions/Session';
import { createPlayerRecord } from '../../actions/playerRecord';
import { sessionStoryOf } from '../../actions/storyRunner';
import { CreatureState, type PlayerPoint } from '../../creatures/brain';
import { CampPlanner, campPlanner } from '../../creatures/camps';
import { CREATURE_TICK_MS, CreatureSim } from '../../creatures/CreatureSim';
import { creatureWorldOf } from '../../creatures/creaturePhysics';
import { PLAYER_EYE_HEIGHT } from '../../game/config';
import { Item } from '../../items/items';
import { type Cell, blockedAt, landMarker, landReader, landWorld } from '../../testing/landSite';
import { mapContext } from '../../testing/mapContext';
import { BLOCK_SOLID, Block } from '../../world/blocks';
import type { World } from '../../world/World';
import { layoutOf } from '../baseLayout';
import { evalCondition } from '../conditions';
import { campBeatenFlag } from '../flags';
import { hostileRulesOf } from '../rules';
import { OAK_CHESTS } from './oak';
import { STORY_3 } from './story3';
import { HALF1_NEWEST } from './voicesHalf1';

const layout = layoutOf(STORY_3);
const BEATEN = campBeatenFlag('oak-yard');
const gen = { version: 5, story: STORY_3.id, base: STORY_3.base } as const;

function loadAround(world: World, x: number, z: number, r = 2): void {
  const [cx, cz] = [Math.floor(x / 16), Math.floor(z / 16)];
  for (let dz = -r; dz <= r; dz++)
    for (let dx = -r; dx <= r; dx++) world.generate(cx + dx, cz + dz);
}

describe('the Old Oak (AC8.2, AC8.4)', () => {
  it("AC8.2: from the Brow's top much of the oak's crown is seen over the wood", () => {
    const read = landReader();
    const [x, y, z] = landMarker('brow.stand').from;
    const eye = [x + 0.5, y + PLAYER_EYE_HEIGHT, z + 0.5] as const;
    const [cx, cy, cz] = landMarker('oak.chest').from;
    let seen = 0;
    for (let tx = cx - 8; tx <= cx + 8; tx++)
      for (let ty = cy + 8; ty <= cy + 18; ty++)
        for (let tz = cz - 6; tz <= cz + 8; tz++) {
          if (read(tx, ty, tz) !== Block.LEAVES) continue;
          const hit = blockedAt(read, eye, [tx + 0.5, ty + 0.5, tz + 0.5], 0.8);
          if (!hit || hit[2] <= cz + 8) seen++;
        }
    expect(seen).toBeGreaterThan(100);
  });

  it('a box with eight torches, four coal, three cooked meat and one salve moss behind the door', () => {
    const read = landReader();
    expect(read(...landMarker('oak.chest').from)).toBe(Block.CHEST);
    const { from, to } = landMarker('oak.door');
    for (let z = from[2]; z <= to[2]; z++)
      for (let y = from[1]; y <= to[1]; y++) expect(read(from[0], y, z)).toBe(Block.PLANKS);
    expect(OAK_CHESTS[0].items).toEqual([
      { item: Block.TORCH, count: 8 },
      { item: Item.COAL, count: 4 },
      { item: Item.COOKED_MEAT, count: 3 },
      { item: Item.SALVE_MOSS, count: 1 },
    ]);
  });

  it('AC8.4: two dead stumps leave the door shut and stand again; three together open it for good', () => {
    const world = landWorld();
    const [cx, , cz] = landMarker('oak.camp').from;
    loadAround(world, cx, cz);
    const view = creatureWorldOf(world);
    const natural = campPlanner(STORY_3.seed, gen);
    const sim = new CreatureSim(new CampPlanner(natural.terrain, natural.spawn, undefined, false));
    sim.setHostileRules(hostileRulesOf(STORY_3.rules));
    const [ex, ey, ez] = landMarker('oak.entry').from;
    const outside = { x: ex + 0.5, y: ey, z: ez + 2.5 };
    const pose = { ...outside };
    const record = createPlayerRecord('gathering');
    const slots = record.slots.slice();
    slots[0] = { item: Item.STONE_SWORD, count: 1 };
    const session: LocalSession = new LocalSession(
      {
        world,
        mode: 'gathering',
        pose: () => pose,
        nowMs: () => sim.nowMs,
        creatures: () => sim,
      },
      { ...record, slots, selectedSlot: 0 },
      { onBlocks: () => {}, onPlayer: () => {}, onResult: () => {}, onFlags: () => sync() },
      undefined,
      undefined,
      sessionStoryOf(STORY_3, []),
    );
    const sync = (): void =>
      sim.setStoryCamps((session.storyCamps() ?? []).filter((c) => c.ground !== undefined));
    sync();
    const players: PlayerPoint[] = [{ ...pose, id: SOLO_PLAYER, target: true }];
    const tick = (ms: number): void => {
      for (let t = 0; t < ms; t += CREATURE_TICK_MS) {
        Object.assign(players[0], pose);
        sim.tick(players, view);
      }
    };
    const oakLiving = () =>
      sim.creatures
        .slice(0, sim.count)
        .filter((c) => c.ground !== undefined && c.state !== CreatureState.DYING)
        .filter((c) => Math.hypot(c.x - cx, c.z - cz) < 12);
    const kill = (id: number): void => {
      for (let i = 0; i < 300; i++) {
        const c = sim.get(id);
        if (!c || c.state === CreatureState.DYING) return;
        Object.assign(pose, { x: c.x, y: ey, z: c.z });
        session.submit({ kind: 'hit', creature: id });
        tick(100);
      }
      throw new Error('not killed');
    };
    const door = (): number => world.getBlock(...landMarker('oak.door').from);
    session.noteStory({ feet: pose, time: 0.3 });
    Object.assign(pose, { x: cx + 0.5, z: cz + 0.5 });
    tick(1000);
    const first = oakLiving().map((c) => c.id);
    expect(first).toHaveLength(3);
    kill(first[0]);
    kill(first[1]);
    expect(session.flags.has(BEATEN)).toBe(false);
    expect(door()).toBe(Block.PLANKS);
    Object.assign(pose, outside);
    tick(3000);
    expect(oakLiving()).toHaveLength(3);
    Object.assign(pose, { x: cx + 0.5, z: cz + 0.5 });
    tick(1000);
    for (const c of oakLiving()) kill(c.id);
    expect(session.flags.has(BEATEN)).toBe(true);
    session.noteStory({ feet: pose, time: 0.3 });
    expect(door()).toBe(Block.AIR);
    expect(
      (session.storyCamps() ?? []).some(
        (c) => c.ground !== undefined && Math.hypot(c.x - cx, c.z - cz) < 12,
      ),
    ).toBe(false);
  });
});

describe('the places of the second half stand (H8)', () => {
  const read = landReader();

  it('each dead post stands on the ground it was drawn for', () => {
    for (const id of ['post-a', 'post-b', 'post-c']) {
      const [x, y, z] = landMarker(`${id}.post`).from;
      expect(BLOCK_SOLID[read(x, y - 1, z)], id).toBe(1);
      expect(read(x, y + 2, z), id).toBe(Block.KEEPERS_LAMP);
    }
  });

  it('nobody is trapped in the cleft or the court: from every floor cell a way out', () => {
    for (const name of ['broken.cleft', 'court.stones']) {
      const { from, to } = landMarker(name);
      const open = (x: number, y: number, z: number): boolean => BLOCK_SOLID[read(x, y, z)] === 0;
      const stands = (x: number, y: number, z: number): boolean =>
        !open(x, y - 1, z) && open(x, y, z) && open(x, y + 1, z);
      // The surface of each column of the place, from the top down.
      const starts: Cell[] = [];
      for (let x = from[0]; x <= to[0]; x++)
        for (let z = from[2]; z <= to[2]; z++)
          for (let y = 70; y > 30; y--)
            if (stands(x, y, z)) {
              starts.push([x, y, z]);
              break;
            }
      // Flood backwards from outside: a cell escapes if some step leads to one that does.
      const out = new Set<string>();
      const key = (c: Cell): string => c.join(',');
      const inside = (x: number, z: number): boolean =>
        x >= from[0] && x <= to[0] && z >= from[2] && z <= to[2];
      const steps: Cell[] = [...starts];
      let grew = true;
      while (grew) {
        grew = false;
        for (const [x, y, z] of steps) {
          if (out.has(key([x, y, z]))) continue;
          const leaves = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].some(([dx, dz]) => {
            const [nx, nz] = [x + dx, z + dz];
            // One step up, or any drop.
            for (let ny = y + 1; ny > y - 16; ny--) {
              if (ny === y + 1 && !open(x, y + 2, z)) continue;
              if (!stands(nx, ny, nz)) continue;
              return !inside(nx, nz) || out.has(key([nx, ny, nz]));
            }
            return false;
          });
          if (leaves) {
            out.add(key([x, y, z]));
            grew = true;
          }
        }
      }
      const trapped = steps.filter((c) => !out.has(key(c)));
      expect(trapped, name).toEqual([]);
    }
  });

  it('their slates and stones speak; the court and the cleft stay closed', () => {
    for (const id of ['oak-stone', 'delve-slate', 'court-slate', 'bridge-stone']) {
      const sign = STORY_3.signs?.find((s) => s.id === id);
      expect(sign, id).toBeDefined();
      const [x, y, z] = landMarker(String(sign?.at)).from;
      expect([Block.SLATE, Block.INSCRIBED_STONE], id).toContain(read(x, y, z));
    }
    const kept = ['kept-delve', 'kept-gate-court', 'kept-broken-road'];
    for (const [marker, area] of [
      ['delve.slate', 0],
      ['court.slate', 1],
      ['broken.words', 2],
    ] as const) {
      const boxes = layout.areas.find((a) => a.id === kept[area])?.boxes ?? [];
      const [x, , z] = landMarker(marker).from;
      expect(
        boxes.some((b) => x >= b.from[0] && x <= b.to[0] && z >= b.from[2] && z <= b.to[2]),
        marker,
      ).toBe(true);
    }
  });
});

describe('the newest words of sections 3 to 5 (AC8.7)', () => {
  const FED = 'bowl.fed';
  const HOME = 'home.stage-1';
  const BROW = 'brow.seen';
  const word = (flags: string[]): string => {
    const ctx = mapContext({ flags: new Set(flags) });
    const first = HALF1_NEWEST.find((v) => v.if === undefined || evalCondition(v.if, ctx));
    return first?.lines.en.join(' ') ?? '';
  };

  it.each([
    [['torch.seen'], 'The bowl at your shore is still cold'],
    [[FED, 'yard.open', 'torch.seen'], 'You have not looked from the hill'],
    [[FED, BROW, 'torch.seen'], 'Your bowl burns, but your things lie nowhere'],
    [[FED, HOME, 'torch.seen'], 'You carry fire on a stick'],
    [[FED, HOME, 'torch.seen', BEATEN], 'Was something standing around the box'],
    [[FED, HOME, BEATEN], 'Warm? I feel the bowl'],
    [[FED, HOME, 'bowl.morning', 'locker.seen', 'torch.seen'], 'You carry fire on a stick'],
    [[FED, HOME, 'bowl.morning', 'locker.seen', BEATEN], 'Your boat broke'],
    // H9: the bunkhouse is the later event.
    [[FED, HOME, BROW, 'yard.open', 'cleft.crossed', 'torch.seen'], 'You are behind my cleft'],
    [[FED, HOME, BROW, 'yard.open', 'cleft.crossed', 'bowl.morning'], 'You are behind my cleft'],
  ])('%j', (flags, expected) => {
    expect(word(flags)).toContain(expected);
  });
});
