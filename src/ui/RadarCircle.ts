// The radar circle (Phase 8 part B1): heading-up, top-right, part of the HUD. No focus; on
// touch a tap opens the map (Map 1a).
import {
  MAP_BORDER_DASH_PX,
  MAP_BORDER_LINE_PX,
  MAP_BORDER_WARN_ARC_DEG,
  MAP_LABEL_PX,
  MAP_TAP_MAX_MS,
  MAP_TAP_SLOP_PX,
  MAP_SYMBOL_PX,
  RADAR_CIRCLE_SIZES_PX,
  RADAR_CIRCLE_TOUCH_SIZES_PX,
  RADAR_SIZE_DEFAULT,
} from '../game/config';
import type { MapOverlays } from '../game/Radar';
import { warningAlpha } from '../radar/layers/borders';
import { zoneRadiusAt } from '../radar/layers/zones';
import { MAP_LAYERS, layerByKey, type MapLayer } from '../radar/layers/catalogue';
import { Declutter } from '../radar/layers/declutter';
import { hintLabel, type RadarScan } from '../radar/scan';
import { ZONE_FILL, ZONE_RIM } from './MapTab';
import {
  css,
  drawArrow,
  drawHint,
  drawPlayer,
  drawRimDistance,
  drawSymbol,
  drawTarget,
  fitCanvas,
} from './radarDraw';

/** Where a vein was drawn, relative to the circle's centre in CSS pixels (y down). */
export interface ScreenSpot {
  x: number;
  y: number;
}

/** A drawn symbol: its spot and its radius in CSS pixels (Map 1a). */
export interface CircleSpot extends ScreenSpot {
  size: number;
}

export class RadarCircle {
  readonly element: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private touch = false;
  /** The setting "Radar circle size": 0 Small, 1 Medium, 2 Large. */
  private sizeIndex = RADAR_SIZE_DEFAULT;
  /** On touch: the most room below the bag button that leaves the buttons free (px). */
  private room = Infinity;
  private measureRoom: (() => number | null) | null = null;
  private readonly declutter = new Declutter();
  /** Where the "N" was drawn last, relative to the centre (the test API). */
  northAt: ScreenSpot = { x: 0, y: 0 };

