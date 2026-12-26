// Pure helpers of the Map tab: the colours of the terrain background and the legend texts.
import { CHUNK_SIZE, SEA_LEVEL, WORLD_HEIGHT } from '../game/config';
import { Block } from '../world/blocks';
import { type MapLayer, layerLabel } from './layers/catalogue';
import type { RadarBeyond, RadarEntry, RadarHint } from './scan';
import { type Shown, type UiFn, type UiText, raw, t } from '../text/text';

/** Map colour per top block (0xRRGGBB), generated here; other blocks use `MAP_UNKNOWN`. */
export const MAP_COLOURS: ReadonlyMap<number, number> = new Map([
  [Block.WATER, 0x3b6fc4],
  [Block.SAND, 0xd8cc8c],
  [Block.GRASS, 0x5e9c3e],
  [Block.DIRT, 0x8a6240],
  [Block.STONE, 0x8c8c8c],
  [Block.LEAVES, 0x2f6e2a],
  [Block.LOG, 0x6b4a2a],
  [Block.CLAY, 0x9aa3b0],
  [Block.COAL_ORE, 0x5a5a5a],
  [Block.IRON_ORE, 0xa88466],
  [Block.PLANKS, 0xb08a52],
  [Block.BEDROCK, 0x333333],
  // Kit 1b: the wardstones' pale stone.
  [Block.WARDSTONE, 0xd6d2c4],
  [Block.WARDSTONE_BRICKS, 0xd6d2c4],
  [Block.GLOWING_WARDSTONE, 0xc8ece4],
  // Kit 1c: the signs.
  [Block.INSCRIBED_STONE, 0x8c8e90],
  // Trial 1a: the plate, a darker wardstone.
  [Block.PLATE, 0xb4b0a2],
  [Block.SIGN_BOARD, 0xc8a070],
  // Trial 1f: the slate.
  [Block.SLATE, 0x3c424c],
  // Trial 1h: the keepers' lamps.
  [Block.KEEPERS_LAMP, 0x8a8880],
  [Block.KEEPERS_LAMP_LIT, 0xc8f4ec],
  // Story 3 H5: the levers.
  [Block.LEVER_DOWN, 0xb4b0a2],
  [Block.LEVER_UP, 0xb4b0a2],
  // Story 3 A1: the keyhole.
  [Block.KEYHOLE, 0xb4b0a2],
]);
export const MAP_UNKNOWN = 0x9a9a9a;

/** The colour of a top block. */
export function mapColour(block: number): number {
  return MAP_COLOURS.get(block) ?? MAP_UNKNOWN;
}

/** Brightness factor of a column whose top lies at `y`: a simple relief, lighter with height. */
export function surfaceShade(y: number): number {
  const t = (y - SEA_LEVEL) / 48;
  return Math.max(0.55, Math.min(1.25, 0.9 + t * 0.35));
}

/** A colour (0xRRGGBB) times a factor, clamped. */
export function shadeColour(colour: number, factor: number): number {
  const r = Math.min(255, Math.round(((colour >> 16) & 0xff) * factor));
  const g = Math.min(255, Math.round(((colour >> 8) & 0xff) * factor));
  const b = Math.min(255, Math.round((colour & 0xff) * factor));
  return (r << 16) | (g << 8) | b;
}

/**
 * The top block of column (lx, lz) of a chunk's block data that is not air: its id in the
 * low byte and its height above (`id | y << 8`), or -1 for an empty column.
 */
export function topBlockOf(blocks: Uint8Array, lx: number, lz: number): number {
  const layer = CHUNK_SIZE * CHUNK_SIZE;
  const column = lx + lz * CHUNK_SIZE;
  for (let y = WORLD_HEIGHT - 1; y >= 0; y--) {
    const id = blocks[column + y * layer];
    if (id !== Block.AIR) return id | (y << 8);
  }
  return -1;
}

