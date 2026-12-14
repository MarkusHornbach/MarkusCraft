// A guest's creatures (Phase 9 part A2): the positions the host sent, drawn
// `CREATURE_INTERP_DELAY_MS` in the past between two of them; the guest never simulates.
import {
  CREATURE_DEATH_MS,
  CREATURE_EARLY_GLIDE_MS,
  CREATURE_GUEST_TIMEOUT_MS,
  CREATURE_HURT_FLASH_MS,
  CREATURE_INTERP_DELAY_MS,
  CREATURE_SEND_HZ,
  CREATURE_SNAP_DISTANCE,
} from '../game/config';
import { CREATURE_ROW_HURT, CreatureState } from '../creatures/brain';
import { CREATURE_TICK_MS } from '../creatures/CreatureSim';
import { type Pose, poseAt } from '../enemies/pose';
import { type EarlyLunge, drawLunge, newEarlyLunge, noteLungeRow } from '../guards/guestLunge';
import { lerpAngle } from './interpolation';
import {
  CREATURE_NUMBERS,
  CREATURE_POS_UNIT,
  type CreatureRow,
  byteToYaw,
  isAbsoluteRow,
  isEntryRow,
  rowHealth,
  rowNumber,
} from './protocol';

interface Sample {
  x: number;
  y: number;
  z: number;
  yaw: number;
  atMs: number;
  /** The creature jumped here: no blending into this sample. */
  snap: boolean;
}

interface Track {
  id: number;
  species: number;
  tier: number;
  state: number;
  samples: Sample[];
  heardMs: number;
  /** When (on the samples' time line) the last hit's tint starts (Phase 9 part C2). */
  hurtAtMs: number;
  /** When it starts to fall over (a kill), or null. */
  dyingAtMs: number | null;
  /** The host said goodbye while it fell: drawn until the fall is over. */
  gone: boolean;
  /** Polish 3: its health as last told (a row or this guest's own hit), null until then. */
  health: number | null;
  /** The newest brain state that arrived (a `hurt` row leaves it), for the early pose. */
  brain: number;
  /**
   * The early wind-up (Phase 9 part D2): when its wind-up and its slam arrived (this
   * guest's clock, −1: none), the wind-up row's place on the samples' time line and where
   * it stands planted.
   */
  windupAtMs: number;
  slamAtMs: number;
  windupRowAtMs: number;
  plantedX: number;
  plantedY: number;
  plantedZ: number;
  plantedYaw: number;
  /** The early lunge (Phase 9 part E2): telegraph, dash and daze as their rows arrive. */
  lunge: EarlyLunge;
}

/** A creature as the guest draws it. */
export interface GuestCreature {
  id: number;
  species: number;
  /** The camp's tier (Phase 9 part D2; animals 1). */
  tier: number;
  state: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Drawn red now (a hit, Phase 9 part C2). */
  hurt: boolean;
  /** How far it has fallen over (0–1; a kill). */
  fall: number;
  /** Wind-up and slam weights (0–1; Phase 9 part D2), shown as they arrive. */
  windup: number;
  slam: number;
  /** The lunge's telegraph, dash and dazed weights (0–1; Phase 9 part E2). */
  telegraph: number;
  dash: number;
  dazed: number;
}

/** Samples kept per creature: the delay at the send rate, with room for jitter. */
const KEEP = 12;
const SEND_MS = 1000 / CREATURE_SEND_HZ;
/** The tick offset rises by at most this much per message (it follows a slower host). */
const OFFSET_CREEP_MS = 1;

