// Creatures in the shell (Phase 9A1): the sim of the open world while single-player, its
// tick inside the fixed-step loop, the interpolated poses for the renderer, F3 and test API.
import { CreatureState, type PlayerPoint, STATE_NAMES } from '../creatures/brain';
import { CampPlanner, campPlanner } from '../creatures/camps';
import { CreatureSim } from '../creatures/CreatureSim';
import { type CreatureWorld, creatureWorldOf } from '../creatures/creaturePhysics';
import { creatureChecksum } from '../creatures/checksum';
import type { CreatureDraw } from '../render/Creatures';
import type { Renderer } from '../render/Renderer';
import { creaturesRow } from '../ui/DebugOverlay';
import { blockOf, skyOf } from '../world/light/lightRules';
import type { World } from '../world/World';
import type { BenchCamp } from '../bench/scenarios';
import { findSpawn } from '../world/generation/spawn';
import { getTerrain } from '../world/generation/terrain';
import { CREATURE_CAP, CREATURE_TICK_STEPS } from './config';

/** A creature as the test API reports it. */
export interface CreatureInfo {
  id: number;
  species: number;
  camp: number;
  x: number;
  y: number;
  z: number;
  state: string;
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
}

export class CreatureShell {
  /** Most creatures (the page's `animals=`; 0: none). The bench changes it for a run. */
  cap: number;
  private sim: CreatureSim | null = null;
  private world: World | null = null;
  private view: CreatureWorld | null = null;
  /** Fixed steps since the last creature tick. */
  private steps = 0;
  private readonly players: PlayerPoint[] = [{ x: 0, y: 0, z: 0 }];
  private readonly draws: CreatureDraw[] = [];
  private lastDrawMs = 0;
  /** A sim of the bench scenario `animals`: only its test camps; `sync` leaves it alone. */
  private bench = false;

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
   * Makes or drops the sim: one exists while a world is open, the page wants animals and no
   * room is open (9A1: rooms show no creatures). A new world gets a new sim, which fills
   * every camp again.
   */
  sync(world: World | null, inRoom: boolean): void {
    if (this.bench) return;
    const wanted = world !== null && this.cap > 0 && !inRoom;
    if (!wanted) {
      if (this.sim) this.drop();
      return;
    }
    if (this.sim && this.world === world && this.sim.cap === this.cap) return;
    this.world = world;
    this.view = creatureWorldOf(world);
    this.sim = new CreatureSim(campPlanner(world.seed, world.gen), { cap: this.cap });
    this.steps = 0;
    this.renderer.creatures.clear();
  }

  /**
   * The bench scenario `animals`: a sim with no derived camps (the spawn camp would take
   * part of the cap), only these test camps, the normal cap.
   */
  startBench(world: World, camps: readonly BenchCamp[]): void {
    const terrain = getTerrain(world.seed, world.gen);
    const planner = new CampPlanner(terrain, findSpawn(terrain), undefined, false);
    this.bench = true;
    this.world = world;
    this.view = creatureWorldOf(world);
    this.sim = new CreatureSim(planner, { cap: CREATURE_CAP });
    this.steps = 0;
    for (const c of camps) this.sim.spawnCamp(c.species, c.x, c.z, c.count);
    this.renderer.creatures.clear();
  }

  /** Ends the bench's sim: the next scenario runs without creatures. */
  stopBench(): void {
    if (!this.bench) return;
    this.bench = false;
    this.drop();
  }

  /** Creatures active now (the bench's numbers). */
  get active(): number {
    return this.sim?.count ?? 0;
  }

  private drop(): void {
    this.sim = null;
    this.world = null;
    this.view = null;
    this.renderer.creatures.clear();
  }

  /** One fixed step: every `CREATURE_TICK_STEPS`-th one ticks the sim with the player. */
  step(nowMs: number, player: { x: number; y: number; z: number }): void {
    const sim = this.sim;
    const view = this.view;
    if (!sim || !view) return;
    this.steps++;
    if (this.steps < CREATURE_TICK_STEPS) return;
    this.steps = 0;
    const p = this.players[0];
    p.x = player.x;
    p.y = player.y;
    p.z = player.z;
    sim.step(nowMs, this.players, view);
  }

  /**
   * Draws the creatures between their last two ticks: `(steps since the tick + alpha) / 3`.
   * The gait advances by simulation time, so a test page draws the same every time.
   */
  draw(alpha: number, nowMs: number, camera: { x: number; z: number }): void {
    const sim = this.sim;
    const world = this.world;
    if (!sim || !world) return;
    const f = Math.min(1, (this.steps + alpha) / CREATURE_TICK_STEPS);
    const draws = this.draws;
    while (draws.length < sim.count) {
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
      });
    }
    draws.length = sim.count;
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
      const light = world.getLight(Math.floor(d.x), Math.floor(d.y + 0.1), Math.floor(d.z));
      d.sky = light === null ? null : skyOf(light);
      d.block = light === null ? 0 : blockOf(light);
    }
    const frameMs = Math.max(0, nowMs - this.lastDrawMs);
    this.lastDrawMs = nowMs;
    this.renderer.creatures.update(draws, camera, frameMs);
  }

  /** The F3 row, or null while there is no sim. */
  debugRow(): string | null {
    const sim = this.sim;
    return sim ? creaturesRow(sim.count, sim.cap, sim.awakeCamps) : null;
  }

  creatures(): CreatureInfo[] {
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
    }));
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
      }));
  }

  spawnCamp(species: number, x: number, z: number, count: number): number | null {
    return this.sim?.spawnCamp(species, x, z, count)?.id ?? null;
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
