// The creature simulation: camps near players wake and fill, the rest sleep; a fixed pool.
import type { Attacker } from '../health/health';
import type { DarkNear } from '../health/rest';
import {
  CAMP_SLEEP_RADIUS,
  CAMP_WAKE_RADIUS,
  CREATURE_CAP,
  CREATURE_DEATH_MS,
  CREATURE_HURT_FLASH_MS,
  CREATURE_KNOCKBACK,
  CREATURE_KNOCKBACK_UP,
  CREATURE_PANIC_MS,
  CREATURE_LEASH_SLACK,
  CREATURE_STUCK_MS,
  CREATURE_THINK_HZ,
  CREATURE_TICK_STEPS,
  GUARD_CAP,
  HOSTILE_CAP,
  SIM_DT,
} from '../game/config';
import {
  type HostileRules,
  type HostileStats,
  forgetPlayer,
  initHostile,
  isFighting,
  provoke,
  pullMate,
  stepHostile,
  thinkHostile,
} from '../enemies/hostile';
import { StrikeList } from '../enemies/strikes';
import { DarkPack, type PlacedDark } from '../enemies/darkPack';
import { isDay } from '../enemies/safeLight';
import { toChunkCoord } from '../world/chunk';
import { CreatureState, Creature, type PlayerPoint, planar, steer, think } from './brain';
import { type Camp, CAMP_SLOTS, type CampPlanner, TEST_CAMP_BASE, creatureIdOf } from './camps';
import {
  type CreatureWorld,
  NO_ENTRY,
  areaLoaded,
  boxHitsSolid,
  isStandingCell,
  stepCreature,
} from './creaturePhysics';
import {
  type CreatureGround,
  feetInGround,
  standingInGround,
  standingNear,
  inGround,
} from './ground';
import { type Species, SpeciesId, speciesById, ringOf } from './species';
import type { MidnightHold } from '../story/midnight';
import type { GuardSite } from '../guards/chamber';

/** Seconds of one creature tick. */
export const CREATURE_DT = CREATURE_TICK_STEPS * SIM_DT;
/** Milliseconds of one creature tick (50). */
export const CREATURE_TICK_MS = Math.round(CREATURE_DT * 1000);
/** Ticks between two decisions of one creature. */
const THINK_TICKS = Math.max(1, Math.round(1 / (CREATURE_DT * CREATURE_THINK_HZ)));
/** A creature appears within this many blocks of its camp's centre. */
const SPAWN_REACH = 4;
const SPAWN_TRIES = 16;
/** A creature that ends up in water swims to dry ground this close, else it despawns. */
const WATER_RESCUE = 4;
/** A creature inside a placed block moves up at most this many cells. */
const LIFT_MAX = 2;
/** Heights searched around the terrain height for a standing cell. */
const SEARCH_UP = 8;
const SEARCH_DOWN = 8;

export type RemoveReason = 'despawn' | 'killed';

/**
 * What a session decided about a hit (Phase 9 part C, `applyAction`'s `creature`): the
 * damage, whether it kills, and where the hitter stood (the push goes away from there).
 */
export interface CreatureHit {
  damage: number;
  killed: boolean;
  fromX: number;
  fromZ: number;
  /**
   * The hitter's player id (`PlayerPoint.id`; Phase 9 part D): a hostile creature chases
   * it. Left out: the solo player, 0.
   */
  by?: number;
}

interface CampEntry {
  camp: Camp;
  species: Species;
  awake: boolean;
  /** Ground height at the centre (terrain), the start of the spawn search. */
  groundY: number;
  /** Creatures of the camp now active. */
  active: number;
  /** Distance to the nearest player when the sim last looked (for the wake order). */
  distance: number;
  test: boolean;
  /** Balance 1: when the camp's last wind-up or telegraph started (`CAMP_WINDUP_GAP_MS`). */
  lastWindupMs: number;
  /**
   * Trial 1b: a beaten camp no longer placed, kept until its last creature has fallen over;
   * nothing comes back to it.
   */
  leaving: boolean;
  /** Story 3 H1: closed grounds: who hit any creature of the camp since it was last whole. */
  readonly strikers: Set<number>;
  /** Trial 1d: the pack of a story's dark area, which decides for its Murklings; else null. */
  pack: DarkPack | null;
  /** Story 3 H3: only a cap keeps the area's pack asleep: its grid is worked out all the same. */
  waiting: boolean;
}

/** What `camps()` reports (F3, the test API). */
export interface CampView {
  id: number;
  species: number;
  x: number;
  z: number;
  ring: number;
  awake: boolean;
  count: number;
  active: number;
  /** Strength of a hostile camp (Phase 9 part D); animals 1. */
  tier: number;
  /** Whether it is a guard camp (Phase 9 part E). */
  guard: boolean;
}

/** Counters for tests and the report (the hostile ones: Phase 9 part D). */
export interface SimStats extends HostileStats {
  spawned: number;
  despawned: number;
  /** Creatures removed after a kill (Phase 9 part C). */
  killed: number;
  stuck: number;
  rescued: number;
  lifted: number;
}

export interface CreatureSimOptions {
  /** Most active creatures (default `CREATURE_CAP`). */
  cap?: number;
}

/**
 * Creature state of one world on one screen. Never saved: a new sim refills every camp.
 * `step` runs once per `CREATURE_TICK_STEPS` fixed steps and allocates nothing.
 */
