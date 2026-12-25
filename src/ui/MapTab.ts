// The "Map" tab of the inventory screen (Phase 8 part B1; Map 1a: zoom, layer toggles, the
// overlap rule): north-up, the loaded terrain over a "not loaded" hatch, distance rings with
// labels, the radar's symbols, and a legend whose rows switch layers on and off.
import {
  CHUNK_SIZE,
  MAP_BORDER_DASH_PX,
  MAP_BORDER_LINE_PX,
  MAP_LABEL_PX,
  MAP_ORE_RANGE,
  MAP_SYMBOL_GROWTH,
  MAP_SYMBOL_PX,
  MAP_ZOOM_RADII,
  RADAR_PLACE_FAR_RADIUS,
} from '../game/config';
import type { MapOverlays } from '../game/Radar';
import {
  borderLabel,
  borderRadius,
  placeBorderLabel,
  type LabelBox,
} from '../radar/layers/borders';
import { MAP_LAYERS, layerByKey, layerLabel, type MapLayer } from '../radar/layers/catalogue';
import { zoneRadiusAt } from '../radar/layers/zones';
import { Declutter } from '../radar/layers/declutter';
import type { LayerState } from '../radar/layers/states';
import {
  blocksText,
  legendText,
  mapColour,
  shadeColour,
  surfaceShade,
  type MapVeil,
  mapTopOf,
} from '../radar/map';
import { hintLabel, type RadarScan } from '../radar/scan';
import type { Chunk } from '../world/chunk';
import { chunkKey } from '../world/chunk';
import type { World } from '../world/World';
import { button, element, setLabel, setText } from './activate';
import {
  css,
  zoneFill,
  drawArrow,
  drawHint,
  drawLegendSymbol,
  drawPlayer,
  drawRimDistance,
  drawSymbol,
  drawTarget,
  fitCanvas,
  hatchCanvas,
} from './radarDraw';
import { MAP, RING_BORDERS } from '../text/common';
import { type Shown, type UiFn, raw, t } from '../text/text';

/** One chunk of the background: 16 × 16 pixels, and the chunk it was made from. */
interface Tile {
  canvas: HTMLCanvasElement;
  chunk: Chunk;
}

/** What the map shows in one draw (Map 1a). */
export interface MapView {
  /** The view's part of the scan (`viewScan`): the drawn layers' entries and arrows. */
  shown: RadarScan;
  /** Every layer's state, in catalogue order (the legend). */
  states: readonly LayerState[];
  /** The zoom level (an index into `MAP_ZOOM_RADII`). */
  zoom: number;
  /** "Map symbol size": 0 Small, 1 Medium, 2 Large. */
  symbolSize: number;
  /** The overlays and the player's arrow (Map 1b). */
  overlays: MapOverlays;
}

/** A ring border as drawn last (the test API): its label's box, or null without room. */
export interface MapBorder {
  k: number;
  label: string;
  colour: string;
  box: LabelBox | null;
}

/** A drawn symbol in map pixels (the test API). */
export interface MapSymbol {
  layer: string;
  x: number;
  y: number;
  r: number;
}

interface LegendRow {
  layer: MapLayer;
  row: HTMLButtonElement;
  symbol: HTMLCanvasElement;
  text: HTMLElement;
  /** What the symbol was drawn as last: on, off (struck). */
  struck: boolean | null;
}

/** The legend keeps at least this width beside the square map (CSS pixels). */
const LEGEND_MIN_PX = 200;
/** On a phone the header and the legend share a column beside the map at least this wide. */
const SIDE_MIN_PX = 250;
/** A danger zone: at most 0.25 alpha so the symbols under it stay readable (plan 13). */
export const ZONE_FILL = 'rgba(224, 52, 36, 0.22)';
export const ZONE_RIM = 'rgba(224, 52, 36, 0.6)';
/** The map's edge at which symbols and labels have their base size (B1's map). */
const BASE_PX = 284;

