// Test helper (Story 3, second half, B5a): from the fire room cup by cup through both halves of the Quiet Hall to the last cup, and through the Dusk Door into the Bar Room (B5b), alone or as two.
import type { PlayerRecord } from '../actions/playerRecord';
import type { BotOptions } from '../bot/Bot';
import { playerKeyFromBytes } from '../net/roomCode';
import { layoutOf } from '../story/baseLayout';
import { roadFlag } from '../story/flags';
import { StoryLights } from '../story/lights';
import { type Story, rehearse } from '../story/story';
import { TASK_2 } from '../story/story3/half2/book';
import { type HallPart, type HallRow, SIDE_STAIR, hallWay } from '../story/story3/half2/hall';
import { DUSK_PASSED } from '../story/story3/half2/duskDoor';
import { BAR_SEEN } from '../story/story3/half2/voicesDoor';
import { HALF2, type Half2Values } from '../story/story3/half2/values';
import { GATE_OPEN } from '../story/story3/half2/voicesTor';
import { Block } from '../world/blocks';
import { COURT_FLAGS, CourtWalker, FULL_STORES, storedRecord } from './courtRun';
import { HALL_HEALTH } from './hallRun';
import { HALL_BEGINS, storyOf } from './hallSite';
import { trailing } from './ironRun';
import { type Cell, landMarker } from './landSite';
import { hostingBot } from './roomBot';

/** The row taken in the first half, and in the second. */
export type HallRows = readonly [HallRow, HallRow];

/** Who stands in the fire room: the gate is open, the bowl used, the points of the fifth hour. */
export const FIRE_ROOM_FLAGS = [...COURT_FLAGS, GATE_OPEN, roadFlag('tor')];
export const FIRE_ROOM_PROGRESS = { ...FULL_STORES, done: [...FULL_STORES.done, TASK_2.gate] };
export const FIRE_ROOM_XP = 470;
export function fireRoomRecord(): PlayerRecord {
  return { ...storedRecord(false), xp: FIRE_ROOM_XP, health: HALL_HEALTH };
}

/** When somebody leaves the last cup for the door: the shaft over it is bright by day alone. */
export type DoorTime = 'day' | 'night';
const DOOR_TIMES = { day: [0, 0.4], night: [0.55, 0.9] } as const;

export class QuietHallWalker extends CourtWalker {
  constructor(
    story: Story,
    private readonly values: Half2Values,
    room?: BotOptions['room'],
  ) {
    super(story, room);
  }

  at(name: string): Cell {
    return landMarker(name, this.story).from;
  }

  /** A room's door does not tell the light: read as the room does. */
  protected override brightest(marker: string): number | null | undefined {
    const { bot } = this;
    if (bot.session.conditionContext) return super.brightest(marker);
    return new StoryLights(layoutOf(this.story), [bot.world], () => bot.timeOfDay).brightest(
      marker,
    );
  }

  /** The flame goes along one row, not from cup to cup of both. */
  protected override carryFlame(): void {}

  /** A torch into each cup of a row, in its order; it eats beside each. */
  row(part: HallPart, row: HallRow): void {
    const { cells, lights } = hallWay(this.values, part, row);
    // To its doorway first: the nearest way to its cup may lead through the other row.
    this.go([...cells[0]]);
    for (const { cell, cup } of lights) if (cup) this.putBlock([...cell], Block.TORCH);
  }

  /** Merrin's stone and the lever; the stair beside it stands open. */
  rest(): void {
    this.read('rest-stone');
    this.pullLever('hall-rest.lever');
    this.bot.pass(100);
    if (!this.flags.has(SIDE_STAIR)) this.bot.fail('the side stair is shut');
  }