export class CreatureSim {
  readonly planner: CampPlanner;
  readonly cap: number;
  /** Active creatures are `creatures[0 .. count - 1]`; the rest is the pool. */
  readonly creatures: Creature[] = [];
  count = 0;
  readonly stats: SimStats = {
    spawned: 0,
    despawned: 0,
    killed: 0,
    stuck: 0,
    rescued: 0,
    lifted: 0,
    aggro: 0,
    guardAggro: 0,
    strikes: 0,
    missed: 0,
    giveUps: 0,
    campPulls: 0,
    lunges: 0,
    lungeStrikes: 0,
    lungeMisses: 0,
  };
  /**
   * The slams of the last tick that struck (Phase 9 part D): cleared at the start of each
   * tick; the sim's owner hands them to its session's `damage` after the tick.
   */
  readonly strikes = new StrikeList();
  /** The world of the last step (`darkPlaceNear` asks between steps). */
  private world: CreatureWorld | null = null;
  /**
   * No hostile camp wakes while this is set, and awake ones sleep (a room before 9D2:
   * `HostSession` sets it while it holds the sim).
   */
  private hostileOff = false;
  /**
   * No guard camp wakes while this is set, and awake ones sleep (a room before 9E2:
   * `HostCreatures` sets it while a room holds the sim).
   */
  private guardsOff = false;
  /** Ticks stepped since the sim was made. */
  ticks = 0;
  /** Work counters (docs/test-tiers.md, "Counters"): creature ticks run, camp lookups done. */
  creatureTicks = 0;
  campLookups = 0;
  /** Simulation time of the last step (ms). */
  nowMs = 0;
  private readonly entries: CampEntry[] = [];
  private readonly byId = new Map<number, CampEntry>();
  private readonly testCamps: CampEntry[] = [];
  /** Kit 1b: the story camps placed now (`setStoryCamps`), in the order given. */
  private readonly storyCamps: CampEntry[] = [];
  /** Trial 1d: the dark areas of the story (`setDarkAreas`). */
  private readonly darkAreas: CampEntry[] = [];
  /** Trial 1d: whether sky light is safe light now (`setTime`). */
  private day = true;
  /** Respawn due times (sim ms) per creature id; session only. */
  private readonly due = new Map<number, number>();
  /** Respawns per creature id, for its random numbers. */
  private readonly lives = new Map<number, number>();
  private readonly lastChunks: number[] = [];
  private lookupWanted = true;
  private readonly campBuffer: Camp[] = [];
  private readonly waking: CampEntry[] = [];
  private nextTestId = 0;
  /** Trial 1b: what the story changes about hostile creatures; null: the adventure's rules. */
  private midnight: MidnightHold | null = null;
  private hostileRules: HostileRules | null = null;

  constructor(planner: CampPlanner, options: CreatureSimOptions = {}) {
    this.planner = planner;
    this.cap = options.cap ?? CREATURE_CAP;
    for (let i = 0; i < this.cap; i++) this.creatures.push(new Creature());
  }

  get seed(): number {
    return this.planner.seed;
  }

  /** Camps that are awake now. */
  get awakeCamps(): number {
    let n = 0;
    for (const e of this.entries) if (e.awake) n++;
    return n;
  }

  /**
   * One creature tick at simulation time `nowMs`: camps are looked up when a player crosses
   * a chunk border, woken or put to sleep, and every active creature thinks and moves.
   */
  step(nowMs: number, players: readonly PlayerPoint[], world: CreatureWorld): void {
    this.world = world;
    this.nowMs = nowMs;
    this.ticks++;
    this.strikes.clear();
    if (this.playersMoved(players)) this.lookupWanted = true;
    const lookUp = this.lookupWanted;
    if (lookUp) this.lookUp(players);
    this.resetGrounds(players);
    this.sleepCamps(players, world);
    if (this.darkAreas.length > 0) this.updatePacks(players, world);
    // Camps wake at the think rate, and at once after a lookup (a new sim fills at once).
    if (lookUp || this.ticks % THINK_TICKS === 0) this.wakeCamps(players, world);
    for (let i = 0; i < this.count;) {
      const c = this.creatures[i];
      if (this.tickCreature(c, players, world)) i++;
    }
  }

  /**
   * One tick `CREATURE_TICK_MS` after the last: the sim keeps its own time, so it goes on
   * unchanged when a room opens or closes (the screen's loop, then the host's clock).
   */
  tick(players: readonly PlayerPoint[], world: CreatureWorld): void {
    this.step(this.nowMs + CREATURE_TICK_MS, players, world);
  }

  /** Drops every creature (a room opens, the world closes); camps wake again later. */
  clear(): void {
    this.count = 0;
    for (const e of this.entries) {
      e.awake = false;
      e.waiting = false;
      e.active = 0;
      e.pack?.asleep();
    }
    this.lookupWanted = true;
  }

  /**
   * Whether hostile camps may wake (Phase 9 part D). Off puts every hostile camp to sleep
   * at once; they wake again by the usual rules once it is on.
   */
  setHostile(on: boolean): void {
    this.hostileOff = !on;
    if (!on) for (const e of this.entries) if (e.species.hostile) this.sleep(e);
    this.lookupWanted = true;
  }

  /** Trial 1b: the story's rules for hostile creatures (`hostileRulesOf`); null: none. */
  setHostileRules(rules: HostileRules | null): void {
    this.hostileRules = rules;
  }

  /** Whether hostile camps may wake. */
  get hostileOn(): boolean {
    return !this.hostileOff;
  }

  /**
   * Whether guard camps may wake (Phase 9 part E1; rooms wake them since 9E2, tests only). Off
   * puts every guard camp to sleep at once; on lets them wake by the usual rules.
   */
  setGuards(on: boolean): void {
    this.guardsOff = !on;
    if (!on) for (const e of this.entries) if (e.camp.guard) this.sleep(e);
    this.lookupWanted = true;
  }

  /** Whether guard camps may wake. */
  get guardsOn(): boolean {
    return !this.guardsOff;
  }

  /**
   * A player died (Phase 9 part D): every chase, wind-up and rest on it ends at once (the
   * creatures give up and walk home), before any later strike.
   */
  forget(player: number): void {
    for (let i = 0; i < this.count; i++) forgetPlayer(this.creatures[i], player, this.stats);
  }

  /** The active creature with this id, or null. */
  get(id: number): Creature | null {
    for (let i = 0; i < this.count; i++) if (this.creatures[i].id === id) return this.creatures[i];
    return null;
  }

  /**
   * Removes a creature; it comes back at its camp after its species' `respawnMs` of
   * simulation time (9C's hunting removes with `killed`).
   */
  remove(id: number, _reason: RemoveReason): boolean {
    for (let i = 0; i < this.count; i++) {
      if (this.creatures[i].id !== id) continue;
      this.removeAt(i);
      return true;
    }
    return false;
  }

