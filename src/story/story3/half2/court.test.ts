// Story 3, second half, B4: the Gate Court and what lies behind it: nobody past the gate without fight and key, the lock, the three stumps from every way, the bowl of the fire room, the Tor's top.
import { beforeAll, describe, expect, it } from 'vitest';
import { walkTo } from '../../../bot/walk';
import { CampPlanner, campPlanner } from '../../../creatures/camps';
import { CreatureSim, CREATURE_TICK_MS } from '../../../creatures/CreatureSim';
import type { PlayerPoint } from '../../../creatures/brain';
import { creatureWorldOf } from '../../../creatures/creaturePhysics';
import { safeLight } from '../../../enemies/safeLight';
import { travelStand } from '../../../health/respawn';
import { countItems } from '../../../items/inventory';
import { Item } from '../../../items/items';
import { levelOf } from '../../../progress/progress';
import { type Cell, landMarker, landWorld, shoreRig } from '../../../testing/landSite';
import { mapContext } from '../../../testing/mapContext';
import { SWORD_PROGRESS, swordRecord } from '../../../testing/roadRun';
import { Block, isSolid } from '../../../world/blocks';
import { layoutOf } from '../../baseLayout';
import { storyCampId, storyCampsHolding } from '../../camps';
import { darkAreasOf } from '../../dark';
import type { StoryDark } from '../../dark';
import { campBeatenFlag } from '../../flags';
import { type Story, storyTables } from '../../story';
import { TASK_2 } from './book';
import { GATE_COURT } from './court';
import { STORY_3_FULL } from './full';
import { HALF2 } from './values';
import { GATE_ANSWERS, GATE_OPEN, GRILLE_LIFTS } from './voicesTor';

const at = (name: string) => landMarker(name, STORY_3_FULL);
const BEATEN = campBeatenFlag(GATE_COURT);
const LOCK = at('court.lock').from;
const LEAF = at('court.leaf');
const FIRE = at('fire-room.fire').from;
const KEY = { item: Item.TOR_KEY, count: 1 } as const;
const [KX, KY, KZ] = LOCK;
const USE_LOCK = { kind: 'use', x: KX, y: KY, z: KZ } as const;
const [LX, LY, LZ] = LEAF.from;
const USE_LEAF = { kind: 'use', x: LX, y: LY, z: LZ + 1 } as const;

function cellsIn({ from, to }: { from: Cell; to: Cell }): Cell[] {
  const out: Cell[] = [];
  for (let x = from[0]; x <= to[0]; x++)
    for (let z = from[2]; z <= to[2]; z++)
      for (let y = from[1]; y <= to[1]; y++) out.push([x, y, z]);
  return out;
}

/** The land from before the last lamp post to the Tor's top, lit. */
function torWorld() {
  const world = landWorld(undefined, STORY_3_FULL);
  for (let cz = -5; cz <= 1; cz++) for (let cx = 14; cx <= 22; cx++) world.generate(cx, cz);
  for (let cz = -4; cz <= 0; cz++) for (let cx = 15; cx <= 21; cx++) world.light(cx, cz);
  return world;
}

/** Somebody with the stores filled who stands before the gate, and what they hear. */
function atGate(flags: readonly string[] = [], items = [KEY]) {
  const world = torWorld();
  const base = swordRecord();
  // The stores gave five.
  const record = { ...base, xp: base.xp + 5, slots: base.slots.map((_, i) => items[i] ?? null) };
  const rig = shoreRig({
    ...{ world, story: STORY_3_FULL, record, flags },
    progress: { ...SWORD_PROGRESS, done: [...SWORD_PROGRESS.done, TASK_2.stores] },
  });
  Object.assign(rig.pose, { x: LX - 0.5, y: LY, z: LZ + 1.5 });
  rig.at(0.2);
  return rig;
}

