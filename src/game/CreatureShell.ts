// Creatures in the shell (Phase 9 part A): the sim of the open world, ticked in the
// fixed-step loop alone and by the room while hosting; a guest draws the host's creatures.
// Interpolated poses for the renderer, the F3 row and the test API.
import type { Attacker } from '../health/health';
import type { PlacedStoryCamp } from '../story/camps';
import type { PlacedDark } from '../enemies/darkPack';
import type { HostileRules } from '../enemies/hostile';
import {
  CREATURE_ROW_HURT,
  CreatureState,
  NO_TARGET,
  type PlayerPoint,
  STATE_NAMES,
} from '../creatures/brain';
import { CampPlanner, campPlanner } from '../creatures/camps';
import { CREATURE_TICK_MS, CreatureSim } from '../creatures/CreatureSim';
import { type CreatureWorld, creatureWorldOf } from '../creatures/creaturePhysics';
import { creatureChecksum } from '../creatures/checksum';
import type { CreatureDraw } from '../render/Creatures';
import type { Renderer } from '../render/Renderer';
import { creaturesRow, guestCreaturesRow } from '../ui/DebugOverlay';
import type { CreatureBuffer, GuestCreature } from '../net/creatureBuffer';
import type { HostCreatures } from '../net/hostCreatures';
import { SpeciesId, speciesById } from '../creatures/species';
import { type GuardSite, guardHome } from '../guards/chamber';
import { PICK_STRIDE, type PickResult, pickCreature } from '../hunting/pick';
import { blockOf, skyOf } from '../world/light/lightRules';
import type { World } from '../world/World';
import { type BenchCamp, benchGuardSite } from '../bench/scenarios';
import { findSpawn } from '../world/generation/spawn';
import { getTerrain } from '../world/generation/terrain';
import { SOLO_PLAYER } from '../actions/Session';
import { type Pose, poseOf } from '../enemies/pose';
import { type LungePose, lungePoseOf } from '../guards/lungePose';
import { toTier } from '../enemies/tiers';
import { fightStats, maxHealthOf } from '../guards/stats';
import type { FrameSource } from '../combat/targetFrame';
import { CREATURE_CAP, CREATURE_DEATH_MS, CREATURE_TICK_STEPS } from './config';

/** A creature as the test API reports it. */
export interface CreatureInfo {
  id: number;
  species: number;
  camp: number;
  x: number;
  y: number;
  z: number;
  state: string;
  /**
   * Health points (Phase 9 part C); on a guest as last told (Polish 3; the maximum until a
   * health arrived).
   */
  health: number | null;
  /**
   * How the screen draws it now (Phase 9 part C2): red, how far fallen over (0–1); Phase 9
   * part D2: the wind-up and slam weights (0–1).
   */
  drawn: {
    hurt: boolean;
    fall: number;
    windup: number;
    slam: number;
    /** Phase 9 part E1: the lunge's telegraph, dash and dazed weights (0–1). */
    telegraph: number;
    dash: number;
    dazed: number;
  } | null;
  /** Phase 9 part D: the tier (animals 1) and the targeted player id or null (a guest's). */
  tier: number;
  target: number | null;
  /**
   * Phase 9 part E1: a lunging creature's locked aim point while it telegraphs or dashes,
   * else null (always null for creatures without a lunge and on a guest).
   */
  aim: { x: number; z: number } | null;
}

/** A slam that struck this screen's player (Phase 9 part D), as the test API reports it. */
export interface StrikeInfo {
  creature: number;
  damage: number;
  /** The sim's tick of the slam. */
  tick: number;
}

/** Strikes the test API keeps (the latest). */
const STRIKE_LOG_MAX = 64;

/** The creature under the crosshair: its id and the distance along the view ray. */
export interface CreaturePick {
  id: number;
  distance: number;
}

/** A camp as the test API reports it. */
export interface CampInfo {
  id: number;
  species: number;
  x: number;
  z: number;
  ring: number;
  awake: boolean;
  count: number;
  /** Phase 9 part D: a hostile camp's strength (animals 1). */
  tier: number;
}