  /**
   * Applies a hit a session accepted (Phase 9 part C), on the sim's own clock: health
   * falls, the creature is pushed away from the hitter and flees for `CREATURE_PANIC_MS`;
   * a kill makes it fall over (`dying`) and removes it after `CREATURE_DEATH_MS`, which
   * starts its respawn timer. Only the sessions and the test tool call this
   * (`pipeline.test.ts`). Returns false for a creature that is gone or already dying.
   */
  applyHit(id: number, hit: CreatureHit): boolean {
    const c = this.get(id);
    if (!c || c.state === CreatureState.DYING) return false;
    this.noteStriker(c, hit.by ?? 0);
    c.health = hit.killed ? 0 : Math.max(1, c.health - hit.damage);
    c.hurtUntilMs = this.nowMs + CREATURE_HURT_FLASH_MS;
    if (hit.killed) {
      c.state = CreatureState.DYING;
      c.dyingUntilMs = this.nowMs + CREATURE_DEATH_MS;
      c.knocked = false;
      c.vx = c.vz = 0;
      return true;
    }
    // Trial 1d: a cut does not push or call a Murkling: it stays where the dark is.
    if (this.packOf(c)) return true;
    if (c.species.hostile) {
      // Phase 9 part D: a hit makes the hitter the target; it never panics. Balance 1: only
      // the hit that starts the fight pushes (as an animal); a fighting creature stands. A
      // creature with a lunge (the Cragkeeper, 9E) is never pushed, in any state.
      const fighting = isFighting(c);
      const planted = fighting || c.fight.lunge !== null;
      provoke(c, hit.by ?? 0, hit.fromX, hit.fromZ, this.nowMs, this.stats, this.hostileRules);
      if (!fighting) this.pullCamp(c);
      if (planted) return true;
    }
    // Away from the hitter; straight on along +z when it stands on the creature's centre.
    let dx = c.x - hit.fromX;
    let dz = c.z - hit.fromZ;
    const len = planar(dx, dz);
    if (len < 1e-6) {
      dx = 0;
      dz = 1;
    } else {
      dx /= len;
      dz /= len;
    }
    c.knocked = true;
    c.knockX = dx * CREATURE_KNOCKBACK;
    c.knockZ = dz * CREATURE_KNOCKBACK;
    c.vy = CREATURE_KNOCKBACK_UP;
    c.onGround = false;
    if (c.species.hostile) return true;
    c.panicUntilMs = this.nowMs + CREATURE_PANIC_MS;
    c.panicX = hit.fromX;
    c.panicZ = hit.fromZ;
    // Fleeing at once, away from the hit; the next decision picks the best direction.
    c.state = CreatureState.FLEE;
    c.dirX = dx;
    c.dirZ = dz;
    return true;
  }

  /**
   * Trial 1b: the id of the creature's camp if it has a closed ground and every creature of it
   * is dead now (falling over or gone); else null.
   */
  campDown(id: number): number | null {
    const c = this.get(id);
    const e = c ? this.byId.get(c.campId) : undefined;
    return e?.camp.ground && this.allDown(e, -1) ? e.camp.id : null;
  }

  /** Story 3 H6: what a death by a strike of this creature remembers of it. */
  attackerOf(id: number): Attacker | undefined {
    const c = this.get(id);
    if (!c) return undefined;
    const e = this.byId.get(c.campId);
    return {
      species: c.species.id,
      area: e?.pack?.place.area ?? null,
      closedFallen: e?.camp.ground !== undefined && this.anyDown(e),
    };
  }

  /** Whether any creature of a camp is dead. */
  private anyDown(e: CampEntry): boolean {
    for (let slot = 0; slot < e.camp.count; slot++) {
      const id = creatureIdOf(e.camp.id, slot);
      const c = this.get(id);
      if (c ? c.state === CreatureState.DYING : this.due.get(id) === Infinity) return true;
    }
    return false;
  }

  /**
   * Trial 1b: how many times a kill of the creature gives its drops: 1; in a closed ground
   * nothing until the kill that beats the camp, which gives them for every creature of it, or as often as the camp says (`gives`).
   */
  dropsOf(c: Creature): number {
    const e = this.byId.get(c.campId);
    if (!e?.camp.ground) return 1;
    return this.allDown(e, c.id) ? (e.camp.gives ?? e.camp.count) : 0;
  }

  /**
   * Story 3 H1: before a hit counts: who hit it, or on a closed ground any creature of its
   * camp. Whoever hit something that is whole again since has hit nothing (it gave up, its
   * ground stood empty, another creature took its place).
   */
  private noteStriker(c: Creature, by: number): void {
    const e = this.byId.get(c.campId);
    const grounded = e?.camp.ground !== undefined;
    const strikers = e && grounded ? e.strikers : c.strikers;
    if (grounded && e ? this.isWhole(e) : c.health >= c.fight.health) strikers.clear();
    strikers.add(by);
  }

  /** Whether no creature of a closed ground's camp is dead or wounded. */
  private isWhole(e: CampEntry): boolean {
    for (let slot = 0; slot < e.camp.count; slot++) {
      const id = creatureIdOf(e.camp.id, slot);
      const c = this.get(id);
      if (!c && this.due.get(id) === Infinity) return false;
      if (c && c.health < c.fight.health) return false;
    }
    return true;
  }

  /** Story 3 H1: the player ids that share a creature's drops (`StoryRules.shareDrops`). */
  strikersOf(id: number): number[] {
    const c = this.get(id);
    const e = c ? this.byId.get(c.campId) : undefined;
    return [...((e?.camp.ground ? e.strikers : c?.strikers) ?? [])];
  }

  /**
   * Story 3 H1: other player ids from now on (a room opens or closes, a player leaves); null
   * drops the id.
   */
  renameStrikers(rename: (id: number) => number | null): void {
    const renamed = (strikers: Set<number>): void => {
      const ids = [...strikers];
      strikers.clear();
      for (const id of ids) {
        const next = rename(id);
        if (next !== null) strikers.add(next);
      }
    };
    for (const e of new Set([...this.byId.values(), ...this.storyCamps])) renamed(e.strikers);
    for (let i = 0; i < this.count; i++) renamed(this.creatures[i].strikers);
  }

  /** Whether every creature of a camp is dead, `except` (an id) counted as dead. */
  private allDown(e: CampEntry, except: number): boolean {
    for (let slot = 0; slot < e.camp.count; slot++) {
      const id = creatureIdOf(e.camp.id, slot);
      if (id === except) continue;
      const c = this.get(id);
      if (c ? c.state !== CreatureState.DYING : this.due.get(id) !== Infinity) return false;
    }
    return true;
  }

