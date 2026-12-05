// Places in the radar scan (Phase 8B2b AC5.2): nearest per place kind, far radius, the focus
// rule, and generators 1 and 2 without places; the Chest kind (Phase 8B3b AC5.1, AC5.2).
import { describe, expect, it } from 'vitest';
import {
  PLACE_REGION,
  RADAR_CIRCLE_PLACES,
  RADAR_FAR_RADIUS,
  RADAR_MAP_PER_KIND,
  RADAR_MAP_PLACES,
  RADAR_PLACE_FAR_RADIUS,
  RADAR_RADIUS,
} from '../game/config';
import { getTerrain, type Place } from '../world/generation/terrain';
import type { TerrainV3 } from '../world/generation/terrainV3';
import type { WorldGen } from '../world/generation/worldOptions';
import { layerByKey, MAP_LAYERS, ORE_LAYERS, PLACE_LAYERS } from './layers/catalogue';
import { layerStates, viewLayers } from './layers/states';
import { viewScan } from './layers/view';
import { doneBefore, mapContext, task } from '../testing/mapContext';
import { PlaceIndex } from './places';
import {
  scanRadar,
  worldChestProbe,
  type BlockProbe,
  type RadarScan,
  type ScanInput,
} from './scan';
import type { ActionResult } from '../actions/apply';
import { createPlayerRecord, type GameMode } from '../actions/playerRecord';
import { LocalSession } from '../actions/Session';
import { shaftChestCell } from '../world/generation/shafts';
import type { TerrainV4 } from '../world/generation/terrainV4';
import { World } from '../world/World';
import { VeinIndex } from './veins';
import { type Camp, campPlanner } from '../creatures/camps';
import { legendText } from './map';

const GEN3: WorldGen = { version: 3, options: { terrain: 'balanced', trees: 'few' } };
const NO_WORLD: BlockProbe = () => null;

function input(
  seed: number,
  gen: WorldGen,
  at: [number, number, number],
  places: PlaceIndex | null,
): ScanInput {
  return {
    index: new VeinIndex(seed, gen),
    x: at[0],
    y: at[1],
    z: at[2],
    probe: NO_WORLD,
    kinds: MAP_LAYERS,
    perKind: RADAR_MAP_PER_KIND,
    radius: RADAR_RADIUS,
    farRadius: RADAR_FAR_RADIUS,
    places,
    placesPerKind: RADAR_MAP_PLACES,
    placeFarRadius: RADAR_PLACE_FAR_RADIUS,
  };
}

/** A stand-in index holding the given places. */
function fakeIndex(places: Place[]): PlaceIndex {
  return {
    hasPlaces: true,
    region: (rx: number, rz: number) =>
      places.filter(
        (p) => Math.floor(p.x / PLACE_REGION) === rx && Math.floor(p.z / PLACE_REGION) === rz,
      ),
  } as unknown as PlaceIndex;
}

/** Brute force: the places of a kind around `at`, sorted like the scan (d², dy, dx, dz). */
function bruteForce(terrain: TerrainV3, at: [number, number, number], kind: string) {
  const r = RADAR_PLACE_FAR_RADIUS;
  const all: Place[] = [];
  terrain.placesIn(at[0] - r, at[2] - r, at[0] + r, at[2] + r, all);
  return all
    .filter((p) => p.kind === kind)
    .map((p) => {
      const dx = p.x - at[0];
      const dy = p.y - at[1];
      const dz = p.z - at[2];
      return { dx, dy, dz, d2: dx * dx + dy * dy + dz * dz };
    })
    .sort((a, b) => a.d2 - b.d2 || a.dy - b.dy || a.dx - b.dx || a.dz - b.dz);
}

