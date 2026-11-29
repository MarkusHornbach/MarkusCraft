// A guest's creatures (Phase 9 part A2): the positions the host sent, drawn
// `CREATURE_INTERP_DELAY_MS` in the past between two of them; the guest never simulates.
import {
  CREATURE_GUEST_TIMEOUT_MS,
  CREATURE_INTERP_DELAY_MS,
  CREATURE_SEND_HZ,
  CREATURE_SNAP_DISTANCE,
} from '../game/config';
import { CREATURE_TICK_MS } from '../creatures/CreatureSim';
import { lerpAngle } from './interpolation';
import { type CreatureEntry, byteToYaw } from './protocol';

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
  state: number;
  samples: Sample[];
  heardMs: number;
}

/** A creature as the guest draws it. */
export interface GuestCreature {
  id: number;
  species: number;
  state: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/** Samples kept per creature: the delay at the send rate, with room for jitter. */
const KEEP = 12;
const SEND_MS = 1000 / CREATURE_SEND_HZ;
/** The tick offset rises by at most this much per message (it follows a slower host). */
const OFFSET_CREEP_MS = 1;

export class CreatureBuffer {
  private readonly tracks = new Map<number, Track>();
  /** The guest's clock minus the host's tick time, or null before the first message. */
  private offset: number | null = null;

  get size(): number {
    return this.tracks.size;
  }

  clear(): void {
    this.tracks.clear();
    this.offset = null;
  }

  /**
   * What arrived at `nowMs`: changed creatures and the ids that left the interest set.
   * `tick` is the host sim's tick of the positions (null for `welcome`): positions are
   * placed in time by their tick, not by their arrival, so a late message is no jump.
   */
  apply(
    entries: readonly CreatureEntry[],
    gone: readonly number[],
    nowMs: number,
    tick: number | null = null,
  ): void {
    for (const id of gone) this.tracks.delete(id);
    // Every message confirms the whole interest set: what it does not list stood still.
    for (const track of this.tracks.values()) track.heardMs = nowMs;
    const atMs = tick === null ? nowMs : this.timeOfTick(tick, nowMs);
    for (const [id, species, cx, cy, cz, yaw, state] of entries) {
      const x = cx / 100;
      const y = cy / 100;
      const z = cz / 100;
      let track = this.tracks.get(id);
      if (!track) {
        track = { id, species, state, samples: [], heardMs: nowMs };
        this.tracks.set(id, track);
      }
      track.species = species;
      track.state = state;
      track.heardMs = nowMs;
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
    }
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
      if (nowMs - track.heardMs > CREATURE_GUEST_TIMEOUT_MS) {
        this.tracks.delete(id);
        continue;
      }
      // A creature new to this guest is shown once the render point reaches it: drawn at
      // once, it would run ahead of the others by the delay.
      if (track.samples[0].atMs > t) continue;
      if (n >= out.length) out.push({ id: 0, species: 0, state: 0, x: 0, y: 0, z: 0, yaw: 0 });
      const o = out[n++];
      o.id = id;
      o.species = track.species;
      o.state = track.state;
      sampleInto(track.samples, t, o);
    }
    out.length = n;
    return out;
  }

  /** The newest positions received (tests, the test API). */
  latest(): GuestCreature[] {
    return [...this.tracks.values()].map((track) => {
      const s = track.samples[track.samples.length - 1];
      return {
        id: track.id,
        species: track.species,
        state: track.state,
        x: s.x,
        y: s.y,
        z: s.z,
        yaw: s.yaw,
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