  /**
   * Trial 1b: a closed ground with no player (a target) inside: its living creatures are
   * whole and its dead may stand again at once.
   */
  private resetGrounds(players: readonly PlayerPoint[]): void {
    for (const e of this.storyCamps) {
      const ground = e.camp.ground;
      if (!ground || e.leaving || anyInside(ground, players)) continue;
      for (let slot = 0; slot < e.camp.count; slot++)
        this.due.delete(creatureIdOf(e.camp.id, slot));
      for (let i = 0; i < this.count; i++) {
        const c = this.creatures[i];
        if (c.campId === e.camp.id && c.state !== CreatureState.DYING) c.health = c.fight.health;
      }
    }
  }

  /** Trial 1d: the time of day, from whoever owns the clock (0 sunrise, 0.5 sunset). */
  setTime(timeOfDay: number): void {
    this.day = isDay(timeOfDay);
  }

  /** Trial 1d: the dark areas of the open world's story; the same list again changes nothing. */
  setDarkAreas(areas: readonly PlacedDark[]): void {
    const same =
      areas.length === this.darkAreas.length &&
      areas.every((a, i) => this.darkAreas[i].pack?.place === a);
    if (same) return;
    // An area that stays keeps its pack as it is (Story 3 H3: areas come and go with flags).
    const before = this.darkAreas.slice();
    for (const e of before) if (!areas.some((a) => e.pack?.place === a)) this.sleep(e);
    this.darkAreas.length = 0;
    const s = speciesById(SpeciesId.MURKLING, this.planner.table);
    if (!s) return;
    for (const area of areas) {
      const kept = before.find((e) => e.pack?.place === area);
      if (kept) {
        this.darkAreas.push(kept);
        continue;
      }
      const pack = new DarkPack(area);
      const { grid } = pack;
      const x = grid.x0 + (grid.sx >> 1);
      const z = grid.z0 + (grid.sz >> 1);
      const camp: Camp = {
        id: area.id,
        x,
        z,
        species: s.id,
        ring: ringOf(planar(x - this.planner.spawn.x, z - this.planner.spawn.z)),
        count: pack.count,
        tier: 1,
        floorY: grid.y0,
      };
      this.darkAreas.push({ ...this.entryOf(camp, s, true), pack });
    }
    this.lookupWanted = true;
  }

  /** Story 3 H4: what the waking at midnight holds the Murklings at home to; null: nothing. */
  setMidnight(hold: MidnightHold | null): void {
    this.midnight = hold;
  }

  /** Trial 1d: the packs of the dark areas (tests). */
  darkPacks(): DarkPack[] {
    return this.darkAreas.flatMap((e) => (e.pack ? [e.pack] : []));
  }

  /** The pack of a Murkling, or null for every other creature. */
  private packOf(c: Creature): DarkPack | null {
    return c.camp >= 0 ? (this.entries[c.camp]?.pack ?? null) : null;
  }

  /**
   * Trial 1d: whether a hit from feet at `feet` cannot count: a Murkling is out of reach for
   * whoever stands in safe light.
   */
  shelters(
    c: Creature,
    feet: { readonly x: number; readonly y: number; readonly z: number },
  ): boolean {
    return this.packOf(c)?.isSafe(feet) ?? false;
  }

  /** Trial 1d: whether feet at a point stand in a dark area's dark now (the bot's way). */
  darkAt(feet: { readonly x: number; readonly y: number; readonly z: number }): boolean {
    return this.entries.some((e) => e.awake && e.pack !== null && !e.pack.isSafe(feet));
  }

  /**
   * Story 3 H3: whether nobody may sleep at a fire (a block): a dark area awake now has a place
   * for a Murkling within `steps` walked steps of it, or does not know its cells yet.
   */
  darkNearFire(x: number, y: number, z: number, steps: number): boolean {
    return this.darkPlaceNear(x, y, z, steps) !== false;
  }

  /** The same, and where (H13): a place of the first area's, or `true` while it is not known. */
  darkPlaceNear(x: number, y: number, z: number, steps: number): DarkNear {
    if (this.hostileOff) return false;
    for (const e of this.darkAreas) {
      if (!this.isOut(e)) continue;
      const near = e.pack?.nearFire(x, y, z, steps, this.world, this.day) ?? false;
      if (near !== false) return near;
    }
    return false;
  }

  /** Story 3 H3: a dark area of the night has nobody and reads nothing by day. */
  private isOut(e: CampEntry): boolean {
    return e.pack?.isOut(this.day) ?? true;
  }

  /** Trial 1d: the packs look at the light and the players before any creature moves. */
  private updatePacks(players: readonly PlayerPoint[], world: CreatureWorld): void {
    const thinking = this.ticks % THINK_TICKS === 0;
    for (const e of this.entries) {
      e.pack?.setHold(this.midnight);
      if (e.pack === null || !(e.awake || e.waiting) || !this.isOut(e)) continue;
      e.pack.update(
        this.creatures,
        this.count,
        e.camp.id,
        players,
        world,
        this.day,
        this.nowMs,
        thinking,
      );
    }
  }

  /** When the creature's camp last started a wind-up (Balance 1; `-Infinity` for none). */
  campLastWindupMs(c: Creature): number {
    return c.camp >= 0 ? (this.entries[c.camp]?.lastWindupMs ?? -Infinity) : -Infinity;
  }

  /**
   * Balance 1: every other awake creature of `leader`'s camp that is calm, not dying and
   * within its wander leash plus `CREATURE_LEASH_SLACK` of the camp's centre chases the
   * same target (`pullMate`). No allocation.
   */
  private pullCamp(leader: Creature): void {
    for (let i = 0; i < this.count; i++) {
      const c = this.creatures[i];
      if (c === leader || c.campId !== leader.campId || !c.species.hostile) continue;
      if (planar(c.x - c.homeX, c.z - c.homeZ) > c.species.leash + CREATURE_LEASH_SLACK) continue;
      pullMate(c, leader, this.nowMs, this.stats);
    }
  }