describe('places in the scan', () => {
  it('Phase 8B2b AC5.2 gives the nearest 4 per place kind in range, or beyond up to 192, like brute force', () => {
    let entries = 0;
    let beyonds = 0;
    for (const seed of [1, 42, 1337, 2024]) {
      const terrain = getTerrain(seed, GEN3) as TerrainV3;
      const spawn = terrain.spawnPoint();
      const index = new PlaceIndex(seed, GEN3);
      for (const [ox, oz] of [
        [0, 0],
        [70, -40],
        [-150, 90],
      ]) {
        const at: [number, number, number] = [spawn.x + ox, spawn.y, spawn.z + oz];
        const scan = scanRadar(input(seed, GEN3, at, index));
        for (const kind of PLACE_LAYERS) {
          const expected = bruteForce(terrain, at, kind.key);
          const inRange = expected.filter((p) => p.dx * p.dx + p.dz * p.dz <= RADAR_RADIUS ** 2);
          const got = scan.entries.filter((e) => e.kind === kind.key);
          expect(got.map((e) => [e.dx, e.dy, e.dz])).toEqual(
            inRange.slice(0, RADAR_MAP_PLACES).map((p) => [p.dx, p.dy, p.dz]),
          );
          entries += got.length;
          const beyond = scan.beyond.find((b) => b.kind === kind.key);
          const far = expected.filter((p) => p.d2 <= RADAR_PLACE_FAR_RADIUS ** 2);
          if (inRange.length > 0 || far.length === 0) {
            expect(beyond).toBeUndefined();
          } else {
            beyonds++;
            expect(beyond).toEqual({
              kind: kind.key,
              dx: far[0].dx,
              dz: far[0].dz,
              dist: Math.sqrt(far[0].d2),
            });
          }
        }
      }
    }
    expect(entries).toBeGreaterThan(5);
    expect(beyonds).toBeGreaterThan(0);
  });

  it('Phase 8B2b AC5.2 points beyond only up to 192 and orders ties deterministically', () => {
    const shaft = layerByKey('shaft');
    if (!shaft) throw new Error('no shaft kind');
    const base = { ...input(1337, GEN3, [0, 60, 0], null), kinds: [shaft], placesPerKind: 4 };
    const scanWith = (places: Place[]): RadarScan =>
      scanRadar({ ...base, places: fakeIndex(places) });
    // 150 horizontal, 3D 150.1: beyond.
    expect(scanWith([{ kind: 'shaft', x: 150, y: 64, z: 0 }]).beyond).toHaveLength(1);
    // 3D over 192: nothing at all.
    const none = scanWith([{ kind: 'shaft', x: 190, y: 100, z: 0 }]);
    expect(none).toEqual({ entries: [], beyond: [] });
    // Equal distance: lower dy first, then dx, then dz.
    const tie = scanWith([
      { kind: 'shaft', x: 0, y: 70, z: 0 },
      { kind: 'shaft', x: 10, y: 60, z: 0 },
      { kind: 'shaft', x: -10, y: 60, z: 0 },
      { kind: 'shaft', x: 0, y: 60, z: -10 },
      { kind: 'shaft', x: 0, y: 50, z: 0 },
    ]);
    expect(tie.entries.map((e) => [e.dx, e.dy, e.dz])).toEqual([
      [0, -10, 0],
      [-10, 0, 0],
      [0, 0, -10],
      [10, 0, 0],
    ]);
    // A place of another kind is not this kind's.
    expect(scanWith([{ kind: 'cave', x: 3, y: 60, z: 0 }])).toEqual({ entries: [], beyond: [] });
  });

  it('Phase 8B2b AC5.2 generators 1 and 2 give no place entries and the B1 result unchanged', () => {
    for (const gen of [
      { version: 1 },
      { version: 2, options: { terrain: 'balanced', trees: 'few' } },
    ] as WorldGen[]) {
      const at: [number, number, number] = [5, 60, -7];
      const withPlaces = scanRadar(input(1337, gen, at, new PlaceIndex(1337, gen)));
      const b1 = scanRadar({ ...input(1337, gen, at, null), kinds: ORE_LAYERS });
      expect(withPlaces).toEqual(b1);
      expect(withPlaces.entries.some((e) => e.kind === 'shaft' || e.kind === 'cave')).toBe(false);
    }
  });

  it('Phase 8B2b AC5.2 a focus narrows the ore kinds only; the circle keeps 2 places per kind', () => {
    // The kinds themselves: Map 1a AC1.4 (`layers/catalogue.test.ts`).
    const circle = (gen: number, focus: string | null) =>
      viewLayers(layerStates(mapContext({ gen, done: doneBefore(16) }), {}), 'circle', focus)
        // Map 1b's layers of the map context (borders, self) take no scan entries.
        .filter((l) => l.source === 'veins' || l.source === 'places');
    expect(circle(3, 'iron').map((k) => k.key)).toEqual(['iron', 'shaft', 'cave']);
    expect(task(16).type).toBe('mine');
    const entry = (kind: string, dist: number) => ({
      kind,
      dx: dist,
      dy: 0,
      dz: 0,
      dist,
      hint: 'none' as const,
    });
    const scan: RadarScan = {
      entries: [
        ...[1, 2, 3, 4, 5].map((d) => entry('coal', d)),
        ...[1, 2, 3, 4].map((d) => entry('iron', d)),
        ...[6, 7, 8, 9].map((d) => entry('cave', d)),
      ],
      beyond: [{ kind: 'shaft', dx: 100, dz: 0, dist: 100 }],
    };
    const shown = viewScan(scan, circle(3, 'iron'), 'circle', RADAR_RADIUS);
    expect(shown.entries.filter((e) => e.kind === 'coal')).toHaveLength(0);
    expect(shown.entries.filter((e) => e.kind === 'iron')).toHaveLength(4);
    expect(shown.entries.filter((e) => e.kind === 'cave').map((e) => e.dist)).toEqual([6, 7]);
    expect(RADAR_CIRCLE_PLACES).toBe(2);
    expect(shown.beyond).toEqual(scan.beyond);
    expect(viewScan(scan, circle(1, null), 'circle', RADAR_RADIUS).beyond).toEqual([]);
  });
});

