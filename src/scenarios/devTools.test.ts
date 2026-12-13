// The dev tools' pure part (Lab 1b): stacks, camp counts, camp spots and jump targets.
import { describe, expect, it } from 'vitest';
import {
  DEV_CAMP_AHEAD,
  DEV_CAMP_APPROACH,
  DEV_CAMP_NEAR,
  DEV_CAMP_SEARCH,
  STACK_SIZE,
} from '../game/config';
import { isHostileCampId } from '../enemies/hostileCamps';
import { SPECIES, SpeciesId } from '../creatures/species';
import { ITEMS, Item } from '../items/items';
import { Block } from '../world/blocks';
import { getTerrain } from '../world/generation/terrain';
import { DEFAULT_WORLD_OPTIONS } from '../world/generation/worldOptions';
import { ScenarioBlocks } from './blocks';
import { mapContext } from '../testing/mapContext';
import { NO_DEV, effectiveFocus, layerStates } from '../radar/layers/states';
import {
  DEV_CAMPS,
  guardSiteAt,
  DEV_JUMPS,
  DEV_MAP_FOCUS,
  DEV_MAP_RINGS,
  cycleDevLayer,
  devLayerMode,
  DEV_TIMES,
  campJump,
  campSite,
  giveCount,
  guardTestSite,
  guardedJump,
  isStandable,
  landCell,
  nearestHostileCamp,
  placeJump,
  settle,
  surfaceY,
  usualCampCount,
} from './devTools';
import { anchorCell } from './resolve';
import { GUARD_TRIP_RADIUS } from '../game/config';
import { ANCHORS } from './types';

const gen = { version: 4 as const, options: DEFAULT_WORLD_OPTIONS };
const terrain = getTerrain(1337, gen);
const blocks = new ScenarioBlocks(1337, gen);
// Seed 1337: the spawn's feet cell; the sea lies to the west (−x).
const spawn = { x: 0, y: 56, z: 0 };
const WEST = Math.PI / 2;
const EAST = -Math.PI / 2;

function standable(p: { x: number; y: number; z: number }): boolean {
  return isStandable(blocks, Math.floor(p.x), p.y, Math.floor(p.z));
}

describe('dev tools tables (Lab 1b)', () => {
  it('Lab 1b AC6.2: "Give" gives one full stack, tools one', () => {
    expect(giveCount(Block.DIRT)).toBe(STACK_SIZE);
    expect(giveCount(Item.RAW_MEAT)).toBe(STACK_SIZE);
    expect(giveCount(Item.STONE_PICKAXE)).toBe(1);
    expect(giveCount(Item.ANTLER_SPEAR)).toBe(1);
    for (const item of ITEMS) expect(giveCount(item.id)).toBeGreaterThanOrEqual(1);
  });

  it('Lab 1b AC6.5: one camp button per species, with its usual count', () => {
    expect(DEV_CAMPS.map((c) => c.label)).toEqual([
      'Tufthop camp',
      'Bramblebuck camp',
      'Snarlstump camp',
      'Strong snarlstump camp',
      'Single Snarlstump',
      'Single strong Snarlstump',
      'Cragkeeper camp',
      'Strong Cragkeeper camp',
    ]);
    // Phase 9D1 AC7.2: the Snarlstump's buttons name their tier; 9E1: a tier-1 guard camp;
    // Balance 1a AC1.10: single foes of both tiers and a tier-2 guard camp.
    expect(DEV_CAMPS.map((c) => c.tier)).toEqual([1, 1, 1, 2, 1, 2, 1, 2]);
    expect(DEV_CAMPS.map((c) => c.guard === true)).toEqual([
      false,
      false,
      false,
      false,
      false,
      false,
      true,
      true,
    ]);
    expect(DEV_CAMPS.map((c) => c.count ?? 0)).toEqual([0, 0, 0, 0, 1, 1, 0, 0]);
    expect(usualCampCount(SpeciesId.SNARLSTUMP)).toBe(3);
    expect(usualCampCount(SpeciesId.TUFTHOP)).toBe(4);
    expect(usualCampCount(SpeciesId.BRAMBLEBUCK)).toBe(3);
    for (const s of SPECIES) {
      const n = usualCampCount(s.id);
      expect(n).toBeGreaterThanOrEqual(s.group.min);
      expect(n).toBeLessThanOrEqual(s.group.max);
    }
    expect(usualCampCount(999)).toBe(1);
  });

  it('Lab 1b AC6.6, AC6.7: the time and jump buttons of the plan', () => {
    expect(DEV_TIMES).toEqual([
      { label: 'Sunrise', time: 0 },
      { label: 'Noon', time: 0.25 },
      { label: 'Sunset', time: 0.5 },
      { label: 'Midnight', time: 0.75 },
    ]);
    expect(DEV_JUMPS.map((j) => j.label)).toEqual([
      'Back to start',
      'Loot chest',
      'Cave mouth',
      'Ravine',
      'Mine shaft',
      'Tufthop camp',
      'Bramblebuck camp',
      'Snarlstump camp',
      'Guarded chamber',
    ]);
  });
});

