// Test helper: the built Delve of the full story in a lit world, with its gallery's way and a fire at the shaft's foot (Story 3, second half, B2).
import { creatureWorldOf } from '../creatures/creaturePhysics';
import { CHUNK_SIZE } from '../game/config';
import { layoutOf } from '../story/baseLayout';
import { rehearse } from '../story/story';
import { STORY_3_FULL, fullStory } from '../story/story3/half2/full';
import { galleryWay } from '../story/story3/half2/gallery';
import { HALF2, type Half2Values } from '../story/story3/half2/values';
import { Block } from '../world/blocks';
import { World } from '../world/World';
import type { Cell, Gallery } from './plainHall';

/** Blocks: the shaft's foot, the gallery, the ore hall and every niche beside them. */
const LAND = { x: [124, 166], z: [-132, -24] } as const;

export interface DelveSite extends Gallery {
  /** From the fire over the bridge to the gallery's first cell. */
  readonly toRow: readonly Cell[];
  marker(name: string): { readonly from: Cell; readonly to: Cell };
}

/** Every chunk of the Delve and round it, lit. */
export function lightDelve(world: World): void {
  const [x0, x1, z0, z1] = [...LAND.x, ...LAND.z].map((v) => Math.floor(v / CHUNK_SIZE));
  for (let cz = z0 - 1; cz <= z1 + 1; cz++)
    for (let cx = x0 - 1; cx <= x1 + 1; cx++) world.generate(cx, cz);
  for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) world.light(cx, cz);
}

let shared: DelveSite | null = null;

/** As a player has it who came this far: the bridge lies, a fire burns at the foot; the cups are cold. */
export function delveSite(values: Half2Values = HALF2): DelveSite {
  if (values === HALF2 && shared) {
    rehearse(shared.story);
    return shared;
  }
  const story = values === HALF2 ? STORY_3_FULL : fullStory(values);
  rehearse(story);
  const layout = layoutOf(story);
  const marker = (name: string): { from: Cell; to: Cell } => {
    const m = layout.markers.get(name);
    if (!m) throw new Error(`no marker ${name}`);
    return m;
  };
  const world = new World(story.seed, { version: 5, story: story.id, base: story.base });
  lightDelve(world);
  const { from, to } = marker('shaft.gap');
  const near = marker('shaft.near').from;
  const bridge = Array.from({ length: to[2] - from[2] + 1 }, (_, i) => to[2] - i);
  for (const z of bridge) world.setBlock(near[0], to[1], z, Block.STONE);
  const bowl = marker('shaft.foot').from;
  world.setBlock(...bowl, Block.CAMPFIRE);
  const path = galleryWay(values);
  const site: DelveSite = {
    ...{ story, layout, world, view: creatureWorldOf(world), bowl, path, marker, still: true },
    toRow: [near, marker('shaft.far').from, path.cells[0]],
  };
  if (values === HALF2) shared = site;
  return site;
}
