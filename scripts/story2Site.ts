// Dev tool (Story 2b): searches a seed for the chapter `story-2` against the site criteria of
// `docs/story-2-content.md` (section 3) and prints the first fit with its places and measures.
// Run: npx vite-node scripts/story2Site.ts [--from 1] [--count 3000] [--terrain balanced]
//      [--trees normal] [--far-rise 25] [--quadrants 4] [--trunks 10] [--seed n] [--fits 1]
import { walkTo, type Cell } from '../src/bot/walk';
import { FALL_FREE_BLOCKS, SEA_LEVEL } from '../src/game/config';
import { CampPlanner, type Camp } from '../src/creatures/camps';
import { SPECIES } from '../src/creatures/species';
import { isHostileCampId } from '../src/enemies/hostileCamps';
import { isGuardCampId } from '../src/guards/guardCamps';
import { ScenarioBlocks } from '../src/scenarios/blocks';
import { getTerrain } from '../src/world/generation/terrain';
import { BEACH_ABOVE } from '../src/world/generation/terrainRules';
import type { TerrainV4 } from '../src/world/generation/terrainV4';
import type { TerrainShape, TreeDensity, WorldGen } from '../src/world/generation/worldOptions';

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : fallback;
}

const FROM = Number(arg('from', '1'));
const COUNT = Number(arg('count', '3000'));
const ONLY = arg('seed', '');
const TERRAIN = arg('terrain', 'balanced') as TerrainShape;
const TREES = arg('trees', 'normal') as TreeDensity;
const FAR_RISE = Number(arg('far-rise', '25'));
const QUADRANTS = Number(arg('quadrants', '4'));
const TRUNKS = Number(arg('trunks', '10'));
const FITS = Number(arg('fits', '1'));
/**
 * The straight-line tour in book order (content file section 12: "about 3 300–4 200 blocks
 * of straight lines plus the hunts' and mines' detours"); P8's 4 000 is the bot's tour.
 */
const TOUR_MIN = 3300;
const TOUR_MAX = 4200;
const R = 640;
const N = 2 * R + 1;
const CAMP_CLEAR = 40;

interface Site {
  x: number;
  z: number;
  h: number;
  d: number;
  note: string;
}