export class CreatureBuffer {
  private readonly tracks = new Map<number, Track>();
  /** Short number → creature id, or -1 (Phase 9 part D2: compact rows). */
  private readonly numbers = new Float64Array(CREATURE_NUMBERS).fill(-1);
  /** Species and tier per number: a track dropped by the timeout comes back with them. */
  private readonly numberSpecies = new Uint16Array(CREATURE_NUMBERS);
  private readonly numberTier = new Uint8Array(CREATURE_NUMBERS);
  /**
   * The last position received per number, in `CREATURE_POS_UNIT` steps (Phase 9 part E2:
   * delta rows add to it), and whether it is known: a refused message makes the positions
   * of the numbers it names unknown until their next absolute row.
   */
  private readonly lastX = new Int32Array(CREATURE_NUMBERS);
  private readonly lastY = new Int32Array(CREATURE_NUMBERS);
  private readonly lastZ = new Int32Array(CREATURE_NUMBERS);
  private readonly lastYaw = new Uint8Array(CREATURE_NUMBERS);
  private readonly lastState = new Uint8Array(CREATURE_NUMBERS);
  private readonly known = new Uint8Array(CREATURE_NUMBERS);
  /** Delta rows skipped because their number's position was unknown (tests). */
  skipped = 0;
  private readonly pose: Pose = { windup: 0, slam: 0 };
  /** Messages refused as a whole (a row that does not fit the numbering). */
  refused = 0;
  /** The guest's clock minus the host's tick time, or null before the first message. */
  private offset: number | null = null;

  get size(): number {
    return this.tracks.size;
  }

  /** Forgets everything; a new numbering starts (a welcome, a reconnect). */
  clear(): void {
    this.tracks.clear();
    this.numbers.fill(-1);
    this.known.fill(0);
    this.offset = null;
  }

