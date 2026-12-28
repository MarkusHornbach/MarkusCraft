// Test helper: two play Story 3's first half (H12), on to the fire room (B4b) and to an ending (B7): a careful host, the bot, and a hasty guest that runs after it, fights beside it and dies on its own.
import { storyStartRecord } from '../actions/storyStart';
import type { Bot, BotOptions } from '../bot/Bot';
import type { HalfGoal } from '../bot/skimmer';
import { isStanding } from '../bot/walk';
import { type HalfGuest, type HalfRun, LAND_HABITS } from '../bot/halfPlayer';
import { EndPlayer } from '../bot/endPlayer';
import { duelStyle, towards, wayInside } from '../combat/duel';
import { type FoeView, decide, freshMemory } from '../combat/policy';
import { isCovered, stepRound } from '../combat/sight';
import { CreatureState } from '../creatures/brain';
import { SpeciesId } from '../creatures/species';
import { isFighting } from '../enemies/hostile';
import { DEATH_OVERLAY_MS, PLAYER_EYE_HEIGHT, SIM_DT } from '../game/config';
import { campfireStand } from '../health/respawn';
import { meleeOf } from '../hunting/attack';
import { foodCount } from '../hunting/foodLimit';
import { Item } from '../items/items';
import { MovementWorld, NO_INPUT, type MoveInput, stepPlayer } from '../player/physics';
import { type PlayerState, createPlayer } from '../player/player';
import { BOT_TIME } from '../progress/tables';
import { layoutOf } from '../story/baseLayout';
import { campfireCells } from '../story/layout';
import type { Story } from '../story/story';
import { END_OPEN, END_SEALED } from '../story/story3/half2/voicesEnd';
import { STORY_3 } from '../story/story3/story3';
import { playerKeyFromBytes } from '../net/roomCode';
import { deriveSeed, mulberry32 } from '../util/rng';
import { type HostingBot, hostingBot } from './roomBot';
import type { RigGuest } from './netRig';

/** The guest runs this far behind the host (ms). */
const LAG_MS = 700;
/** Room it leaves the other to build and dig (blocks). */
const ELBOW = 2.5;
/** A fight this near is its fight too (blocks). */
const JOINS = 14;
/** Down the stair together: so far apart at most (blocks). */
const BESIDE = 12;

/** The hasty one: no clock of its own, moved whenever the room's clock moves. */
export class Companion {
  readonly deaths: string[] = [];
  lost = 0;
  goal: () => string = () => '';
  /** Old walls stand where they fight (B4b): what they hide is out of the hand's way. */
  walls: () => boolean = () => false;
  private readonly trail: { ms: number; x: number; y: number; z: number }[] = [];
  private readonly player: PlayerState = createPlayer(0, 0, 0);
  private readonly movement: MovementWorld;
  private readonly plan;
  private memory = freshMemory();
  private last = 0;
  private hitReadyMs = 0;
  private awayUntil = 0;
  private health: number;
  private noted = 0;

  constructor(
    private readonly room: HostingBot,
    private readonly guest: RigGuest,
    rng: () => number,
    private readonly weapon: number = Item.STONE_SWORD,
  ) {
    this.movement = new MovementWorld(room.rig.world);
    this.player.onGround = true;
    const { style } = LAND_HABITS.hasty;
    this.plan = duelStyle(style, 200 + rng() * 150, false, room.runner.bot.fullHealth);
    this.health = guest.client.record.health;
  }

  private readonly block = (x: number, y: number, z: number): number =>
    this.room.runner.bot.block([x, y, z]);

  step(now: number): void {
    const { x, y, z } = this.room.rig.hostPose;
    this.trail.push({ ms: now, x, y, z });
    this.note(now);
    if (now >= this.awayUntil) {
      if (!this.fight(now)) this.follow(now);
    }
    this.last = now;
  }