  /** The camps the sim knows (near players, and test camps). */
  camps(): CampView[] {
    return this.entries.map((e) => ({
      id: e.camp.id,
      species: e.camp.species,
      x: e.camp.x,
      z: e.camp.z,
      ring: e.camp.ring,
      awake: e.awake,
      count: e.camp.count,
      active: e.active,
      tier: e.camp.tier,
      guard: e.camp.guard !== undefined,
    }));
  }

  /**
   * A test camp (test API, bench, lab): id ≥ 2⁴⁶, kept until `clearTestCamps`. `tier` is
   * the strength of a hostile species (Phase 9 part D; 1 or 2, default 1).
   */
  spawnCamp(
    species: number,
    x: number,
    z: number,
    count: number,
    tier = 1,
    guard?: GuardSite,
  ): Camp | null {
    const s = speciesById(species, this.planner.table);
    if (!s) return null;
    const { spawn } = this.planner;
    const camp: Camp = {
      ...(guard ? { guard } : {}),
      id: TEST_CAMP_BASE + this.nextTestId++,
      x: Math.floor(x),
      z: Math.floor(z),
      species: s.id,
      ring: ringOf(planar(x - spawn.x, z - spawn.z)),
      count: Math.max(1, Math.min(CAMP_SLOTS, Math.floor(count))),
      tier: tier === 2 ? 2 : 1,
    };
    const entry = this.entryOf(camp, s, true);
    this.testCamps.push(entry);
    this.lookupWanted = true;
    return camp;
  }

  /** Story 1a: the story camps placed now, in the order given (the bot's camp searches). */
  placedStoryCamps(): Camp[] {
    return this.storyCamps.map((e) => e.camp);
  }

  /** Drops the test camps and their creatures. */
  clearTestCamps(): void {
    for (const e of this.testCamps) this.sleep(e);
    this.testCamps.length = 0;
    this.lookupWanted = true;
  }

  /**
   * Kit 1b: the story camps that hold now (ids from `STORY_CAMP_BASE`, `src/story/camps.ts`).
   * A camp not in the list sleeps and goes with its creatures and their respawn timers, so a
   * camp that comes back is full; one already placed stays as it is.
   */
  setStoryCamps(
    camps: readonly {
      id: number;
      species: number;
      x: number;
      z: number;
      count: number;
      tier: number;
      ground?: CreatureGround;
      gives?: number;
      floorY?: number;
    }[],
  ): void {
    const wanted = new Set(camps.map((c) => c.id));
    for (let i = this.storyCamps.length - 1; i >= 0; i--) {
      const e = this.storyCamps[i];
      if (wanted.has(e.camp.id)) {
        e.leaving = false;
        continue;
      }
      // Trial 1b: the creatures of a camp just beaten fall over first.
      if (e.camp.ground && e.active > 0 && this.allDown(e, -1)) {
        e.leaving = true;
        continue;
      }
      this.dropStoryCamp(i);
    }
    for (const camp of camps) {
      if (this.storyCamps.some((e) => e.camp.id === camp.id)) continue;
      const s = speciesById(camp.species, this.planner.table);
      if (!s) continue;
      const { spawn } = this.planner;
      const placed: Camp = {
        id: camp.id,
        x: Math.floor(camp.x),
        z: Math.floor(camp.z),
        species: s.id,
        ring: ringOf(planar(camp.x - spawn.x, camp.z - spawn.z)),
        count: Math.max(1, Math.min(CAMP_SLOTS, Math.floor(camp.count))),
        tier: camp.tier === 2 ? 2 : 1,
        ...(camp.ground ? { ground: camp.ground } : {}),
        ...(camp.gives !== undefined ? { gives: camp.gives } : {}),
        ...(camp.floorY !== undefined ? { floorY: camp.floorY } : {}),
      };
      this.storyCamps.push(this.entryOf(placed, s, true));
      this.lookupWanted = true;
    }
  }

  /** Takes a story camp out, with its creatures and their respawn timers. */
  private dropStoryCamp(index: number): void {
    const e = this.storyCamps[index];
    this.sleep(e);
    for (let slot = 0; slot < CAMP_SLOTS; slot++) {
      this.due.delete(creatureIdOf(e.camp.id, slot));
      this.lives.delete(creatureIdOf(e.camp.id, slot));
    }
    this.storyCamps.splice(index, 1);
    this.lookupWanted = true;
  }

  private entryOf(camp: Camp, species: Species, test: boolean): CampEntry {
    // A guard camp's creatures stand on its chamber's floor, never on the surface (9E).
    const groundY = camp.guard
      ? camp.guard.floorY
      : (camp.floorY ?? this.planner.terrain.heightAt(camp.x, camp.z) + 1);
    return {
      camp,
      species,
      awake: false,
      groundY,
      active: 0,
      distance: 0,
      test,
      lastWindupMs: -Infinity,
      leaving: false,
      strikers: new Set(),
      pack: null,
      waiting: false,
    };
  }

  private playersMoved(players: readonly PlayerPoint[]): boolean {
    const last = this.lastChunks;
    let moved = last.length !== players.length * 2;
    if (moved) last.length = players.length * 2;
    for (let i = 0; i < players.length; i++) {
      const cx = toChunkCoord(players[i].x);
      const cz = toChunkCoord(players[i].z);
      if (last[i * 2] !== cx || last[i * 2 + 1] !== cz) moved = true;
      last[i * 2] = cx;
      last[i * 2 + 1] = cz;
    }
    return moved;
  }

