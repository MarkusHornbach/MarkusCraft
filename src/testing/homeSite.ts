// The ground of `kit-home` for tests and measuring (Story 3 H3): its lit chunks and named places.
import { CHUNK_SIZE } from '../game/config';
import { type CreatureWorld, creatureWorldOf } from '../creatures/creaturePhysics';
import { layoutOf } from '../story/baseLayout';
import { darkAreasOf } from '../story/dark';
import { KIT_HOME } from '../story/testStories';
import { Block } from '../world/blocks';
import { World } from '../world/World';

export type Cell = readonly [number, number, number];

/** A marker of the ruin: its lowest and highest cell. */
export function homeMarker(name: string): { from: Cell; to: Cell } {
  const m = layoutOf(KIT_HOME).markers.get(`home.${name}`);
  if (!m) throw new Error(`no marker ${name}`);
  return m;
}

/** The one dark area, with `when` left out. */
export const [HOME_DARK] = darkAreasOf(KIT_HOME);

/** A fresh world with every chunk of the dark box, and one more around it, generated and lit. */
export function homeSite(): { world: World; view: CreatureWorld } {
  const { seed, id, base } = KIT_HOME;
  const world = new World(seed, { version: 5, story: id, base });
  const [box] = HOME_DARK.ground;
  const [x0, z0, x1, z1] = [box.from[0], box.from[2], box.to[0], box.to[2]].map((v) =>
    Math.floor(v / CHUNK_SIZE),
  );
  for (let cz = z0 - 2; cz <= z1 + 2; cz++)
    for (let cx = x0 - 2; cx <= x1 + 2; cx++) world.generate(cx, cz);
  for (let cz = z0 - 1; cz <= z1 + 1; cz++)
    for (let cx = x0 - 1; cx <= x1 + 1; cx++) world.light(cx, cz);
  return { world, view: creatureWorldOf(world) };
}

/** The same with only the chunks of a small render distance round a column loaded and lit. */
export function homeSiteFrom(x: number, z: number, lit: number): ReturnType<typeof homeSite> {
  const { seed, id, base } = KIT_HOME;
  const world = new World(seed, { version: 5, story: id, base });
  const [cx, cz] = [Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE)];
  for (const r of [lit + 1, lit])
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++)
        if (r > lit) world.generate(cx + dx, cz + dz);
        else world.light(cx + dx, cz + dz);
  return { world, view: creatureWorldOf(world) };
}

/** The roof over the ruin's floor, but for the last `holes` of its 30 cells. */
export function roofCells(holes: number): Cell[] {
  const { from, to } = homeMarker('floor');
  const y = homeMarker('ridge').from[1];
  const cells: Cell[] = [];
  for (let z = from[2]; z <= to[2]; z++)
    for (let x = from[0]; x <= to[0]; x++) cells.push([x, y, z]);
  return cells.slice(0, cells.length - holes);
}

/** What makes the ruin a home: the roof, a furnace and a chest, as a player sets them. */
export function homeBlocks(holes = 3): { x: number; y: number; z: number; id: number }[] {
  const [x, y, z] = homeMarker('floor').from;
  return [
    ...roofCells(holes).map(([rx, ry, rz]) => ({
      x: rx,
      y: ry,
      z: rz,
      id: Block.PLANKS as number,
    })),
    { x: x + 4, y, z, id: Block.FURNACE },
    { x: x + 4, y, z: z + 1, id: Block.CHEST },
  ];
}