describe('nobody gets past the gate without fight and key (AC4.2)', () => {
  it('shut: grille and leaf stand; the leaf says why, the lock cannot be used, the key stays', () => {
    const rig = atGate();
    expect(rig.world.getBlock(...LOCK)).toBe(Block.IRON_BLOCK);
    for (const c of cellsIn(LEAF)) expect(isSolid(rig.world.getBlock(...c))).toBe(true);
    expect(rig.submit(USE_LOCK)).not.toBe('ok');
    rig.submit(USE_LEAF);
    expect(rig.tells).toEqual(['lock.tor-gate-leaf.1']);
    expect(countItems(rig.session.record.slots, Item.TOR_KEY)).toBe(1);
    expect(rig.has(GATE_OPEN)).toBe(false);
    const leaf = STORY_3_FULL.locks?.find((l) => l.id === 'tor-gate-leaf')?.answers;
    expect(leaf?.map((a) => a.say)).toEqual([GATE_ANSWERS.beaten, GATE_ANSWERS.shut]);
  });

  it('beaten: the grille lifts and says so; the key turns once, the leaf goes, the key with it', () => {
    const rig = atGate([BEATEN]);
    expect(rig.said).toEqual([GRILLE_LIFTS.en]);
    expect(rig.world.getBlock(...LOCK)).toBe(Block.KEYHOLE);
    rig.submit(USE_LEAF);
    expect(rig.tells).toEqual(['lock.tor-gate-leaf.0']);
    expect(rig.submit(USE_LOCK)).toBe('ok');
    rig.at(0.2);
    for (const c of cellsIn(LEAF)) expect(rig.world.getBlock(...c)).toBe(Block.AIR);
    expect(countItems(rig.session.record.slots, Item.TOR_KEY)).toBe(0);
    expect(rig.has(GATE_OPEN)).toBe(true);
    // Criterion AC4.5: 470 points and level 7 with the gate.
    const { record, progress } = rig.session;
    expect(progress.done).toContain(TASK_2.gate);
    expect(record.xp).toBe(470);
    expect(levelOf(record.xp, storyTables(STORY_3_FULL))).toBe(7);
    expect(rig.world.verifyLight()).toBe(0);
  });

  it('beaten, but without the key: it says what fits', () => {
    const rig = atGate([BEATEN], []);
    rig.submit(USE_LOCK);
    expect(rig.tells).toEqual(['lock.tor-gate.0']);
    expect(rig.has(GATE_OPEN)).toBe(false);
  });

  it('what lies behind it is closed rock on every side, and nothing there or in the court can be dug or set', () => {
    const rig = atGate();
    const { world, session } = rig;
    const box = { from: [285, 38, -43] as const, to: [291, 53, -30] as const };
    const inside = cellsIn(box).filter((c) => !isSolid(world.getBlock(...c)));
    expect(inside.length).toBeGreaterThan(300);
    const known = new Set(inside.map(String));
    const gate = new Set(cellsIn(LEAF).map(String));
    let gates = 0;
    for (const [x, y, z] of inside)
      for (const [dx, dy, dz] of [
        ...[[1, 0, 0] as const, [-1, 0, 0] as const, [0, 1, 0] as const],
        ...[[0, -1, 0] as const, [0, 0, 1] as const, [0, 0, -1] as const],
      ]) {
        const next: Cell = [x + dx, y + dy, z + dz];
        if (known.has(String(next))) continue;
        if (gate.has(String(next))) gates++;
        expect(isSolid(world.getBlock(...next)), String(next)).toBe(true);
        expect(session.protectedAt(...next), String(next)).toBe(true);
      }
    expect(gates).toBe(cellsIn(LEAF).length);
    for (const c of inside) expect(session.protectedAt(...c), String(c)).toBe(true);
    for (const c of cellsIn({ from: [262, 48, -42], to: [284, 66, -20] }))
      expect(session.protectedAt(...c), String(c)).toBe(true);
  });

  it('on foot from inside and from outside: to the gate, never behind it; with it open down and up again', () => {
    const shut = atGate();
    const ground = (rig: typeof shut) => ({
      block: (x: number, y: number, z: number) => rig.world.getBlock(x, y, z),
    });
    const below = (x: number, y: number, z: number): boolean =>
      Math.abs(x - FIRE[0]) + Math.abs(z - FIRE[2]) <= 2 && y === FIRE[1];
    const land = { minX: 240, maxX: 335, minZ: -60, maxZ: -5 };
    const [sx, sy, sz] = at('court.camp').from;
    const [ox, oy, oz] = at('court-stone.firm').from;
    const from = [
      { x: sx, y: sy, z: sz },
      { x: ox, y: oy, z: oz },
    ];
    for (const start of from) expect(walkTo(ground(shut), start, below, land)).toBeNull();
    const open = atGate([BEATEN, GATE_OPEN]);
    for (const start of from) expect(walkTo(ground(open), start, below, land)).not.toBeNull();
    // Up again by the same stair, without a drop.
    const way = walkTo(ground(open), { x: FIRE[0], y: FIRE[1], z: FIRE[2] + 2 }, (x) => x === 270, {
      ...land,
      maxDrop: 1,
    });
    expect(way).not.toBeNull();
  });
});