/** Columns the map draws as something else (Story 3 H10): `block` at height `y`; inclusive world cells. */
export interface MapVeil {
  readonly from: readonly [number, number, number];
  readonly to: readonly [number, number, number];
  readonly block: number;
}

/** What the map shows of a chunk's column: its top block, or what a veil over it says. */
export function mapTopOf(
  chunk: { readonly cx: number; readonly cz: number; readonly blocks: Uint8Array },
  lx: number,
  lz: number,
  veils: readonly MapVeil[],
): number {
  const x = chunk.cx * CHUNK_SIZE + lx;
  const z = chunk.cz * CHUNK_SIZE + lz;
  const veil = veils.find(
    ({ from, to }) => x >= from[0] && x <= to[0] && z >= from[2] && z <= to[2],
  );
  return veil ? veil.block | (veil.from[1] << 8) : topBlockOf(chunk.blocks, lx, lz);
}

const FAR: UiText = { en: 'far', de: 'weit weg' };
const SAME_HEIGHT: UiText = { en: 'level', de: 'gleiche Höhe' };
const BELOW: UiFn<[n: number]> = { en: (n) => `${n} below`, de: (n) => `${n} tiefer` };
const ABOVE: UiFn<[n: number]> = { en: (n) => `${n} above`, de: (n) => `${n} höher` };
const NONE_WITHIN: UiFn<[radius: number]> = {
  en: (radius) => `none within ${radius}`,
  de: (radius) => `nichts bis ${radius}`,
};
/** Only the chest row has guarded entries (Phase 9 part E1). */
const GUARDED: UiFn<[kind: UiText]> = {
  en: (kind) => `Guarded ${kind.en.toLowerCase()}`,
  de: (kind) => `Bewachte ${kind.de}`,
};
const BLOCKS: UiFn<[n: number]> = {
  en: (n) => (n === 1 ? '1 block' : `${n} blocks`),
  de: (n) => (n === 1 ? '1 Block' : `${n} Blöcke`),
};

/** The legend's hint words: "2 below", "2 above", "level"; coarse "below"; none "far". */
export function hintText(hint: RadarHint): Shown {
  if (hint === 'none') return t(FAR);
  if ('coarse' in hint)
    return hint.coarse === 'up'
      ? t({ en: 'above', de: 'weiter oben' })
      : hint.coarse === 'down'
        ? t({ en: 'below', de: 'weiter unten' })
        : t(SAME_HEIGHT);
  if (hint.exact === 0) return t(SAME_HEIGHT);
  return t(hint.exact < 0 ? BELOW : ABOVE, Math.abs(hint.exact));
}

/**
 * A legend row: "Coal · 7 blocks · 2 below", "Iron · 70 blocks · far" (beyond the radius),
 * "Iron · none within 96".
 */
export function legendText(
  kind: MapLayer,
  nearest: RadarEntry | null,
  beyond: RadarBeyond | null,
  farRadius: number,
): Shown {
  // The chest row names a guarded chest when the nearest one is (Phase 9 part E1).
  const label = (nearest ?? beyond)?.guarded ? t(GUARDED, kind.label) : layerLabel(kind);
  // Map 1b: the map context's elements (the spawn, a target, players) have no depth hint.
  const plain = kind.source !== 'veins' && kind.source !== 'places';
  if (plain && (nearest ?? beyond))
    return raw(`${label} · ${blocksText((nearest ?? beyond)?.dist ?? 0)}`);
  if (nearest) return raw(`${label} · ${blocksText(nearest.dist)} · ${hintText(nearest.hint)}`);
  if (beyond) return raw(`${label} · ${blocksText(beyond.dist)} · ${t(FAR)}`);
  return raw(`${layerLabel(kind)} · ${t(NONE_WITHIN, farRadius)}`);
}

/** "7 blocks", "1 block". */
export function blocksText(dist: number): Shown {
  return t(BLOCKS, Math.round(dist));
}
