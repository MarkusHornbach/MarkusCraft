// Story 3 A3: the story bot plays `kit-road` to its end, alone and with a second player: the chest, every stop of the fire road, the lever (AC3.7).
import { describe, expect, it } from 'vitest';
import { storyStartRecord } from '../actions/storyStart';
import { Item } from '../items/items';
import { playerKeyFromBytes } from '../net/roomCode';
import type { Task } from '../progress/tables';
import { layoutOf } from '../story/baseLayout';
import { roadFlag } from '../story/flags';
import { KIT_ROAD } from '../story/testStories';
import type { RigGuest } from '../testing/netRig';
import { roadCell } from '../testing/roadSite';
import { hostingBot } from '../testing/roomBot';
import { mulberry32 } from '../util/rng';
import { Block } from '../world/blocks';
import { StoryBot } from './story';

const STOPS = KIT_ROAD.fireRoad?.stops ?? [];
const LEVER_TASK = 1003;
const cellOf = (id: string) => roadCell(STOPS.find((s) => s.id === id)?.at ?? '');

/** Before it ends the road it travels once round it. */
class Traveller extends StoryBot {
  readonly visits: string[] = [];
  /** Called before the lever. */
  beforeEnd: () => void = () => {};

  protected override playTask(task: Task, stack: readonly string[]): void {
    if (task.id === LEVER_TASK && this.visits.length === 0) {
      for (const id of ['far', 'yard', 'hall']) {
        if (!this.travelTo(id)) this.bot.fail(`no journey to ${id}`);
        const [x, y, z] = cellOf(id);
        const { pose, session } = this.bot;
        // Beside the bowl, on its floor, and it wakes there.
        expect([Math.hypot(pose.x - x - 0.5, pose.z - z - 0.5) < 2, pose.y]).toEqual([true, y]);
        expect(session.record.respawn).toEqual([x, y, z]);
        this.visits.push(id);
      }
      this.beforeEnd();
    }
    super.playTask(task, stack);
  }
}

function finished(player: Traveller): void {
  const { bot } = player;
  expect(bot.session.progress.done).toEqual([1000, 1001, 1002, LEVER_TASK]);
  expect(player.visits).toEqual(['far', 'yard', 'hall']);
  // The way back from the far bowl was a journey too.
  expect(player.solved).toMatchObject({ foodIn: 1, bowl: 2, travelled: 4 });
  expect(bot.session.fireRoad()?.state).toBe('ended');
  expect(bot.block([...roadCell('yard.lever')])).toBe(Block.LEVER_UP);
  expect([bot.health.died, bot.health.falls]).toEqual([null, 0]);
  expect(bot.world.verifyLight()).toBe(0);
}

