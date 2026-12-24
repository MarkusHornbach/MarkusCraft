// The generated Old Works for tests and measuring (Trial 1e): its lit chunks, with any door, span and cup set.
import { walkTo } from '../bot/walk';
import { CHUNK_SIZE, SIM_DT } from '../game/config';
import { stepPlayer } from '../player/physics';
import { createPlayer } from '../player/player';
import { World } from '../world/World';
import { Block } from '../world/blocks';
import { appearingCells } from '../story/appearing';
import { creatureWorldOf } from '../creatures/creaturePhysics';
import type { DarkSite } from '../combat/darkRun';
import { layoutOf } from '../story/baseLayout';
import { STORY_3_TRIAL } from '../story/story3/trial';
import type { LAMP_CUPS } from '../story/story3/works';

export type LampCup = (typeof LAMP_CUPS)[number];
export type Cell = readonly [number, number, number];

export interface WorksState {
  /** Appearing entries that hold: `yard-door`, `span-1`, `span-2`. */
  readonly on?: readonly string[];
  /** Cups with a torch in them. */
  readonly lit?: readonly LampCup[];
}

/** A marker's lowest and highest cell. */
export function worksMarker(name: string): { from: Cell; to: Cell } {
  const m = layoutOf(STORY_3_TRIAL).markers.get(name);
  if (!m) throw new Error(`no marker ${name}`);
  return m;
}

/** A fresh world with every chunk within `STORY_MARGIN`-and-more of the Works generated and lit. */
export function worksWorld(state: WorksState = {}): World {
  const story = STORY_3_TRIAL;
  const layout = layoutOf(story);
  const world = new World(story.seed, { version: 5, story: story.id, base: story.base });
  const gate = worksMarker('gate.all');
  const works = worksMarker('works.all');
  const pad = 2 * CHUNK_SIZE;
  const [x0, z0, x1, z1] = [
    gate.from[0] - pad,
    works.from[2] - pad,
    works.to[0] + pad,
    works.to[2] + pad,
  ].map((v) => Math.floor(v / CHUNK_SIZE));
  for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) world.generate(cx, cz);
  for (let cz = z0 + 1; cz < z1; cz++) for (let cx = x0 + 1; cx < x1; cx++) world.light(cx, cz);
  for (const id of state.on ?? []) {
    const entry = story.appearing?.find((e) => e.id === id);
    if (!entry) throw new Error(`no appearing entry ${id}`);
    for (const [x, y, z] of appearingCells(entry, layout) ?? [])
      world.setBlock(x, y, z, entry.block);
  }
  for (const cup of state.lit ?? []) world.setBlock(...worksMarker(cup).from, Block.TORCH);
  return world;
}

/** The Undercroft for dark runs: cup, sun, cup; stretch 0 lies under the cleft, 1 under the far side. */
export function undercroftSite(lit: readonly LampCup[], time: number): DarkSite {
  const world = worksWorld({ on: ['yard-door', 'span-1', 'span-2'], lit });
  const sun = worksMarker('works.sun').from;
  const cup1 = worksMarker('works.under-cup-1').from;
  const cup2 = worksMarker('works.under-cup-2').from;
  // On the middle line, beside each cup.
  const lights: Cell[] = [[sun[0], sun[1], cup1[2]], sun, [cup2[0], sun[1], sun[2]]];
  return { story: STORY_3_TRIAL, world, view: creatureWorldOf(world), time, lights };
}

/** Every standing cell reached on foot, any drop allowed. */
export function reached(
  world: World,
  from: { x: number; y: number; z: number },
  box: { from: Cell; to: Cell },
): Cell[] {
  const out: Cell[] = [];
  walkTo(
    { block: (x, y, z) => world.getBlock(x, y, z) },
    from,
    (x, y, z) => {
      out.push([x, y, z]);
      return false;
    },
    { minX: box.from[0], maxX: box.to[0], minZ: box.from[2], maxZ: box.to[2] },
  );
  return out;
}

/** How far the front edge of a running jump gets while it falls `drop` blocks (measured, blocks). */
export function jumpRange(drop: number): number {
  let best = 0;
  for (let delay = 20; delay < 40; delay++) {
    const edge = { isSolidAt: (x: number, y: number) => x < 0 && y < 100, isWaterAt: () => false };
    const p = createPlayer(-3.5, 100, 0.5);
    p.yaw = -Math.PI / 2;
    p.onGround = true;
    for (let i = 0; i < 400; i++) {
      stepPlayer(
        p,
        { forward: 1, strafe: 0, jump: i >= delay, sprint: true, descend: false },
        edge,
        SIM_DT,
      );
      if (p.x > 0.3 && p.y <= 100 - drop && p.vy <= 0) {
        best = Math.max(best, p.x + 0.3);
        break;
      }
    }
  }
  return best;
}
