// Dev tool (Trial 1): searches worlds for the four fixed needs of Story 3 (`docs/story-3/storybook.md`,
// section 1) and prints the best place of each world that fits, with its measures.
// Run: npx vite-node scripts/story3Site.ts [--from 1] [--count 200] [--seed n] [--no-brow 1]
//      [--ways 1] [--flat 4] [--top 85]
import { walkTo } from '../src/bot/walk';
import { FALL_FREE_BLOCKS, SEA_LEVEL } from '../src/game/config';
import { type Camp, CampPlanner } from '../src/creatures/camps';
import { SPECIES } from '../src/creatures/species';
import { isHostileCampId } from '../src/enemies/hostileCamps';
import { ScenarioBlocks } from '../src/scenarios/blocks';
import { Block } from '../src/world/blocks';
import { getTerrain } from '../src/world/generation/terrain';
import type { TerrainV4 } from '../src/world/generation/terrainV4';
import type { WorldGen } from '../src/world/generation/worldOptions';

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : fallback;
}

const FROM = Number(arg('from', '1'));
const COUNT = Number(arg('count', '200'));
const ONLY = arg('seed', '');
const NO_BROW = arg('no-brow', '') !== '';
const WAYS = arg('ways', '') !== '';
/** Largest height difference on the Works' ground, and the height the Tor's top must pass. */
const FLAT = Number(arg('flat', '4'));
const TOP = Number(arg('top', '85'));

/** The searched square around the world's own spawn, and the coarse grid's step. */
const R = 720;
const S = 4;
const N = (2 * R) / S + 1;
/** The Works' ground is 2 · HALF wide and deep; no higher ground than the wall within RIM. */
const HALF = 30;
const RIM = 8;
const WALL = 5;

interface P {
  x: number;
  z: number;
}
interface Fit {
  score: number;
  lines: string[];
  L: P;
  B: P | null;
  /** The Works' centre and the direction from its gate to its back door. */
  W: P;
  dir: readonly [number, number];
  gate: P;
  /** Places for the Stone Seat and the Old Oak that the Brow sees. */
  sights: P[];
  court: P;
  top: P;
}

/** The stages of the search; a world counts for the farthest one it reaches. */
const STAGES = ['flat ground', '+ a peak behind it', '+ a rise before it', '+ a shore'] as const;
const DIRS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;

const gen: WorldGen = { version: 4, options: { terrain: 'hilly', trees: 'normal' } };

