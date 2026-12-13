// Dev tool (Story 1b): searches a seed for the chapter `story-1` against the site criteria of
// `docs/story-1-content.md` (section 3) and prints the sites it picks with their measures.
// Run: npx vite-node scripts/story1Site.ts [--from 1] [--count 2000] [--terrain balanced]
//      [--trees normal] [--hill 12] [--angle 70] [--seed n]
import { walkTo } from '../src/bot/walk';
import { ScenarioBlocks } from '../src/scenarios/blocks';
import { SEA_LEVEL } from '../src/game/config';
import { findSpawn } from '../src/world/generation/spawn';
import { getTerrain } from '../src/world/generation/terrain';
import type { TerrainShape, TreeDensity, WorldGen } from '../src/world/generation/worldOptions';

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : fallback;
}

const FROM = Number(arg('from', '1'));
const COUNT = Number(arg('count', '2000'));
const ONLY = arg('seed', '');
const TERRAIN = arg('terrain', 'balanced') as TerrainShape;
const TREES = arg('trees', 'normal') as TreeDensity;
const HILL_RISE = Number(arg('hill', '12'));
const MIN_ANGLE = (Number(arg('angle', '70')) * Math.PI) / 180;
/** The barrow and the hill keep at least this angle to every stone and to each other. */
const OTHER_ANGLE = (35 * Math.PI) / 180;
const R = 100;

interface Site {
  x: number;
  z: number;
  d: number;
  a: number;
  h: number;
  note: string;
}

function angleDiff(a: number, b: number): number {
  const d = Math.abs(a - b) % (2 * Math.PI);
  return d > Math.PI ? 2 * Math.PI - d : d;
}

/** The best site per 15° sector (by `score`, lower is better). */
function perSector(sites: Site[], score: (s: Site) => number): Site[] {
  const best = new Map<number, Site>();
  for (const s of sites) {
    const k = Math.floor(((s.a + Math.PI) / (2 * Math.PI)) * 24);
    const old = best.get(k);
    if (!old || score(s) < score(old)) best.set(k, s);
  }
  return [...best.values()];
}

