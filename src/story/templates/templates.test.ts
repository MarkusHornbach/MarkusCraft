// Kit 1b AC2.5: templates parse and validate; the round trip stamp → capture → compare in 8 orientations.
import { describe, expect, it } from 'vitest';
import { CHUNK_SIZE, CHUNK_VOLUME, WORLD_HEIGHT } from '../../game/config';
import { Block } from '../../world/blocks';
import { blockIndex } from '../../world/chunk';
import { capture, compare, type CellReader } from './capture';
import { ORIENTATIONS, toLocal, toPlaced } from './orient';
import { placeTemplate, stampChunk, worldMarker } from './stamp';
import { KEEP, type MarkerBox, type Template, parseTemplate, templateOf } from './template';
import { TEST_ARCH, TEST_ELL, TEST_TEMPLATES, TEST_YARD } from './testTemplates';
import { STORY1_TEMPLATES } from '../story1/templates';

/** A world of chunks of generated block data: stone below y 10, air above. */
class FakeWorld implements CellReader {
  private readonly chunks = new Map<string, Uint8Array>();
  chunk(cx: number, cz: number): Uint8Array {
    const key = `${cx},${cz}`;
    let data = this.chunks.get(key);
    if (!data) {
      data = new Uint8Array(CHUNK_VOLUME);
      for (let y = 0; y < 10; y++) {
        for (let i = 0; i < CHUNK_SIZE * CHUNK_SIZE; i++)
          data[y * CHUNK_SIZE * CHUNK_SIZE + i] = Block.STONE;
      }
      this.chunks.set(key, data);
    }
    return data;
  }
  getBlock(x: number, y: number, z: number): number {
    if (y < 0 || y >= WORLD_HEIGHT) return Block.AIR;
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    return this.chunk(cx, cz)[blockIndex(x - cx * CHUNK_SIZE, y, z - cz * CHUNK_SIZE)];
  }
}

/** A test template's marker box; fails the test if it has none. */
function markerOf(t: Template, name: string): MarkerBox {
  const m = templateOf(t).markers.get(name);
  if (!m) throw new Error(`no marker ${name}`);
  return m;
}

function errorsOf(t: Template): string[] {
  const r = parseTemplate(t);
  return r.ok ? [] : [...r.errors];
}

describe('template format (Kit 1b AC2.5)', () => {
  it('Kit 1b AC2.5: every test template parses; sizes, codes and markers', () => {
    for (const t of [...TEST_TEMPLATES, ...STORY1_TEMPLATES]) expect(errorsOf(t), t.id).toEqual([]);
    const yard = templateOf(TEST_YARD);
    expect([yard.sx, yard.sy, yard.sz]).toEqual([9, 4, 9]);
    expect(yard.cells[0]).toBe(Block.WARDSTONE);
    expect(yard.markers.get('walls')).toEqual({ from: [0, 0, 0], to: [8, 3, 8], closed: true });
    expect(yard.markers.get('gate')).toEqual({ from: [4, 1, 0], to: [4, 1, 0], closed: false });
    const ell = templateOf(TEST_ELL);
    expect(ell.cells[(0 * ell.sz + 1) * ell.sx + 1]).toBe(KEEP);
  });

  it('Kit 1b AC2.5: refuses unknown palette characters, ragged rows and the limits', () => {
    const base: Template = { id: 'x', palette: { s: Block.STONE }, layers: [['ss', 'ss']] };
    expect(errorsOf(base)).toEqual([]);
    expect(errorsOf({ ...base, layers: [['sq', 'ss']] }).join()).toContain('unknown character "q"');
    expect(errorsOf({ ...base, layers: [['ss', 's']] }).join()).toContain('row 1 has 1 characters');
    expect(errorsOf({ ...base, layers: [['ss', 'ss'], ['ss']] }).join()).toContain(
      'layer 1 has 1 rows',
    );
    expect(errorsOf({ ...base, palette: { s: 999 } }).join()).toContain('unknown block 999');
    expect(errorsOf({ ...base, palette: { s: Block.WATER } }).join()).toContain('unknown block');
    expect(errorsOf({ ...base, palette: { ss: Block.STONE } }).join()).toContain(
      'not one character',
    );
    expect(errorsOf({ ...base, id: 'Bad id' }).join()).toContain('bad template id');
    expect(errorsOf({ ...base, layers: [] }).join()).toContain('empty template');
    const wide = 's'.repeat(65);
    expect(errorsOf({ ...base, layers: [[wide]] }).join()).toContain('larger than 64 × 48 × 64');
    const tall = Array.from({ length: 49 }, () => ['s']);
    expect(errorsOf({ ...base, layers: tall }).join()).toContain('larger than');
    const many = Object.fromEntries(
      Array.from({ length: 33 }, (_, i) => [String.fromCharCode(48 + i), Block.STONE]),
    );
    expect(errorsOf({ ...base, palette: { ...many, s: Block.STONE } }).join()).toContain(
      'more than 32 palette',
    );
    const marks = Object.fromEntries(
      Array.from({ length: 33 }, (_, i) => [`m${i}`, { at: [0, 0, 0] as const }]),
    );
    expect(errorsOf({ ...base, markers: marks }).join()).toContain('more than 32 markers');
    expect(errorsOf({ ...base, markers: { far: { at: [5, 0, 0] } } }).join()).toContain('outside');
    expect(errorsOf({ ...base, markers: { m: { from: [0, 0, 0] } } }).join()).toContain(
      'either at',
    );
    expect(errorsOf({ ...base, foundation: Block.AIR }).join()).toContain('bad foundation');
    expect(() => templateOf({ ...base, layers: [['sq']] })).toThrow();
  });

  it('Kit 1b: toLocal inverts toPlaced in every orientation', () => {
    const a: [number, number] = [0, 0];
    const b: [number, number] = [0, 0];
    for (const o of ORIENTATIONS) {
      for (let z = 0; z < 3; z++) {
        for (let x = 0; x < 5; x++) {
          toPlaced(x, z, 5, 3, o, a);
          toLocal(a[0], a[1], 5, 3, o, b);
          expect(b, JSON.stringify(o)).toEqual([x, z]);
        }
      }
    }
    // 90 turns east into south: the north-east corner lands in the south-east.
    expect(toPlaced(4, 0, 5, 3, { rotation: 90, mirror: false }, a)).toEqual([2, 4]);
  });
});