export class MapTab {
  readonly element: HTMLElement;
  private readonly locked: HTMLElement;
  private readonly lockText: HTMLElement;
  private readonly body: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly legend: HTMLElement;
  private readonly zoomOut: HTMLButtonElement;
  private readonly zoomIn: HTMLButtonElement;
  private readonly zoomText: HTMLElement;
  private readonly rows: LegendRow[] = [];
  private readonly tiles = new Map<string, Tile>();
  private readonly declutter = new Declutter();
  private hatch: { canvas: HTMLCanvasElement; size: number; scale: number } | null = null;
  private world: World | null = null;
  /** The zoom level shown on the buttons; set by `setZoom` and each draw. */
  private zoomIndex = 0;
  /** The texts of the legend, the entries and the symbols drawn last (the test API). */
  legendTexts: string[] = [];
  entries: RadarScan['entries'] = [];
  symbols: MapSymbol[] = [];
  /** The ring labels drawn last ("32", "64", "96"). */
  ringLabels: string[] = [];
  /** The scale labels' boxes and the ring borders drawn last (Map 1b, AC8.3). */
  scaleBoxes: LabelBox[] = [];
  /** The layers of the rim arrows drawn last (Map 1b). */
  arrows: string[] = [];
  /** The danger zones drawn last: centre and radius in map pixels (Map 1b, AC9.2). */
  zones: { x: number; y: number; r: number }[] = [];
  /** Kit 1b: the protected footprints drawn, in map pixels. */
  protectedRects: { x: number; y: number; w: number; h: number }[] = [];
  borders: MapBorder[] = [];
  draws = 0;
  isLocked = true;
  /** "−" / "+" and the wheel: −1 zooms in (a smaller radius), +1 out. */
  onZoom: ((delta: number) => void) | null = null;
  /** A legend row was pressed: switch the layer. */
  onToggle: ((key: string) => void) | null = null;

  /** A size of its own (the performance test's map, drawn off screen); null: the layout's. */
  fixedSize: number | null = null;