/** The room as the creatures see it: who steps them, or where a guest gets them from. */
export type CreatureRoom =
  | { role: 'off' }
  /** The room ticks the screen's sim (`host` null: the page has no animals). */
  | { role: 'host'; host: HostCreatures | null; clock: () => number }
  | { role: 'guest'; buffer: CreatureBuffer; clock: () => number };

export class CreatureShell {
  /** Most creatures (the page's `animals=`; 0: none). The bench changes it for a run. */
  cap: number;
  private sim: CreatureSim | null = null;
  private world: World | null = null;
  private view: CreatureWorld | null = null;
  /** Fixed steps since the last creature tick. */
  private steps = 0;
  private readonly players: PlayerPoint[] = [{ x: 0, y: 0, z: 0, id: SOLO_PLAYER, target: false }];
  private readonly strikeLog: StrikeInfo[] = [];
  private readonly pose: Pose = { windup: 0, slam: 0 };
  private readonly lungePose: LungePose = { telegraph: 0, dash: 0, dazed: 0 };
  private readonly draws: CreatureDraw[] = [];
  private lastDrawMs = 0;
  /** A sim of the bench scenario `animals`: only its test camps; `sync` leaves it alone. */
  private bench = false;
  /** The bench's scenario `enemies`: the player is a target, strikes do no damage. */
  private benchTarget = false;
  /** The room now (Phase 9A2): the host's screen draws the room's ticks, a guest the host's. */
  private room: CreatureRoom = { role: 'off' };
  private readonly guestDraws: GuestCreature[] = [];
  private pickBoxes = new Float32Array(0);
  private readonly pickIds: number[] = [];
  private readonly pickOut: PickResult = { index: -1, distance: Infinity };
  private readonly picked: CreaturePick = { id: 0, distance: 0 };

  constructor(
    private readonly renderer: Renderer,
    cap: number,
  ) {
    this.cap = cap;
  }

  /** The sim of the open world, or null (no animals, a room, no world). */
  get current(): CreatureSim | null {
    return this.sim;
  }

  /**
   * Makes or drops the sim: one exists while a world is open, the page wants animals and
   * this screen is not a guest. Hosting keeps it (the room ticks it); a guest has none and
   * draws what the host sends. A new world gets a new sim, which fills every camp again.
   */
  sync(world: World | null, room: CreatureRoom): void {
    if (this.bench) return;
    const wasGuest = this.room.role === 'guest';
    this.room = room;
    if (room.role === 'guest') {
      if (this.sim) this.drop();
      this.world = world;
      if (!wasGuest) this.renderer.creatures.clear();
      return;
    }
    if (wasGuest) {
      this.world = null;
      this.renderer.creatures.clear();
    }
    const wanted = world !== null && this.cap > 0;
    if (!wanted) {
      if (this.sim) this.drop();
      return;
    }
    if (this.sim && this.world === world && this.sim.cap === this.cap) return;
    this.world = world;
    this.view = creatureWorldOf(world);
    this.sim = new CreatureSim(campPlanner(world.seed, world.gen), { cap: this.cap });
    this.strikeLog.length = 0;
    this.steps = 0;
    this.renderer.creatures.clear();
  }

  /**
   * The bench scenarios `animals` and `enemies`: a sim with no derived camps (the spawn
   * camp would take part of the cap), only these test camps, the normal cap. With a hostile camp
   * (`enemies`) the player is a target whose strikes do no damage.
   */
  startBench(world: World, camps: readonly BenchCamp[]): void {
    const terrain = getTerrain(world.seed, world.gen);
    const planner = new CampPlanner(terrain, findSpawn(terrain), undefined, false);
    this.bench = true;
    this.benchTarget = camps.some((c) => speciesById(c.species)?.hostile === true);
    this.world = world;
    this.view = creatureWorldOf(world);
    this.sim = new CreatureSim(planner, { cap: CREATURE_CAP });
    this.steps = 0;
    for (const c of camps) {
      if (c.guard) {
        // Phase 9E1: `Game` has levelled the chamber (`chamberEdits`).
        this.spawnGuardCamp(
          benchGuardSite(c, (x, z) => terrain.heightAt(x, z)),
          c.tier,
        );
      } else {
        this.sim.spawnCamp(c.species, c.x, c.z, c.count, c.tier);
      }
    }
    this.renderer.creatures.clear();
  }