describe('the round trip (Kit 1b AC2.5)', () => {
  /** Stamps one placement into a fake world over the chunks it touches. */
  function stampInto(world: FakeWorld, p: ReturnType<typeof placeTemplate>): void {
    for (let cz = Math.floor(p.box.from[2] / 16); cz <= Math.floor(p.box.to[2] / 16); cz++) {
      for (let cx = Math.floor(p.box.from[0] / 16); cx <= Math.floor(p.box.to[0] / 16); cx++) {
        stampChunk([p], cx, cz, world.chunk(cx, cz));
      }
    }
  }

  it('Kit 1b AC2.5, Story 1b AC2.3: every template in 8 orientations: stamp, capture, compare, 0 mismatches', () => {
    for (const source of [...TEST_TEMPLATES, ...STORY1_TEMPLATES]) {
      const t = templateOf(source);
      ORIENTATIONS.forEach((o, i) => {
        const world = new FakeWorld();
        // Across a chunk corner, so stamping is split over four chunks.
        const p = placeTemplate('p', t, [12 - i, 10, 13], o);
        stampInto(world, p);
        expect(compare(world, p).count, `${t.id} ${JSON.stringify(o)}`).toBe(0);
        // The captured box, stamped unturned into a fresh world, matches the placement again.
        const captured = templateOf(capture(world, p.box, 'captured'));
        const again = new FakeWorld();
        const q = placeTemplate('q', captured, p.origin, { rotation: 0, mirror: false });
        stampInto(again, q);
        expect(compare(again, p).count, `${t.id} again ${JSON.stringify(o)}`).toBe(0);
        expect(compare(world, q).count).toBe(0);
      });
    }
  });

  it('Kit 1b AC2.5: compare finds changed cells (count and the first 8)', () => {
    const world = new FakeWorld();
    const p = placeTemplate('p', templateOf(TEST_YARD), [0, 10, 0], { rotation: 90, mirror: true });
    stampInto(world, p);
    const chunk = world.chunk(0, 0);
    for (let x = 0; x < 9; x++) chunk[blockIndex(x, 10, 0)] = Block.DIRT;
    const result = compare(world, p);
    expect(result.count).toBe(9);
    expect(result.first.length).toBe(8);
    expect(result.first[0].got).toBe(Block.DIRT);
  });

  it('Kit 1b AC2.5: markers resolve to the same cells as the stamped blocks', () => {
    for (const o of ORIENTATIONS) {
      const world = new FakeWorld();
      const yard = placeTemplate('yard', templateOf(TEST_YARD), [3, 10, -4], o);
      stampInto(world, yard);
      const gate = worldMarker(yard, markerOf(TEST_YARD, 'gate'));
      expect(world.getBlock(gate.from[0], gate.from[1], gate.from[2])).toBe(Block.AIR);
      // The corner marker sits on a glowing wardstone in every orientation.
      const corner = worldMarker(yard, markerOf(TEST_YARD, 'corner'));
      expect(world.getBlock(corner.from[0], corner.from[1], corner.from[2])).toBe(
        Block.GLOWING_WARDSTONE,
      );
      // The walls' box is the whole yard, marked closed.
      const walls = worldMarker(yard, markerOf(TEST_YARD, 'walls'));
      expect(walls.closed).toBe(true);
      expect(walls.from).toEqual(yard.box.from);
      expect(walls.to).toEqual(yard.box.to);
      const arch = placeTemplate('arch', templateOf(TEST_ARCH), [20, 10, 20], o);
      stampInto(world, arch);
      const light = worldMarker(arch, markerOf(TEST_ARCH, 'light'));
      expect(world.getBlock(light.from[0], light.from[1], light.from[2])).toBe(Block.TORCH);
    }
  });

  it('Kit 1b: foundation fills down to the base; clearAbove empties above the box', () => {
    const world = new FakeWorld();
    const chunk = world.chunk(0, 0);
    // A column of stone up to y 20 (a hillside) and a log above the yard's box.
    for (let y = 10; y < 20; y++) chunk[blockIndex(0, y, 0)] = Block.STONE;
    chunk[blockIndex(2, 30, 2)] = Block.LOG;
    const yard = placeTemplate('yard', templateOf(TEST_YARD), [0, 14, 0], {
      rotation: 0,
      mirror: false,
    });
    stampChunk([yard], 0, 0, chunk);
    // Under the box at (1, *, 1): stone filled from y 13 down to the base at y 9.
    for (let y = 10; y < 14; y++) expect(world.getBlock(1, y, 1)).toBe(Block.STONE);
    // The hill column above the box is cleared, the log too.
    expect(world.getBlock(0, 18, 0)).toBe(Block.AIR);
    expect(world.getBlock(2, 30, 2)).toBe(Block.AIR);
    // Outside the footprint nothing changed.
    expect(world.getBlock(9, 12, 0)).toBe(Block.AIR);
  });
});
