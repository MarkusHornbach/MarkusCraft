// Kit 1b AC2.2: the margin rule's number, proven with the real player physics (plan 6.10).
import { describe, expect, it } from 'vitest';
import { PLAYER_WIDTH, SIM_DT, STORY_MARGIN } from '../game/config';
import { type MoveInput, type PhysicsWorld, stepPlayer } from '../player/physics';
import { createPlayer } from '../player/player';
import { checkStory } from './check';
import type { Story } from './story';
import { KIT_ZONES } from './testStories';

/** The ground's top layer; walls and the inner floor stand on it. */
const GROUND = 9;
/** A closed wall region: x and z 0..8, `WALL_HEIGHT` cells above the ground (like the yard). */
const WALL_FROM = 0;
const WALL_TO = 8;
const WALL_HEIGHT = 3;
const HALF = PLAYER_WIDTH / 2;
/** The eight running directions as yaws (0 runs north, -z; positive turns left). */
const YAWS = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);
const RUN: MoveInput = { forward: 1, strafe: 0, jump: false, sprint: true, descend: false };
const JUMP: MoveInput = { ...RUN, jump: true };

/** Chebyshev distance of a column from the wall box (0 inside). */
function ringOf(x: number, z: number): number {
  const dx = Math.max(WALL_FROM - x, 0, x - WALL_TO);
  const dz = Math.max(WALL_FROM - z, 0, z - WALL_TO);
  return Math.max(dx, dz);
}

/**
 * The world a player builds outside the protection: the ground, the walls, and a platform
 * at `height` cells above the ground over every column beyond `margin` (the best running
 * start a pillar or a bridge can give).
 */
function worldOf(margin: number, height: number): PhysicsWorld {
  return {
    isSolidAt(x, y, z) {
      if (y <= GROUND) return true;
      const ring = ringOf(x, z);
      if (ring === 0) {
        const wall = x === WALL_FROM || x === WALL_TO || z === WALL_FROM || z === WALL_TO;
        return wall && y <= GROUND + WALL_HEIGHT;
      }
      return ring > margin && y <= GROUND + height;
    },
    isWaterAt: () => false,
  };
}

/** Whether the player's box overlaps the closed region's columns. */
function overRegion(x: number, z: number): boolean {
  return (
    x + HALF > WALL_FROM && x - HALF < WALL_TO + 1 && z + HALF > WALL_FROM && z - HALF < WALL_TO + 1
  );
}

/**
 * Every running jump of the rule: from each standing cell just outside the margin, at each
 * platform height up to the wall's height + 2, in each of 8 directions at sprint speed,
 * jumping at each step before it leaves the platform. Returns the jumps that reached the
 * closed region (on or inside its walls).
 */
function breaches(margin: number): string[] {
  const out: string[] = [];
  const ring = margin + 1;
  for (let height = 0; height <= WALL_HEIGHT + 2; height++) {
    const world = worldOf(margin, height);
    for (let z = WALL_FROM - ring; z <= WALL_TO + ring; z++) {
      for (let x = WALL_FROM - ring; x <= WALL_TO + ring; x++) {
        if (ringOf(x, z) !== ring) continue;
        for (const yaw of YAWS) {
          for (let delay = 0; delay <= 12; delay++) {
            const p = createPlayer(x + 0.5, GROUND + 1 + height, z + 0.5);
            p.yaw = yaw;
            p.onGround = true;
            p.vx = -Math.sin(yaw) * 5.6;
            p.vz = -Math.cos(yaw) * 5.6;
            for (let step = 0; step < 120; step++) {
              stepPlayer(p, step < delay ? RUN : JUMP, world, SIM_DT);
              if (overRegion(p.x, p.z)) {
                out.push(`h ${height} from ${x},${z} yaw ${yaw.toFixed(2)} delay ${delay}`);
                break;
              }
            }
          }
        }
      }
    }
  }
  return out;
}

describe('the margin rule (Kit 1b AC2.2)', () => {
  it(`Kit 1b AC2.2: from beyond STORY_MARGIN (${STORY_MARGIN}) no running jump reaches a closed wall`, () => {
    expect(breaches(STORY_MARGIN)).toEqual([]);
  });

  it('Kit 1b AC2.2: the test bites: with a margin of 1 a running jump does reach the walls', () => {
    expect(breaches(1).length).toBeGreaterThan(0);
  });

  it('Kit 1b AC2.2: checkStory refuses a closed region without the margin and accepts it with', () => {
    expect(checkStory(KIT_ZONES).errors).toEqual([]);
    const short: Story = {
      ...KIT_ZONES,
      areas: KIT_ZONES.areas.map((a) =>
        a.id === 'yard-zone'
          ? { ...a, boxes: [{ marker: 'yard.walls', margin: STORY_MARGIN - 1, top: true }] }
          : a,
      ),
    };
    expect(checkStory(short).errors.join('\n')).toContain('closed region "yard.walls"');
    const low: Story = {
      ...KIT_ZONES,
      areas: KIT_ZONES.areas.map((a) =>
        a.id === 'yard-zone'
          ? { ...a, boxes: [{ marker: 'yard.walls', margin: STORY_MARGIN }] }
          : a,
      ),
    };
    expect(checkStory(low).errors.join('\n')).toContain('up to the world top');
    const unprotected: Story = {
      ...KIT_ZONES,
      areas: KIT_ZONES.areas.map((a) => (a.id === 'yard-zone' ? { id: a.id, boxes: a.boxes } : a)),
    };
    expect(checkStory(unprotected).errors.join('\n')).toContain('closed region "yard.walls"');
  });
});