  private note(now: number): void {
    const { client, deaths } = this.guest;
    const { health } = client.record;
    if (health < this.health) this.lost += this.health - health;
    this.health = health;
    if (deaths.length === this.noted) return;
    this.noted = deaths.length;
    this.deaths.push(`${this.goal()}: ${deaths[deaths.length - 1]}`);
    // It wakes at its fire and runs back to the other.
    const { bot } = this.room.runner;
    const at = campfireStand(client.record.respawn, {
      getBlock: (x, y, z) => bot.block([x, y, z]),
    });
    const [sx, sy, sz] = layoutOf(this.room.runner.story).start;
    const wake = at ?? { x: sx + 0.5, y: sy, z: sz + 0.5 };
    const far = Math.hypot(wake.x - bot.pose.x, wake.z - bot.pose.z);
    this.awayUntil =
      now + DEATH_OVERLAY_MS + (1000 * far * BOT_TIME.pathFactor) / BOT_TIME.walkSpeed;
    this.stand(wake, now, true);
  }

  private stand(at: { x: number; y: number; z: number }, now: number, teleport = false): void {
    Object.assign(this.player, { x: at.x, y: at.y, z: at.z, vx: 0, vy: 0, vz: 0 });
    this.guest.client.setPose({ x: at.x, y: at.y, z: at.z, yaw: 0, pitch: 0 }, now, teleport);
  }

  private follow(now: number): void {
    let k = 0;
    while (k + 1 < this.trail.length && (this.trail[k + 1]?.ms ?? Infinity) <= now - LAG_MS) k++;
    const at = this.trail[k];
    this.trail.splice(0, k);
    const { x, z } = this.room.rig.hostPose;
    const p = this.player;
    // Never in the way of the other's hands: it waits at the rim of a hole, and steps aside.
    if (at && Math.hypot(at.x - x, at.z - z) >= ELBOW)
      this.stand(at, now, Math.hypot(at.x - p.x, at.z - p.z) > 3);
    else if (Math.hypot(p.x - x, p.z - z) < ELBOW) this.stepAside(now);
  }

  private stepAside(now: number): void {
    const { bot } = this.room.runner;
    const { x, y, z } = this.room.rig.hostPose;
    for (const r of [3, 5, 8])
      for (let dy = 0; dy <= 4; dy++)
        for (const up of [dy, -dy])
          for (let turn = 0; turn < 8; turn++) {
            const cx = Math.floor(x + r * Math.cos((turn * Math.PI) / 4));
            const cz = Math.floor(z + r * Math.sin((turn * Math.PI) / 4));
            const cy = Math.floor(y) + up;
            const world = { block: (a: number, b: number, c: number) => bot.block([a, b, c]) };
            if (!isStanding(world, cx, cy, cz)) continue;
            return this.stand({ x: cx + 0.5, y: cy, z: cz + 0.5 }, now, true);
          }
  }