  /** Ends the bench's sim: the next scenario runs without creatures. */
  stopBench(): void {
    if (!this.bench) return;
    this.bench = false;
    this.benchTarget = false;
    this.drop();
  }

  /** Creatures active now (the bench's numbers). */
  get active(): number {
    return this.sim?.count ?? 0;
  }

  /** Hostile creatures active now (the bench's hard cap, Phase 9D1). */
  get hostileActive(): number {
    return this.sim?.hostileActive ?? 0;
  }

  /** Guards active now (Phase 9E1: the bench's hard cap `GUARD_CAP`). */
  get guardsActive(): number {
    return this.sim?.guardsActive ?? 0;
  }

  /** Draw calls of the creatures' last draw (one per species at most). */
  get drawCalls(): number {
    return this.renderer.creatures.drawCalls;
  }

  private drop(): void {
    this.sim = null;
    this.world = null;
    this.view = null;
    this.renderer.creatures.clear();
  }

  /**
   * One fixed step: every `CREATURE_TICK_STEPS`-th one ticks the sim with the player. While
   * hosting the room ticks it on its clock instead. `target`: hostile creatures may go for
   * the player (Adventure, health shown, not dead; Phase 9 part D). Each strike of the tick
   * goes to `strike` (the session's damage, cause `creature`), which says whether it
   * killed; a death ends every fight on the player before the next strike.
   */
  step(
    player: { x: number; y: number; z: number },
    target = false,
    strike: ((amount: number, by?: Attacker) => boolean) | null = null,
  ): void {
    const sim = this.sim;
    const view = this.view;
    if (!sim || !view || this.room.role !== 'off') return;
    this.steps++;
    if (this.steps < CREATURE_TICK_STEPS) return;
    this.steps = 0;
    const p = this.players[0];
    p.x = player.x;
    p.y = player.y;
    p.z = player.z;
    p.target = target || this.benchTarget;
    if (this.benchTarget) strike = null;
    sim.tick(this.players, view);
    const strikes = sim.strikes;
    for (let i = 0; i < strikes.count; i++) {
      const s = strikes.items[i];
      if (s.player !== SOLO_PLAYER) continue;
      this.logStrike(s.creature, s.damage, sim.ticks);
      if (strike?.(s.damage, sim.attackerOf(s.creature))) {
        sim.forget(SOLO_PLAYER);
        break;
      }
    }
  }

  private logStrike(creature: number, damage: number, tick: number): void {
    if (this.strikeLog.length >= STRIKE_LOG_MAX) this.strikeLog.shift();
    this.strikeLog.push({ creature, damage, tick });
  }

  /** The strikes on this screen's player, oldest first (test API). */
  strikes(): StrikeInfo[] {
    return this.strikeLog.map((s) => ({ ...s }));
  }

  /**
   * Draws the creatures between their last two ticks: `(steps since the tick + alpha) / 3`.
   * The gait advances by simulation time, so a test page draws the same every time.
   */
  draw(alpha: number, nowMs: number, camera: { x: number; z: number }): void {
    const room = this.room;
    if (room.role === 'guest') {
      this.drawGuest(room.buffer, room.clock(), nowMs, camera);
      return;
    }
    const sim = this.sim;
    const world = this.world;
    if (!sim || !world) return;
    const f =
      room.role === 'host'
        ? (room.host?.fraction(room.clock()) ?? 1)
        : Math.min(1, (this.steps + alpha) / CREATURE_TICK_STEPS);
    const draws = this.draws;
    // The time the drawn poses stand for: between the last two ticks, like the positions.
    const shownMs = sim.nowMs - CREATURE_TICK_MS * (1 - f);
    this.grow(sim.count);
    for (let i = 0; i < sim.count; i++) {
      const c = sim.creatures[i];
      const d = draws[i];
      const t = c.snapped ? 1 : f;
      d.id = c.id;
      d.species = c.species.id;
      d.gait = c.species.gait;
      d.x = c.px + (c.x - c.px) * t;
      d.y = c.py + (c.y - c.py) * t;
      d.z = c.pz + (c.z - c.pz) * t;
      let turn = c.yaw - c.pyaw;
      turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
      d.yaw = c.pyaw + turn * t;
      d.headYaw = c.headYaw;
      d.hurt = c.hurtUntilMs > shownMs;
      d.fall =
        c.state === CreatureState.DYING
          ? Math.min(1, Math.max(0, 1 - (c.dyingUntilMs - shownMs) / CREATURE_DEATH_MS))
          : 0;
      d.tier = c.tier;
      poseOf(c, shownMs, this.pose);
      d.windup = this.pose.windup;
      d.slam = this.pose.slam;
      lungePoseOf(c, shownMs, this.lungePose);
      d.telegraph = this.lungePose.telegraph;
      d.dash = this.lungePose.dash;
      d.dazed = this.lungePose.dazed;
      this.light(world, d);
    }
    this.submit(nowMs, camera);
  }