  constructor(parent: HTMLElement) {
    this.element = document.createElement('canvas');
    this.element.className = 'radar-circle';
    this.element.hidden = true;
    this.element.setAttribute('aria-hidden', 'true');
    this.ctx = this.element.getContext('2d');
    parent.appendChild(this.element);
    // A tap opens the map (Map 1a); the finger still reaches the touch controls (the HUD is
    // their look surface), so a drag that starts here turns the view as before.
    this.element.addEventListener('pointerdown', (e) => {
      if (!this.touch) return;
      this.tap = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp };
    });
    window.addEventListener('pointerup', (e) => {
      const tap = this.tap;
      if (!tap || tap.id !== e.pointerId) return;
      this.tap = null;
      const moved = Math.hypot(e.clientX - tap.x, e.clientY - tap.y);
      if (e.timeStamp - tap.at <= MAP_TAP_MAX_MS && moved < MAP_TAP_SLOP_PX) this.onTap?.();
    });
    window.addEventListener('pointercancel', () => {
      this.tap = null;
    });
  }

  /** What a tap on the touch circle does (opens the Map tab). */
  onTap: (() => void) | null = null;
  private tap: { id: number; x: number; y: number; at: number } | null = null;

  setTouch(touch: boolean): void {
    this.touch = touch;
    this.element.classList.toggle('touch', touch);
    this.refit();
  }

  /** The setting "Radar circle size" (0 Small, 1 Medium, 2 Large). */
  setSize(index: number): void {
    this.sizeIndex = index;
    this.applySize();
  }

  /**
   * How the touch layout's free room below the bag button is measured (null: not known
   * now, the last value stays). A larger setting never covers a button: on a small phone
   * the circle takes the room there is, never less than Small.
   */
  setRoomMeasure(measure: () => number | null): void {
    this.measureRoom = measure;
    this.refit();
  }

  /** Measures the room again (the view changed size). */
  refit(): void {
    const room = this.touch ? (this.measureRoom?.() ?? null) : null;
    if (room !== null) this.room = room;
    this.applySize();
  }

  /** The edge in CSS pixels. */
  get size(): number {
    return this.sizeFor(this.sizeIndex);
  }

  /** The edge a size setting gives in the current input mode and layout. */
  sizeFor(index: number): number {
    if (!this.touch) return RADAR_CIRCLE_SIZES_PX[clampIndex(index)];
    const wanted = RADAR_CIRCLE_TOUCH_SIZES_PX[clampIndex(index)];
    const room = Math.floor(Math.min(wanted, this.room));
    return Math.max(RADAR_CIRCLE_TOUCH_SIZES_PX[0], room);
  }

  private applySize(): void {
    const px = `${this.size}px`;
    if (this.element.style.width !== px) {
      this.element.style.width = px;
      this.element.style.height = px;
    }
  }

  setShown(shown: boolean): void {
    if (this.element.hidden === shown) this.element.hidden = !shown;
    if (shown) this.refit();
  }

  get shown(): boolean {
    return !this.element.hidden;
  }

  /**
   * Draws the scan heading-up for the view direction `yaw` (forward is up): the entries of
   * `layers` (the scan is the circle's part already), the rim at `zoom` blocks, symbols at
   * the "Map symbol size" whatever the circle's size, crowded ones decluttered. Returns per
   * entry where it was drawn and its radius (null: left out or a layer not shown).
   */
  draw(
    scan: RadarScan,
    yaw: number,
    layers: readonly MapLayer[],
    zoom: number,
    symbolSize: number,
    overlays: MapOverlays,
  ): (CircleSpot | null)[] {
    const size = this.size;
    const scale = fitCanvas(this.element, size, size);
    const spots: (CircleSpot | null)[] = scan.entries.map(() => null);
    const ctx = this.ctx;
    if (!ctx) return spots;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, size, size);
    // The rim's chrome (ahead mark, arrows) grows with the circle; symbols do not (Map 1a).
    const unit = size / (this.touch ? RADAR_CIRCLE_TOUCH_SIZES_PX[0] : RADAR_CIRCLE_SIZES_PX[0]);
    const grow = Math.sqrt(unit);
    const c = size / 2;
    const rim = c - 3;
    const reach = rim - 6;

    ctx.beginPath();
    ctx.arc(c, c, rim, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(16, 20, 28, 0.6)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(c, c, reach / 2, 0, Math.PI * 2);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.stroke();
    // "Ahead": a small triangle at the top of the rim.
    ctx.beginPath();
    ctx.moveTo(c, 1);
    ctx.lineTo(c + 5 * grow, 1 + 8 * grow);
    ctx.lineTo(c - 5 * grow, 1 + 8 * grow);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fill();

    // Heading-up: forward (-sin yaw, -cos yaw) points up, right (cos yaw, -sin yaw) right.
    // The distance is drawn on a cube-root scale, so the near veins, which matter most,
    // spread out; the rim is the zoom radius.
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const toScreen = (dx: number, dz: number): ScreenSpot => {
      const h = Math.hypot(dx, dz);
      const f = h === 0 ? 0 : (reach * Math.cbrt(Math.min(1, h / zoom))) / h;
      return { x: (dx * cos - dz * sin) * f, y: (dx * sin + dz * cos) * f };
    };
    // North (dz −1) lies at (sin yaw, −cos yaw) on screen: a small "N" just inside the rim.
    const label = MAP_LABEL_PX[clampIndex(symbolSize)];
    this.northAt = { x: sin * (rim - label * 0.8), y: -cos * (rim - label * 0.8) };
    ctx.font = `700 ${label}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.strokeText('N', c + this.northAt.x, c + this.northAt.y);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillText('N', c + this.northAt.x, c + this.northAt.y);
    ctx.textAlign = 'start';

    this.drawBorders(ctx, overlays, c, reach, zoom, sin, cos);
    this.drawZones(ctx, scan, overlays, c, toScreen);

    const byKey = new Map(layers.map((l) => [l.key, l]));
    const fit = (x: number, width: number): number => Math.min(x, size - 4 - width);
    const r = MAP_SYMBOL_PX[clampIndex(symbolSize)];
    const dc = this.declutter;
    dc.reset(scan.entries.length);
    const index: number[] = [];
    for (let i = 0; i < scan.entries.length; i++) {
      const entry = scan.entries[i];
      const layer = byKey.get(entry.kind);
      if (!layer) continue;
      const p = toScreen(entry.dx, entry.dz);
      dc.add(p.x, p.y, r, layer.priority, entry.dist, MAP_LAYERS.indexOf(layer));
      index.push(i);
    }
    dc.run();
    const drawn: number[] = [];
    index.forEach((i, k) => {
      if (dc.scale[k] === 0) return;
      spots[i] = { x: dc.x[k], y: dc.y[k], size: dc.radius[k] };
      drawn.push(i);
    });
    // Symbols farthest first, so the nearest lies on top; labels nearest first, and a label
    // that would cover one already written is left out.
    drawn.sort((a, b) => scan.entries[a].dist - scan.entries[b].dist);
    for (const i of [...drawn].reverse()) {
      const layer = byKey.get(scan.entries[i].kind);
      const spot = spots[i];
      if (layer && spot) {
        const e = scan.entries[i];
        if (e.colour !== undefined) {
          // Another player (Map 1b): heading-up, so its arrow turns by the yaw difference.
          drawPlayer(ctx, c + spot.x, c + spot.y, spot.size, yaw - (e.yaw ?? 0), e.colour, '', 0);
        } else if (layer.symbol.shape === 'target') {
          const t = layer.symbol;
          drawTarget(
            ctx,
            c + spot.x,
            c + spot.y,
            spot.size,
            css(t.colour),
            css(t.rim),
            overlays.pulse,
          );
        } else {
          drawSymbol(ctx, layer, c + spot.x, c + spot.y, spot.size, e.guarded === true);
        }
      }
    }
    const labels: { x: number; y: number; w: number }[] = [];
    ctx.font = `700 ${label}px system-ui, sans-serif`;
    for (const i of drawn) {
      const spot = spots[i];
      const text = hintLabel(scan.entries[i].hint);
      if (!spot || text === '') continue;
      const w = ctx.measureText(text).width;
      const x = fit(c + spot.x + label * 0.6, w);
      const y = c + spot.y;
      if (labels.some((l) => x < l.x + l.w + 2 && l.x < x + w + 2 && Math.abs(l.y - y) < label))
        continue;
      labels.push({ x, y, w });
      drawHint(ctx, text, c + spot.x, y, label, fit);
    }
    for (const beyond of scan.beyond) {
      const layer = byKey.get(beyond.kind);
      if (!layer) continue;
      const spot = toScreen(beyond.dx, beyond.dz);
      const angle = Math.atan2(spot.x, -spot.y);
      const at = rim - 7 * grow;
      const ax = c + Math.sin(angle) * at;
      const ay = c - Math.cos(angle) * at;
      const colour = css(beyond.colour ?? layer.symbol.colour);
      drawArrow(ctx, ax, ay, angle, 6 * grow, colour, css(layer.symbol.rim));
      if (beyond.kind === 'target')
        drawRimDistance(ctx, ax, ay, angle, beyond.dist, 9 * grow, colour);
    }
    if (overlays.self) drawArrow(ctx, c, c, 0, 6 * grow, '#ffffff', 'rgba(0, 0, 0, 0.7)');
    this.drawWarning(ctx, overlays, c, rim, sin, cos);
    return spots;
  }

  /** The danger zones drawn last: centre and mean radius relative to the centre (AC9.2). */
  zones: { x: number; y: number; r: number }[] = [];

  /**
   * The hostile camps' danger zones (Map 1b): each zone's rim as 24 points through the
   * cube-root scale (clamped to the rim), filled translucent red below the symbols.
   */
  private drawZones(
    ctx: CanvasRenderingContext2D,
    scan: RadarScan,
    overlays: MapOverlays,
    c: number,
    toScreen: (dx: number, dz: number) => ScreenSpot,
  ): void {
    this.zones = [];
    for (const e of scan.entries) {
      if (e.kind !== 'camp') continue;
      const radius = zoneRadiusAt(e.dx, e.dz, overlays.spawn.dx, overlays.spawn.dz);
      const centre = toScreen(e.dx, e.dz);
      let sum = 0;
      ctx.beginPath();
      for (let i = 0; i < ZONE_POINTS; i++) {
        const a = (i / ZONE_POINTS) * Math.PI * 2;
        const p = toScreen(e.dx + Math.sin(a) * radius, e.dz - Math.cos(a) * radius);
        sum += Math.hypot(p.x - centre.x, p.y - centre.y);
        if (i === 0) ctx.moveTo(c + p.x, c + p.y);
        else ctx.lineTo(c + p.x, c + p.y);
      }
      ctx.closePath();
      ctx.fillStyle = ZONE_FILL;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = ZONE_RIM;
      ctx.stroke();
      this.zones.push({ x: centre.x, y: centre.y, r: sum / ZONE_POINTS });
    }
  }

  /** Where the warning edge was drawn last: its centre angle on screen (radians, 0 up), or null. */
  warningAt: number | null = null;

  /**
   * The ring borders within the zoom (Map 1b): each border's points around the spawn,
   * through the cube-root scale, as bold dashed lines (amber, then red), only where they
   * lie within the rim's radius.
   */
  private drawBorders(
    ctx: CanvasRenderingContext2D,
    overlays: MapOverlays,
    c: number,
    reach: number,
    zoom: number,
    sin: number,
    cos: number,
  ): void {
    const symbol = layerByKey('borders')?.symbol;
    if (!symbol || overlays.borders.length === 0) return;
    ctx.save();
    ctx.setLineDash(MAP_BORDER_DASH_PX as number[]);
    for (const b of overlays.borders) {
      // About one point per 3 blocks of the border.
      const n = Math.max(48, Math.ceil((2 * Math.PI * b.radius) / 3));
      ctx.beginPath();
      let open = false;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        const dx = overlays.spawn.dx + Math.sin(a) * b.radius;
        const dz = overlays.spawn.dz - Math.cos(a) * b.radius;
        const h = Math.hypot(dx, dz);
        if (h > zoom) {
          open = false;
          continue;
        }
        const f = h === 0 ? 0 : (reach * Math.cbrt(h / zoom)) / h;
        const x = c + (dx * cos - dz * sin) * f;
        const y = c + (dx * sin + dz * cos) * f;
        if (open) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
        open = true;
      }
      ctx.lineWidth = MAP_BORDER_LINE_PX + 2;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.stroke();
      ctx.lineWidth = MAP_BORDER_LINE_PX;
      ctx.strokeStyle = css(b.k === 0 ? symbol.colour : symbol.rim);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * The warning edge (plan 6.11): a red arc on the rim, centred on the direction away from
   * the spawn, more opaque as the next border comes nearer.
   */
  private drawWarning(
    ctx: CanvasRenderingContext2D,
    overlays: MapOverlays,
    c: number,
    rim: number,
    sin: number,
    cos: number,
  ): void {
    const warning = overlays.warning;
    this.warningAt = null;
    if (!warning) return;
    // The world direction (sin a, −cos a) heading-up on screen; canvas angles start at +x.
    const wx = Math.sin(warning.angle);
    const wz = -Math.cos(warning.angle);
    const sx = wx * cos - wz * sin;
    const sy = wx * sin + wz * cos;
    this.warningAt = Math.atan2(sx, -sy);
    const at = Math.atan2(sy, sx);
    const half = ((MAP_BORDER_WARN_ARC_DEG / 2) * Math.PI) / 180;
    ctx.beginPath();
    ctx.arc(c, c, rim - 1, at - half, at + half);
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(232, 48, 36, ${warningAlpha(warning.dist).toFixed(2)})`;
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
}

/** Points of a danger zone's rim on the circle (plan 6.12). */
const ZONE_POINTS = 24;

function clampIndex(index: number): number {
  return Math.max(0, Math.min(RADAR_CIRCLE_SIZES_PX.length - 1, Math.round(index)));
}