describe('where the tools land (Lab 1b, seed 1337)', () => {
  it('Lab 1b AC6.7: every place of generator 4 gives a standable jump', () => {
    for (const anchor of ANCHORS) {
      const place = anchorCell(anchor, terrain, gen);
      expect(place, anchor).not.toBeNull();
      if (!place) continue;
      const pose = placeJump(blocks, place, 1.25);
      expect(pose, anchor).not.toBeNull();
      if (!pose) continue;
      expect(standable(pose), anchor).toBe(true);
      expect(pose.yaw).toBe(1.25);
      expect(Math.abs(pose.y - place.y)).toBeLessThanOrEqual(8);
    }
  });

  it('settle goes down first, then up, and gives up in solid rock', () => {
    const at = settle(blocks, spawn);
    expect(at).toEqual(spawn);
    expect(settle(blocks, { ...spawn, y: spawn.y + 5 })).toEqual(spawn);
    // A cell deep inside the rock has no standing cell within reach.
    expect(settle(blocks, { ...spawn, y: 20 })).toBeNull();
  });

  it('Lab 1b AC6.5: a camp ahead lies on land near the spot ahead, or nowhere over the sea', () => {
    const east = campSite(blocks, { x: 0.5, z: 0.5 }, EAST);
    expect(east).not.toBeNull();
    if (east) {
      expect(Math.hypot(east.x - DEV_CAMP_AHEAD, east.z)).toBeLessThanOrEqual(DEV_CAMP_SEARCH + 1);
      expect(blocks.get(east.x, east.y - 1, east.z)).not.toBe(Block.WATER);
      expect(isStandable(blocks, east.x, east.y, east.z)).toBe(true);
    }
    // Out at sea, facing further out: no land within reach.
    expect(campSite(blocks, { x: -30.5, z: 0.5 }, WEST)).toBeNull();
    expect(landCell(blocks, -38, 0)).toBeNull();
    expect(surfaceY(blocks, -38, 0)).toBeGreaterThan(0);
  });

  it('Lab 1b AC6.7: a camp jump lands on land beside the camp, facing it', () => {
    const camp = { x: 10, z: 0 };
    const pose = campJump(blocks, camp, { x: 0.5, z: 0.5 });
    expect(pose).not.toBeNull();
    if (!pose) return;
    expect(standable(pose)).toBe(true);
    const d = Math.hypot(pose.x - 10.5, pose.z - 0.5);
    expect(d).toBeGreaterThan(DEV_CAMP_APPROACH - 1);
    expect(d).toBeLessThan(DEV_CAMP_APPROACH + 1);
    // Facing the centre: the view direction (−sin yaw, −cos yaw) points at it.
    const dx = 10.5 - pose.x;
    const dz = 0.5 - pose.z;
    const dot = (-Math.sin(pose.yaw) * dx - Math.cos(pose.yaw) * dz) / Math.hypot(dx, dz);
    expect(dot).toBeGreaterThan(0.95);
    expect(pose.pitch).toBe(0);
    // Standing on the centre, the first compass side is taken.
    expect(campJump(blocks, camp, { x: 10.5, z: 0.5 })).not.toBeNull();
    // A camp far out at sea has no land around it.
    expect(campJump(blocks, { x: -38, z: 0 }, { x: -30, z: 0 })).toBeNull();
  });
});

describe('the Snarlstump camp jump (Phase 9D1 AC7.2, seed 1337)', () => {
  it('finds the nearest natural hostile camp within 256, else none', () => {
    const camp = nearestHostileCamp(1337, gen, SpeciesId.SNARLSTUMP, spawn, DEV_CAMP_NEAR);
    expect(camp).not.toBeNull();
    if (!camp) return;
    expect(isHostileCampId(camp.id)).toBe(true);
    const d = Math.hypot(camp.x + 0.5 - spawn.x, camp.z + 0.5 - spawn.z);
    expect(d).toBeLessThanOrEqual(DEV_CAMP_NEAR);
    // Nothing that near the spawn: hostile camps lie beyond the safe zone.
    expect(nearestHostileCamp(1337, gen, SpeciesId.SNARLSTUMP, spawn, 150)).toBeNull();
    expect(nearestHostileCamp(1337, gen, SpeciesId.TUFTHOP, spawn, DEV_CAMP_NEAR)).toBeNull();
    const pose = campJump(blocks, camp, spawn);
    expect(pose).not.toBeNull();
    if (pose) expect(standable(pose)).toBe(true);
  });
});

