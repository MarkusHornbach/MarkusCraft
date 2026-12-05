// One view's part of the shared scan (Map 1a): per drawn layer the entries within the layer's
// range at the view's zoom, at most the view's limit, and a rim arrow for a layer with none.
import type { RadarBeyond, RadarEntry, RadarScan } from '../scan';
import { rangeOf, type LayerView, type MapLayer } from './catalogue';

/** The zoom radii the scan has to serve: ores and places, from the views that show. */
export interface ScanRadii {
  ore: number;
  place: number;
}

/**
 * The scan's radii (plan 6.5): the larger need of the views that show. A view not shown
 * (radius null) contributes nothing; with neither shown the result is null.
 */
export function scanRadii(
  circle: number | null,
  map: number | null,
  oreRange: number,
): ScanRadii | null {
  const zoom = Math.max(circle ?? 0, map ?? 0);
  if (zoom === 0) return null;
  return { ore: Math.min(zoom, oreRange), place: zoom };
}

/**
 * The entries of `layers` the view draws: in layer order, each layer's entries (the scan
 * keeps them nearest first) whose horizontal distance lies within the layer's range at
 * `zoom`, at most the layer's limit for the view. A layer with none gets a rim arrow: the
 * scan's `beyond`, or else its nearest entry outside the range.
 */
export function viewScan(
  scan: RadarScan,
  layers: readonly MapLayer[],
  view: LayerView,
  zoom: number,
): RadarScan {
  const entries: RadarEntry[] = [];
  const beyond: RadarBeyond[] = [];
  for (const layer of layers) {
    const range = rangeOf(layer, zoom);
    const r2 = range * range;
    const limit = layer.limits[view];
    let n = 0;
    let outside: RadarEntry | null = null;
    for (const e of scan.entries) {
      if (e.kind !== layer.key) continue;
      if (e.dx * e.dx + e.dz * e.dz > r2) {
        outside ??= e;
        continue;
      }
      if (n < limit) entries.push(e);
      n++;
    }
    if (n > 0) continue;
    const far = scan.beyond.find((b) => b.kind === layer.key);
    if (far) beyond.push(far);
    else if (outside) {
      const arrow: RadarBeyond = {
        kind: outside.kind,
        dx: outside.dx,
        dz: outside.dz,
        dist: outside.dist,
      };
      if (outside.guarded) arrow.guarded = true;
      if (outside.colour !== undefined) arrow.colour = outside.colour;
      beyond.push(arrow);
    }
  }
  return { entries, beyond };
}