function search(seed: number): { stage: number; fit: Fit | null } {
  const terrain = getTerrain(seed, gen) as TerrainV4;
  const spawn = terrain.spawnPoint();
  const x0 = spawn.x - R;
  const z0 = spawn.z - R;
  const full = new Int16Array((2 * R + 1) ** 2);
  const h = (x: number, z: number): number => {
    const dx = x - x0;
    const dz = z - z0;
    if (dx < 0 || dz < 0 || dx > 2 * R || dz > 2 * R) return terrain.heightAt(x, z);
    const i = dz * (2 * R + 1) + dx;
    return full[i] || (full[i] = terrain.heightAt(x, z));
  };
  const G = new Int16Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) G[j * N + i] = h(x0 + i * S, z0 + j * S);

  /** Lowest and highest ground of a square, every column. */
  const range = (x: number, z: number, r: number): [number, number] => {
    let lo = 999;
    let hi = 0;
    for (let ez = -r; ez <= r; ez++)
      for (let ex = -r; ex <= r; ex++) {
        const v = h(x + ex, z + ez);
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    return [lo, hi];
  };

  const peaks: P[] = [];
  for (let j = 4; j < N - 4; j++)
    for (let i = 4; i < N - 4; i++) {
      const v = G[j * N + i];
      if (v <= TOP) continue;
      let best = true;
      for (let b = -4; b <= 4 && best; b++)
        for (let a = -4; a <= 4; a++) {
          const o = G[(j + b) * N + i + a];
          if (o > v || (o === v && (b < 0 || (b === 0 && a < 0)))) {
            best = false;
            break;
          }
        }
      if (best) peaks.push({ x: x0 + i * S, z: z0 + j * S });
    }

  // Flat windows on the coarse grid (sliding extremes along x, then z).
  const w = Math.floor((2 * HALF) / S);
  const lo1 = new Int16Array(N * N).fill(-1);
  const hi1 = new Int16Array(N * N).fill(999);
  for (let j = 0; j < N; j++)
    for (let i = 0; i + w < N; i++) {
      let lo = 999;
      let hi = 0;
      for (let k = 0; k <= w; k++) {
        const v = G[j * N + i + k];
        if (v < lo) lo = v;
        if (v > hi) hi = v;
        if (hi - lo > FLAT) break;
      }
      if (hi - lo > FLAT) continue;
      lo1[j * N + i] = lo;
      hi1[j * N + i] = hi;
    }
  let stage = 0;
  let fit: Fit | null = null;
  const windows: P[] = [];
  for (let j = 0; j + w < N; j++)
    for (let i = 0; i + w < N; i++) {
      let lo = 999;
      let hi = 0;
      for (let k = 0; k <= w && hi - lo <= FLAT; k++) {
        lo = Math.min(lo, lo1[(j + k) * N + i]);
        hi = Math.max(hi, hi1[(j + k) * N + i]);
      }
      if (hi - lo <= FLAT && lo > SEA_LEVEL)
        windows.push({ x: x0 + i * S + HALF, z: z0 + j * S + HALF });
    }

  const browCache = new Map<number, boolean>();
  /** An open top: the highest ground within 6, 5 × 5 within 2, no trunk within 3. */
  const openTop = (x: number, z: number): boolean => {
    const key = (z - z0) * 4096 + (x - x0);
    let ok = browCache.get(key);
    if (ok === undefined) {
      const v = h(x, z);
      const [lo, hi] = range(x, z, 2);
      ok = hi - lo <= 2 && range(x, z, 6)[1] <= v + 1;
      for (let ez = -3; ez <= 3 && ok; ez++)
        for (let ex = -3; ex <= 3 && ok; ex++) if (terrain.treeAt(x + ex, z + ez) > 0) ok = false;
      browCache.set(key, ok);
    }
    return ok;
  };
  const shoreCache = new Map<number, number>();
  /** Flat grass (9 × 9 within 2, dry, no cave): its distance to open water up to 14, else 99. */
  const shore = (x: number, z: number): number => {
    const key = (z - z0) * 4096 + (x - x0);
    let d = shoreCache.get(key);
    if (d === undefined) {
      d = 99;
      const [lo, hi] = range(x, z, 4);
      if (hi - lo <= 2 && lo >= SEA_LEVEL + 1 && terrain.isGrass(x, z))
        for (let ez = -14; ez <= 14; ez++)
          for (let ex = -14; ex <= 14; ex++)
            if (h(x + ex, z + ez) < SEA_LEVEL - 1) d = Math.min(d, Math.hypot(ex, ez));
      if (d < 99)
        for (let ez = -4; ez <= 4; ez++)
          for (let ex = -4; ex <= 4; ex++)
            if (terrain.carvedColumn(x + ex, z + ez) || terrain.inShaftFootprint(x + ex, z + ez))
              d = 99;
      shoreCache.set(key, d);
    }
    return d;
  };
  const clear = (a: P & { y: number }, b: P & { y: number }): boolean => {
    const n = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) * 2);
    for (let i = 1; i < n; i++) {
      const x = Math.round(a.x + ((b.x - a.x) * i) / n);
      const z = Math.round(a.z + ((b.z - a.z) * i) / n);
      const y = a.y + ((b.y - a.y) * i) / n;
      if (h(x, z) + 1 > y) return false;
      // A crown: two around the trunk, up to one above it.
      for (let ez = -2; ez <= 2; ez++)
        for (let ex = -2; ex <= 2; ex++) {
          const t = terrain.treeAt(x + ex, z + ez);
          if (t > 0 && y < h(x + ex, z + ez) + t + 2) return false;
        }
    }
    return true;
  };

  /** The places that need nothing from the land: dry ground, no shaft, and how level it is. */
  const freePlaces = (f: Fit): string[] => {
    const [bx, bz] = f.dir;
    const back = { x: f.W.x + HALF * bx, z: f.W.z + HALF * bz };
    const spread = (p: P, r: number): number => {
      const [lo, hi] = range(p.x, p.z, r);
      for (let ez = -r; ez <= r; ez += 3)
        for (let ex = -r; ex <= r; ex += 3)
          if (terrain.inShaftFootprint(p.x + ex, p.z + ez)) return 99;
      return lo <= SEA_LEVEL ? 99 : hi - lo;
    };
    const show = (name: string, p: P | null, s: number): string =>
      p && s < 99 ? `${name} [${p.x}, ${h(p.x, p.z)}, ${p.z}] spread ${s}` : `${name} NONE`;
    /** The most level spot near `p` (within `slack`), `r` around it. */
    const best = (p: P, slack: number, r: number): string[] => {
      let at: P | null = null;
      let s = 99;
      for (let ez = -slack; ez <= slack; ez += 3)
        for (let ex = -slack; ex <= slack; ex += 3) {
          const v = spread({ x: p.x + ex, z: p.z + ez }, r);
          if (v < s) {
            s = v;
            at = { x: p.x + ex, z: p.z + ez };
          }
        }
      return [show('', at, s).trim()];
    };
    const brow = f.B ?? f.gate;
    const side = (k: number, p: P, d: number): P => ({ x: p.x + k * bz * d, z: p.z - k * bx * d });
    const ring = { x: back.x + 60 * bx, z: back.z + 60 * bz };
    // The Thorn Heart: the most trunks within 14, 150 to 250 from Lowfire, 60 from the other places.
    let wood: P | null = null;
    let trunks = 0;
    for (let ez = -250; ez <= 250; ez += 10)
      for (let ex = -250; ex <= 250; ex += 10) {
        const d = Math.hypot(ex, ez);
        const p = { x: f.L.x + ex, z: f.L.z + ez };
        if (d < 150 || d > 250) continue;
        if ([f.W, f.court, f.top, ring].some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 75))
          continue;
        if (spread(p, 12) > 6) continue;
        let n = 0;
        for (let b = -14; b <= 14; b++)
          for (let a = -14; a <= 14; a++) if (terrain.treeAt(p.x + a, p.z + b) > 0) n++;
        if (n > trunks) {
          trunks = n;
          wood = p;
        }
      }
    // The broken road: 9 along the way, 31 across, 25 to 60 before the court.
    let cleft: P | null = null;
    let low = 99;
    const n = Math.hypot(f.court.x - back.x, f.court.z - back.z);
    const [ux, uz] = [(f.court.x - back.x) / n, (f.court.z - back.z) / n];
    const alongX = Math.abs(ux) >= Math.abs(uz);
    for (let d = 25; d <= 60; d += 2) {
      const p = { x: Math.round(f.court.x - ux * d), z: Math.round(f.court.z - uz * d) };
      let lo = 999;
      let hi = 0;
      for (let u = -4; u <= 4; u++)
        for (let v = -15; v <= 15; v++) {
          const y = h(p.x + (alongX ? u : v), p.z + (alongX ? v : u));
          lo = Math.min(lo, y);
          hi = Math.max(hi, y);
        }
      if (lo > SEA_LEVEL && hi - lo < low) {
        low = hi - lo;
        cleft = p;
      }
    }
    const shaft = terrain.shafts.spawnShaft();
    return [
      `  seen from the Brow: ${f.sights.map((p, k) => show(['Stone Seat', 'Old Oak'][k], p, spread(p, 6 + 2 * k)) + ` at ${Math.hypot(p.x - brow.x, p.z - brow.z).toFixed(0)}`).join('; ') || 'none'}`,
      `  ring ${best(ring, 0, 8)}; Delve ${best(side(1, f.W, 75), 12, 6)} | ${best(side(-1, f.W, 75), 12, 6)}`,
      `  ${show('Thorn Heart', wood, wood ? spread(wood, 12) : 99)}, ${trunks} trunks; ${show('broken road', cleft, low)}; the world's unguarded shaft ${shaft ? Math.hypot(shaft.x - f.L.x, shaft.z - f.L.z).toFixed(0) : '-'} from Lowfire`,
    ];
  };

  const sightCache = new Map<string, P[]>();
  /** Two level dry spots 65 to 90 from the Brow, 80 apart, whose roofs (14 high) it sees. */
  const sightsOf = (b: P, w: P, d: readonly [number, number]): P[] => {
    const key = `${b.x},${b.z},${w.x},${w.z}`;
    const old = sightCache.get(key);
    if (old) return old;
    const spots: (P & { cost: number })[] = [];
    for (let deg = 0; deg < 360; deg += 8)
      for (const r of [70, 75, 80, 85]) {
        const a = (deg * Math.PI) / 180;
        const p = { x: Math.round(b.x + r * Math.cos(a)), z: Math.round(b.z + r * Math.sin(a)) };
        // Not where the Works stand or in front of them.
        if (Math.abs(p.x - w.x) < HALF + 16 && Math.abs(p.z - w.z) < HALF + 16) continue;
        const along = Math.cos(a) * d[0] + Math.sin(a) * d[1];
        if (along > 0.75) continue;
        const [lo, hi] = range(p.x, p.z, 7);
        if (lo <= SEA_LEVEL || hi - lo > 6 || terrain.inShaftFootprint(p.x, p.z)) continue;
        if (!clear({ ...b, y: h(b.x, b.z) + 2.6 }, { ...p, y: h(p.x, p.z) + 14 })) continue;
        spots.push({ ...p, cost: hi - lo + Math.abs(r - 75) * 0.2 + Math.abs(along) * 4 });
      }
    spots.sort((p, q) => p.cost - q.cost);
    let out: P[] = spots.slice(0, 1);
    pairs: for (let i = 0; i < Math.min(spots.length, 40); i++)
      for (let j = 0; j < i; j++)
        if (Math.hypot(spots[i].x - spots[j].x, spots[i].z - spots[j].z) >= 80) {
          out = [spots[j], spots[i]];
          break pairs;
        }
    sightCache.set(key, out);
    return out;
  };

  for (const W of windows) {
    stage = Math.max(stage, 1);
    for (const [bx, bz] of DIRS) {
      const gate = { x: W.x - HALF * bx, z: W.z - HALF * bz };
      const back = { x: W.x + HALF * bx, z: W.z + HALF * bz };
      const near = peaks.filter((p) => {
        const dx = p.x - back.x;
        const dz = p.z - back.z;
        const d = Math.hypot(dx, dz);
        return d >= 125 && d <= 205 && (dx * bx + dz * bz) / d >= 0.7;
      });
      if (near.length === 0) continue;
      const [lo, hi] = range(W.x, W.z, HALF);
      if (hi - lo > FLAT || lo <= SEA_LEVEL) continue;
      if (range(W.x, W.z, HALF + RIM)[1] > lo + WALL) continue;
      let shaft = false;
      for (let ez = -HALF - 4; ez <= HALF + 4 && !shaft; ez += 3)
        for (let ex = -HALF - 4; ex <= HALF + 4; ex += 3)
          if (terrain.inShaftFootprint(W.x + ex, W.z + ez)) shaft = true;
      if (shaft) continue;

      // The Tor: a foot 120 to 160 behind the back door, level enough for the court, its top within 50.
      let court: (P & { spread: number; rise: number; top: P }) | null = null;
      for (const p of near) {
        if (h(p.x, p.z) < hi + 20) continue;
        for (let ez = -48; ez <= 48; ez += 4)
          for (let ex = -48; ex <= 48; ex += 4) {
            const dt = Math.hypot(ex, ez);
            if (dt > 50 || dt < 20) continue;
            const c = { x: p.x + ex, z: p.z + ez };
            const db = Math.hypot(c.x - back.x, c.z - back.z);
            if (db < 120 || db > 160 || Math.hypot(p.x - back.x, p.z - back.z) < db + 8) continue;
            const v = h(c.x, c.z);
            const rise = h(p.x, p.z) - v;
            if (rise < 15 || v <= SEA_LEVEL + 1) continue;
            const [a, b] = range(c.x, c.z, 10);
            if (!court || b - a < court.spread) court = { ...c, spread: b - a, rise, top: p };
          }
      }
      if (!court) continue;
      stage = Math.max(stage, 2);
      const [ringLo, ringHi] = range(back.x + 60 * bx, back.z + 60 * bz, 8);
      const ringSpread = ringLo <= SEA_LEVEL ? 25 : ringHi - ringLo;

      // The Brow, 70 to 90 before the gate, and Lowfire 50 to 70 from it, away from the Works.
      const brows: (P | null)[] = [];
      if (NO_BROW) brows.push(null);
      else
        for (let ez = -88; ez <= 88; ez += 4)
          for (let ex = -88; ex <= 88; ex += 4) {
            const d = Math.hypot(ex, ez);
            if (d < 70 || d > 90 || -(ex * bx + ez * bz) / d < 0.8) continue;
            const b = { x: gate.x + ex, z: gate.z + ez };
            if (h(b.x, b.z) >= SEA_LEVEL + 9 && openTop(b.x, b.z)) brows.push(b);
          }
      for (const B of brows) {
        const from = B ?? gate;
        const [near0, far0] = B ? [50, 70] : [120, 150];
        const step = 3;
        for (let ez = -far0; ez <= far0; ez += step)
          for (let ex = -far0; ex <= far0; ex += step) {
            const d = Math.hypot(ex, ez);
            if (d < near0 || d > far0 || -(ex * bx + ez * bz) / d < 0.5) continue;
            const L = { x: from.x + ex, z: from.z + ez };
            const v = h(L.x, L.z);
            if (v > SEA_LEVEL + 8 || (B && h(B.x, B.z) < v + 8)) continue;
            if (Math.hypot(L.x - court.x, L.z - court.z) > 360) continue;
            stage = Math.max(stage, 3);
            const water = shore(L.x, L.z);
            if (water > 14) continue;
            stage = 4;
            const rise = B ? h(B.x, B.z) - v : 0;
            const open = B
              ? [-8, 8].filter((k) =>
                  clear(
                    { ...B, y: h(B.x, B.z) + 2.6 },
                    { x: gate.x + k * bz, z: gate.z + k * bx, y: lo + 13 },
                  ),
                ).length
              : 0;
            const sights = B ? sightsOf(B, W, [bx, bz]) : [];
            const score =
              open * 15 +
              sights.length * 20 -
              ringSpread +
              Math.min(rise, 14) -
              (hi - lo) * 2 -
              court.spread * 1.5 +
              Math.min(court.rise, 30) * 0.3 -
              water * 0.3;
            if (fit && score <= fit.score) continue;
            fit = {
              score,
              L,
              B,
              W,
              dir: [bx, bz],
              gate,
              sights,
              court: { x: court.x, z: court.z },
              top: court.top,
              lines: [
                `  Lowfire [${L.x}, ${v}, ${L.z}] water at ${water.toFixed(0)}, ${Math.hypot(L.x - spawn.x, L.z - spawn.z).toFixed(0)} from the world's own spawn`,
                B
                  ? `  Brow [${B.x}, ${h(B.x, B.z)}, ${B.z}] rise ${rise}, ${d.toFixed(0)} from Lowfire, ${Math.hypot(B.x - gate.x, B.z - gate.z).toFixed(0)} to the gate, ${open} of 2 gate lamps seen`
                  : '  no Brow (a lookout tower)',
                `  Works centre [${W.x}, ${lo}-${hi}, ${W.z}], back towards ${bx},${bz}; difference ${hi - lo}; rim ${range(W.x, W.z, HALF + RIM).join('-')}`,
                `  Tor court [${court.x}, ${h(court.x, court.z)}, ${court.z}] ${Math.hypot(court.x - back.x, court.z - back.z).toFixed(0)} behind, spread ${court.spread} over 21; top [${court.top.x}, ${h(court.top.x, court.top.z)}, ${court.top.z}] ${Math.hypot(court.top.x - court.x, court.top.z - court.z).toFixed(0)} from the court`,
                `  Lowfire to the court ${Math.hypot(L.x - court.x, L.z - court.z).toFixed(0)}`,
              ],
            };
          }
      }
    }
  }
  if (fit) {
    // Lowfire's sand and clay within 40, read from the blocks; what lies under and around the Works.
    const blocks = new ScenarioBlocks(seed, gen);
    const found = { sand: 99, clay: 99, log: 99 };
    for (let ez = -40; ez <= 40; ez++)
      for (let ex = -40; ex <= 40; ex++) {
        const d = Math.hypot(ex, ez);
        if (d > 40) continue;
        const x = fit.L.x + ex;
        const z = fit.L.z + ez;
        const id = blocks.get(x, h(x, z), z);
        if (id === Block.SAND) found.sand = Math.min(found.sand, d);
        if (id === Block.CLAY) found.clay = Math.min(found.clay, d);
        if (terrain.treeAt(x, z) > 0) found.log = Math.min(found.log, d);
      }
    if (found.sand > 40 || found.clay > 40) return { stage, fit: null };
    fit.lines.push(
      `  sand ${found.sand.toFixed(0)}, clay ${found.clay.toFixed(0)}, a tree ${found.log.toFixed(0)} from Lowfire`,
    );
    let carved = 0;
    let coal = 99;
    let trees = 0;
    for (let ez = -60; ez <= 60; ez++)
      for (let ex = -60; ex <= 60; ex++) {
        const x = fit.gate.x + ex;
        const z = fit.gate.z + ez;
        if (Math.hypot(ex, ez) <= 40 && terrain.treeAt(x, z) > 0) trees++;
        for (let y = h(x, z); y > h(x, z) - 4; y--)
          if (blocks.get(x, y, z) === Block.COAL_ORE)
            if (
              [1, -1].some((k) => blocks.get(x + k, y, z) === 0 || blocks.get(x, y, z + k) === 0) ||
              blocks.get(x, y + 1, z) === 0
            )
              coal = Math.min(coal, Math.hypot(ex, ez));
      }
    const { x: wx, z: wz } = fit.W;
    for (let ez = -HALF; ez <= HALF; ez++)
      for (let ex = -HALF; ex <= HALF; ex++)
        for (let y = h(wx + ex, wz + ez); y > h(wx + ex, wz + ez) - 18; y--)
          if (terrain.carved(wx + ex, y, wz + ez)) carved++;
    const camps: Camp[] = [];
    const start = { x: fit.L.x, y: h(fit.L.x, fit.L.z) + 1, z: fit.L.z };
    new CampPlanner(terrain, start, SPECIES, true).campsIn(
      start.x - 400,
      start.z - 400,
      start.x + 400,
      start.z + 400,
      camps,
    );
    const toWorks = (c: P): number => Math.hypot(c.x - wx, c.z - wz);
    const animals = camps.filter((c) => !isHostileCampId(c.id) && c.tier === 1 && toWorks(c) <= 90);
    const hostile = camps.filter((c) => isHostileCampId(c.id));
    fit.lines.push(
      `  Works: ${carved} cave cells in the top 18; ${trees} trees within 40 of the gate, open coal at ${coal.toFixed(0)}; animal camps within 90: ${animals.length}; natural hostile camps within 60 of a place: ${hostile.filter((c) => [fit.L, fit.gate, fit.court, { x: wx, z: wz }].some((p) => Math.hypot(p.x - c.x, p.z - c.z) < 60)).length}`,
    );
    fit.lines.push(...freePlaces(fit));
    if (WAYS) {
      const world = { block: (x: number, y: number, z: number) => blocks.get(x, y, z) };
      const goals: [string, P | null][] = [
        ['Brow', fit.B],
        ['gate', fit.gate],
        ['court', fit.court],
        ['top', fit.top],
      ];
      const texts = goals.map(([name, p]) => {
        if (!p) return `${name} -`;
        const m = 48;
        const steps = walkTo(
          world,
          start,
          (x, _y, z) => Math.abs(x - p.x) <= 2 && Math.abs(z - p.z) <= 2,
          {
            maxCells: 400_000,
            maxDrop: FALL_FREE_BLOCKS,
            minX: Math.min(start.x, p.x) - m,
            maxX: Math.max(start.x, p.x) + m,
            minZ: Math.min(start.z, p.z) - m,
            maxZ: Math.max(start.z, p.z) + m,
          },
        );
        return `${name} ${steps ?? 'NO WAY'}`;
      });
      fit.lines.push(`  steps on foot from Lowfire: ${texts.join(', ')}`);
    }
  }
  return { stage, fit };
}

const seeds = ONLY
  ? ONLY.split(',').map(Number)
  : Array.from({ length: COUNT }, (_, i) => FROM + i);
const reached = [0, 0, 0, 0, 0];
let fits = 0;
const t0 = performance.now();
for (const seed of seeds) {
  const { stage, fit } = search(seed);
  for (let s = 0; s <= stage; s++) reached[s]++;
  if (!fit) continue;
  fits++;
  console.log(`seed ${seed} score ${fit.score.toFixed(1)}\n${fit.lines.join('\n')}`);
}
console.log(
  `searched ${seeds.length} worlds (${seeds[0]}–${seeds[seeds.length - 1]}) in ${((performance.now() - t0) / 1000).toFixed(0)} s: ` +
    STAGES.map((s, i) => `${s} ${reached[i + 1]}`).join(', ') +
    `; fit (with sand and clay) ${fits}`,
);