  constructor(parent: HTMLElement) {
    this.element = element('div', 'map-tab');
    this.element.setAttribute('role', 'region');
    setLabel(this.element, t(MAP));
    this.locked = element('div', 'map-locked');
    this.locked.appendChild(
      element('div', 'map-locked-title', t({ en: 'Map · Locked', de: 'Karte · Gesperrt' })),
    );
    this.lockText = element('div', 'map-locked-text', '');
    this.locked.appendChild(this.lockText);
    this.body = element('div', 'map-body');
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'map-canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (e.deltaY !== 0) this.onZoom?.(e.deltaY > 0 ? 1 : -1);
      },
      { passive: false },
    );
    this.legend = element('div', 'map-legend');
    const zoomRow = element('div', 'map-zoom');
    this.zoomOut = button('map-zoom-button', raw('−'));
    setLabel(this.zoomOut, t({ en: 'Zoom out', de: 'Herauszoomen' }));
    this.zoomOut.dataset.zoom = 'out';
    this.zoomIn = button('map-zoom-button', raw('+'));
    setLabel(this.zoomIn, t({ en: 'Zoom in', de: 'Hineinzoomen' }));
    this.zoomIn.dataset.zoom = 'in';
    this.zoomText = element('span', 'map-zoom-text', '');
    this.zoomOut.addEventListener('click', () => this.onZoom?.(1));
    this.zoomIn.addEventListener('click', () => this.onZoom?.(-1));
    zoomRow.append(this.zoomOut, this.zoomText, this.zoomIn);
    const list = element('div', 'map-legend-rows');
    for (const layer of MAP_LAYERS) {
      const row = button('map-legend-row', '');
      row.dataset.layer = layer.key;
      row.dataset.kind = layer.key;
      row.setAttribute('aria-pressed', 'true');
      const symbol = document.createElement('canvas');
      symbol.className = 'map-legend-symbol';
      const text = element('span', 'map-legend-text', layerLabel(layer));
      row.append(symbol, text);
      row.addEventListener('click', () => this.onToggle?.(layer.key));
      list.appendChild(row);
      this.rows.push({ layer, row, symbol, text, struck: null });
    }
    this.legend.append(zoomRow, list);
    this.body.append(this.canvas, this.legend);
    this.element.append(this.locked, this.body);
    parent.appendChild(this.element);
    this.setZoom(0);
    this.setLocked(true, '');
  }

  /** Locked: the lock text and no canvas. */
  setLocked(locked: boolean, text: Shown): void {
    this.isLocked = locked;
    this.locked.hidden = !locked;
    this.body.hidden = locked;
    if (this.lockText.textContent !== text) setText(this.lockText, text);
  }

  /** The zoom buttons and the radius text ("96 blocks"). */
  setZoom(index: number): void {
    this.zoomIndex = index;
    const text = blocksText(MAP_ZOOM_RADII[index]);
    if (this.zoomText.textContent !== text) setText(this.zoomText, text);
    this.zoomOut.disabled = index >= MAP_ZOOM_RADII.length - 1;
    this.zoomIn.disabled = index <= 0;
  }

  /** The world whose loaded chunks make the background. */
  setWorld(world: World): void {
    if (world !== this.world) this.clear();
    this.world = world;
  }

  /** Drops the background cache (the inventory closed, another world). */
  clear(): void {
    this.tiles.clear();
    this.world = null;
  }

  /** Blocks changed: their chunks' tiles are made again at the next draw. */
  noteBlocks(changes: readonly { x: number; z: number }[]): void {
    for (const { x, z } of changes) {
      this.tiles.delete(chunkKey(Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE)));
    }
  }

  /**
   * Draws north-up at the view's zoom. The canvas is the largest square the tab holds
   * beside the legend; symbols and labels grow with it up to `MAP_SYMBOL_GROWTH`.
   */
  draw(
    scan: RadarScan,
    yaw: number,
    feet: { x: number; y: number; z: number },
    view: MapView,
  ): void {
    this.draws++;
    const shown = view.shown;
    this.entries = shown.entries;
    if (view.zoom !== this.zoomIndex) this.setZoom(view.zoom);
    this.updateLegend(scan, view);
    const radius = MAP_ZOOM_RADII[view.zoom];
    const size = this.squareSize();
    const px = `${size}px`;
    if (this.canvas.style.width !== px) {
      this.canvas.style.width = px;
      this.canvas.style.height = px;
    }
    const unit = Math.max(1, Math.min(MAP_SYMBOL_GROWTH, size / BASE_PX));
    const scale = fitCanvas(this.canvas, size, size);
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (!this.hatch || this.hatch.size !== size || this.hatch.scale !== scale) {
      this.hatch = { canvas: hatchCanvas(size, scale), size, scale };
    }
    ctx.drawImage(this.hatch.canvas, 0, 0, size, size);
    const c = size / 2;
    const k = c / radius;
    // World x, z → canvas: north (−Z) up, the feet cell's centre in the middle.
    const sx = (x: number) => c + (x - feet.x - 0.5) * k;
    const sz = (z: number) => c + (z - feet.z - 0.5) * k;
    if (!view.overlays.bare) this.drawBackground(ctx, feet, sx, sz, k, radius, view.overlays.veils);

    // Rings at thirds of the radius, each labelled with its distance at the top.
    const labelPx = MAP_LABEL_PX[view.symbolSize] * unit;
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    this.ringLabels = [];
    for (let i = 1; i <= 3; i++) {
      const ring = (radius * i) / 3;
      ctx.beginPath();
      ctx.arc(c, c, ring * k, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.font = `600 ${Math.round(labelPx)}px system-ui, sans-serif`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    this.scaleBoxes = [];
    for (let i = 1; i <= 3; i++) {
      const ring = (radius * i) / 3;
      const text = String(Math.round(ring));
      this.ringLabels.push(text);
      const y = Math.max(2, c - ring * k + 2);
      this.scaleBoxes.push({ x: c + 5, y, w: ctx.measureText(text).width, h: labelPx });
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.strokeText(text, c + 5, y);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.fillText(text, c + 5, y);
    }

    this.drawProtected(ctx, view, c, k, unit);
    this.drawBorders(ctx, view, c, k, unit, labelPx, size);
    this.drawZones(ctx, view, c, k);

    const byKey = new Map(MAP_LAYERS.map((l) => [l.key, l]));
    const r = MAP_SYMBOL_PX[view.symbolSize] * unit;
    const dc = this.declutter;
    dc.reset(shown.entries.length);
    for (const e of shown.entries) {
      const layer = byKey.get(e.kind);
      dc.add(
        c + e.dx * k,
        c + e.dz * k,
        r,
        layer?.priority ?? 9,
        e.dist,
        MAP_LAYERS.indexOf(layer ?? MAP_LAYERS[0]),
      );
    }
    dc.run();
    const drawn: number[] = [];
    for (let i = 0; i < shown.entries.length; i++) if (dc.scale[i] > 0) drawn.push(i);
    drawn.sort((a, b) => shown.entries[a].dist - shown.entries[b].dist);
    this.symbols = [];
    for (const i of [...drawn].reverse()) {
      const layer = byKey.get(shown.entries[i].kind);
      if (!layer) continue;
      const e = shown.entries[i];
      if (e.colour !== undefined) {
        // Another player (Map 1b): an arrow turned by its yaw, its name's first letter beside.
        drawPlayer(
          ctx,
          dc.x[i],
          dc.y[i],
          dc.radius[i],
          -(e.yaw ?? 0),
          e.colour,
          e.letter ?? '',
          labelPx,
        );
        continue;
      }
      if (layer.symbol.shape === 'target') {
        const t = layer.symbol;
        drawTarget(
          ctx,
          dc.x[i],
          dc.y[i],
          dc.radius[i],
          css(t.colour),
          css(t.rim),
          view.overlays.pulse,
        );
        continue;
      }
      drawSymbol(ctx, layer, dc.x[i], dc.y[i], dc.radius[i], e);
    }
    for (const i of drawn) {
      this.symbols.push({ layer: shown.entries[i].kind, x: dc.x[i], y: dc.y[i], r: dc.radius[i] });
    }
    const font = Math.round(labelPx);
    const fit = (x: number, w: number) => Math.min(x, size - 4 - w);
    ctx.font = `700 ${font}px system-ui, sans-serif`;
    const labels: { x: number; y: number; w: number }[] = [];
    for (const i of drawn) {
      const text = hintLabel(shown.entries[i].hint);
      if (text === '') continue;
      const w = ctx.measureText(text).width;
      const x = fit(dc.x[i] + font * 0.6, w);
      const y = dc.y[i];
      if (labels.some((l) => x < l.x + l.w + 2 && l.x < x + w + 2 && Math.abs(l.y - y) < font))
        continue;
      labels.push({ x, y, w });
      drawHint(ctx, text, dc.x[i], y, font, fit);
    }
    this.arrows = [];
    for (const beyond of shown.beyond) {
      const layer = byKey.get(beyond.kind);
      if (!layer) continue;
      this.arrows.push(beyond.kind);
      const angle = Math.atan2(beyond.dx, -beyond.dz);
      const at = c - 8 * unit;
      const ax = c + Math.sin(angle) * at;
      const ay = c - Math.cos(angle) * at;
      const colour = css(beyond.colour ?? layer.symbol.colour);
      drawArrow(ctx, ax, ay, angle, 7 * unit, colour, css(layer.symbol.rim));
      // The target's arrow says how far (plan 6.13).
      if (beyond.kind === 'target')
        drawRimDistance(ctx, ax, ay, angle, beyond.dist, labelPx, colour);
    }
    // The player (the forced `self` layer): an arrow turned by the yaw (forward is
    // (−sin yaw, −cos yaw)).
    if (view.overlays.self) drawArrow(ctx, c, c, -yaw, 8 * unit, '#ffffff', 'rgba(0, 0, 0, 0.8)');
    ctx.font = `700 ${Math.round(11 * unit)}px system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'center';
    ctx.fillText('N', c - 10 * unit, 3);
    ctx.textAlign = 'start';
  }

  /**
   * Kit 1b: the footprints of the areas protected now, translucent red with a bold outline,
   * below the borders and every symbol (a cell covers k pixels from its west and north edge).
   */
  private drawProtected(
    ctx: CanvasRenderingContext2D,
    view: MapView,
    c: number,
    k: number,
    unit: number,
  ): void {
    this.protectedRects = [];
    const zones = view.overlays.zones;
    if (zones.length === 0) return;
    const symbol = layerByKey('zones')?.symbol;
    if (!symbol) return;
    ctx.save();
    for (const z of zones) {
      const rect = {
        x: c + z.x0 * k,
        y: c + z.z0 * k,
        w: (z.x1 - z.x0 + 1) * k,
        h: (z.z1 - z.z0 + 1) * k,
      };
      this.protectedRects.push(rect);
      ctx.fillStyle = zoneFill(symbol.colour);
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      ctx.lineWidth = 2 * unit;
      ctx.strokeStyle = css(symbol.colour);
      ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
    }
    ctx.restore();
  }

  /**
   * The ring borders (Map 1b, owner 2026-12-05): bold dashed circles around the spawn, amber
   * for the safe zone's edge and red further out, each labelled "Ring 1", "Ring 2" in its
   * colour on a dark backing in the map's top half, clear of the centre line, the scale
   * labels beside it and the "N".
   */
  private drawBorders(
    ctx: CanvasRenderingContext2D,
    view: MapView,
    c: number,
    k: number,
    unit: number,
    labelPx: number,
    size: number,
  ): void {
    this.borders = [];
    const ov = view.overlays;
    if (ov.borders.length === 0) return;
    const symbol = layerByKey('borders')?.symbol;
    if (!symbol) return;
    const bx = c + ov.spawn.dx * k;
    const by = c + ov.spawn.dz * k;
    const colours = ov.borders.map((b) => css(b.k === 0 ? symbol.colour : symbol.rim));
    ctx.save();
    ctx.setLineDash(MAP_BORDER_DASH_PX.map((d) => d * unit));
    ov.borders.forEach((b, i) => {
      ctx.beginPath();
      ctx.arc(bx, by, b.radius * k, 0, Math.PI * 2);
      ctx.lineWidth = MAP_BORDER_LINE_PX * unit + 2;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.stroke();
      ctx.lineWidth = MAP_BORDER_LINE_PX * unit;
      ctx.strokeStyle = colours[i];
      ctx.stroke();
    });
    ctx.restore();
    const font = Math.round(labelPx);
    ctx.font = `700 ${font}px system-ui, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    // The centre line and the scale labels right of it; the "N" left of it.
    const scaleRight = Math.max(c + 5, ...this.scaleBoxes.map((b) => b.x + b.w));
    const north = { x: c - 10 * unit - 6 * unit, y: 0, w: 12 * unit, h: 16 * unit };
    const avoid: LabelBox[] = [...this.scaleBoxes, north];
    ov.borders.forEach((b, i) => {
      const text = borderLabel(b.k);
      const w = ctx.measureText(text).width + 8;
      const h = font + 5;
      const box = placeBorderLabel(bx, by, b.radius * k, w, h, size, c - 4, scaleRight + 4, avoid);
      this.borders.push({ k: b.k, label: text, colour: colours[i], box });
      if (!box) return;
      avoid.push(box);
      ctx.fillStyle = 'rgba(10, 12, 16, 0.85)';
      ctx.beginPath();
      ctx.roundRect(box.x, box.y, box.w, box.h, 3);
      ctx.fill();
      ctx.fillStyle = colours[i];
      ctx.fillText(text, box.x + box.w / 2, box.y + box.h / 2 + 0.5);
    });
    ctx.textAlign = 'start';
  }

  /**
   * The hostile camps' danger zones (Map 1b, plan 6.12): a translucent red disc of the
   * tier's aggro radius plus the leash around each drawn camp, below every symbol.
   */
  private drawZones(ctx: CanvasRenderingContext2D, view: MapView, c: number, k: number): void {
    this.zones = [];
    const spawn = view.overlays.spawn;
    for (const e of view.shown.entries) {
      if (e.kind !== 'camp') continue;
      const zone = {
        x: c + e.dx * k,
        y: c + e.dz * k,
        r: zoneRadiusAt(e.dx, e.dz, spawn.dx, spawn.dz) * k,
      };
      this.zones.push(zone);
      ctx.beginPath();
      ctx.arc(zone.x, zone.y, zone.r, 0, Math.PI * 2);
      ctx.fillStyle = ZONE_FILL;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = ZONE_RIM;
      ctx.stroke();
    }
  }

  /**
   * The largest square for the map: the tab's height beside the legend, or on a phone (the
   * tab lays its parts into the panel's grid) the panel's height beside the side column.
   */
  private squareSize(): number {
    if (this.fixedSize !== null) return this.fixedSize;
    const panel = this.element.parentElement;
    let height = this.body.clientHeight;
    let width = this.body.clientWidth - LEGEND_MIN_PX - gapOf(this.body);
    if (panel && getComputedStyle(this.body).display === 'contents') {
      const style = getComputedStyle(panel);
      height = panel.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      width =
        panel.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight) -
        SIDE_MIN_PX -
        gapOf(panel);
    }
    return Math.max(1, Math.floor(Math.min(height, width)));
  }

  /**
   * One row per layer that is not hidden: a toggle button ("Coal · 7 blocks · 2 below"),
   * dimmed with a struck symbol while off; a forced layer's row is no toggle and reads
   * "… · always shown". The texts come from the whole scan, not only what is drawn.
   */
  private updateLegend(scan: RadarScan, view: MapView): void {
    const texts: string[] = [];
    this.rows.forEach((r, i) => {
      const state = view.states[i];
      const shown = state !== undefined && state.state !== 'hidden' && r.layer.legend !== false;
      if (r.row.hidden === shown) r.row.hidden = !shown;
      if (!shown) return;
      const forced = state.state === 'forced';
      const on = forced || state.on;
      const nearest = scan.entries.find((e) => e.kind === r.layer.key) ?? null;
      const beyond = scan.beyond.find((b) => b.kind === r.layer.key) ?? null;
      const far =
        r.layer.source === 'places'
          ? Math.max(RADAR_PLACE_FAR_RADIUS, MAP_ZOOM_RADII[view.zoom])
          : MAP_ORE_RANGE;
      let text: Shown =
        r.layer.source === 'rings'
          ? bordersText(view.overlays)
          : r.layer.source === 'zones'
            ? zonesText(layerLabel(r.layer), view.overlays)
            : legendText(r.layer, nearest, beyond, far);
      if (forced) text = t(ALWAYS_SHOWN, text);
      if (r.text.textContent !== text) setText(r.text, text);
      const pressed = String(on);
      if (r.row.getAttribute('aria-pressed') !== pressed)
        r.row.setAttribute('aria-pressed', pressed);
      r.row.classList.toggle('off', !on);
      r.row.classList.toggle('forced', forced);
      // A forced row is no toggle: it never takes the focus and a press does nothing.
      r.row.disabled = forced;
      r.row.toggleAttribute('data-pad-skip', forced);
      if (r.struck !== !on) {
        r.struck = !on;
        drawLegendSymbol(r.symbol, r.layer, !on);
      }
      texts.push(text);
    });
    this.legendTexts = texts;
  }

  /** The loaded chunks' tiles over the hatch; unloaded chunks keep the hatch. */
  private drawBackground(
    ctx: CanvasRenderingContext2D,
    feet: { x: number; z: number },
    sx: (x: number) => number,
    sz: (z: number) => number,
    k: number,
    radius: number,
    veils: readonly MapVeil[],
  ): void {
    const world = this.world;
    if (!world) return;
    ctx.imageSmoothingEnabled = false;
    const reach = radius + CHUNK_SIZE;
    const c0x = Math.floor((feet.x - reach) / CHUNK_SIZE);
    const c1x = Math.floor((feet.x + reach) / CHUNK_SIZE);
    const c0z = Math.floor((feet.z - reach) / CHUNK_SIZE);
    const c1z = Math.floor((feet.z + reach) / CHUNK_SIZE);
    for (let cz = c0z; cz <= c1z; cz++) {
      for (let cx = c0x; cx <= c1x; cx++) {
        const chunk = world.getChunk(cx, cz);
        if (!chunk) continue;
        const key = chunkKey(cx, cz);
        let tile = this.tiles.get(key);
        if (!tile || tile.chunk !== chunk) {
          tile = { canvas: tileOf(chunk, veils), chunk };
          this.tiles.set(key, tile);
        }
        const x = sx(cx * CHUNK_SIZE);
        const z = sz(cz * CHUNK_SIZE);
        ctx.drawImage(tile.canvas, x, z, CHUNK_SIZE * k + 0.5, CHUNK_SIZE * k + 0.5);
      }
    }
  }
}