  /**
   * What arrived at `nowMs`: changed creatures and the numbers that left the interest set.
   * `tick` is the host sim's tick of the positions (null for `welcome`): positions are
   * placed in time by their tick, not by their arrival, so a late message is no jump. A
   * message with an entry row for a number in use, or a short row for a number not in use
   * (after its `gone`), is refused as a whole (false; nothing changes).
   */
  apply(
    rows: readonly CreatureRow[],
    gone: readonly number[],
    nowMs: number,
    tick: number | null = null,
  ): boolean {
    const numbers = this.numbers;
    for (const row of rows) {
      const n = rowNumber(row);
      const free = numbers[n] < 0 || gone.includes(n);
      if (isEntryRow(row) !== free) {
        this.refused++;
        // A delta of this message is lost: its creatures wait for their next absolute row.
        for (const r of rows) this.known[rowNumber(r)] = 0;
        return false;
      }
    }
    for (const n of gone) {
      const id = numbers[n];
      if (id < 0) continue;
      numbers[n] = -1;
      const track = this.tracks.get(id);
      // A killed creature leaves the host after its fall; here the fall is drawn late.
      if (track && track.dyingAtMs !== null) track.gone = true;
      else this.tracks.delete(id);
    }
    // Every message confirms the whole interest set: what it does not list stood still.
    for (const track of this.tracks.values()) track.heardMs = nowMs;
    const atMs = tick === null ? nowMs : this.timeOfTick(tick, nowMs);
    for (const row of rows) {
      const n = rowNumber(row);
      let cx: number, cy: number, cz: number, yaw: number, state: number;
      if (isEntryRow(row)) {
        let rowId: number, species: number, tier: number;
        [, rowId, species, tier, cx, cy, cz, yaw, state] = row;
        numbers[n] = rowId;
        this.numberSpecies[n] = species;
        this.numberTier[n] = tier;
      } else if (isAbsoluteRow(row)) {
        cx = row[1];
        cy = row[2];
        cz = row[3];
        yaw = row[4] ?? 0;
        state = row[5] ?? 0;
      } else {
        // A delta row: yaw and state only when they changed.
        if (this.known[n] === 0) {
          this.skipped++;
          continue;
        }
        cx = this.lastX[n] + row[1];
        cy = this.lastY[n] + row[2];
        cz = this.lastZ[n] + row[3];
        yaw = row.length >= 5 ? (row[4] ?? 0) : this.lastYaw[n];
        state = row.length >= 6 ? (row[5] ?? 0) : this.lastState[n];
      }
      this.lastX[n] = cx;
      this.lastY[n] = cy;
      this.lastZ[n] = cz;
      this.lastYaw[n] = yaw;
      this.lastState[n] = state;
      this.known[n] = 1;
      const id = numbers[n];
      const x = cx / CREATURE_POS_UNIT;
      const y = cy / CREATURE_POS_UNIT;
      const z = cz / CREATURE_POS_UNIT;
      let track = this.tracks.get(id);
      // A creature back after its death (a respawn) starts a new track.
      if (track && track.dyingAtMs !== null && state !== CreatureState.DYING) track = undefined;
      if (!track) {
        track = {
          id,
          species: this.numberSpecies[n],
          tier: this.numberTier[n],
          state,
          samples: [],
          heardMs: nowMs,
          hurtAtMs: -Infinity,
          dyingAtMs: null,
          gone: false,
          health: null,
          brain: state,
          windupAtMs: -1,
          slamAtMs: -1,
          windupRowAtMs: -Infinity,
          plantedX: 0,
          plantedY: 0,
          plantedZ: 0,
          plantedYaw: 0,
          lunge: newEarlyLunge(),
        };
        this.tracks.set(id, track);
      }
      track.state = state;
      track.heardMs = nowMs;
      // Polish 3: health travels only when it changed (an entry row: when wounded); it is
      // taken on receipt, not at drawing time, like this guest's own hit result.
      const health = rowHealth(row);
      if (health !== null) track.health = health;
      const samples = track.samples;
      const last = samples[samples.length - 1];
      const at = last ? Math.max(atMs, last.atMs) : atMs;
      // A creature that did not change was not sent: at the send before, it stood there.
      if (last && at - last.atMs > SEND_MS * 1.5) {
        samples.push({ ...last, atMs: at - SEND_MS, snap: false });
      }
      const far =
        last !== undefined &&
        (x - last.x) ** 2 + (y - last.y) ** 2 + (z - last.z) ** 2 >
          CREATURE_SNAP_DISTANCE * CREATURE_SNAP_DISTANCE;
      samples.push({ x, y, z, yaw: byteToYaw(yaw), atMs: at, snap: far || !last });
      while (samples.length > KEEP) samples.shift();
      // A wind-up and its slam show as they arrive, not 300 ms late: the guest gets the
      // whole wind-up to react (Phase 9 part D2). Its place is where it stands planted.
      if (state !== CREATURE_ROW_HURT) {
        if (state === CreatureState.WINDUP && track.brain !== CreatureState.WINDUP) {
          track.windupAtMs = nowMs;
          track.windupRowAtMs = at;
          track.plantedX = x;
          track.plantedY = y;
          track.plantedZ = z;
          track.plantedYaw = byteToYaw(yaw);
        }
        if (state === CreatureState.RECOVER && track.brain === CreatureState.WINDUP) {
          track.slamAtMs = nowMs;
        }
        // The lunge too: telegraph, dash and daze as they arrive (Phase 9 part E2).
        noteLungeRow(track.lunge, track.brain, state, x, y, z, byteToYaw(yaw), nowMs, at);
        track.brain = state;
      }
      // The tint and the fall play when the drawing reaches the row, like its position.
      if (state === CREATURE_ROW_HURT) track.hurtAtMs = at;
      if (state === CreatureState.DYING && track.dyingAtMs === null) {
        track.dyingAtMs = at;
        track.hurtAtMs = at;
      }
    }
    return true;
  }

  /**
   * The guest's time of a host tick: the tick's time plus the smallest delay seen (the
   * least delayed message), which creeps up slowly and jumps after a stall of the host.
   */
  private timeOfTick(tick: number, nowMs: number): number {
    const tickMs = tick * CREATURE_TICK_MS;
    const offset = nowMs - tickMs;
    if (
      this.offset === null ||
      offset < this.offset ||
      offset - this.offset > CREATURE_INTERP_DELAY_MS
    ) {
      this.offset = offset;
    } else {
      this.offset = Math.min(offset, this.offset + OFFSET_CREEP_MS);
    }
    return tickMs + this.offset;
  }