const GEN4: WorldGen = { version: 4, options: { terrain: 'balanced', trees: 'few' } };

describe('the Chest kind (Phase 8B3b 6.6)', () => {
  /** A generator 4 world with the chunks around the spawn chest loaded and lit. */
  function lootWorld(): { world: World; chest: { x: number; y: number; z: number } } {
    const terrain = getTerrain(1337, GEN4) as TerrainV4;
    const s = terrain.shafts.spawnShaft();
    if (!s) throw new Error('no spawn shaft');
    const chest = shaftChestCell(s);
    const world = new World(1337, GEN4);
    const cx = Math.floor(chest.x / 16);
    const cz = Math.floor(chest.z / 16);
    for (let dz = -2; dz <= 2; dz++)
      for (let dx = -2; dx <= 2; dx++) world.generate(cx + dx, cz + dz);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) world.light(cx + dx, cz + dz);
    return { world, chest };
  }

  function chestsSeen(world: World, at: { x: number; y: number; z: number }): string[] {
    const chest = layerByKey('chest');
    if (!chest) throw new Error('no chest kind');
    const scan = scanRadar({
      ...input(1337, GEN4, [at.x, at.y, at.z], new PlaceIndex(1337, GEN4)),
      kinds: [chest],
      chests: worldChestProbe(world),
    });
    return scan.entries.map((e) => `${at.x + e.dx},${at.y + e.dy},${at.z + e.dz}`);
  }

  function session(world: World, chest: { x: number; y: number; z: number }, mode: GameMode) {
    const results: ActionResult[] = [];
    let now = 0;
    const s = new LocalSession(
      {
        world,
        mode,
        pose: () => ({ x: chest.x + 1.5, y: chest.y, z: chest.z - 0.5 }),
        nowMs: () => now,
      },
      createPlayerRecord(mode),
      { onBlocks: () => {}, onPlayer: () => {}, onResult: (_a, r) => results.push(r) },
    );
    return { s, results, advance: (ms: number) => (now += ms) };
  }

  it('Phase 8B3b AC5.1 a loot chest is shown until takeAll empties it, and never again', () => {
    const { world, chest } = lootWorld();
    const key = `${chest.x},${chest.y},${chest.z}`;
    const at = { x: chest.x + 1, y: chest.y, z: chest.z - 1 };
    expect(chestsSeen(world, at)).toContain(key);
    // Also while the chunk is not loaded: no edit, so the generated chest is there.
    const far = new World(1337, GEN4);
    expect(chestsSeen(far, at)).toContain(key);
    const { s, results } = session(world, chest, 'gathering');
    s.submit({ kind: 'takeAll', ...chest });
    expect(results.at(-1)?.ok).toBe(true);
    expect(chestsSeen(world, at)).not.toContain(key);
    // A guest's world (no chunk loaded, the edits and states of the host) hides it too.
    const guest = new World(1337, GEN4, new Map(world.edits), new Map(world.states));
    expect(chestsSeen(guest, at)).not.toContain(key);
    s.submit({ kind: 'openChest', ...chest });
    s.submit({ kind: 'closeChest' });
    expect(chestsSeen(world, at)).not.toContain(key);
    expect(world.verifyLight()).toBe(0);
  });

  it('Phase 8B3b AC5.1 a broken loot chest is hidden, also after a new chest is placed there', () => {
    const { world, chest } = lootWorld();
    const key = `${chest.x},${chest.y},${chest.z}`;
    const at = { x: chest.x + 1, y: chest.y, z: chest.z - 1 };
    const { s, results, advance } = session(world, chest, 'gathering');
    s.submit({ kind: 'startBreak', ...chest });
    advance(5000);
    s.submit({ kind: 'break', ...chest });
    expect(results.at(-1)?.ok).toBe(true);
    expect(chestsSeen(world, at)).not.toContain(key);
    const unloaded = new World(1337, GEN4, new Map(world.edits), new Map(world.states));
    expect(chestsSeen(unloaded, at)).not.toContain(key);
    // A partly emptied chest still shows: one stack left is loot.
    const second = lootWorld();
    const loot = second.world.getState(chest.x, chest.y, chest.z);
    const filled = loot?.slots.flatMap((st, i) => (st ? [i] : [])) ?? [];
    const run = session(second.world, chest, 'gathering');
    for (const slot of filled.slice(1)) {
      const item = loot?.slots[slot]?.item ?? 0;
      run.s.submit({ kind: 'quickMove', ...chest, slot, fromChest: true, item });
    }
    expect(chestsSeen(second.world, at)).toContain(key);
    expect(world.verifyLight()).toBe(0);
  });

  it('Phase 8B3b AC5.2 generator 3 lists no chest; the chest kind is only in generator 4', () => {
    expect(new PlaceIndex(1337, GEN3).hasChests).toBe(false);
    expect(new PlaceIndex(1337, GEN4).hasChests).toBe(true);
    const terrain = getTerrain(1337, GEN3) as TerrainV3;
    const spawn = terrain.spawnPoint();
    const scan = scanRadar(
      input(1337, GEN3, [spawn.x, spawn.y, spawn.z], new PlaceIndex(1337, GEN3)),
    );
    expect(scan.entries.some((e) => e.kind === 'chest')).toBe(false);
    expect(scan.beyond.some((b) => b.kind === 'chest')).toBe(false);
  });
});