/** A chunk's top blocks as 16 × 16 pixels: colour by block, lighter with height. */
function tileOf(chunk: Chunk, veils: readonly MapVeil[]): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CHUNK_SIZE;
  canvas.height = CHUNK_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const image = ctx.createImageData(CHUNK_SIZE, CHUNK_SIZE);
  for (let lz = 0; lz < CHUNK_SIZE; lz++) {
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const top = mapTopOf(chunk, lx, lz, veils);
      const colour =
        top < 0 ? 0x10141c : shadeColour(mapColour(top & 0xff), surfaceShade(top >> 8));
      const i = (lx + lz * CHUNK_SIZE) * 4;
      image.data[i] = (colour >> 16) & 0xff;
      image.data[i + 1] = (colour >> 8) & 0xff;
      image.data[i + 2] = colour & 0xff;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** Kit 1b, the protected areas' row: "Protected areas · 2 boxes" (the label alone while off). */
function zonesText(label: Shown, overlays: MapOverlays): Shown {
  const n = overlays.zones.length;
  if (n === 0) return label;
  return raw(`${label} · ${t(BOXES, n)}`);
}

/** The borders row: "Ring borders · Ring 2 · 29 blocks" (the next border outward). */
const BOXES: UiFn<[n: number]> = {
  en: (n) => (n === 1 ? '1 box' : `${n} boxes`),
  de: (n) => (n === 1 ? '1 Fläche' : `${n} Flächen`),
};
const ALWAYS_SHOWN: UiFn<[row: string]> = {
  en: (row) => `${row} · always shown`,
  de: (row) => `${row} · immer sichtbar`,
};

function bordersText(overlays: MapOverlays): Shown {
  const next = overlays.borders[overlays.borders.length - 1];
  if (!next) return t(RING_BORDERS);
  const d = borderRadius(next.k) - Math.hypot(overlays.spawn.dx, overlays.spawn.dz);
  return raw(`${t(RING_BORDERS)} · ${borderLabel(next.k)} · ${blocksText(Math.max(0, d))}`);
}

function gapOf(node: HTMLElement): number {
  return parseFloat(getComputedStyle(node).columnGap) || 0;
}