describe('the Cragkeeper tools (Phase 9E1 AC8.2, seed 1337)', () => {
  it('"Guarded chamber" lands on the stair 6 above the nearest chamber within the radius', () => {
    const at = { x: spawn.x, z: spawn.z, yaw: 0.5 };
    // The nearest chamber lies 257 from the spawn: beyond the dev tools' 256.
    expect(guardedJump(blocks, 1337, gen, at, DEV_CAMP_NEAR)).toBeNull();
    const pose = guardedJump(blocks, 1337, gen, at, GUARD_TRIP_RADIUS);
    expect(pose).not.toBeNull();
    if (!pose) return;
    expect(standable(pose)).toBe(true);
    expect(pose.yaw).toBe(0.5);
    const anchor = anchorCell('guardedChamber', terrain, gen);
    expect([Math.floor(pose.x), Math.floor(pose.y), Math.floor(pose.z)]).toEqual([
      anchor?.x,
      anchor?.y,
      anchor?.z,
    ]);
  });

  it('"Cragkeeper camp" makes the player\'s feet cell the chamber\'s centre and floor', () => {
    expect(guardTestSite({ x: 10.7, y: 64, z: -3.2 })).toEqual({
      shaftX: 10,
      shaftZ: -4,
      floorY: 64,
    });
  });
});

describe('Map 1a AC6.1: the Map section', () => {
  it('cycles a layer Auto, Force, Hide and back, leaving the others alone', () => {
    let dev = NO_DEV;
    expect(devLayerMode(dev, 'iron')).toBe('auto');
    dev = cycleDevLayer(dev, 'iron');
    expect(devLayerMode(dev, 'iron')).toBe('force');
    dev = cycleDevLayer(dev, 'coal');
    dev = cycleDevLayer(dev, 'iron');
    expect(devLayerMode(dev, 'iron')).toBe('hide');
    dev = cycleDevLayer(dev, 'iron');
    expect(devLayerMode(dev, 'iron')).toBe('auto');
    expect(dev.layers).toEqual({ coal: 'force' });
    expect(NO_DEV.layers).toEqual({});
  });

  it('offers rings Auto, 0–3 and focus Auto, None, the ore layers and (Map 1b) the animals', () => {
    expect(DEV_MAP_RINGS.map((r) => r.ring)).toEqual([null, 0, 1, 2, 3]);
    expect(DEV_MAP_FOCUS.map((f) => f.focus)).toEqual([
      null,
      'none',
      'coal',
      'iron',
      'animal1',
      'animal2',
    ]);
    expect(effectiveFocus('iron', { ...NO_DEV, focus: 'coal' })).toBe('coal');
    expect(effectiveFocus('iron', { ...NO_DEV, focus: 'none' })).toBeNull();
  });

  it('acts on the layer states: force, hide and reveal all', () => {
    // A fresh book: no radar, every layer hidden.
    const ctx = mapContext({ done: [], gen: 4 });
    expect(layerStates(ctx, {}).every((s) => s.state === 'hidden' || s.key === 'self')).toBe(true);
    const all = layerStates(ctx, {}, { ...NO_DEV, revealAll: true });
    // Every layer is drawn: revealed, or forced like the player's own arrow (Map 1b).
    expect(all.every((s) => s.state !== 'hidden')).toBe(true);
    const dev = cycleDevLayer(cycleDevLayer({ ...NO_DEV, revealAll: true }, 'coal'), 'coal');
    const states = layerStates(ctx, {}, cycleDevLayer(dev, 'iron'));
    expect(states.find((s) => s.key === 'coal')?.state).toBe('hidden');
    expect(states.find((s) => s.key === 'iron')?.state).toBe('forced');
  });
});

describe('Balance 1a AC1.10: the guard site in the arena room', () => {
  it('next to a log column two high the column is the centre, else the feet cell', () => {
    const logs = new Set(['5,10,5', '5,11,5']);
    const r = {
      get: (x: number, y: number, z: number) => (logs.has(`${x},${y},${z}`) ? Block.LOG : 0),
    };
    expect(guardSiteAt(r, { x: 6.5, y: 10, z: 4.2 })).toEqual({ shaftX: 5, shaftZ: 5, floorY: 10 });
    expect(guardSiteAt(r, { x: 7.5, y: 10, z: 5.5 })).toEqual({ shaftX: 7, shaftZ: 5, floorY: 10 });
    // A single log is no column.
    logs.delete('5,11,5');
    expect(guardSiteAt(r, { x: 6.5, y: 10, z: 4.2 })).toEqual({ shaftX: 6, shaftZ: 4, floorY: 10 });
  });
});