describe('the story bot and the fire road (AC3.7)', () => {
  it.each([1, 2, 3, 4, 5])('seed %i: plays it alone', (seed) => {
    const rng = mulberry32(seed);
    const player = new Traveller({ ...KIT_ROAD, time: rng() });
    // Another place round the start.
    const [sx, , sz] = roadCell('yard.stand');
    const [x, z] = [sx - 6 - rng() * 14, sz + (rng() - 0.5) * 24];
    expect(player.bot.walkOn((a, _y, c) => Math.hypot(a - x, c - z) < 3)).toBe(true);
    player.play();
    finished(player);
  });

  it.each([1, 2, 3])('seed %i: with a second player who travels on its own', async (seed) => {
    const rng = mulberry32(100 + seed);
    const start = storyStartRecord(KIT_ROAD);
    const pieces = 1 + Math.floor(rng() * 5);
    const [bx, by, bz] = roadCell('yard.bin');
    const key = playerKeyFromBytes([99]);
    const pose = { x: bx + 1.5, y: by, z: bz + 0.5, yaw: 0, pitch: 0 };
    const meat = { item: Item.RAW_MEAT, count: pieces };
    const record = { ...start, slots: start.slots.map((s, i) => (i === 0 ? meat : s)) };
    const { runner, rig } = await hostingBot(
      KIT_ROAD,
      {
        guests: [{ key, name: 'Guest', record, pose, moveMode: 'walk', lastSeenMs: 0 }],
        netSeed: seed,
        ...{ minDelayMs: 40, maxDelayMs: 120 },
      },
      (story, room) => new Traveller(story, room),
    );
    const guest = rig.guest({ key });
    expect(await rig.join(guest, 4000)).toBeNull();
    await rig.run(300);
    runner.bot.clockMs = rig.net.nowMs;
    const other = new Other(guest, pose, 1000 + rng() * 4000);
    const runNow = rig.runNow.bind(rig);
    rig.runNow = (untilMs) => {
      other.step(rig.net.nowMs);
      runNow(untilMs);
    };
    runner.beforeEnd = () => {
      for (let i = 0; i < 300 && !other.done; i++) runner.bot.pass(100);
    };
    runner.play();
    finished(runner);
    expect(other.refused).toEqual([]);
    expect([...other.visits].sort()).toEqual(['far', 'hall', 'yard']);
    expect(guest.client.record.respawn).toEqual([...cellOf(other.visits.at(-1) ?? '')]);
    // Its food was the first in the chest.
    const chest = runner.bot.world.getState(bx, by, bz)?.slots ?? [];
    expect(chest[0]).toEqual({ item: Item.RAW_MEAT, count: expect.any(Number) as number });
    expect(guest.client.flags.has('road-end.pulled')).toBe(true);
  });
});

/** The second player: its food into the chest, then to every stop as soon as it is known. */
class Other {
  readonly visits: string[] = [];
  readonly refused: string[] = [];
  private at = 'yard';
  private asked = 0;
  private waitsFor: string | null = null;
  private nextMs = 0;

  constructor(
    private readonly guest: RigGuest,
    private pose: { x: number; y: number; z: number; yaw: number; pitch: number },
    private readonly paceMs: number,
  ) {}

  get done(): boolean {
    return this.visits.length === STOPS.length;
  }

  step(nowMs: number): void {
    const { client, answers } = this.guest;
    const answer = answers[this.asked - 1]?.result;
    if (this.waitsFor && answer) {
      if (answer.ok && answer.travel) {
        this.stand(answer.travel, nowMs, true);
        this.at = this.waitsFor;
        this.visits.push(this.at);
      } else this.refused.push(answer.ok ? 'nowhere' : answer.reason);
      this.waitsFor = null;
      this.nextMs = nowMs + this.paceMs;
    }
    this.stand(this.pose, nowMs);
    if (nowMs < this.nextMs || this.waitsFor) return;
    if (this.asked === 0) {
      const [x, y, z] = roadCell('yard.bin');
      const item = Item.RAW_MEAT;
      client.submit({ kind: 'quickMove', x, y, z, slot: 0, fromChest: false, item });
      this.asked++;
      this.nextMs = nowMs + this.paceMs;
      const { start } = layoutOf(KIT_ROAD);
      this.pose = { ...this.pose, x: start[0] + 0.5, y: start[1], z: start[2] + 0.5 };
      return;
    }
    if (!client.flags.has('larder.full') || client.flags.has('road-end.pulled')) return;
    const next = STOPS.find(
      (s) =>
        s.id !== this.at &&
        !this.visits.includes(s.id) &&
        (s.id === 'yard' || client.flags.has(roadFlag(s.id))),
    );
    if (!next) return;
    const [x, y, z] = cellOf(this.at);
    client.submit({ kind: 'travel', x, y, z, to: next.id });
    this.asked++;
    this.waitsFor = next.id;
  }

  private stand(at: { x: number; y: number; z: number }, nowMs: number, teleport = false): void {
    this.pose = { ...this.pose, x: at.x, y: at.y, z: at.z };
    this.guest.client.setPose(this.pose, nowMs, teleport);
  }
}