function search(seed: number): string | null {
  const gen: WorldGen = { version: 4, options: { terrain: TERRAIN, trees: TREES } };
  const terrain = getTerrain(seed, gen) as TerrainV4;
  const spawn = terrain.spawnPoint();
  const cx = spawn.x;
  const cz = spawn.z;
  const H = new Int16Array(N * N);
  for (let dz = -R; dz <= R; dz++)
    for (let dx = -R; dx <= R; dx++) H[(dz + R) * N + dx + R] = terrain.heightAt(cx + dx, cz + dz);
  const h = (x: number, z: number): number => {
    const dx = x - cx;
    const dz = z - cz;
    if (Math.abs(dx) > R || Math.abs(dz) > R) return terrain.heightAt(x, z);
    return H[(dz + R) * N + dx + R];
  };
  const hc = h(cx, cz);
  const dist = (x: number, z: number): number => Math.hypot(x - cx, z - cz);
  const site = (x: number, z: number, note: string): Site => ({
    x,
    z,
    h: h(x, z),
    d: dist(x, z),
    note,
  });
  /** A square of side 2r+1: no water, every step between neighbours ≤ 1, range ≤ 2. */
  const flat = (x: number, z: number, r: number): boolean => {
    let lo = 999;
    let hi = -1;
    for (let ez = -r; ez <= r; ez++)
      for (let ex = -r; ex <= r; ex++) {
        const v = h(x + ex, z + ez);
        if (v <= SEA_LEVEL || terrain.isUnderWater(x + ex, z + ez)) return false;
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
        if (hi - lo > 2) return false;
        if (ex < r && Math.abs(h(x + ex + 1, z + ez) - v) > 1) return false;
        if (ez < r && Math.abs(h(x + ex, z + ez + 1) - v) > 1) return false;
      }
    return true;
  };
  /** No cave or shaft cell from `below` under the surface up into the footprint's columns. */
  const caveFree = (x0: number, z0: number, x1: number, z1: number, below: number): boolean => {
    for (let z = z0; z <= z1; z++)
      for (let x = x0; x <= x1; x++) {
        if (terrain.inShaftFootprint(x, z)) return false;
        const top = h(x, z);
        for (let y = top - below; y <= top + 1; y++) if (terrain.carved(x, y, z)) return false;
      }
    return true;
  };
  const around = (s: Site, r: number, below = 6): boolean =>
    caveFree(s.x - r, s.z - r, s.x + r, s.z + r, below);

  // C: the base's spawn column, a 15 × 15 grass patch for the hold.
  if (!terrain.isGrass(cx, cz) || !flat(cx, cz, 7) || !caveFree(cx - 7, cz - 7, cx + 7, cz + 7, 8))
    return null;

  const meadows: Site[] = [];
  const adits: Site[] = [];
  const ridges: Site[] = [];
  const groves: Site[] = [];
  const fars: Site[] = [];
  const summits: Site[] = [];
  const DIRS = [
    [0, 1, 'south'],
    [-1, 0, 'west'],
    [0, -1, 'north'],
    [1, 0, 'east'],
  ] as const;
  for (let z = cz - R + 24; z <= cz + R - 24; z += 2) {
    for (let x = cx - R + 24; x <= cx + R - 24; x += 2) {
      const d = dist(x, z);
      const hh = h(x, z);
      if (hh <= SEA_LEVEL + 2) continue;
      if (d >= 140 && d <= 200 && terrain.isGrass(x, z) && flat(x, z, 3))
        meadows.push(site(x, z, 'meadow'));
      if (d >= 180 && d <= 240) {
        for (const [ux, uz, name] of DIRS) {
          let rise = 0;
          for (let k = 1; k <= 12; k++) rise = Math.max(rise, h(x + k * ux, z + k * uz) - hh);
          if (rise < 10) continue;
          let front = true;
          for (let k = 1; k <= 4 && front; k++)
            for (let w = -2; w <= 2 && front; w++) {
              const fx = x - k * ux + w * uz;
              const fz = z - k * uz + w * ux;
              if (Math.abs(h(fx, fz) - hh) > 1 || terrain.isUnderWater(fx, fz)) front = false;
            }
          if (front) adits.push(site(x, z, `${name} rise ${rise}`));
        }
      }
      if (d >= 300 && d <= 380 && hh >= hc + 18 && flat(x, z, 3))
        ridges.push(site(x, z, `rise ${hh - hc}`));
      if (d >= 340 && d <= 420) {
        let trunks = 0;
        for (let ez = -10; ez <= 10; ez++)
          for (let ex = -10; ex <= 10; ex++)
            if (ex * ex + ez * ez <= 100 && terrain.treeAt(x + ex, z + ez) > 0) trunks++;
        if (trunks >= TRUNKS) groves.push(site(x, z, `${trunks} trunks`));
      }
      if (d >= 480 && d <= 600 && hh >= hc + FAR_RISE && flat(x, z, 3))
        fars.push(site(x, z, `rise ${hh - hc}`));
      if (d >= 60 && d <= 200 && hh >= hc + 15 && flat(x, z, 2))
        summits.push(site(x, z, `rise ${hh - hc}`));
    }
  }
  if (!meadows.length || !adits.length || !ridges.length || !groves.length || !fars.length)
    return null;
  if (!summits.length) return null;

  // Natural camps around the start as a story world sees them (the start is the spawn).
  const planner = new CampPlanner(terrain, spawn, SPECIES, true);
  const camps: Camp[] = [];
  planner.campsIn(cx - R, cz - R, cx + R, cz + R, camps);
  const hostile = camps.filter((c) => isHostileCampId(c.id));
  const guards = camps.filter((c) => isGuardCampId(c.id) && c.tier === 1);
  const clearOfCamps = (s: { x: number; z: number }): boolean =>
    hostile.every((c) => Math.hypot(c.x - s.x, c.z - s.z) > CAMP_CLEAR);
  if (
    camps.some((c) => !isGuardCampId(c.id) && Math.abs(c.x - cx) <= 10 && Math.abs(c.z - cz) <= 10)
  )
    return null;
  const quadrant = (s: Site): number => (s.x >= cx ? 0 : 1) + (s.z >= cz ? 0 : 2);

  /** One site per 15° sector, the first by `score` (lower is better), clear of camps. */
  const perSector = (sites: Site[], score: (s: Site) => number): Site[] => {
    const best = new Map<number, Site>();
    for (const s of sites) {
      if (!clearOfCamps(s)) continue;
      const a = Math.atan2(s.z - cz, s.x - cx);
      const k = Math.floor(((a + Math.PI) / (2 * Math.PI)) * 24);
      const old = best.get(k);
      if (!old || score(s) < score(old)) best.set(k, s);
    }
    return [...best.values()];
  };
  const meadowC = perSector(meadows, (s) => Math.abs(s.d - 170));
  const aditC = perSector(adits, (s) => -Number(s.note.split(' ').pop()));
  const ridgeC = perSector(ridges, (s) => -s.h);
  const groveC = perSector(groves, (s) => -Number(s.note.split(' ')[0]));
  const farC = perSector(fars, (s) => -s.h);

  // The water's edge with sand nearest a grove (within 80).
  const shoreOf = (g: Site): Site | null => {
    let best: Site | null = null;
    for (let z = g.z - 80; z <= g.z + 80; z += 1)
      for (let x = g.x - 80; x <= g.x + 80; x += 1) {
        const dd = Math.hypot(x - g.x, z - g.z);
        if (dd > 80 || dd < 16 || (best && dd >= Math.hypot(best.x - g.x, best.z - g.z))) continue;
        const hh = h(x, z);
        if (hh < SEA_LEVEL || hh > SEA_LEVEL + BEACH_ABOVE || terrain.isUnderWater(x, z)) continue;
        if (
          ![
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].some(([ex, ez]) => terrain.isUnderWater(x + ex, z + ez))
        )
          continue;
        best = site(x, z, 'shore');
      }
    return best;
  };

  const blocks = new ScenarioBlocks(seed, gen);
  const world = { block: (x: number, y: number, z: number) => blocks.get(x, y, z) };
  const start: Cell = { x: cx, y: spawn.y, z: cz };
  const walkCache = new Map<string, Cell[] | null>();
  /** The way on foot from C to within 1 of the column, or null (bounded around both). */
  const way = (s: { x: number; z: number }): Cell[] | null => {
    const k = `${s.x},${s.z}`;
    if (walkCache.has(k)) return walkCache.get(k) ?? null;
    const path: Cell[] = [];
    const m = 64;
    const ok =
      walkTo(world, start, (x, _y, z) => Math.abs(x - s.x) <= 1 && Math.abs(z - s.z) <= 1, {
        maxCells: 3_000_000,
        maxDrop: FALL_FREE_BLOCKS,
        path,
        minX: Math.min(cx, s.x) - m,
        maxX: Math.max(cx, s.x) + m,
        minZ: Math.min(cz, s.z) - m,
        maxZ: Math.max(cz, s.z) + m,
      }) !== null;
    walkCache.set(k, ok ? path : null);
    return ok ? path : null;
  };
  const caveCache = new Map<string, boolean>();
  const caveOk = (s: Site, r: number, below = 6): boolean => {
    const k = `${s.x},${s.z},${r},${below}`;
    let ok = caveCache.get(k);
    if (ok === undefined) {
      ok = around(s, r, below);
      caveCache.set(k, ok);
    }
    return ok;
  };
  /** The highest summit within 200 of C (rise ≥ 15) clear of camps and caves. */
  const cairn = summits
    .filter((s) => clearOfCamps(s) && caveOk(s, 2))
    .sort((a, b) => b.h - a.h || a.d - b.d)[0];
  if (!cairn) return null;

  /** A flat, dry, cave-free spot `from`–`to` from a place, for a secret of radius `r`. */
  const near = (p: Site, from: number, to: number, r: number, below: number, grass: boolean) => {
    for (let dd = from; dd <= to; dd += 2)
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * 2 * Math.PI;
        const x = p.x + Math.round(Math.cos(a) * dd);
        const z = p.z + Math.round(Math.sin(a) * dd);
        if (grass && !terrain.isGrass(x, z)) continue;
        if (!flat(x, z, r)) continue;
        const s = site(x, z, `${dd} from ${p.note}`);
        if (!clearOfCamps(s) || !caveOk(s, r, below)) continue;
        if (way(s) === null) continue;
        return s;
      }
    return null;
  };

  const segDist = (p: { x: number; z: number }, a: Site, b: Site): number => {
    const vx = b.x - a.x;
    const vz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.z - a.z) * vz) / (vx * vx + vz * vz)));
    return Math.hypot(p.x - (a.x + t * vx), p.z - (a.z + t * vz));
  };
  const C = site(cx, cz, 'C');
  const len = (...ps: { x: number; z: number }[]): number => {
    let s = 0;
    for (let i = 1; i < ps.length; i++)
      s += Math.hypot(ps[i].x - ps[i - 1].x, ps[i].z - ps[i - 1].z);
    return s;
  };

  for (const m of meadowC) {
    if (!caveOk(m, 4)) continue;
    for (const a of aditC) {
      if (quadrant(a) === quadrant(m)) continue;
      for (const r of ridgeC) {
        for (const g of groveC) {
          const sh = shoreOf(g);
          if (!sh || !clearOfCamps(sh)) continue;
          for (const f of farC) {
            const places = [m, a, r, g, f];
            if (new Set(places.map(quadrant)).size < QUADRANTS) continue;
            const spaced = places.every((p, i) =>
              places.every((q, j) => i === j || Math.hypot(p.x - q.x, p.z - q.z) >= 60),
            );
            if (!spaced) continue;
            const guard = guards
              .filter((c) => segDist(c, C, f) <= 150 && clearOfCamps(c))
              .sort((p, q) => segDist(p, C, f) - segDist(q, C, f))[0];
            if (!guard) continue;
            const tour = len(C, m, C, a, C, r, C, g, sh, C, guard, f, C) - 0;
            if (tour < TOUR_MIN || tour > TOUR_MAX) continue;
            // The expensive checks last: caves, then the ways on foot.
            if (!caveOk(r, 4) || !caveOk(f, 5) || !caveOk(g, 10) || !caveOk(sh, 3)) continue;
            if (!caveOk(a, 2, 30)) continue;
            const ways = [m, a, r, g, f, sh].map(way);
            if (ways.some((w) => w === null)) continue;
            // The Cleft: 40–80 steps before the ridge top on the way up, across the way.
            const up = ways[2] as Cell[];
            let cleft: { cell: Cell; along: string; steps: number } | null = null;
            for (let back = 60; back <= 80 && !cleft; back++) {
              for (const sign of [1, -1]) {
                const steps = sign > 0 ? back : 120 - back;
                const i = up.length - 1 - steps;
                if (i < 4 || i + 4 >= up.length) continue;
                const c = up[i];
                const ddx = up[i + 4].x - up[i - 4].x;
                const ddz = up[i + 4].z - up[i - 4].z;
                const alongX = Math.abs(ddx) >= Math.abs(ddz);
                // The cut's footprint: 9 along the way, 31 across; a range of ≤ 5.
                let lo = 999;
                let hi = -1;
                for (let u = -4; u <= 4; u++)
                  for (let v = -15; v <= 15; v++) {
                    const x = c.x + (alongX ? u : v);
                    const z = c.z + (alongX ? v : u);
                    const hv = h(x, z);
                    lo = Math.min(lo, hv);
                    hi = Math.max(hi, hv);
                    if (terrain.isUnderWater(x, z)) hi = 999;
                  }
                if (hi - lo > 5) continue;
                const cs = site(c.x, c.z, 'cleft');
                if (!clearOfCamps(cs)) continue;
                if (
                  !caveFree(
                    c.x - (alongX ? 4 : 15),
                    c.z - (alongX ? 15 : 4),
                    c.x + (alongX ? 4 : 15),
                    c.z + (alongX ? 15 : 4),
                    14,
                  )
                )
                  continue;
                cleft = { cell: c, along: alongX ? 'x' : 'z', steps };
                break;
              }
            }
            if (!cleft) continue;
            const cleftSite = site(cleft.cell.x, cleft.cell.z, 'cleft');
            const tree = near(m, 20, 40, 3, 6, true);
            const lookout = near(cleftSite, 20, 45, 3, 6, false);
            const ring = near(a, 20, 45, 4, 9, false);
            if (!tree || !lookout || !ring) continue;
            if (way(cairn) === null) continue;
            const fmt = (name: string, s: { x: number; z: number; h?: number }, extra = '') => {
              const hh = h(s.x, s.z);
              const d = dist(s.x, s.z);
              const ang = (Math.atan2(s.z - cz, s.x - cx) * 180) / Math.PI;
              return `  ${name.padEnd(8)} [${s.x}, ${hh}, ${s.z}] d ${d.toFixed(1)} angle ${ang.toFixed(0)}° ${extra}`;
            };
            return [
              `seed ${seed} (${TERRAIN}, ${TREES}): C [${cx}, ${hc}, ${cz}] (spawn feet y ${spawn.y})`,
              fmt('meadow', m, m.note),
              fmt('adit', a, a.note),
              fmt('ridge', r, r.note),
              fmt('cleft', cleftSite, `along ${cleft.along}, ${cleft.steps} steps before the top`),
              fmt('grove', g, g.note),
              fmt('shore', sh, `${Math.hypot(sh.x - g.x, sh.z - g.z).toFixed(0)} from the grove`),
              fmt('far', f, f.note),
              fmt(
                'guard',
                guard,
                `shaft ${guard.guard?.shaftX}, ${guard.guard?.shaftZ}; ${segDist(guard, C, f).toFixed(0)} off the way`,
              ),
              fmt('tree', tree, tree.note),
              fmt('cairn', cairn, cairn.note),
              fmt('lookout', lookout, lookout.note),
              fmt('ring', ring, ring.note),
              `  quadrants ${new Set(places.map(quadrant)).size}, tour ${tour.toFixed(0)}, ways ${ways
                .map((w) => (w as Cell[]).length)
                .join('/')}`,
            ].join('\n');
          }
        }
      }
    }
  }
  return null;
}

const seeds = ONLY ? [Number(ONLY)] : Array.from({ length: COUNT }, (_, i) => FROM + i);
let found = 0;
const t0 = performance.now();
for (const seed of seeds) {
  const out = search(seed);
  if (out) {
    console.log(out);
    if (++found >= FITS) break;
  } else if (seed % 50 === 0) {
    console.error(`… seed ${seed}, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
  }
}
if (!found) console.log('no seed fits');