  /** A guest draws the host's creatures from what arrived, `CREATURE_INTERP_DELAY_MS` late. */
  private drawGuest(
    buffer: CreatureBuffer,
    clockMs: number,
    nowMs: number,
    camera: { x: number; z: number },
  ): void {
    const world = this.world;
    if (!world) return;
    const shown = buffer.sample(clockMs, this.guestDraws);
    this.grow(shown.length);
    let n = 0;
    for (const c of shown) {
      const species = speciesById(c.species);
      if (!species) continue;
      const d = this.draws[n++];
      d.id = c.id;
      d.species = species.id;
      d.gait = species.gait;
      d.x = c.x;
      d.y = c.y;
      d.z = c.z;
      d.yaw = c.yaw;
      d.headYaw = 0;
      d.hurt = c.hurt;
      d.fall = c.fall;
      d.tier = c.tier;
      d.windup = c.windup;
      d.slam = c.slam;
      d.telegraph = c.telegraph;
      d.dash = c.dash;
      d.dazed = c.dazed;
      this.light(world, d);
    }
    this.draws.length = n;
    this.submit(nowMs, camera);
  }

  private light(world: World, d: CreatureDraw): void {
    const light = world.getLight(Math.floor(d.x), Math.floor(d.y + 0.1), Math.floor(d.z));
    d.sky = light === null ? null : skyOf(light);
    d.block = light === null ? 0 : blockOf(light);
  }

  private submit(nowMs: number, camera: { x: number; z: number }): void {
    const frameMs = Math.max(0, nowMs - this.lastDrawMs);
    this.lastDrawMs = nowMs;
    this.renderer.creatures.update(this.draws, camera, frameMs);
  }

  /** The draw list holds `count` entries (objects are kept). */
  private grow(count: number): void {
    const draws = this.draws;
    while (draws.length < count) {
      draws.push({
        id: 0,
        species: 0,
        gait: 'walk',
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        headYaw: 0,
        sky: null,
        block: 0,
        hurt: false,
        fall: 0,
        tier: 1,
        windup: 0,
        slam: 0,
        telegraph: 0,
        dash: 0,
        dazed: 0,
      });
    }
    draws.length = count;
  }