/** The four rows B5a adds under the court (docs/story-3-half-2b-plan.md, B5a). */
const HALL_BOX = [
  { from: [293, 39, -60], to: [315, 42, -20] },
  { from: [316, 39, -60], to: [340, 42, -20] },
] as const;
const hallDark = (id: string, count: number, area: string, inside?: string): StoryDark => ({
  id,
  area,
  count,
  ...(inside ? { when: { flag: inside } } : {}),
});
const WITH_HALL: Story = {
  ...STORY_3_FULL,
  areas: [
    ...STORY_3_FULL.areas,
    { id: 'hall-1', boxes: [HALL_BOX[0]] },
    { id: 'hall-2', boxes: [HALL_BOX[1]] },
  ],
  dark: [
    ...(STORY_3_FULL.dark ?? []),
    hallDark('hall-1-middle', 6, 'hall-1', 'hall.in-1'),
    hallDark('hall-1-aisle', 6, 'hall-1', 'hall.in-1'),
    hallDark('hall-2-middle', 6, 'hall-2', 'hall.in-2'),
    hallDark('hall-2-aisle', 6, 'hall-2', 'hall.in-2'),
    hallDark('hall-door', 4, 'hall-2'),
  ],
};

describe('all three stand in the court (AC4.3)', () => {
  const world = torWorld();
  const view = creatureWorldOf(world);
  const index = STORY_3_FULL.camps?.findIndex((c) => c.id === GATE_COURT) ?? -1;
  const { from: camp } = at('court.camp');

  /** The player's way, a point every half second, then five seconds in the court. */
  function standing(story: Story, way: readonly Cell[], time: number): number {
    const natural = campPlanner(story.seed, world.gen);
    // With the natural camps of the land.
    const sim = new CreatureSim(new CampPlanner(natural.terrain, natural.spawn));
    const ctx = mapContext({ gen: 5, flags: new Set<string>() });
    sim.setTime(time);
    sim.setStoryCamps(storyCampsHolding(story.camps ?? [], layoutOf(story), ctx));
    sim.setDarkAreas(darkAreasOf(story, ctx));
    const p: PlayerPoint = { x: 0, y: 0, z: 0, id: 0, target: false };
    const live = ([x, y, z]: Cell, ms: number): void => {
      Object.assign(p, { x: x + 0.5, y, z: z + 0.5 });
      for (let t = 0; t < ms; t += CREATURE_TICK_MS) sim.tick([p], view);
    };
    for (const c of way) live(c, 500);
    live([264, 49, -31], 5000);
    return sim.creatures.slice(0, sim.count).filter((c) => c.campId === storyCampId(index)).length;
  }

  const steps = (from: Cell, to: Cell): Cell[] =>
    Array.from({ length: 20 }, (_, i) => {
      const part = (k: 0 | 1 | 2): number => Math.round(from[k] + ((to[k] - from[k]) * i) / 20);
      return [part(0), part(1), part(2)];
    });
  const WAYS: readonly (readonly [string, readonly Cell[]])[] = [
    ['along the road', steps([213, 55, 27], [260, 50, -30])],
    ['from the Tor’s top', [...steps([318, 90, -39], [318, 90, -39]), [290, 60, -20]]],
    ['at once', []],
  ];
  it.each(WAYS)('%s, by day and by night, today and with the Hall under it', (_, way) => {
    expect(index).toBe((STORY_3_FULL.camps?.length ?? 0) - 1);
    for (const story of [STORY_3_FULL, WITH_HALL])
      for (const time of [0.25, 0.75]) expect(standing(story, way, time)).toBe(HALF2.court.count);
  });

  it('they stand in the ground, on whole floor, behind the old wall', () => {
    const { from, to } = at('court.inner');
    expect(camp[0]).toBeGreaterThan(from[0] + 10);
    for (const c of cellsIn({
      from: [from[0], from[1] - 1, from[2]],
      to: [to[0], from[1] - 1, to[2]],
    }))
      expect(isSolid(world.getBlock(...c)), String(c)).toBe(true);
    expect(to[0] - from[0] + 1).toBeGreaterThanOrEqual(21);
    expect(to[2] - from[2] + 1).toBeGreaterThanOrEqual(21);
  });
});

