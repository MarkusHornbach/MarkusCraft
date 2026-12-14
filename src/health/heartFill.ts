// The heart's outline as data and its four fill strips of equal area (Polish 3): a heart fills from its left edge.
import { HEALTH_MAX } from '../game/config';

/** Hearts in the row; each holds `HEALTH_MAX / HEARTS` points (quarters). */
export const HEARTS = 5;
export const QUARTERS_PER_HEART = HEALTH_MAX / HEARTS;
/** The outline's box: 16 units square. */
export const HEART_BOX = 16;

/** A cubic curve: the end point and its two control points (the start is the last end). */
export interface HeartCurve {
  c1x: number;
  c1y: number;
  c2x: number;
  c2y: number;
  x: number;
  y: number;
}

/** Where the outline starts: the heart's bottom tip. */
export const HEART_START = { x: 8, y: 14.5 } as const;

/** The outline the hearts are drawn with, clockwise from the bottom tip. */
export const HEART_CURVES: readonly HeartCurve[] = [
  { c1x: 2, c1y: 10.5, c2x: 0.8, c2y: 7.5, x: 1.2, y: 4.8 },
  { c1x: 1.6, c1y: 2, c2x: 5.6, c2y: 0.8, x: 8, y: 4 },
  { c1x: 10.4, c1y: 0.8, c2x: 14.4, c2y: 2, x: 14.8, y: 4.8 },
  { c1x: 15.2, c1y: 7.5, c2x: 14, c2y: 10.5, x: 8, y: 14.5 },
];

/** Points per curve of the polygon the strips are measured on. */
const SAMPLES = 256;

/** The outline as a closed polygon (x, y pairs). */
export function heartPolygon(): Float64Array {
  const out = new Float64Array(HEART_CURVES.length * SAMPLES * 2);
  let px: number = HEART_START.x;
  let py: number = HEART_START.y;
  let n = 0;
  for (const c of HEART_CURVES) {
    for (let i = 1; i <= SAMPLES; i++) {
      const t = i / SAMPLES;
      const u = 1 - t;
      const a = u * u * u;
      const b = 3 * u * u * t;
      const d = 3 * u * t * t;
      const e = t * t * t;
      out[n++] = a * px + b * c.c1x + d * c.c2x + e * c.x;
      out[n++] = a * py + b * c.c1y + d * c.c2y + e * c.y;
    }
    px = c.x;
    py = c.y;
  }
  return out;
}

/** The area of the polygon left of `x = border` (the polygon clipped to that half-plane). */
export function areaLeftOf(polygon: Float64Array, border: number): number {
  const count = polygon.length / 2;
  let area = 0;
  // Shoelace over the clipped polygon, built edge by edge (Sutherland–Hodgman, one plane).
  let firstX = NaN;
  let firstY = NaN;
  let lastX = NaN;
  let lastY = NaN;
  const emit = (x: number, y: number): void => {
    if (Number.isNaN(firstX)) {
      firstX = x;
      firstY = y;
    } else {
      area += lastX * y - x * lastY;
    }
    lastX = x;
    lastY = y;
  };
  for (let i = 0; i < count; i++) {
    const ax = polygon[i * 2];
    const ay = polygon[i * 2 + 1];
    const j = (i + 1) % count;
    const bx = polygon[j * 2];
    const by = polygon[j * 2 + 1];
    const aIn = ax <= border;
    const bIn = bx <= border;
    if (aIn && bIn) emit(bx, by);
    else if (aIn !== bIn) {
      const t = (border - ax) / (bx - ax);
      emit(border, ay + (by - ay) * t);
      if (bIn) emit(bx, by);
    }
  }
  if (Number.isNaN(firstX)) return 0;
  area += lastX * firstY - firstX * lastY;
  return Math.abs(area) / 2;
}

/**
 * The three inner borders (x in the 16-unit box, rising) that split the heart into four
 * vertical strips of equal area; the middle one is 8 by symmetry.
 */
export function stripBorders(): [number, number, number] {
  const polygon = heartPolygon();
  const total = areaLeftOf(polygon, HEART_BOX);
  const borders: number[] = [];
  for (let k = 1; k <= 3; k++) {
    const want = (total * k) / 4;
    let lo = 0;
    let hi = HEART_BOX;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (areaLeftOf(polygon, mid) < want) lo = mid;
      else hi = mid;
    }
    borders.push((lo + hi) / 2);
  }
  return [borders[0], borders[1], borders[2]];
}

/** The borders, worked out once. */
export const STRIP_BORDERS: readonly [number, number, number] = stripBorders();

/** Where a heart with `quarters` (0–4) filled ends, in the 16-unit box (0: empty). */
export function fillEdge(quarters: number): number {
  if (quarters <= 0) return 0;
  if (quarters >= QUARTERS_PER_HEART) return HEART_BOX;
  return STRIP_BORDERS[quarters - 1];
}

/** The quarters (0–4) heart `index` (0: the leftmost) shows at `points` health. */
export function heartQuarters(points: number, index: number): number {
  return Math.max(0, Math.min(QUARTERS_PER_HEART, points - index * QUARTERS_PER_HEART));
}