  /** As `fightLive`, one player beside another: strikes what hunts either of them. */
  private fight(now: number): boolean {
    const { creatures: sim } = this.room.runner.bot;
    const p = this.player;
    const foes: FoeView[] = [];
    for (let i = 0; i < (sim?.count ?? 0); i++) {
      const c = sim?.creatures[i];
      if (!c || c.species.id !== SpeciesId.SNARLSTUMP || c.state === CreatureState.DYING) continue;
      if (!isFighting(c) || Math.hypot(c.x - p.x, c.z - p.z) > JOINS) continue;
      const { id, x, y, z, width, height, state, yaw } = c;
      const covered =
        this.walls() && isCovered(this.block, { x: p.x, y: p.y + PLAYER_EYE_HEIGHT, z: p.z }, c);
      foes.push({
        ...{ id, x, y, z, width, height, state, yaw, seenMs: LAG_MS, fighting: true },
        ...(covered ? { covered } : {}),
      });
    }
    if (foes.length === 0) {
      this.memory = freshMemory();
      return false;
    }
    const { client } = this.guest;
    const input: MoveInput = { ...NO_INPUT };
    const move = decide(
      {
        ...{ x: p.x, y: p.y, z: p.z, hp: client.record.health, melee: meleeOf(this.weapon) },
        ...{ hitReadyMs: this.hitReadyMs, nowMs: now, foodSlot: -1, foes },
      },
      this.plan,
      this.memory,
    );
    const box = [
      {
        from: [Math.floor(p.x) - JOINS, Math.floor(p.y) - 6, Math.floor(p.z) - JOINS],
        to: [Math.floor(p.x) + JOINS, Math.floor(p.y) + 6, Math.floor(p.z) + JOINS],
      },
    ] as const;
    let dir: [number, number] | null = null;
    let round = false;
    if (move.kind === 'hit') {
      client.submit({ kind: 'hit', creature: move.id });
      this.hitReadyMs = now + meleeOf(this.weapon).cooldownMs;
    } else if (move.kind === 'moveTo') {
      dir = towards(p.x, p.z, move.x, move.z);
      const hidden = foes.some((f) => f.covered && f.x === move.x && f.z === move.z);
      const step = hidden ? stepRound(this.block, box, p, move.x, move.z) : null;
      round = step !== null;
      if (step) dir = towards(p.x, p.z, step.x, step.z);
    } else if (move.kind === 'moveAway' || move.kind === 'retreat')
      dir = towards(move.x, move.z, p.x, p.z);
    else if (move.kind === 'sideStep') dir = [move.dx, move.dz];
    if (dir && !round) dir = wayInside(this.room.rig.world, box, p, dir);
    input.forward = dir ? 1 : 0;
    if (dir) p.yaw = Math.atan2(-dir[0], -dir[1]);
    for (let t = this.last; t < now && t < this.last + 200; t += 1000 * SIM_DT)
      stepPlayer(p, input, this.movement, SIM_DT);
    client.setPose({ x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: 0 }, now);
    return true;
  }

  /** What it has where the host stands; null: it is still on its way or dead. */
  beside(at: { x: number; y: number; z: number }): HalfGuest['door'] {
    const { record } = this.guest.client;
    const p = this.player;
    const far = Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z);
    if (record.health <= 0 || this.last < this.awayUntil || far > BESIDE) return null;
    return { health: record.health, food: foodCount(record.slots) };
  }

  /** Lies down beside the host, or only binds itself to the bowl. */
  rest(fire: readonly [number, number, number], now: number, bind = false): void {
    const { bot } = this.room.runner;
    if (now < this.awayUntil) this.awayUntil = now;
    this.stand(bot.pose, now, true);
    const [x, y, z] = fire;
    this.guest.client.submit({ kind: 'rest', x, y, z, ...(bind ? { bind } : {}) });
  }
}

/** The careful host; whatever it asks of the fire, the guest asks too. */
class PairHost extends EndPlayer {
  others: (fire: readonly [number, number, number]) => void = () => {};

  constructor(seed: number, index: number, room: BotOptions['room'], story: Story) {
    super('careful', seed, index, room, story);
  }

  get doing(): HalfGoal {
    return this.currentGoal;
  }

  /** It fights in the Gate Court, for whichever goal. */
  get inCourt(): boolean {
    return this.trying?.place === 'gate-court';
  }

  /** In a room the bot books no strikes: counted from the health, as the guest's. */
  private hurt = 0;
  private healthThen = 0;

  noteHurt(): void {
    const { health } = this.bot.session.record;
    // A death is followed by a waking with less than full health.
    if (health < this.healthThen) this.hurt += this.healthThen - health;
    this.healthThen = health;
  }

  protected override taken(): number {
    return this.hurt;
  }

  arrived: () => void = () => {};

  protected override atDoor(): void {
    this.arrived();
  }

  /** Before the Hall the other uses the bowl of the fire room too: else it wakes a day's walk away. */
  bound: (fire: readonly [number, number, number]) => void = () => {};

  protected override pursue(goal: HalfGoal): void {
    if (goal === 'hall') this.bound(this.at('fire-room.fire'));
    super.pursue(goal);
  }

  choosing: () => void = () => {};

  protected override atLevers(): void {
    this.choosing();
  }

  /** Tells the room that it is up again: who lies dead is nobody for `anyIn`. */
  woke: () => void = () => {};

  protected override wake(): void {
    super.wake();
    this.woke();
  }