  /**
   * The creatures to draw at `nowMs`, written into `out` (reused; its length is set).
   * A creature appears `CREATURE_INTERP_DELAY_MS` after its first position arrived.
   * Creatures not heard of for `CREATURE_GUEST_TIMEOUT_MS` are dropped.
   */
  sample(nowMs: number, out: GuestCreature[]): GuestCreature[] {
    let n = 0;
    const t = nowMs - CREATURE_INTERP_DELAY_MS;
    for (const [id, track] of this.tracks) {
      const fell = track.dyingAtMs !== null && t >= track.dyingAtMs + CREATURE_DEATH_MS;
      if (nowMs - track.heardMs > CREATURE_GUEST_TIMEOUT_MS || (track.gone && fell)) {
        this.tracks.delete(id);
        continue;
      }
      // A creature new to this guest is shown once the render point reaches it: drawn at
      // once, it would run ahead of the others by the delay.
      if (track.samples[0].atMs > t) continue;
      if (n >= out.length) {
        out.push({
          id: 0,
          species: 0,
          tier: 1,
          state: 0,
          windup: 0,
          slam: 0,
          telegraph: 0,
          dash: 0,
          dazed: 0,
          x: 0,
          y: 0,
          z: 0,
          yaw: 0,
          hurt: false,
          fall: 0,
        });
      }
      const o = out[n++];
      o.id = id;
      o.species = track.species;
      o.tier = track.tier;
      o.state = track.state;
      o.hurt = t >= track.hurtAtMs && t < track.hurtAtMs + CREATURE_HURT_FLASH_MS;
      o.fall =
        track.dyingAtMs === null
          ? 0
          : Math.min(1, Math.max(0, (t - track.dyingAtMs) / CREATURE_DEATH_MS));
      sampleInto(track.samples, t, o);
      if (track.windupAtMs >= 0 && t < track.windupRowAtMs) {
        // The drawing is still behind the wind-up row: glide to where it stands planted.
        const f = Math.min(1, Math.max(0, (nowMs - track.windupAtMs) / CREATURE_EARLY_GLIDE_MS));
        o.x += (track.plantedX - o.x) * f;
        o.y += (track.plantedY - o.y) * f;
        o.z += (track.plantedZ - o.z) * f;
        o.yaw = lerpAngle(o.yaw, track.plantedYaw, f);
      }
      drawLunge(track.lunge, track.brain, nowMs, t, o);
      poseAt(track.brain, track.windupAtMs, track.slamAtMs, nowMs, this.pose);
      o.windup = this.pose.windup;
      o.slam = this.pose.slam;
    }
    out.length = n;
    return out;
  }

  /** Polish 3: a creature's health as last told, or null (unknown: full, or not held). */
  healthOf(id: number): number | null {
    return this.tracks.get(id)?.health ?? null;
  }

  /** Polish 3: this guest's own accepted hit tells the creature's new health at once. */
  noteHealth(id: number, health: number): void {
    const track = this.tracks.get(id);
    if (track) track.health = health;
  }

  /** The newest positions received (tests, the test API). */
  latest(): GuestCreature[] {
    return [...this.tracks.values()].map((track) => {
      const s = track.samples[track.samples.length - 1];
      return {
        id: track.id,
        species: track.species,
        tier: track.tier,
        state: track.state,
        x: s.x,
        y: s.y,
        z: s.z,
        yaw: s.yaw,
        hurt: false,
        fall: track.dyingAtMs === null ? 0 : 1,
        windup: 0,
        slam: 0,
        telegraph: 0,
        dash: 0,
        dazed: 0,
      };
    });
  }
}

function sampleInto(samples: readonly Sample[], t: number, o: GuestCreature): void {
  const first = samples[0];
  if (t <= first.atMs) {
    copy(first, o);
    return;
  }
  for (let i = 1; i < samples.length; i++) {
    const b = samples[i];
    if (t > b.atMs) continue;
    const a = samples[i - 1];
    if (b.snap || b.atMs <= a.atMs) {
      copy(t >= b.atMs ? b : a, o);
      return;
    }
    const f = (t - a.atMs) / (b.atMs - a.atMs);
    o.x = a.x + (b.x - a.x) * f;
    o.y = a.y + (b.y - a.y) * f;
    o.z = a.z + (b.z - a.z) * f;
    o.yaw = lerpAngle(a.yaw, b.yaw, f);
    return;
  }
  // Starved (it stands still and was not sent again): hold the last position.
  copy(samples[samples.length - 1], o);
}

function copy(s: Sample, o: GuestCreature): void {
  o.x = s.x;
  o.y = s.y;
  o.z = s.z;
  o.yaw = s.yaw;
}
