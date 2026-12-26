// Test helper: opens a stored world as `Game.loadWorld` does (Story 3 A5), without a screen, and saves it again.
import { LocalSession } from '../actions/Session';
import type { PlayerRecord } from '../actions/playerRecord';
import { keepsakePlaces } from '../actions/keepsakes';
import { sessionStoryOf } from '../actions/storyRunner';
import { CHUNK_SIZE } from '../game/config';
import { campfireStand } from '../health/respawn';
import { countItems } from '../items/inventory';
import type { GuideTarget } from '../progress/guide';
import { type ProgressOutcome, levelOf } from '../progress/progress';
import { noticeTexts } from '../progress/view';
import { flagsMapLine } from '../radar/layers/states';
import type { MapContext } from '../radar/layers/rules';
import {
  type ChunkRecord,
  type LoadedWorld,
  type SavedPose,
  type WorldMeta,
  decodeWorld,
  encodeChunks,
  encodeMeta,
} from '../save/saveFormat';
import { layoutOf } from '../story/baseLayout';
import { sortedFlags } from '../story/flags';
import { TEXT_STORY_UPDATED, carriedOn, mapLineSince, pageSince } from '../story/goesOn';
import { layersOf } from '../story/mapLayers';
import { type Story, storyTables } from '../story/story';
import { english, tHelp } from '../text/text';
import { World } from '../world/World';
import { mapContext } from './mapContext';
import type { StoredWorld } from './oldWorlds';

export function decoded(stored: StoredWorld): LoadedWorld {
  const world = decodeWorld(stored.meta, stored.chunks);
  if (!world.ok) throw new Error(`the stored world is ${world.error}`);
  return world.value;
}

/** Opens a stored world in a build whose story is `story`, up to the end of its first step. */
export function openOld(stored: StoredWorld, story: Story) {
  const old = decoded(stored);
  const gen = { version: 5, story: story.id, base: story.base } as const;
  const world = new World(old.meta.seed, gen, old.edits, old.states);
  const seen = new Set<string>();
  const block = (x: number, y: number, z: number): number => {
    const [cx, cz] = [Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE)];
    if (!seen.has(`${cx},${cz}`)) world.generate(cx, cz);
    seen.add(`${cx},${cz}`);
    return world.getBlock(x, y, z);
  };
  const meta = carriedOn(old.meta, story, { getBlock: block });
  // The chunks around the player are there, as on a screen.
  for (let dz = -16; dz <= 16; dz += 16)
    for (let dx = -16; dx <= 16; dx += 16) block(meta.pose.x + dx, 1, meta.pose.z + dz);
  const pose = { x: meta.pose.x, y: meta.pose.y, z: meta.pose.z };
  const tables = storyTables(story);
  const notices: string[] = [];
  const outcomes: ProgressOutcome[] = [];
  const results: string[] = [];
  const session: LocalSession = new LocalSession(
    { world, mode: 'gathering', pose: () => pose, nowMs: () => 0 },
    meta.player,
    {
      onBlocks: () => {},
      onPlayer: () => {},
      onResult: (_action, result) => results.push(result.ok ? 'ok' : result.reason),
      onProgress: (_progress, now) => {
        outcomes.push(...now);
        notices.push(...noticeTexts(now, '', tables));
      },
      onFlags: (flags, changes, _fired, said) => {
        notices.push(...said.map(english));
        const before = new Set(flags);
        for (const c of changes) if (!before.delete(c.flag)) before.add(c.flag);
        const line = flagsMapLine(context(before), context(flags), layersOf(story));
        if (line !== null) notices.push(line);
      },
    },
    meta.progress,
    undefined,
    sessionStoryOf(story, meta.flags ?? [], meta.time),
  );
  function context(flags: ReadonlySet<string>): MapContext {
    const { progress, record } = session;
    return { ...mapContext({ gen: 5, flags }), progress, record, tables, feet: pose };
  }
  const guests = session.sweepGuests(meta.guests);
  const from = old.meta.story?.version ?? story.version;
  const step = (): void => session.noteStory({ feet: pose, time: meta.time });
  if (from < story.version) notices.push(tHelp(TEXT_STORY_UPDATED));
  step();
  let page: GuideTarget | null = null;
  if (from < story.version) {
    session.noteUpdated();
    page = pageSince(story, from, session.progress, tables);
    const line = mapLineSince(story, from, context(session.flags));
    if (line !== null) notices.push(line);
  }
  const now = (): WorldMeta => ({
    ...meta,
    guests,
    player: { ...session.record, breaking: null },
    progress: session.progress,
    flags: sortedFlags(session.flags),
    pose: { ...meta.pose, ...pose },
  });
  return {
    world,
    session,
    story,
    pose,
    block,
    page,
    notices,
    outcomes,
    results,
    step,
    guests,
    now,
    save(): StoredWorld {
      const keys = new Set([...world.edits.keys(), ...world.states.keys()]);
      const chunks: ChunkRecord[] = encodeChunks(meta.id, world.edits, keys, world.states);
      return structuredClone({ meta: encodeMeta(now()), chunks });
    },
  };
}

function ownedBy(record: PlayerRecord, pose: SavedPose, story: Story) {
  const { slots, xp, found, crafted, respawn, health, track } = record;
  const at = [pose.x, pose.y, pose.z];
  const level = levelOf(xp, storyTables(story));
  return { slots, xp, level, found, crafted, respawn, health, track, at };
}

/**
 * AC5.1: everything a player would miss, from a stored world alone; `stands` tells whether the
 * campfire each player is bound to is one in a build with this story.
 */
export function tableOf(stored: StoredWorld, story: Story) {
  const { meta, edits, states } = decoded(stored);
  const blocks = [...edits]
    .flatMap(([chunk, cells]) => [...cells].map(([i, id]) => `${chunk}:${i}=${id}`))
    .sort();
  const chests = [...states]
    .flatMap(([chunk, cells]) => [...cells].map(([i, s]) => `${chunk}:${i}=${JSON.stringify(s)}`))
    .sort();
  return {
    done: meta.progress.done,
    counts: meta.progress.counts,
    flags: meta.flags,
    time: meta.time,
    blocks,
    chests,
    player: ownedBy(meta.player, meta.pose, story),
    guests: meta.guests.map((g) => ({
      key: g.key,
      name: g.name,
      ...ownedBy(g.record, g.pose, story),
    })),
  };
}

/** Whether a player bound to its campfire wakes beside it in this world. */
export function wakesAtFire(
  record: PlayerRecord,
  block: (x: number, y: number, z: number) => number,
): boolean {
  return campfireStand(record.respawn, { getBlock: block }) !== null;
}

/** How many of an item the whole world holds: bags, guests' bags, chests. */
export function countEverywhere(stored: StoredWorld, item: number): number {
  const { meta, states } = decoded(stored);
  let n = countItems(meta.player.slots, item);
  for (const g of meta.guests) n += countItems(g.record.slots, item);
  for (const cells of states.values())
    for (const s of cells.values()) if (s.kind === 'chest') n += countItems(s.slots, item);
  return n;
}

/** The chest a keepsake of the story belongs in. */
export function homeOf(story: Story, item: number): readonly [number, number, number] {
  const place = keepsakePlaces(story).find((p) => p.item === item);
  if (!place) throw new Error(`${item} is no keepsake`);
  return place.cell;
}

export function startOf(story: Story): readonly [number, number, number] {
  return layoutOf(story).start;
}