  cross([first, second]: HallRows): void {
    const { bot } = this;
    this.row(1, first);
    const way = hallWay(this.values, 1, first).cells;
    // On through the row's own doorway: with all cups lit there is nothing left to light.
    this.go([...way[way.length - 1]]);
    this.rest();
    this.row(2, second);
    const last = hallWay(this.values, 2, second).cells;
    this.go([...last[last.length - 1]]);
    bot.pass(200);
  }

  /** The slide where the day falls in, the last torch, the door before it falls shut, the stair and its signs. */
  toBarRoom(when: DoorTime): void {
    const { bot } = this;
    // The way through the Hall waits for the morning by itself (`lightTheWay`): the night is waited for here.
    const [from, to] = DOOR_TIMES[when];
    this.waitFor(from, to);
    this.playTask(this.tables.tasks.find((t) => t.id === TASK_2.door) ?? bot.fail('no door'), []);
    for (const flag of [DUSK_PASSED, BAR_SEEN])
      if (!this.flags.has(flag)) bot.fail(`no ${flag} behind the door`);
    for (const sign of ['bar-stone', 'bar-slate-right', 'bar-stone-left']) this.read(sign);
  }

  /** Beside the bowl of the fire room; the seed says on which side. */
  standInFireRoom(seed: number): void {
    const [x, y, z] = this.at('fire-room.fire');
    const [dx, dz] = HALL_BEGINS[seed % HALL_BEGINS.length];
    this.standAt([x + dx, y, z + dz]);
  }
}

/** One player; by day or by night it is the same down there. */
export function playHall(
  seed: number,
  rows: HallRows,
  values: Half2Values = HALF2,
): QuietHallWalker {
  const story = storyOf(values);
  rehearse(story);
  const walker = new QuietHallWalker(story, values);
  const { bot } = walker;
  bot.session.replaceRecord(fireRoomRecord());
  bot.session.replaceProgress(FIRE_ROOM_PROGRESS);
  bot.session.changeFlags(FIRE_ROOM_FLAGS, []);
  bot.startCreatures();
  walker.standInFireRoom(seed);
  walker.cross(rows);
  return walker;
}

/** Two in a room: the host lights the way, the guest goes behind it, to the last cup or through the door. */
export async function playHallPair(seed: number, rows: HallRows, toBar?: DoorTime) {
  const key = playerKeyFromBytes([95]);
  const story = storyOf(HALF2);
  const { markers } = layoutOf(story);
  const [x, y, z] = markers.get('fire-room.fire')?.from ?? [0, 0, 0];
  const pose = { x: x + 0.5, y, z: z + 2.5, yaw: 0, pitch: 0 };
  const room = await hostingBot(
    story,
    {
      hostCenter: [Math.floor(x / 16), Math.floor(z / 16)],
      hostRecord: fireRoomRecord(),
      progress: FIRE_ROOM_PROGRESS,
      storyState: { flags: new Set(FIRE_ROOM_FLAGS), last: [] },
      guests: [
        { key, name: 'Guest', record: fireRoomRecord(), pose, lastSeenMs: 0, moveMode: 'walk' },
      ],
      netSeed: seed,
    },
    (played, door) => new QuietHallWalker(played, HALF2, door),
  );
  const { runner, rig } = room;
  const { bot } = runner;
  bot.startCreatures();
  runner.standInFireRoom(seed);
  const guest = rig.guest({ key });
  const refused = await rig.join(guest, 4000);
  if (refused) throw new Error(`the guest did not come in: ${refused}`);
  bot.clockMs = Math.max(bot.clockMs, rig.net.nowMs);
  const { client } = guest;
  client.setPose({ ...bot.pose, yaw: 0, pitch: 0 }, rig.net.nowMs, true);
  const bites = trailing(runner, rig, guest);
  runner.cross(rows);
  if (toBar) runner.toBarRoom(toBar);
  bot.pass(1000);
  // Where the room last saw the guest.
  const seen = rig.host.players().find((p) => p.id === client.selfId);
  return { runner, guest, guestAt: seen?.pose, guestBites: bites.guest };
}