function search(seed: number): string | null {
  const gen: WorldGen = { version: 2, options: { terrain: TERRAIN, trees: TREES } };
  const terrain = getTerrain(seed, gen);
  const spawn = findSpawn(terrain);
  const cx = spawn.x;
  const cz = spawn.z;
  const hc = terrain.heightAt(cx, cz);
  const N = 2 * R + 1;
  const H = new Int16Array(N * N);
  const T = new Uint8Array(N * N);
  for (let dz = -R; dz <= R; dz++) {
    for (let dx = -R; dx <= R; dx++) {
      const i = (dz + R) * N + dx + R;
      H[i] = terrain.heightAt(cx + dx, cz + dz);
      T[i] = terrain.treeAt(cx + dx, cz + dz) > 0 ? 1 : 0;
    }
  }
  const h = (dx: number, dz: number): number => H[(dz + R) * N + dx + R];
  const inGrid = (dx: number, dz: number): boolean => Math.max(Math.abs(dx), Math.abs(dz)) <= R;
  const site = (dx: number, dz: number, note: string): Site => ({
    x: cx + dx,
    z: cz + dz,
    d: Math.hypot(dx, dz),
    a: Math.atan2(dz, dx),
    h: h(dx, dz),
    note,
  });
  const hills: Site[] = [];
  const shores: Site[] = [];
  const woods: Site[] = [];
  const ridges: Site[] = [];
  const barrows: Site[] = [];
  for (let dz = -R + 8; dz <= R - 8; dz++) {
    for (let dx = -R + 8; dx <= R - 8; dx++) {
      const d = Math.hypot(dx, dz);
      const hh = h(dx, dz);
      if (hh < SEA_LEVEL) continue;
      if (d >= 60 && d <= 95 && hh >= hc + HILL_RISE) {
        let lo = 999;
        let hi = -1;
        for (let ez = -2; ez <= 2; ez++)
          for (let ex = -2; ex <= 2; ex++) {
            const v = h(dx + ex, dz + ez);
            lo = Math.min(lo, v);
            hi = Math.max(hi, v);
          }
        if (hi - lo <= 1 && hh === hi) hills.push(site(dx, dz, `rise ${hh - hc}`));
      }
      if (d >= 30 && d <= 60) {
        if (
          hh >= SEA_LEVEL &&
          [h(dx + 1, dz), h(dx - 1, dz), h(dx, dz + 1), h(dx, dz - 1)].some((v) => v < SEA_LEVEL)
        )
          shores.push(site(dx, dz, 'water edge'));
        let trunks = 0;
        for (let ez = -8; ez <= 8; ez++)
          for (let ex = -8; ex <= 8; ex++) if (T[(dz + ez + R) * N + dx + ex + R]) trunks++;
        if (trunks >= 6 && hh > SEA_LEVEL + 2) woods.push(site(dx, dz, `${trunks} trunks`));
        if (hh >= hc + 6) ridges.push(site(dx, dz, `rise ${hh - hc}`));
      }
      if (d >= 40 && d <= 70 && hh > SEA_LEVEL + 2) {
        let rise = 0;
        let dir = '';
        for (const [ux, uz, name] of [
          [1, 0, 'east'],
          [-1, 0, 'west'],
          [0, 1, 'south'],
          [0, -1, 'north'],
        ] as const) {
          if (!inGrid(dx + 8 * ux, dz + 8 * uz)) continue;
          const r = h(dx + 8 * ux, dz + 8 * uz) - hh;
          if (r > rise) {
            rise = r;
            dir = name;
          }
        }
        if (rise >= 5) barrows.push(site(dx, dz, `rises ${rise} to the ${dir}`));
      }
    }
  }
  const hillC = perSector(hills, (s) => -s.h);
  const shoreC = perSector(shores, (s) => Math.abs(s.d - 45));
  const woodC = perSector(woods, (s) => -Number(s.note.split(' ')[0]));
  const ridgeC = perSector(ridges, (s) => -s.h);
  const barrowC = perSector(barrows, (s) => Math.abs(s.d - 55));
  if (!hillC.length || !shoreC.length || !woodC.length || !ridgeC.length || !barrowC.length)
    return null;
  const blocks = new ScenarioBlocks(seed, gen);
  const world = { block: (x: number, y: number, z: number) => blocks.get(x, y, z) };
  const start = { x: cx, y: spawn.y, z: cz };
  const reachCache = new Map<string, boolean>();
  const reachable = (s: Site): boolean => {
    const k = `${s.x},${s.z}`;
    let ok = reachCache.get(k);
    if (ok === undefined) {
      ok =
        walkTo(world, start, (x, _y, z) => Math.abs(x - s.x) <= 1 && Math.abs(z - s.z) <= 1, {
          maxCells: 400_000,
          maxDrop: 4,
        }) !== null;
      reachCache.set(k, ok);
    }
    return ok;
  };
  const far = (a: Site, b: Site): boolean => Math.hypot(a.x - b.x, a.z - b.z) >= 40;
  for (const s1 of shoreC)
    for (const s2 of woodC) {
      if (!far(s1, s2) || angleDiff(s1.a, s2.a) < MIN_ANGLE) continue;
      for (const s3 of ridgeC) {
        if (!far(s1, s3) || !far(s2, s3)) continue;
        if (angleDiff(s1.a, s3.a) < MIN_ANGLE || angleDiff(s2.a, s3.a) < MIN_ANGLE) continue;
        const stones = [s1, s2, s3];
        for (const hill of hillC) {
          if (stones.some((s) => angleDiff(s.a, hill.a) < OTHER_ANGLE)) continue;
          for (const barrow of barrowC) {
            if (stones.some((s) => angleDiff(s.a, barrow.a) < OTHER_ANGLE)) continue;
            if (angleDiff(hill.a, barrow.a) < OTHER_ANGLE) continue;
            const all = [...stones, barrow, hill];
            if (!all.every(reachable)) continue;
            const fmt = (name: string, s: Site) =>
              `  ${name.padEnd(7)} [${s.x}, ${s.h}, ${s.z}] d ${s.d.toFixed(1)} angle ${(
                (s.a * 180) /
                Math.PI
              ).toFixed(0)}° ${s.note}`;
            return [
              `seed ${seed} (${TERRAIN}, ${TREES}): start column [${cx}, ${hc}, ${cz}] (spawn feet y ${spawn.y})`,
              fmt('shore', s1),
              fmt('wood', s2),
              fmt('ridge', s3),
              fmt('barrow', barrow),
              fmt('hill', hill),
            ].join('\n');
          }
        }
      }
    }
  return null;
}

const seeds = ONLY ? [Number(ONLY)] : Array.from({ length: COUNT }, (_, i) => FROM + i);
let found = 0;
for (const seed of seeds) {
  const out = search(seed);
  if (out) {
    console.log(out);
    if (++found >= 5) break;
  }
}
if (!found) console.log('no seed fits');
