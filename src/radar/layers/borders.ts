// Ring borders and the circle's warning edge (Map 1b, plan 6.11): the circles around the spawn
// where one ring ends, which of them the map shows, and where a border's label goes.
import { MAP_BORDER_WARN, RING_WIDTH, SAFE_RADIUS } from '../../game/config';
import { type Shown, raw } from '../../text/text';

/** A ring border: border k is the outer edge of ring k ("Ring k + 1" begins there). */
export interface RingBorder {
  readonly k: number;
  /** Its radius around the spawn (blocks). */
  readonly radius: number;
}

/** The radius of border k: `SAFE_RADIUS` + k · `RING_WIDTH` (176, 304, 432, …). */
export function borderRadius(k: number): number {
  return SAFE_RADIUS + k * RING_WIDTH;
}

/** The label of border k: "Ring 1" for the safe zone's edge, then "Ring 2", … */
export function borderLabel(k: number): Shown {
  // The word is the same in both languages.
  return raw(`Ring ${k + 1}`);
}

/**
 * The borders shown for a player in ring `ring` (decision 6): every border at or inside the
 * player's ring, plus the next one outward; that is k = 0 … ring.
 */
export function shownBorders(ring: number): RingBorder[] {
  const out: RingBorder[] = [];
  for (let k = 0; k <= Math.max(0, Math.floor(ring)); k++) out.push({ k, radius: borderRadius(k) });
  return out;
}

/** The warning edge: how far the next border outward is, and where away from the spawn lies. */
export interface BorderWarning {
  /** Blocks to the next border outward (0 on or past it). */
  readonly dist: number;
  /** The direction away from the spawn: radians, 0 north (−z), clockwise (east π/2). */
  readonly angle: number;
}

/**
 * The circle's warning edge (plan 6.11): null unless the feet lie within `MAP_BORDER_WARN`
 * of the next border outward of ring `ring` (the player's own, or the dev tools' override;
 * a feet position already past that border counts as on it).
 */
export function borderWarning(
  feet: { readonly x: number; readonly z: number },
  spawn: { readonly x: number; readonly z: number },
  ring: number,
): BorderWarning | null {
  const dx = feet.x - (spawn.x + 0.5);
  const dz = feet.z - (spawn.z + 0.5);
  const d = Math.sqrt(dx * dx + dz * dz);
  const dist = Math.max(0, borderRadius(Math.max(0, ring)) - d);
  if (dist > MAP_BORDER_WARN) return null;
  return { dist, angle: d === 0 ? 0 : Math.atan2(dx, -dz) };
}

/** The warning edge's opacity: it rises as the border comes nearer (0.35 … 1). */
export function warningAlpha(dist: number): number {
  const t = Math.max(0, Math.min(1, dist / MAP_BORDER_WARN));
  return 0.35 + 0.65 * (1 - t);
}

/** A label's box in canvas pixels (top-left corner, width, height). */
export interface LabelBox {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Whether two boxes overlap, with a gap of `pad` pixels counted as overlap. */
export function boxesOverlap(a: LabelBox, b: LabelBox, pad = 2): boolean {
  return (
    a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad
  );
}

/** Candidate spots per circle when a border label looks for room. */
const LABEL_STEPS = 180;

/**
 * Where a border's label goes on a square map of edge `size` (owner, 2026-12-05): centred on
 * a point of the border circle (centre `cx`, `cy`, radius `r` in pixels) in the map's top
 * half, inside the map, clear of the vertical band `bandX0` … `bandX1` (the centre line and
 * the scale labels beside it) and of every box in `avoid`. It starts where the circle comes
 * nearest the top of the centre line and moves along the circle until it fits; null if no
 * spot fits. Pure geometry, so the rule is unit-tested.
 */
export function placeBorderLabel(
  cx: number,
  cy: number,
  r: number,
  w: number,
  h: number,
  size: number,
  bandX0: number,
  bandX1: number,
  avoid: readonly LabelBox[],
): LabelBox | null {
  // The circle's point nearest the top of the centre line, as an angle (0 up, clockwise).
  const start = Math.atan2(size / 2 - cx, cy);
  for (let i = 0; i <= LABEL_STEPS; i++) {
    // 0, +1, −1, +2, −2, … steps away from the start.
    const step = i % 2 === 1 ? (i + 1) / 2 : -i / 2;
    const a = start + (step * Math.PI * 2) / LABEL_STEPS;
    const px = cx + r * Math.sin(a);
    const py = cy - r * Math.cos(a);
    if (py >= size / 2) continue;
    const box = { x: px - w / 2, y: py - h / 2, w, h };
    if (box.x < 2 || box.y < 2 || box.x + w > size - 2 || box.y + h > size - 2) continue;
    if (box.x < bandX1 && bandX0 < box.x + w) continue;
    if (avoid.some((b) => boxesOverlap(box, b))) continue;
    return box;
  }
  return null;
}
