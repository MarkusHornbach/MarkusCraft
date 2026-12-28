// Story 3's land for tests (H7): `story-3` played alone at the shore, and free lines of sight over the real ground.
import type { Action } from '../actions/actions';
import { type ItemStack, type PlayerRecord, createPlayerRecord } from '../actions/playerRecord';
import { LocalSession } from '../actions/Session';
import { sessionStoryOf } from '../actions/storyRunner';
import { CHUNK_SIZE } from '../game/config';
import { layoutOf } from '../story/baseLayout';
import type { MidnightValues } from '../story/midnight';
import type { WorldProgress } from '../progress/progress';
import type { Story } from '../story/story';
import { english } from '../text/text';
import { STORY_3 } from '../story/story3/story3';
import { Block, isSolid } from '../world/blocks';
import { World } from '../world/World';

export type Cell = readonly [number, number, number];
type Point = readonly [number, number, number];

/** A marker of the story: its lowest and highest cell. */
export function landMarker(name: string, story: Story = STORY_3): { from: Cell; to: Cell } {
  const m = layoutOf(story).markers.get(name);
  if (!m) throw new Error(`no marker ${name}`);
  return m;
}

/** A fresh world of the story (Story 3's first half if left out), or the same one loaded from its edits and states; no chunk yet. */
export function landWorld(from?: World, story: Story = STORY_3): World {
  const gen = { version: 5, story: story.id, base: story.base } as const;
  return new World(story.seed, gen, from && new Map(from.edits), from && new Map(from.states));
}

/** Reads blocks anywhere, generating the chunks it needs. */
export function landReader(world = landWorld()): (x: number, y: number, z: number) => number {
  const seen = new Set<string>();
  return (x, y, z) => {
    const [cx, cz] = [Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE)];
    if (!seen.has(`${cx},${cz}`)) {
      seen.add(`${cx},${cz}`);
      world.generate(cx, cz);
    }
    return world.getBlock(x, y, z);
  };
}

/** The first cell with a block on the straight line from an eye to just before a point, or null. */
export function blockedAt(
  read: (x: number, y: number, z: number) => number,
  eye: Point,
  to: Point,
  before = 1.2,
): Cell | null {
  const d = Math.hypot(to[0] - eye[0], to[1] - eye[1], to[2] - eye[2]);
  let last = '';
  for (let t = 0; t < d - before; t += 0.05) {
    const at = (k: 0 | 1 | 2): number => Math.floor(eye[k] + ((to[k] - eye[k]) * t) / d);
    const cell: Cell = [at(0), at(1), at(2)];
    if (String(cell) === last) continue;
    last = String(cell);
    if (read(...cell) !== Block.AIR) return cell;
  }
  return null;
}

/** Whether a cell holds the player up or lets it fall. */
export function openBelow(id: number): boolean {
  return !isSolid(id);
}

/** A player alone at the bowl, with the given items from the bar's first slot on. */
export function shoreRig(
  o: {
    world?: World;
    flags?: readonly string[];
    items?: readonly ItemStack[];
    record?: PlayerRecord;
    progress?: WorldProgress;
    /** Another state of the story: a later version of it. */
    story?: Story;
    midnight?: MidnightValues;
    /** The session's clock; without it time stands still. */
    nowMs?: () => number;
  } = {},
) {
  const world = o.world ?? landWorld();
  for (let z = -2; z <= 2; z++) for (let x = -3; x <= 2; x++) world.generate(x, z);
  for (let z = -1; z <= 1; z++) for (let x = -2; x <= 1; x++) world.light(x, z);
  const [sx, sy, sz] = layoutOf(STORY_3).start;
  const pose = { x: sx + 0.5, y: sy, z: sz + 0.5 };
  const base = o.record ?? createPlayerRecord('gathering');
  const slots = o.items ? base.slots.map((_, i) => o.items?.[i] ?? null) : base.slots;
  const results: string[] = [];
  const said: string[] = [];
  const rests: string[] = [];
  const tells: string[] = [];
  const session = new LocalSession(
    { world, mode: 'gathering', pose: () => pose, nowMs: o.nowMs ?? (() => 0) },
    { ...base, slots },
    {
      onBlocks: () => {},
      onPlayer: () => {},
      onResult: (_a, r) => {
        results.push(r.ok ? 'ok' : r.reason);
        if (r.ok && r.rest) rests.push(r.rest);
      },
      onTell: (codes) => tells.push(...codes),
      onFlags: (_flags, _changes, _fired, texts) => said.push(...texts.map(english)),
    },
    o.progress,
    undefined,
    {
      ...sessionStoryOf(o.story ?? STORY_3, o.flags ?? []),
      ...(o.midnight ? { midnight: o.midnight } : {}),
    },
  );
  const at = (time: number): void => session.noteStory({ feet: pose, time });
  const submit = (action: Action): string => {
    session.submit(action);
    return results.at(-1) ?? '';
  };
  const place = ([x, y, z]: Cell, slot = 0): string => submit({ kind: 'place', x, y, z, slot });
  at(STORY_3.time);
  return {
    world,
    session,
    pose,
    at,
    place,
    submit,
    said,
    /** What the fires answered. */
    rests,
    /** Words for the player alone, by their codes. */
    tells,
    has: (flag: string) => session.flags.has(flag),
    camps: () => (session.storyCamps() ?? []).map((c) => c.id),
  };
}
