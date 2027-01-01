// Test helper (Story 3, second half, B6b): `story-3` whole, from the first log to an ending, alone or as two: the test player of the first half and the Tor, then the walker of the Hall with everything that player had.
import type { PlayerRecord } from '../actions/playerRecord';
import type { Bot } from '../bot/Bot';
import type { HalfRun } from '../bot/halfPlayer';
import { TorPlayer } from '../bot/torPlayer';
import { CHUNK_SIZE, WORLD_HEIGHT } from '../game/config';
import { foodCount } from '../hunting/foodLimit';
import { addItems } from '../items/inventory';
import { Item } from '../items/items';
import type { WorldProgress } from '../progress/progress';
import { type Story, rehearse } from '../story/story';
import { STORY_3 } from '../story/story3/story3';
import type { Side } from '../story/story3/half2/choice';
import { HALF2 } from '../story/story3/half2/values';
import type { World } from '../world/World';
import { blockIndex } from '../world/chunk';
import { playPair } from './halfPair';
import type { Cell } from './landSite';
import { openOld } from './openOld';
import type { StoredWorld } from './oldWorlds';
import { beginWith, hasPlayed, pairFrom } from './openRun';
import { SealedWalker } from './sealedRun';

/** What somebody has in the fire room after the whole way there: one save for both endings. */
export interface AtFireRoom {
  readonly run: HalfRun;
  readonly world: World;
  readonly time: number;
  readonly cell: Cell;
  readonly record: PlayerRecord;
  readonly progress: WorldProgress;
  readonly flags: readonly string[];
  readonly guest: PlayerRecord | null;
}

function eachCell<T>(
  all: ReadonlyMap<string, ReadonlyMap<number, T>>,
  look: (cell: Cell, value: T) => void,
): void {
  for (const [key, chunk] of all) {
    const [cx, cz] = key.split(',').map(Number);
    for (let y = 0; y < WORLD_HEIGHT; y++)
      for (let lz = 0; lz < CHUNK_SIZE; lz++)
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const value = chunk.get(blockIndex(lx, y, lz));
          if (value !== undefined) look([cx * CHUNK_SIZE + lx, y, cz * CHUNK_SIZE + lz], value);
        }
  }
}

/**
 * Before the Hall they go home by the fire road for the stores (`courtWalk.slow.test.ts` plays that way):
 * what the chests of the valley have of food goes into the bags, first into the emptier one.
 */
function fetchStores(world: World, bags: readonly PlayerRecord[]): PlayerRecord[] {
  const out = [...bags];
  eachCell(world.states, ([x, y, z], state) => {
    if (state.kind !== 'chest') return;
    for (let i = 0; i < state.slots.length; i++) {
      const have = world.getState(x, y, z);
      if (have?.kind !== 'chest' || have.slots[i]?.item !== Item.COOKED_MEAT) continue;
      let left = have.slots[i]?.count ?? 0;
      for (const k of out.map((_, n) => n).sort((a, b) => carried(out[a]) - carried(out[b]))) {
        const count = Math.min(left, HALF2.stores - carried(out[k]));
        if (count <= 0) continue;
        out[k] = { ...out[k], slots: addItems(out[k].slots, Item.COOKED_MEAT, count).slots };
        left -= count;
      }
      const rest = left > 0 ? { item: Item.COOKED_MEAT, count: left } : null;
      world.setState(x, y, z, { ...have, slots: have.slots.map((s, n) => (n === i ? rest : s)) });
    }
  });
  return out;
}
const carried = (record: PlayerRecord): number => foodCount(record.slots);

function stateOf(run: HalfRun, bot: Bot, other: PlayerRecord | null): AtFireRoom {
  const { world, session } = bot;
  const [record, guest = null] = fetchStores(
    world,
    other ? [session.record, other] : [session.record],
  );
  const { progress, flags } = session;
  return {
    ...{ run, world, time: bot.timeOfDay, cell: bot.cell, record, progress, guest },
    flags: [...flags],
  };
}

/** The careful player from the cold bowl to the fire room. */
export function aloneToFireRoom(seed: number): AtFireRoom {
  rehearse(STORY_3);
  const player = new TorPlayer('careful', seed, 0);
  return stateOf(player.playHalf('fire-room'), player.bot, null);
}

/** The careful player goes on from a stored world of the first half, opened as this build opens it (B10). */
export function savedToFireRoom(stored: StoredWorld, seed: number): AtFireRoom {
  rehearse(STORY_3);
  const { world, session, pose, now } = openOld(stored, STORY_3);
  const player = new TorPlayer('careful', seed, 0, undefined, { ...STORY_3, time: now().time });
  const { bot } = player;
  carry(world, bot.world);
  hasPlayed(bot, session.record, session.progress, [...session.flags]);
  Object.assign(bot.pose, pose);
  return stateOf(player.playHalf('fire-room'), bot, null);
}

/** A careful host and a hasty guest. */
export async function pairToFireRoom(seed: number): Promise<AtFireRoom> {
  rehearse(STORY_3);
  const { run, bot, guest } = await playPair(seed, 0, 'fire-room', STORY_3);
  return stateOf(run, bot, guest.client.record);
}

/** Every block and chest the players left behind them, as a load brings them back. */
export function carry(from: World, to: World): void {
  eachCell(from.edits, ([x, y, z], id) => to.setBlock(x, y, z, id));
  eachCell(from.states, ([x, y, z], state) => to.setState(x, y, z, state));
}

/** Through the Hall and the Dusk Door to a lever, and what comes after it. */
function toEnding(walker: SealedWalker, side: Side): void {
  walker.cross(['middle', 'aisle']);
  walker.toBarRoom('day');
  if (side === 'right') {
    walker.decide();
    walker.toCrown();
  } else {
    walker.seal();
    walker.home();
  }
}

const at = (played: AtFireRoom): Story => ({ ...STORY_3, time: played.time });

export function aloneToEnding(played: AtFireRoom, side: Side): SealedWalker {
  const walker = new SealedWalker(at(played), HALF2);
  carry(played.world, walker.bot.world);
  beginWith(walker, played.record, played.progress, played.flags);
  walker.standAt(played.cell);
  toEnding(walker, side);
  return walker;
}

export async function pairToEnding(played: AtFireRoom, side: Side) {
  const { cell, record: host, progress, flags } = played;
  const pair = await pairFrom(
    1,
    { story: at(played), cell, host, guest: played.guest ?? host, progress, flags },
    (story, door) => {
      const walker = new SealedWalker(story, HALF2, door);
      carry(played.world, walker.bot.world);
      return walker;
    },
    (walker) => walker.standAt(cell),
  );
  toEnding(pair.runner, side);
  pair.runner.bot.pass(1000);
  return pair;
}
