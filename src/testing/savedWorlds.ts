// Test helper (Story 3, second half, B10): the worlds of the first half that stand for the owner's, and what the whole story changes in them.
import { keepsakePlaces } from '../actions/keepsakes';
import { CHUNK_SIZE } from '../game/config';
import { encodeMeta } from '../save/saveFormat';
import { STORY_3 } from '../story/story3/story3';
import { Block } from '../world/blocks';
import { blockIndex } from '../world/chunk';
import { type Cell, landMarker } from './landSite';
import type { OldWorldId, StoredWorld } from './oldWorlds';
import { decoded, tableOf } from './openOld';
import at1 from './saved/at-1.json';
import at2 from './saved/at-2.json';
import at3 from './saved/at-3.json';
import at4 from './saved/at-4.json';
import at5 from './saved/at-5.json';
import at6 from './saved/at-6.json';
import at7 from './saved/at-7.json';
import beside from './saved/beside.json';
import chapter4 from './saved/chapter4.json';
import finished from './saved/finished.json';
import midnight from './saved/midnight.json';
import room from './saved/room.json';
import slope from './saved/slope.json';
import two from './saved/two.json';

/** All of them, saved by the build before the swap. */
export const OLD = {
  ...{ finished, chapter4, midnight, room, beside, slope, two },
  ...{ 'at-1': at1, 'at-2': at2, 'at-3': at3, 'at-4': at4 },
  ...{ 'at-5': at5, 'at-6': at6, 'at-7': at7 },
} as unknown as Readonly<Record<OldWorldId, StoredWorld>>;

/** Those whose first half is over: chapter 8 waits in them. */
export const DONE = [
  'finished',
  'room',
  'beside',
  'slope',
] as const satisfies readonly OldWorldId[];
/** Those with the key: iron and the new layers of the map show at once. */
export const WITH_KEY = [
  ...DONE,
  'midnight',
  'at-7',
  'two',
] as const satisfies readonly OldWorldId[];

/** A stored world whose record was changed as a player might have left it. */
export function changed(
  stored: StoredWorld,
  patch: (meta: ReturnType<typeof decoded>['meta']) => Partial<typeof meta>,
): StoredWorld {
  const { meta } = decoded(stored);
  return { ...stored, meta: encodeMeta({ ...meta, ...patch(meta) }) };
}

/** The guests with a bag like the host's, but for the keepsakes, and all else their own: those of the saved worlds had empty bags. */
export function guestsWithBags(stored: StoredWorld): StoredWorld {
  const kept = new Set(keepsakePlaces(STORY_3).map((p) => p.item));
  return changed(stored, ({ player, guests }) => ({
    guests: guests.map((g) => ({
      ...g,
      record: {
        ...g.record,
        slots: player.slots.map((s) => (s && kept.has(s.item) ? null : s)).reverse(),
        found: player.found,
        crafted: player.crafted,
      },
    })),
  }));
}

export const poseAt = ([x, y, z]: Cell) => ({ x: x + 0.5, y, z: z + 0.5, yaw: 0.5, pitch: 0 });
export const cellOf = (p: { x: number; y: number; z: number }): Cell => [
  Math.floor(p.x),
  Math.floor(p.y),
  Math.floor(p.z),
];

/** Everybody of a stored world saved at one cell, bound to a fire there. */
export const allAt = (stored: StoredWorld, cell: Cell): StoredWorld =>
  changed(stored, (m) => ({
    pose: poseAt(cell),
    player: { ...m.player, respawn: cell },
    guests: m.guests.map((g) => ({
      ...g,
      pose: poseAt(cell),
      record: { ...g.record, respawn: cell },
    })),
  }));

/** As `tableOf` writes a block. */
function written([wx, y, wz]: Cell, block: number): string {
  const chunk = [Math.floor(wx / CHUNK_SIZE), Math.floor(wz / CHUNK_SIZE)] as const;
  const [x, z] = [wx - chunk[0] * CHUNK_SIZE, wz - chunk[1] * CHUNK_SIZE];
  return `${String(chunk)}:${blockIndex(x, y, z)}=${block}`;
}

/**
 * What the story itself writes at the first step, over blocks of its own in closed ground: the
 * grille over the Tor Gate's keyhole, and no slate on the crown yet.
 */
export const NEW_BLOCKS: readonly string[] = [
  written(landMarker('court.lock', STORY_3).from, Block.IRON_BLOCK),
  written(landMarker('tor-crown.slate', STORY_3).from, Block.AIR),
];

/** A5's table of a world after the load, without what the story writes and sees there itself. */
export function keptOf(before: StoredWorld, after: StoredWorld) {
  const had = tableOf(before, STORY_3);
  const has = tableOf(after, STORY_3);
  // Where the player stands, the first step may see a closed place of the map (in any build).
  const flags = has.flags?.filter((f) => had.flags?.includes(f) || !f.startsWith('seen.'));
  const blocks = has.blocks.filter((b) => had.blocks.includes(b) || !NEW_BLOCKS.includes(b));
  return { ...has, flags, blocks };
}