describe('camps and guarded chests (Phase 9E1 AC6.1)', () => {
  it('Phase 9E1 AC6.1 lists the Snarlstump camps, permanent, and flags a guarded chest', () => {
    const planner = campPlanner(1337, GEN4);
    const terrain = getTerrain(1337, GEN4) as TerrainV4;
    const spawn = terrain.spawnPoint();
    const guards: Camp[] = [];
    planner.guards.campsIn(spawn.x - 400, spawn.z - 400, spawn.x + 400, spawn.z + 400, guards);
    const site = guards[0]?.guard;
    if (!site) throw new Error('no guard camp near the spawn of seed 1337');
    const camp = layerByKey('camp');
    const chest = layerByKey('chest');
    if (!camp || !chest) throw new Error('no camp or chest kind');
    const at: [number, number, number] = [site.shaftX + 3, site.floorY + 20, site.shaftZ];
    const run = (chests?: (x: number, y: number, z: number) => boolean) =>
      scanRadar({
        ...input(1337, GEN4, at, new PlaceIndex(1337, GEN4)),
        kinds: [chest, camp],
        chests,
      });
    const scan = run();
    const own = scan.entries.find((e) => e.kind === 'chest' && e.guarded === true);
    expect(own, 'the guarded chest of the chamber below').toBeDefined();
    expect(Math.abs((own?.dx ?? 99) + 3)).toBeLessThanOrEqual(4);
    // Only chests carry the flag; unguarded chests have no `guarded` key at all.
    for (const e of scan.entries) {
      if (e.kind === 'camp') expect(e.guarded).toBeUndefined();
      if (e.guarded === undefined) expect('guarded' in e).toBe(false);
    }
    // Camps are permanent: a probe that hides every chest leaves them as they were.
    const camps = (sc: RadarScan) => sc.entries.filter((e) => e.kind === 'camp');
    const hidden = run(() => false);
    expect(hidden.entries.some((e) => e.kind === 'chest')).toBe(false);
    expect(camps(hidden)).toEqual(camps(scan));
    expect(camps(scan).length + scan.beyond.filter((b) => b.kind === 'camp').length).toBe(
      camps(scan).length > 0 ? camps(scan).length : 1,
    );
    expect(legendText(chest, own ?? null, null, RADAR_PLACE_FAR_RADIUS)).toMatch(
      /^Guarded chest · \d+ blocks · /,
    );
    expect(legendText(camp, null, null, RADAR_PLACE_FAR_RADIUS)).toBe('Camp · none within 192');
  });

  it('Phase 9E1 AC6.1 generators 1-3 list no camp and the kinds they did', () => {
    const gens: WorldGen[] = [
      { version: 1 },
      { version: 2, options: { terrain: 'balanced', trees: 'few' } },
      GEN3,
    ];
    for (const gen of gens) {
      const index = new PlaceIndex(1337, gen);
      let n = 0;
      index.near(0, 0, 192, (p) => {
        if (p.kind === 'camp' || p.guarded) n++;
      });
      expect(n).toBe(0);
      const states = layerStates(mapContext({ gen: gen.version, done: doneBefore(16) }), {});
      expect(viewLayers(states, 'map', null).some((k) => k.key === 'camp')).toBe(false);
    }
  });
});