  /**
   * The drawn creature on the view ray within `maxDistance` (Phase 9 part C), or null: alone
   * and on a room's host the sim's creatures, on a guest the host's as drawn (Phase 9 part
   * C2). Dying creatures are skipped.
   */
  pick(
    eye: { x: number; y: number; z: number },
    dir: readonly [number, number, number],
    maxDistance: number,
    margin: number,
  ): CreaturePick | null {
    const guest = this.room.role === 'guest';
    const sim = this.sim;
    if (!guest && !sim) return null;
    const draws = this.draws;
    if (this.pickBoxes.length < draws.length * PICK_STRIDE) {
      this.pickBoxes = new Float32Array(draws.length * PICK_STRIDE * 2);
    }
    const boxes = this.pickBoxes;
    let n = 0;
    for (let i = 0; i < draws.length; i++) {
      const d = draws[i];
      const species = speciesById(d.species);
      if (!species) continue;
      if (guest) {
        // The guest's draw list follows its sample list, entry for entry.
        if (this.guestDraws[i]?.state === CreatureState.DYING) continue;
      } else {
        const c = sim?.get(d.id);
        if (!c || c.state === CreatureState.DYING) continue;
      }
      const o = n * PICK_STRIDE;
      // A tier-2 creature is drawn larger and picked as drawn (Phase 9 part D).
      const scale = fightStats(d.species, toTier(d.tier)).scale;
      boxes[o] = d.x;
      boxes[o + 1] = d.y;
      boxes[o + 2] = d.z;
      boxes[o + 3] = species.box.width * scale;
      boxes[o + 4] = species.box.height * scale;
      this.pickIds[n] = d.id;
      n++;
    }
    const out = pickCreature(
      eye.x,
      eye.y,
      eye.z,
      dir[0],
      dir[1],
      dir[2],
      maxDistance,
      boxes,
      n,
      this.pickOut,
      margin,
    );
    if (out.index < 0) return null;
    this.picked.id = this.pickIds[out.index];
    this.picked.distance = out.distance;
    return this.picked;
  }

  /**
   * Polish 3, the target frame: a drawn creature's species, tier, health, maximum and
   * whether it is dying, into `out`; false when it is not drawn. Alone and on a host the
   * sim's; on a guest the host's as drawn, its health as last told (its maximum until a
   * health arrived). Allocates nothing.
   */
  frameSource(id: number, out: FrameSource): boolean {
    if (this.room.role === 'guest') {
      const draws = this.guestDraws;
      for (let i = 0; i < draws.length; i++) {
        const c = draws[i];
        if (c.id !== id) continue;
        out.species = c.species;
        out.tier = c.tier;
        out.max = maxHealthOf(c.species, c.tier);
        out.health = this.room.buffer.healthOf(id) ?? out.max;
        out.dying = c.state === CreatureState.DYING;
        return true;
      }
      return false;
    }
    const c = this.sim?.get(id);
    if (!c) return false;
    out.species = c.species.id;
    out.tier = c.tier;
    out.max = maxHealthOf(c.species.id, c.tier);
    out.health = c.health;
    out.dying = c.state === CreatureState.DYING;
    return true;
  }

  /** Where the screen draws a creature now (its box's feet), or null. */
  drawnAt(id: number): { x: number; y: number; z: number; height: number } | null {
    const d = this.draws.find((e) => e.id === id);
    const species = d ? speciesById(d.species) : null;
    if (!d || !species) return null;
    const height = species.box.height * fightStats(d.species, toTier(d.tier)).scale;
    return { x: d.x, y: d.y, z: d.z, height };
  }

  /** The F3 row, or null while there is no sim (on a guest: the host's creatures). */
  debugRow(): string | null {
    if (this.room.role === 'guest') return guestCreaturesRow(this.room.buffer.size);
    const sim = this.sim;
    return sim ? creaturesRow(sim.count, sim.cap, sim.awakeCamps) : null;
  }

  creatures(): CreatureInfo[] {
    if (this.room.role === 'guest') {
      const buffer = this.room.buffer;
      return buffer.latest().map((c) => ({
        id: c.id,
        species: c.species,
        camp: Math.floor(c.id / 8),
        x: c.x,
        y: c.y,
        z: c.z,
        state: c.state === CREATURE_ROW_HURT ? 'hurt' : (STATE_NAMES[c.state] ?? String(c.state)),
        // Polish 3: as last told, else the maximum.
        health: buffer.healthOf(c.id) ?? maxHealthOf(c.species, c.tier),
        drawn: this.drawnFx(c.id),
        tier: c.tier,
        target: null,
        aim: null,
      }));
    }
    const sim = this.sim;
    if (!sim) return [];
    return sim.creatures.slice(0, sim.count).map((c) => ({
      id: c.id,
      species: c.species.id,
      camp: c.campId,
      x: c.x,
      y: c.y,
      z: c.z,
      state: STATE_NAMES[c.state] ?? String(c.state),
      health: c.health,
      drawn: this.drawnFx(c.id),
      tier: c.tier,
      target: c.targetId === NO_TARGET ? null : c.targetId,
      aim:
        c.fight.lunge !== null &&
        (c.state === CreatureState.TELEGRAPH || c.state === CreatureState.LUNGE)
          ? { x: c.aimX, z: c.aimZ }
          : null,
    }));
  }