  /** Rebuilds the list of camps within the sleep radius of a player (plus test camps). */
  private lookUp(players: readonly PlayerPoint[]): void {
    this.lookupWanted = false;
    const found = this.campBuffer;
    found.length = 0;
    const r = CAMP_SLEEP_RADIUS;
    for (const p of players) {
      const x = Math.floor(p.x);
      const z = Math.floor(p.z);
      this.planner.campsIn(x - r, z - r, x + r, z + r, found);
    }
    const keep = new Set<number>();
    for (const camp of found) {
      if (keep.has(camp.id) || nearestDistance(camp, players) > r) continue;
      keep.add(camp.id);
      if (!this.byId.has(camp.id)) {
        const species = speciesById(camp.species, this.planner.table);
        if (species) this.byId.set(camp.id, this.entryOf(camp, species, false));
      }
    }
    for (const e of this.testCamps) keep.add(e.camp.id);
    for (const e of this.storyCamps) keep.add(e.camp.id);
    for (const e of this.darkAreas) keep.add(e.camp.id);
    // Entries that left the radius sleep and go; the order of the list stays fixed.
    for (const [id, e] of this.byId) {
      if (keep.has(id)) continue;
      this.sleep(e);
      this.byId.delete(id);
    }
    for (const e of this.testCamps) this.byId.set(e.camp.id, e);
    for (const e of this.storyCamps) this.byId.set(e.camp.id, e);
    for (const e of this.darkAreas) this.byId.set(e.camp.id, e);
    this.entries.length = 0;
    for (const e of this.byId.values()) this.entries.push(e);
    this.entries.sort((a, b) => a.camp.id - b.camp.id);
    for (let i = 0; i < this.count; i++) {
      const c = this.creatures[i];
      c.camp = this.entries.findIndex((e) => e.camp.id === c.campId);
    }
  }

  private sleepCamps(players: readonly PlayerPoint[], world: CreatureWorld): void {
    for (const e of this.entries) {
      if (!e.awake) continue;
      const far = entryDistance(e, players) > CAMP_SLEEP_RADIUS;
      if (far || !this.isOut(e) || !entryLoaded(world, e)) this.sleep(e);
    }
  }

  private sleep(e: CampEntry): void {
    if (!e.awake && e.active === 0 && !e.waiting) return;
    e.awake = false;
    e.waiting = false;
    e.pack?.asleep();
    for (let i = this.count - 1; i >= 0; i--) {
      if (this.creatures[i].campId === e.camp.id) this.dropAt(i);
    }
    e.active = 0;
  }

  /** Slots reserved by awake camps: every awake camp holds room for its whole count. */
  private reserved(): number {
    let n = 0;
    for (const e of this.entries) if (e.awake) n += e.camp.count;
    return n;
  }

  /** Slots reserved by awake hostile camps (Phase 9 part D). */
  private reservedHostile(): number {
    let n = 0;
    for (const e of this.entries) if (e.awake && e.species.hostile) n += e.camp.count;
    return n;
  }

  /** Slots reserved by awake guard camps (Phase 9 part E). */
  private reservedGuards(): number {
    let n = 0;
    for (const e of this.entries) if (e.awake && e.camp.guard) n += e.camp.count;
    return n;
  }

  /** Guards active now (the bench's hard cap, Phase 9 part E). */
  get guardsActive(): number {
    let n = 0;
    for (let i = 0; i < this.count; i++) if (this.creatures[i].floorY >= 0) n++;
    return n;
  }

  /** Hostile creatures active now (the bench's hard cap). */
  get hostileActive(): number {
    let n = 0;
    for (let i = 0; i < this.count; i++) if (this.creatures[i].species.hostile) n++;
    return n;
  }

  /** Side-generated chunks the awake camps use (a room's host only). */
  private farChunks(world: CreatureWorld): number {
    if (!world.wakeCost) return 0;
    let n = 0;
    for (const e of this.entries) if (e.awake) n += farCost(world, e);
    return n;
  }

