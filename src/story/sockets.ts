// The socket check (Guide 1b): every cell a story asks the player to fill is free, has something to place against and can be reached. Pure.
import { CHUNK_SIZE, PLAYER_EYE_HEIGHT, REACH, WORLD_HEIGHT } from '../game/config';
import { BLOCKS, getBlockDef, isLever, isSolid } from '../world/blocks';
import { blockIndex } from '../world/chunk';
import { generateChunk } from '../world/generation/terrain';
import { raycast } from '../world/raycast';
import { layoutOf } from './baseLayout';
import { type Condition, eachCondition } from './conditions';
import { refCell } from './layout';
import type { Story } from './story';

export type BlockReader = (x: number, y: number, z: number) => number;

/** One checked cell: where it is, which marker named it (if any) and how many faces can be aimed at. */
export interface SocketReport {
  readonly cell: readonly [number, number, number];
  readonly marker: string | null;
  /** The faces of its neighbours that a player can aim at from a standable cell. */
  readonly faces: number;
  readonly problems: readonly string[];
}

export interface SocketCheck {
  readonly sockets: readonly SocketReport[];
  /** One line per problem, naming the story, the marker and the blocking cells. */
  readonly problems: readonly string[];
}

const DIRS: readonly (readonly [number, number, number])[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

/** A block reader over a story's generated world (generator 5); chunks generated on demand. */
export function storyBlockReader(story: Story): BlockReader {
  const gen = { version: 5 as const, story: story.id, base: story.base };
  const chunks = new Map<string, Uint8Array>();
  return (x, y, z) => {
    if (y < 0) return 1;
    if (y >= WORLD_HEIGHT) return 0;
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const key = `${cx},${cz}`;
    let data = chunks.get(key);
    if (!data) chunks.set(key, (data = generateChunk(story.seed, cx, cz, gen)));
    return data[blockIndex(x - cx * CHUNK_SIZE, y, z - cz * CHUNK_SIZE)];
  };
}

function name(id: number): string {
  return BLOCKS[id] ? getBlockDef(id).name : `block ${id}`;
}

/** The feet may hang this far past the edge of the block under them (the player's half width). */
const HANG = 0.3;

/** Whether a body standing with its feet at (px, py, pz) fits: its cells are free, two high. */
function bodyFits(get: BlockReader, px: number, py: number, pz: number): boolean {
  for (const ox of [-HANG, HANG]) {
    for (const oz of [-HANG, HANG]) {
      const x = Math.floor(px + ox);
      const z = Math.floor(pz + oz);
      if (isSolid(get(x, py, z)) || isSolid(get(x, py + 1, z))) return false;
    }
  }
  return true;
}

/**
 * Faces of `cell`'s neighbours that a ray from a standing player's eye (within `REACH` of the
 * aimed point) hits with the face turned to `cell`; that is, a block placed there lands in
 * `cell`. A player stands on any solid block and may hang `HANG` past its edge.
 */
export function reachableFaces(
  get: BlockReader,
  cell: readonly [number, number, number],
  /** Guide 1c: only count standing places (feet x, y, z) this accepts, for "from inside / outside". */
  standing: (px: number, py: number, pz: number) => boolean = () => true,
): number {
  const [sx, sy, sz] = cell;
  let faces = 0;
  const span = Math.ceil(REACH) + 1;
  for (const [dx, dy, dz] of DIRS) {
    const nx = sx + dx;
    const ny = sy + dy;
    const nz = sz + dz;
    if (!isSolid(get(nx, ny, nz))) continue;
    // The aimed point: the middle of the neighbour's face that looks at the socket.
    const ax = nx + 0.5 - dx * 0.5;
    const ay = ny + 0.5 - dy * 0.5;
    const az = nz + 0.5 - dz * 0.5;
    let seen = false;
    for (let bx = Math.floor(ax) - span; bx <= Math.floor(ax) + span && !seen; bx++) {
      for (let bz = Math.floor(az) - span; bz <= Math.floor(az) + span && !seen; bz++) {
        for (let by = Math.floor(ay) - span - 2; by <= Math.floor(ay) + span && !seen; by++) {
          // The support block, standing on it: feet at by + 1.
          if (!isSolid(get(bx, by, bz))) continue;
          const feet = by + 1;
          for (const px of [bx - HANG, bx + 0.5, bx + 1 + HANG]) {
            for (const pz of [bz - HANG, bz + 0.5, bz + 1 + HANG]) {
              if (seen) continue;
              const ey = feet + PLAYER_EYE_HEIGHT;
              if ((px - ax) ** 2 + (ey - ay) ** 2 + (pz - az) ** 2 > REACH * REACH) continue;
              if (!standing(px, feet, pz) || !bodyFits(get, px, feet, pz)) continue;
              const hit = raycast(get, px, ey, pz, ax - px, ay - ey, az - pz, REACH);
              if (hit && hit.x === nx && hit.y === ny && hit.z === nz) {
                const [fx, fy, fz] = hit.face;
                if (fx === -dx && fy === -dy && fz === -dz) seen = true;
              }
            }
          }
        }
      }
    }
    if (seen) faces++;
  }
  return faces;
}

/** Checks one cell against a world. */
export function checkSocket(
  get: BlockReader,
  cell: readonly [number, number, number],
  label: string,
): SocketReport {
  const [x, y, z] = cell;
  const problems: string[] = [];
  const here = get(x, y, z);
  if (isSolid(here) && !getBlockDef(here).replaceable) {
    problems.push(`${label} is not free: ${name(here)} at (${x}, ${y}, ${z})`);
  }
  const solid = DIRS.filter(([dx, dy, dz]) => isSolid(get(x + dx, y + dy, z + dz)));
  let faces = 0;
  if (problems.length === 0) {
    if (solid.length === 0) {
      problems.push(`${label} has nothing to place against at (${x}, ${y}, ${z})`);
    } else {
      faces = reachableFaces(get, cell);
      if (faces === 0) {
        const around = solid
          .map(
            ([dx, dy, dz]) =>
              `${name(get(x + dx, y + dy, z + dz))} at (${x + dx}, ${y + dy}, ${z + dz})`,
          )
          .join(', ');
        problems.push(`${label} cannot be reached at (${x}, ${y}, ${z}); blocked by ${around}`);
      }
    }
  }
  return { cell, marker: null, faces, problems };
}

/** The cells the story's triggers and signs name with the block they want, markers resolved. */
function wantedCells(story: Story): { cell: [number, number, number]; block: number }[] {
  const layout = layoutOf(story);
  const out = new Map<string, { cell: [number, number, number]; block: number }>();
  const visit = (rule: Condition): void =>
    eachCondition(rule, (r) => {
      if (!('blockAt' in r) || isLever(r.block)) return;
      const c = typeof r.blockAt === 'string' ? refCell(r.blockAt, layout) : r.blockAt;
      if (c) out.set(c.join(','), { cell: [c[0], c[1], c[2]], block: r.block });
    });
  for (const t of story.triggers) visit(t.when);
  for (const sign of story.signs ?? []) for (const text of sign.texts) if (text.if) visit(text.if);
  return [...out.values()];
}

/**
 * Every `blockAt` cell of the story's triggers and signs, against the generated world of the
 * story (base terrain, trees, overlay). Each cell is judged as the last one of the story
 * to be filled (the others hold their wanted block), so a chain of cells may rest on itself.
 * Protection is ignored.
 */
export function checkSockets(
  story: Story,
  get: BlockReader = storyBlockReader(story),
): SocketCheck {
  const layout = layoutOf(story);
  const names = new Map<string, string>();
  for (const [marker, m] of layout.markers) names.set(m.from.join(','), marker);
  const wanted = wantedCells(story);
  const filled = new Map(wanted.map((w) => [w.cell.join(','), w.block]));
  const sockets: SocketReport[] = [];
  const problems: string[] = [];
  for (const { cell } of wanted) {
    const own = cell.join(',');
    // The cell itself is judged on the bare world: the free test and the reach need it empty.
    const others: BlockReader = (x, y, z) => {
      const key = `${x},${y},${z}`;
      return key !== own && filled.has(key) ? (filled.get(key) as number) : get(x, y, z);
    };
    const marker = names.get(own) ?? null;
    const label = `${story.id}: socket ${marker ?? `[${own}]`}`;
    const bare = get(cell[0], cell[1], cell[2]);
    const view: BlockReader = (x, y, z) =>
      x === cell[0] && y === cell[1] && z === cell[2] ? bare : others(x, y, z);
    const report = { ...checkSocket(view, cell, label), marker };
    sockets.push(report);
    problems.push(...report.problems);
  }
  return { sockets, problems };
}