  protected override askedForRest(): void {
    const { bot } = this;
    const [fire] = campfireCells(layoutOf(this.story))
      .map((c) => ({ c, d: Math.hypot(c[0] - bot.pose.x, c[2] - bot.pose.z) }))
      .sort((a, b) => a.d - b.d);
    if (fire) this.others(fire.c);
    // The answer needs its way through the room.
    bot.pass(100);
  }
}

/** One run of the pair; deterministic. */
export async function runPair(
  seed: number,
  index: number,
  until?: HalfGoal,
  story?: Story,
): Promise<HalfRun> {
  return (await playPair(seed, index, until, story)).run;
}

/** The same, with the two as they stand at its end. */
export async function playPair(
  seed: number,
  index: number,
  until?: HalfGoal,
  story: Story = STORY_3,
): Promise<{ readonly run: HalfRun; readonly bot: Bot; readonly guest: RigGuest }> {
  const start = storyStartRecord(story);
  const key = playerKeyFromBytes([99]);
  // The careful one makes two swords: the guest's own crafting is not played.
  const sword = { item: Item.STONE_SWORD, count: 1 };
  const slots = start.slots.map((s, i) => (i === 0 ? sword : s));
  const [x, y, z] = layoutOf(story).start;
  const pose = { x: x + 0.5, y, z: z + 0.5, yaw: 0, pitch: 0 };
  const record = { ...start, slots, selectedSlot: 0 };
  const room = await hostingBot(
    story,
    {
      guests: [{ key, name: 'Guest', record, pose, moveMode: 'walk', lastSeenMs: 0 }],
      netSeed: index + 1,
    },
    (played, door) => new PairHost(seed, index, door, played),
  );
  const { runner, rig } = room;
  const { bot } = runner;
  const guest = rig.guest({ key });
  const refused = await rig.join(guest, 4000);
  if (refused) throw new Error(`the guest did not come in: ${refused}`);
  await rig.run(300);
  bot.clockMs = rig.net.nowMs;
  const companion = new Companion(room, guest, mulberry32(deriveSeed(seed, 5000 + index)));
  companion.goal = () => runner.doing;
  companion.walls = () => runner.inCourt;
  runner.woke = () => {
    rig.hostPose = { ...bot.pose, yaw: 0, pitch: 0 };
    rig.host.noteHostTeleport();
  };
  let guestDoor: HalfGuest['door'] = null;
  runner.arrived = () => {
    guestDoor ??= companion.beside(bot.pose);
  };
  let guestBar: HalfGuest['door'] = null;
  runner.choosing = () => {
    guestBar ??= companion.beside(bot.pose);
  };
  runner.others = (fire) => companion.rest(fire, rig.net.nowMs);
  runner.bound = (fire) => {
    companion.rest(fire, rig.net.nowMs, true);
    // The answer needs its way through the room.
    bot.pass(100);
  };
  let hostBefore = 0;
  let guestBefore = 0;
  let below: HalfGuest['darkLost'] = null;
  let deathsBefore = 0;
  let inCleft = false;
  const runNow = rig.runNow.bind(rig);
  rig.runNow = (untilMs) => {
    // A long wait in one step: the room runs it, the guest stands.
    companion.step(rig.net.nowMs);
    runNow(untilMs);
    runner.noteHurt();
    const now = runner.doing === 'cleft';
    if (now === inCleft) return;
    inCleft = now;
    if (now) [hostBefore, guestBefore] = [runner.lostSoFar, companion.lost];
    else if (runner.deathsSoFar + companion.deaths.length === deathsBefore)
      below = { host: runner.lostSoFar - hostBefore, guest: companion.lost - guestBefore };
    deathsBefore = runner.deathsSoFar + companion.deaths.length;
  };
  const run = runner.playHalf(until);
  const { flags } = guest.client;
  const end = flags.has(END_OPEN) ? 'right' : flags.has(END_SEALED) ? 'left' : null;
  const both: HalfRun = {
    ...run,
    player: 'pair',
    guest: {
      ...{ deaths: companion.deaths, darkLost: below, door: guestDoor },
      ...(run.end ? { bar: guestBar, end } : {}),
    },
  };
  return { run: both, bot, guest };
}