describe('the fire room', () => {
  const rig = atGate([BEATEN, GATE_OPEN]);
  it('is lit wherever one stands, so nothing of the dark comes there', () => {
    const dark = cellsIn({ from: [285, 38, -43], to: [291, 53, -30] }).filter(
      ([x, y, z]) =>
        isSolid(rig.world.getBlock(x, y - 1, z)) &&
        rig.world.getBlock(x, y, z) === Block.AIR &&
        !safeLight(rig.world.getLight(x, y, z) ?? 0, true),
    );
    expect(dark).toEqual([]);
  });

  it('its bowl burns, one lands beside it, and it is in no list before its use (AC4.5)', () => {
    const reader = { getBlock: (x: number, y: number, z: number) => rig.world.getBlock(x, y, z) };
    expect(rig.world.getBlock(...FIRE)).toBe(Block.CAMPFIRE);
    expect(travelStand(FIRE, reader)).not.toBeNull();
    const ids = (): string[] => rig.session.fireRoad()?.stops.map((s) => s.id) ?? [];
    expect(ids()).not.toContain('tor');
    Object.assign(rig.pose, { x: FIRE[0] + 1.5, y: FIRE[1], z: FIRE[2] + 0.5 });
    rig.at(0.2);
    expect(ids()).not.toContain('tor');
    const [x, y, z] = FIRE;
    expect(rig.submit({ kind: 'rest', x, y, z, bind: true })).toBe('ok');
    expect(ids()).toContain('tor');
  });
});

describe('the Tor’s top', () => {
  const world = torWorld();
  beforeAll(() => world.verifyLight());
  it('one walks up to Merrin’s camp from the foot of the Tor, reads the stone, and walks down', () => {
    const ground = { block: (x: number, y: number, z: number) => world.getBlock(x, y, z) };
    const [cx, cy, cz] = at('tor-top.firm').from;
    const [wx, wy, wz] = at('tor-top.words').from;
    const land = { minX: 240, maxX: 340, minZ: -64, maxZ: 5 };
    const [ox, oy, oz] = at('court-stone.firm').from;
    const camp = (x: number, y: number, z: number): boolean => x === cx && y === cy && z === cz;
    expect(walkTo(ground, { x: ox, y: oy, z: oz }, camp, land)).not.toBeNull();
    const down = walkTo(ground, { x: cx, y: cy, z: cz }, (x, _y, z) => x === ox && z === oz, {
      ...land,
      maxDrop: 3,
    });
    expect(down).not.toBeNull();
    expect(world.getBlock(wx, wy, wz)).toBe(Block.INSCRIBED_STONE);
    // Before the stone one stands on the camp's floor, its words at the eyes' height.
    expect([wx - 1, wz].map((v, i) => v - [cx, cz][i])).toEqual([3, 1]);
    expect(wy).toBe(cy + 1);
  });
});
