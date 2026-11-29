// Creature physics and the terrain rules (Phase 9A1 AC3.1 rules, AC3.3 falling).
import { describe, expect, it } from 'vitest';
import { CREATURE_MAX_DROP } from '../game/config';
import { flatWorld } from '../testing/creatureWorlds';
import { Block } from '../world/blocks';
import {
  type CreatureBody,
  NO_ENTRY,
  areaLoaded,
  boxHitsSolid,
  canEnter,
  creatureWorldOf,
  headCells,
  isStandingCell,
  standingIn,
  stepCreature,
} from './creaturePhysics';

const G = 40;
const DT = 0.05;

function body(x: number, y: number, z: number, hops = false): CreatureBody {
  return { x, y, z, vx: 0, vy: 0, vz: 0, width: 0.9, height: 1.5, hops, onGround: false };
}

describe('stepCreature', () => {
  it('falls and lands on the ground', () => {
    const view = creatureWorldOf(flatWorld(G));
    const b = body(0.5, G + 5, 0.5);
    for (let i = 0; i < 60; i++) stepCreature(b, view, DT);
    expect(b.y).toBeCloseTo(G, 6);
    expect(b.onGround).toBe(true);
  });

  it('a walker steps up one block but not two', () => {
    const world = flatWorld(G);
    for (let x = 3; x < 12; x++) for (let z = -1; z <= 1; z++) world.setBlock(x, G, z, Block.STONE);
    const view = creatureWorldOf(world);
    const b = body(0.5, G, 0.5);
    b.onGround = true;
    for (let i = 0; i < 60; i++) {
      b.vx = 1.4;
      stepCreature(b, view, DT);
    }
    expect(b.y).toBeCloseTo(G + 1, 6);
    expect(b.x).toBeGreaterThan(4);
    // A wall of two.
    world.setBlock(7, G + 1, 0, Block.STONE);
    world.setBlock(7, G + 2, 0, Block.STONE);
    world.setBlock(7, G + 1, 1, Block.STONE);
    world.setBlock(7, G + 2, 1, Block.STONE);
    for (let i = 0; i < 80; i++) {
      b.vx = 1.4;
      stepCreature(b, view, DT);
    }
    expect(b.x).toBeLessThan(7);
    expect(b.y).toBeCloseTo(G + 1, 6);
    expect(world.verifyLight()).toBe(0);
  });

  it('a hopper hops over one block', () => {
    const world = flatWorld(G);
    for (let z = -1; z <= 1; z++) world.setBlock(3, G, z, Block.STONE);
    const view = creatureWorldOf(world);
    const b: CreatureBody = { ...body(0.5, G, 0.5, true), width: 0.6, height: 0.6 };
    b.onGround = true;
    let maxY = 0;
    for (let i = 0; i < 80; i++) {
      b.vx = 1.6;
      stepCreature(b, view, DT);
      maxY = Math.max(maxY, b.y);
    }
    expect(b.x).toBeGreaterThan(5);
    expect(maxY).toBeLessThan(G + 2.5);
  });

  it('never moves into a solid cell, also at a fast fall', () => {
    const view = creatureWorldOf(flatWorld(G));
    const b = body(0.5, G + 60, 0.5);
    b.vy = -50;
    for (let i = 0; i < 40; i++) {
      stepCreature(b, view, DT);
      expect(boxHitsSolid(view, b.x, b.y, b.z, b.width, b.height)).toBe(false);
    }
    expect(b.y).toBeCloseTo(G, 6);
  });
});

describe('canEnter (the terrain rules)', () => {
  it('allows level ground, one step up and a drop up to the limit', () => {
    const world = flatWorld(G);
    const view = creatureWorldOf(world);
    expect(canEnter(view, 0, G, 0, 1, 0, 2)).toBe(G);
    world.setBlock(1, G, 0, Block.STONE);
    expect(canEnter(view, 0, G, 0, 1, 0, 2)).toBe(G + 1);
    world.setBlock(1, G + 1, 0, Block.STONE);
    expect(canEnter(view, 0, G, 0, 1, 0, 2)).toBe(NO_ENTRY);
    // Drops: dig 2, then 3.
    world.setBlock(0, G - 1, 2, Block.AIR);
    world.setBlock(0, G - 2, 2, Block.AIR);
    expect(canEnter(view, 0, G, 1, 0, 2, 2)).toBe(G - CREATURE_MAX_DROP);
    world.setBlock(0, G - 3, 2, Block.AIR);
    expect(canEnter(view, 0, G, 1, 0, 2, 2)).toBe(NO_ENTRY);
    expect(world.verifyLight()).toBe(0);
  });

  it('refuses water, missing head room and unloaded chunks', () => {
    const world = flatWorld(G);
    const view = creatureWorldOf(world);
    world.setBlock(2, G - 1, 0, Block.WATER);
    expect(canEnter(view, 1, G, 0, 2, 0, 1)).toBe(NO_ENTRY);
    world.setBlock(3, G, 0, Block.WATER);
    expect(canEnter(view, 4, G, 0, 3, 0, 1)).toBe(NO_ENTRY);
    world.setBlock(5, G + 1, 0, Block.STONE);
    expect(canEnter(view, 6, G, 0, 5, 0, 1)).toBe(G);
    expect(canEnter(view, 6, G, 0, 5, 0, 2)).toBe(NO_ENTRY);
    // Step up under a low ceiling: the creature's own head room counts.
    world.setBlock(8, G, 0, Block.STONE);
    world.setBlock(7, G + 2, 0, Block.STONE);
    expect(canEnter(view, 7, G, 0, 8, 0, 2)).toBe(NO_ENTRY);
    expect(canEnter(view, 15, G, 0, 16 * 3, 0, 2)).toBe(NO_ENTRY);
    expect(world.verifyLight()).toBe(0);
  });

  it('finds standing cells and loaded areas', () => {
    const world = flatWorld(G);
    const view = creatureWorldOf(world);
    expect(isStandingCell(view, 0, G, 0, 2)).toBe(true);
    expect(isStandingCell(view, 0, G + 1, 0, 2)).toBe(false);
    expect(standingIn(view, 0, 0, G + 8, G - 8, 2)).toBe(G);
    expect(standingIn(view, 0, 0, G - 2, G - 8, 2)).toBe(NO_ENTRY);
    expect(headCells(1.5)).toBe(2);
    expect(headCells(0.6)).toBe(1);
    expect(headCells(1)).toBe(1);
    expect(areaLoaded(view, 0, 0, 14)).toBe(true);
    expect(areaLoaded(view, 0, 0, 40)).toBe(false);
  });
});