  private drawnFx(id: number): CreatureInfo['drawn'] {
    const d = this.draws.find((e) => e.id === id);
    return d
      ? {
          hurt: d.hurt,
          fall: d.fall,
          windup: d.windup,
          slam: d.slam,
          telegraph: d.telegraph,
          dash: d.dash,
          dazed: d.dazed,
        }
      : null;
  }

  /** The camps the sim knows, within `radius` (horizontal) of the player if given. */
  camps(player: { x: number; z: number }, radius?: number): CampInfo[] {
    const sim = this.sim;
    if (!sim) return [];
    return sim
      .camps()
      .filter(
        (c) =>
          radius === undefined || Math.hypot(c.x + 0.5 - player.x, c.z + 0.5 - player.z) <= radius,
      )
      .map((c) => ({
        id: c.id,
        species: c.species,
        x: c.x,
        z: c.z,
        ring: c.ring,
        awake: c.awake,
        count: c.count,
        tier: c.tier,
      }));
  }

  /** Balance 1a's readout: whether some creature targets the single player now. */
  targetsPlayer(): boolean {
    const sim = this.sim;
    if (!sim) return false;
    for (let i = 0; i < sim.count; i++) {
      // Indices below `count` are the active creatures; a dying one fights no more.
      const c = sim.creatures[i];
      if (c && c.targetId === SOLO_PLAYER && c.state !== CreatureState.DYING) return true;
    }
    return false;
  }

  /** Balance 1a's readout: slams and dashes that missed so far (alone, all aimed at us). */
  missedStrikes(): number {
    return this.sim ? this.sim.stats.missed + this.sim.stats.lungeMisses : 0;
  }

  spawnCamp(species: number, x: number, z: number, count: number, tier = 1): number | null {
    return this.sim?.spawnCamp(species, x, z, count, tier)?.id ?? null;
  }

  /**
   * A guard test camp (Phase 9 part E1): one Cragkeeper whose chamber is the 7 × 7 × 3 box
   * around the site's centre from its floor up; its home the chamber's guard cell.
   */
  spawnGuardCamp(site: GuardSite, tier = 1): number | null {
    const home = guardHome({ x: site.shaftX, z: site.shaftZ });
    return this.sim?.spawnCamp(SpeciesId.CRAGKEEPER, home.x, home.z, 1, tier, site)?.id ?? null;
  }

  /** Kit 1b: the story camps that hold now; the sim keeps those that stay. */
  setStoryCamps(camps: readonly PlacedStoryCamp[]): void {
    this.sim?.setStoryCamps(camps);
  }

  /** Trial 1d: the dark areas of the open world's story (none: no Murkling anywhere). */
  setDarkAreas(areas: readonly PlacedDark[]): void {
    this.sim?.setDarkAreas(areas);
  }

  /** Trial 1d: the time of day, which decides whether sky light is safe light. */
  setTime(timeOfDay: number): void {
    this.sim?.setTime(timeOfDay);
  }

  /** Trial 1b: what the open world's story changes about hostile creatures. */
  setHostileRules(rules: HostileRules | null): void {
    this.sim?.setHostileRules(rules);
  }

  /** Drops the test camps and their creatures (the bench, after its scenario). */
  clearTestCamps(): void {
    this.sim?.clearTestCamps();
  }

  removeCreature(id: number): boolean {
    return this.sim?.remove(id, 'despawn') ?? false;
  }

  checksum(): number {
    return this.sim ? creatureChecksum(this.sim) : 0;
  }

  /** Creatures fleeing now (tests). */
  fleeing(): number {
    const sim = this.sim;
    if (!sim) return 0;
    let n = 0;
    for (let i = 0; i < sim.count; i++) if (sim.creatures[i].state === CreatureState.FLEE) n++;
    return n;
  }
}