  private wakeCamps(players: readonly PlayerPoint[], world: CreatureWorld): void {
    this.campLookups++;
    const waking = this.waking;
    waking.length = 0;
    for (const e of this.entries) {
      if (e.awake) continue;
      if (this.hostileOff && e.species.hostile) continue;
      if (this.guardsOff && e.camp.guard) continue;
      e.distance = entryDistance(e, players);
      if (e.distance > CAMP_WAKE_RADIUS || !this.isOut(e) || !entryLoaded(world, e)) {
        if (e.waiting) this.sleep(e);
        continue;
      }
      e.waiting = e.pack !== null;
      waking.push(e);
    }
    if (waking.length > 1) waking.sort(byDistance);
    let reserved = this.reserved();
    let hostile = this.reservedHostile();
    let guards = this.reservedGuards();
    let far = waking.length > 0 ? this.farChunks(world) : 0;
    for (const e of waking) {
      // A camp that does not fit waits; it never wakes half-filled.
      if (reserved + e.camp.count > this.cap) continue;
      // Hostile creatures also stay within `HOSTILE_CAP` (Phase 9 part D).
      if (e.species.hostile && hostile + e.camp.count > HOSTILE_CAP) continue;
      // Guards also stay within `GUARD_CAP` (Phase 9 part E).
      if (e.camp.guard && guards + e.camp.count > GUARD_CAP) continue;
      // A host's camps far from it share the chunks generated on the side (Phase 9A2).
      const cost = farCost(world, e);
      if (cost > 0 && far + cost > (world.wakeBudget ?? Infinity)) continue;
      e.awake = true;
      e.waiting = false;
      reserved += e.camp.count;
      if (e.species.hostile) hostile += e.camp.count;
      if (e.camp.guard) guards += e.camp.count;
      far += cost;
    }
    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i];
      if (e.awake && !e.leaving && e.active < e.camp.count) this.fill(e, i, players, world);
    }
  }

  /** Brings the camp's missing creatures whose respawn time has passed. */
  private fill(
    e: CampEntry,
    index: number,
    players: readonly PlayerPoint[],
    world: CreatureWorld,
  ): void {
    for (let slot = 0; slot < e.camp.count; slot++) {
      const id = creatureIdOf(e.camp.id, slot);
      if (this.isActive(id)) continue;
      if (e.pack && e.active >= e.pack.wanted) return;
      const due = this.due.get(id);
      if (due !== undefined && due > this.nowMs) continue;
      if (this.count >= this.cap) return;
      const c = this.creatures[this.count];
      c.reset(e.species, id, e.camp.id, slot, this.lives.get(id) ?? 0, this.seed);
      if (e.species.hostile) initHostile(c, e.camp.tier);
      c.camp = index;
      c.homeX = e.camp.x + 0.5;
      c.homeZ = e.camp.z + 0.5;
      c.ground = e.camp.ground ?? null;
      if (e.camp.guard) {
        c.floorY = e.camp.guard.floorY;
        c.pillarX = e.camp.guard.shaftX + 0.5;
        c.pillarZ = e.camp.guard.shaftZ + 0.5;
      }
      if (e.pack) {
        c.ground = e.pack.place.ground;
        if (!e.pack.appear(c, players)) continue;
      } else if (!(e.camp.guard ? this.placeInChamber(c, e, world) : this.placeNear(c, e, world))) {
        continue;
      }
      this.due.delete(id);
      c.yaw = (c.random() * 2 - 1) * Math.PI;
      c.pyaw = c.yaw;
      c.px = c.x;
      c.py = c.y;
      c.pz = c.z;
      c.stuckX = c.x;
      c.stuckZ = c.z;
      c.stuckSince = this.nowMs;
      c.timer = c.random() * 2;
      c.bornTick = this.ticks;
      this.count++;
      e.active++;
      this.stats.spawned++;
    }
  }

  private isActive(id: number): boolean {
    for (let i = 0; i < this.count; i++) if (this.creatures[i].id === id) return true;
    return false;
  }

  /**
   * A guard (Phase 9 part E): on its home cell at the chamber's floor, else the nearest
   * floor cell within its leash where its box fits; false if none (the camp waits).
   */
  private placeInChamber(c: Creature, e: CampEntry, world: CreatureWorld): boolean {
    const y = e.groundY;
    const r = e.species.leash;
    for (let d = 0; d <= r; d++) {
      for (let dz = -d; dz <= d; dz++) {
        for (let dx = -d; dx <= d; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== d) continue;
          const x = e.camp.x + dx;
          const z = e.camp.z + dz;
          if (!world.isLoaded(toChunkCoord(x), toChunkCoord(z))) continue;
          if (!isStandingCell(world, x, y, z, c.cells)) continue;
          if (boxHitsSolid(world, x + 0.5, y, z + 0.5, c.width, c.height)) continue;
          c.x = x + 0.5;
          c.y = y;
          c.z = z + 0.5;
          c.groundY = y;
          c.onGround = true;
          return true;
        }
      }
    }
    return false;
  }

  /** A hashed free standing cell within `SPAWN_REACH` of the camp centre; false if none. */
  private placeNear(c: Creature, e: CampEntry, world: CreatureWorld): boolean {
    for (let attempt = 0; attempt < SPAWN_TRIES; attempt++) {
      const x = e.camp.x + Math.floor(c.random() * (2 * SPAWN_REACH + 1)) - SPAWN_REACH;
      const z = e.camp.z + Math.floor(c.random() * (2 * SPAWN_REACH + 1)) - SPAWN_REACH;
      if (!world.isLoaded(toChunkCoord(x), toChunkCoord(z))) continue;
      const { ground, floorY } = e.camp;
      const y =
        floorY === undefined
          ? standingInGround(
              ground ?? null,
              world,
              x,
              z,
              e.groundY + SEARCH_UP,
              e.groundY - SEARCH_DOWN,
              c.cells,
            )
          : standingNear(ground ?? null, world, x, z, floorY, SEARCH_UP, SEARCH_DOWN, c.cells);
      if (y === NO_ENTRY) continue;
      c.x = x + 0.5;
      c.y = y;
      c.z = z + 0.5;
      c.groundY = y;
      c.onGround = true;
      if (boxHitsSolid(world, c.x, c.y, c.z, c.width, c.height)) continue;
      return true;
    }
    return false;
  }

  /** One tick of one creature; false if it was removed (the next one moved into its index). */
  private tickCreature(
    c: Creature,
    players: readonly PlayerPoint[],
    world: CreatureWorld,
  ): boolean {
    this.creatureTicks++;
    c.px = c.x;
    c.py = c.y;
    c.pz = c.z;
    c.pyaw = c.yaw;
    c.snapped = false;
    // A killed creature lies there until its fall is over, then it goes (9C).
    if (c.state === CreatureState.DYING && this.nowMs >= c.dyingUntilMs) {
      this.stats.killed++;
      return this.removeCreature(c);
    }
    const pack = this.packOf(c);
    if (pack) return this.tickMurkling(c, pack, players, world);
    c.panicking = c.panicUntilMs > this.nowMs;
    // Inside a block (one was placed into it): up, else back to the camp, else gone.
    if (boxHitsSolid(world, c.x, c.y, c.z, c.width, c.height) && !this.unstick(c, world)) {
      return this.despawn(c);
    }
    const fx = Math.floor(c.x);
    const fz = Math.floor(c.z);
    if (world.isWaterAt(fx, Math.floor(c.y), fz) && !this.rescue(c, world)) return this.despawn(c);
    const thinking = (this.ticks + c.slot) % THINK_TICKS === 0;
    if (c.species.hostile) {
      // Phase 9 part D: aggro at the think rate, the fight every tick.
      if (thinking && !isFighting(c)) {
        thinkHostile(c, players, world, CREATURE_DT * THINK_TICKS, this.nowMs, this.stats);
        // Balance 1: a fight started by sight pulls the camp's calm mates in.
        if (isFighting(c)) this.pullCamp(c);
      }
      const camp = c.camp >= 0 ? (this.entries[c.camp] ?? null) : null;
      stepHostile(
        c,
        players,
        this.nowMs,
        CREATURE_DT,
        this.strikes,
        this.stats,
        world,
        camp,
        this.hostileRules,
      );
    } else if (thinking) {
      think(c, players, world, CREATURE_DT * THINK_TICKS);
    }
    steer(c, world, CREATURE_DT);
    stepCreature(c, world, CREATURE_DT);
    if (c.onGround) {
      c.groundY = Math.floor(c.y + 1e-6);
      // The push of a hit ends where the creature lands.
      c.knocked = false;
    }
    // The stuck clock: a wander or return that has not moved a block in a minute.
    const moving = c.state === CreatureState.WANDER || c.state === CreatureState.RETURN;
    if (!moving || planar(c.x - c.stuckX, c.z - c.stuckZ) >= 1) {
      c.stuckX = c.x;
      c.stuckZ = c.z;
      c.stuckSince = this.nowMs;
    } else if (this.nowMs - c.stuckSince >= CREATURE_STUCK_MS) {
      this.stats.stuck++;
      return this.despawn(c);
    }
    return true;
  }

  /** Trial 1d: its pack moves a Murkling; one that has no dark place left comes up elsewhere. */
  private tickMurkling(
    c: Creature,
    pack: DarkPack,
    players: readonly PlayerPoint[],
    world: CreatureWorld,
  ): boolean {
    if (c.state === CreatureState.DYING) {
      c.vx = c.vz = 0;
      stepCreature(c, world, CREATURE_DT);
      return true;
    }
    if (!pack.step(c, players, world, CREATURE_DT, this.nowMs, this.strikes, this.stats)) {
      return this.despawn(c);
    }
    if (c.onGround) c.groundY = Math.floor(c.y + 1e-6);
    return true;
  }

  private unstick(c: Creature, world: CreatureWorld): boolean {
    const x = Math.floor(c.x);
    const z = Math.floor(c.z);
    const y = Math.floor(c.y + 1e-6);
    for (let up = 1; up <= LIFT_MAX; up++) {
      if (!isStandingCell(world, x, y + up, z, c.cells)) continue;
      if (c.ground !== null && !inGround(c.ground, x, y + up, z)) continue;
      if (boxHitsSolid(world, x + 0.5, y + up, z + 0.5, c.width, c.height)) continue;
      this.snapTo(c, x + 0.5, y + up, z + 0.5);
      this.stats.lifted++;
      return true;
    }
    const e = this.entries[c.camp];
    if (e && (e.camp.guard ? this.placeInChamber(c, e, world) : this.placeNear(c, e, world))) {
      this.snapTo(c, c.x, c.y, c.z);
      this.stats.lifted++;
      return true;
    }
    return false;
  }

  /** In water: to the nearest dry standing cell within `WATER_RESCUE`, else false. */
  private rescue(c: Creature, world: CreatureWorld): boolean {
    const x0 = Math.floor(c.x);
    const z0 = Math.floor(c.z);
    const y0 = Math.floor(c.y);
    for (let r = 1; r <= WATER_RESCUE; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const y = standingInGround(c.ground, world, x0 + dx, z0 + dz, y0 + 2, y0 - 2, c.cells);
          if (y === NO_ENTRY) continue;
          this.snapTo(c, x0 + dx + 0.5, y, z0 + dz + 0.5);
          this.stats.rescued++;
          return true;
        }
      }
    }
    return false;
  }

  private snapTo(c: Creature, x: number, y: number, z: number): void {
    c.x = c.px = x;
    c.y = c.py = y;
    c.z = c.pz = z;
    c.vx = c.vy = c.vz = 0;
    c.groundY = Math.floor(y + 1e-6);
    c.onGround = true;
    c.snapped = true;
  }

  private despawn(c: Creature): false {
    this.stats.despawned++;
    return this.removeCreature(c);
  }

  /** Removes a creature with its respawn timer; false, for `tickCreature`. */
  private removeCreature(c: Creature): false {
    for (let i = 0; i < this.count; i++) {
      if (this.creatures[i] === c) {
        this.removeAt(i);
        break;
      }
    }
    return false;
  }

  /** Removes with a respawn timer. */
  private removeAt(i: number): void {
    const c = this.creatures[i];
    const killed = c.state === CreatureState.DYING;
    // Trial 1b: in a closed ground the dead stay dead while a player is inside; a creature
    // lost in another way is back at once.
    // Trial 1d: a killed Murkling is back after its time, one the light drove out at once.
    const inPack = this.packOf(c) !== null;
    const wait =
      c.ground === null || (inPack && killed) ? c.species.respawnMs : killed ? Infinity : 0;
    this.due.set(c.id, this.nowMs + wait);
    this.lives.set(c.id, (this.lives.get(c.id) ?? 0) + 1);
    this.dropAt(i);
    this.endLeaving(c.campId);
  }

  /** Trial 1b: the last creature of a beaten camp is gone: the camp goes too. */
  private endLeaving(campId: number): void {
    const at = this.storyCamps.findIndex((e) => e.camp.id === campId && e.leaving);
    if (at < 0 || this.storyCamps[at].active > 0) return;
    this.dropStoryCamp(at);
  }

  /** Takes the creature out of the active part (no timer: its camp went to sleep). */
  private dropAt(i: number): void {
    const c = this.creatures[i];
    const e = this.byId.get(c.campId);
    if (e) e.active--;
    const last = this.count - 1;
    // The pool keeps every object: the removed one moves behind the active part.
    this.creatures[i] = this.creatures[last];
    this.creatures[last] = c;
    this.count = last;
  }
}

/** Whether a player a creature may fight stands in a closed ground (Trial 1b). */
function anyInside(ground: CreatureGround, players: readonly PlayerPoint[]): boolean {
  for (let i = 0; i < players.length; i++) {
    if (players[i].target === true && feetInGround(ground, players[i])) return true;
  }
  return false;
}

/** Horizontal distance from a camp's centre to the nearest player. */
function nearestDistance(camp: Camp, players: readonly PlayerPoint[]): number {
  let best = Infinity;
  for (const p of players) {
    const d = planar(p.x - (camp.x + 0.5), p.z - (camp.z + 0.5));
    if (d < best) best = d;
  }
  return best;
}

/** `nearestDistance`; to a dark area from its edge, not from its middle (Trial 1d). */
function entryDistance(e: CampEntry, players: readonly PlayerPoint[]): number {
  if (e.pack === null) return nearestDistance(e.camp, players);
  let best = Infinity;
  for (let i = 0; i < players.length; i++) {
    const d = e.pack.distanceTo(players[i]);
    if (d < best) best = d;
  }
  return best;
}

/** Whether the chunks a camp needs are there; a dark area's also lit (Trial 1d). */
function entryLoaded(world: CreatureWorld, e: CampEntry): boolean {
  if (e.pack !== null) return e.pack.loaded(world);
  return areaLoaded(world, e.camp.x, e.camp.z, e.species.leash);
}

/** Chunks a camp's creatures may roam that the world reads from the side (0 without). */
function farCost(world: CreatureWorld, e: CampEntry): number {
  if (!world.wakeCost) return 0;
  return world.wakeCost(e.camp.x + 0.5, e.camp.z + 0.5, e.species.leash + CREATURE_LEASH_SLACK);
}

/** Nearer camps first; ties by id, so the order is fixed. */
function byDistance(a: CampEntry, b: CampEntry): number {
  return a.distance - b.distance || a.camp.id - b.camp.id;
}
