// The radar in the shell (Phase 8 part B1; Map 1a: layers, zoom): scans the world as the pacers
// allow and draws the circle and the Map tab from one scan. The rules: `src/radar/CLAUDE.md`,
// the layers: `src/radar/layers/CLAUDE.md`.
import type { CellBox } from '../story/areas';
import type { MarkCell } from '../story/mapItems';
import type { BlockChange } from '../actions/apply';
import { campPlanner } from '../creatures/camps';
import {
  CHUNK_SIZE,
  CIRCLE_ZOOM_RADII,
  MAP_ORE_RANGE,
  MAP_TARGET_PULSE_PHASES,
  MAP_TARGET_PULSE_STEPS,
  MAP_ZOOM_RADII,
  RADAR_FAR_RADIUS,
  RADAR_MAP_CAMPS,
  RADAR_MAP_PER_KIND,
  RADAR_MAP_PLACES,
  RADAR_PLACE_FAR_RADIUS,
} from './config';
import {
  borderWarning,
  shownBorders,
  type BorderWarning,
  type RingBorder,
} from '../radar/layers/borders';
import { MAP_LAYERS, type MapLayer } from '../radar/layers/catalogue';
import type { MapContext } from '../radar/layers/rules';
import {
  effectiveFocus,
  layerStates,
  shownLayers,
  viewLayers,
  type LayerState,
  type MapDev,
} from '../radar/layers/states';
import { scanRadii, viewScan, type ScanRadii } from '../radar/layers/view';
import { PlaceIndex } from '../radar/places';
import {
  scanRadar,
  worldChestProbe,
  worldProbe,
  type RadarBeyond,
  type RadarEntry,
  type RadarScan,
} from '../radar/scan';
import { DrawPacer, ScanPacer, radarDebugText, sameScan } from '../radar/schedule';
import { VeinIndex } from '../radar/veins';
import type { MapVeil } from '../radar/map';
import type { MapView } from '../ui/MapTab';
import { RadarCircle, type ScreenSpot } from '../ui/RadarCircle';
import type { World } from '../world/World';

/** What the radar needs to know in one simulation step. */
export interface RadarStep {
  world: World;
  x: number;
  y: number;
  z: number;
  yaw: number;
  step: number;
  /** The circle should show (Adventure, unlocked, the setting, playing; or the bench). */
  circle: boolean;
  /** What the reveal rules look at (progress, mode, generator, ring, …). */
  context: MapContext;
  /** The layer toggles (settings). */
  toggles: Readonly<Record<string, boolean>>;
  /** The world's layers: the catalogue, with a story's own rules (Story 3 H5). */
  layers: readonly MapLayer[];
  /** The dev tools' map overrides (in memory only). */
  dev: MapDev;
  /** The tracked task's focus (a layer key) before the dev override, or null. */
  focus: string | null;
  /** Map 1b: the other members of a room at their drawn poses (empty alone). */
  players: readonly RadarPlayer[];
  /** Kit 1b: the story's marks shown now and the boxes protected now (empty elsewhere). */
  marks: readonly MarkCell[];
  zones: readonly CellBox[];
  /** Story 3 H5: no land behind them. */
  bare: boolean;
  /** Story 3 H10: places the map draws as something else; absent: none. */
  veils?: readonly MapVeil[];
  /** Camp 1b: the bound campfire's cell, or null (no layer entry then). */
  respawn: readonly [number, number, number] | null;
  /** Zoom levels (indices) and "Map symbol size". */
  circleZoom: number;
  mapZoom: number;
  symbolSize: number;
}

/** Another member of a room as the overlay draws it (Map 1b). */
export interface RadarPlayer {
  name: string;
  /** The look colour, 0xRRGGBB. */
  colour: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/** A surface that shows the scan besides the circle (the Map tab). */
export interface RadarSurface {
  draw(
    scan: RadarScan,
    yaw: number,
    feet: { x: number; y: number; z: number },
    view: MapView,
  ): void;
}

/**
 * What a view draws besides the scan's symbols (Map 1b): the overlays and the player's own
 * arrow. Positions are relative to the feet cell, like the scan's entries.
 */
export interface MapOverlays {
  /** The spawn cell relative to the feet cell (the borders' centre). */
  spawn: { dx: number; dz: number };
  /** The ring borders this view draws (none while the layer is off or hidden). */
  borders: readonly RingBorder[];
  /** The circle's warning edge, or null. */
  warning: BorderWarning | null;
  /** The player's arrow (the forced `self` layer). */
  self: boolean;
  /** Map 1b: the task target's pulse, 0 … 1 (its ring grows and fades). */
  pulse: number;
  /** Kit 1b: protected footprints (inclusive cells) relative to the feet cell (the map). */
  zones: readonly ZoneRect[];
  /** Story 3 H5: the map draws no land (a player in a place of `Story.mapNarrow`). */
  bare: boolean;
  /** Story 3 H10: places the map draws as something else. */
  veils: readonly MapVeil[];
}

/** A protected box's footprint relative to the feet cell, inclusive cells. */
export interface ZoneRect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export const NO_OVERLAYS: MapOverlays = {
  spawn: { dx: 0, dz: 0 },
  borders: [],
  warning: null,
  self: true,
  pulse: 0,
  zones: [],
  bare: false,
  veils: [],
};

export interface RadarCircleEntry extends RadarEntry {
  /** Where it was drawn, relative to the circle's centre in CSS pixels (y down). */
  screen: ScreenSpot | null;
  /** The drawn symbol's radius in CSS pixels (Map 1a). */
  size: number;
}

/** Other players' arrows turn in these steps (radians, 10°). */
const YAW_STEP = Math.PI / 18;

/** Loaded chunks within this many chunks of the feet make the scan stale when they change. */
const WATCH_CHUNKS = Math.ceil((RADAR_FAR_RADIUS + 2) / CHUNK_SIZE);

export class Radar {
  readonly circle: RadarCircle;
  private index: VeinIndex | null = null;
  private places: PlaceIndex | null = null;
  private readonly scans = new ScanPacer();
  private readonly circleDraws = new DrawPacer();
  private readonly mapDraws = new DrawPacer();
  private scan: RadarScan | null = null;
  private circleEntries: RadarCircleEntry[] = [];
  private circleOverlays: MapOverlays = NO_OVERLAYS;
  /** The scan with the map context's entries (spawn) added, as the views last drew it. */
  private fullScan: RadarScan | null = null;
  private extrasKey = '';
  private circleBeyond: RadarBeyond[] = [];
  private feet = { x: NaN, y: NaN, z: NaN };
  private chunkCount = -1;
  private chunkSignature = -1;
  private world: World | null = null;
  private map: RadarSurface | null = null;
  /** The layer states and focus of the last step, and what changed them. */
  private states: LayerState[] = layerStatesNone();
  private focus: string | null = null;
  private scanKey = '';
  private drawKey = '';
  private radii: ScanRadii | null = null;
  private zooms = { circle: CIRCLE_ZOOM_RADII[1], map: MAP_ZOOM_RADII[0] };
  scanMs = 0;
  drawMs = 0;
  mapDrawMs = 0;
  /** The performance test's ear (Map 1a): each scan, and each step's draws together. */
  onTiming: ((kind: 'scan' | 'draw', ms: number) => void) | null = null;

  constructor(hud: HTMLElement) {
    this.circle = new RadarCircle(hud);
  }

  /** A new world (or a guest's world): start from nothing. */
  reset(): void {
    this.scans.reset();
    this.circleDraws.reset();
    this.mapDraws.reset();
    this.scan = null;
    this.circleEntries = [];
    this.circleBeyond = [];
    this.feet = { x: NaN, y: NaN, z: NaN };
    this.chunkCount = -1;
    this.world = null;
    this.scanKey = '';
    this.drawKey = '';
    this.extrasKey = '';
    this.fullScan = null;
    this.circleOverlays = NO_OVERLAYS;
    this.circle.setShown(false);
  }

  /** The Map tab opens (a surface) or closes (null). */
  setMap(map: RadarSurface | null): void {
    this.map = map;
    this.mapDraws.invalidate();
    if (map) this.scans.invalidate();
  }

  /** Blocks changed: a scan is due if one lies within the far radius of the feet. */
  noteBlocks(changes: readonly BlockChange[]): void {
    this.noteCells(changes, RADAR_FAR_RADIUS + 2);
  }

  /**
   * Chest states changed (Phase 8 part B3b): a scan is due if one lies within the place
   * radius, since an emptied loot chest leaves the radar.
   */
  noteStates(changes: readonly { x: number; z: number }[]): void {
    const place = Math.max(RADAR_FAR_RADIUS, this.radii?.place ?? 0);
    this.noteCells(changes, place + 2);
  }

  private noteCells(changes: readonly { x: number; z: number }[], reach: number): void {
    for (const { x, z } of changes) {
      if (Math.abs(x - this.feet.x) <= reach && Math.abs(z - this.feet.z) <= reach) {
        this.scans.invalidate();
        return;
      }
    }
  }

  /** Something the scan depends on outside the world changed (the unlock, the setting). */
  invalidate(): void {
    this.scans.invalidate();
    this.circleDraws.invalidate();
    this.mapDraws.invalidate();
  }

  step(s: RadarStep): void {
    if (this.circle.shown !== s.circle) {
      this.circle.setShown(s.circle);
      if (s.circle) this.circleDraws.invalidate();
    }
    this.zooms = { circle: CIRCLE_ZOOM_RADII[s.circleZoom], map: MAP_ZOOM_RADII[s.mapZoom] };
    if (!s.circle && !this.map) return;
    this.updateLayers(s);
    this.watch(s);
    if (this.scans.due(s.step)) this.runScan(s);
    const scanned = this.scan;
    if (!scanned) return;
    const scan = this.withExtras(scanned, s);
    let drew = 0;
    let drawn = false;
    if (s.circle && this.circleDraws.due(s.step, s.yaw)) {
      const start = performance.now();
      this.drawCircle(scan, s);
      this.drawMs = performance.now() - start;
      this.circleDraws.done(s.step, s.yaw);
      drew += this.drawMs;
      drawn = true;
    }
    if (this.map && this.mapDraws.due(s.step, s.yaw)) {
      const start = performance.now();
      const layers = viewLayers(this.states, 'map', null);
      this.map.draw(scan, s.yaw, this.feet, {
        shown: viewScan(scan, layers, 'map', this.zooms.map),
        states: this.states,
        zoom: s.mapZoom,
        symbolSize: s.symbolSize,
        overlays: this.overlays(layers, s, false),
      });
      this.mapDrawMs = performance.now() - start;
      this.mapDraws.done(s.step, s.yaw);
      drew += this.mapDrawMs;
      drawn = true;
    }
    if (drawn) this.onTiming?.('draw', drew);
  }

  /**
   * The layer states, the focus and the radii of this step. A change of the layers that
   * are scanned, or of the radii, makes a scan due; a change of what is drawn, a draw.
   */
  private updateLayers(s: RadarStep): void {
    this.states = layerStates(s.context, s.toggles, s.dev, s.layers);
    this.focus = effectiveFocus(s.focus, s.dev);
    this.radii = scanRadii(
      s.circle ? this.zooms.circle : null,
      this.map ? this.zooms.map : null,
      MAP_ORE_RANGE,
    );
    const scanKey = `${this.states.map((l) => (l.state === 'hidden' ? 0 : 1)).join('')}:${this.radii?.ore}:${this.radii?.place}`;
    if (scanKey !== this.scanKey) {
      this.scanKey = scanKey;
      this.scans.invalidate();
    }
    const drawKey = `${this.states.map((l) => `${l.state[0]}${l.on ? 1 : 0}`).join('')}:${this.focus}:${s.circleZoom}:${s.mapZoom}:${s.symbolSize}:${s.dev.ring ?? s.context.playerRing}`;
    if (drawKey !== this.drawKey) {
      this.drawKey = drawKey;
      this.circleDraws.invalidate();
      this.mapDraws.invalidate();
    }
  }

  /**
   * The scan with the entries of the map context (Map 1b: the spawn) after the scanned
   * ones; a change of them makes a draw due. Made again only when the scan or they change.
   */
  private withExtras(scan: RadarScan, s: RadarStep): RadarScan {
    const extras: RadarEntry[] = [];
    if (this.isShown('spawn')) {
      const dx = s.context.spawn.x - this.feet.x;
      const dz = s.context.spawn.z - this.feet.z;
      extras.push({ kind: 'spawn', dx, dy: 0, dz, dist: Math.hypot(dx, dz), hint: 'none' });
    }
    if (this.isShown('players')) {
      // Nearest first, like the scan's entries (the view's limit takes the first).
      const near = s.players
        .map((p) => ({ p, dx: Math.floor(p.x) - this.feet.x, dz: Math.floor(p.z) - this.feet.z }))
        .map((q) => ({ ...q, dy: Math.floor(q.p.y) - this.feet.y }))
        .map((q) => ({ ...q, dist: Math.hypot(q.dx, q.dy, q.dz) }))
        .sort((a, b) => a.dist - b.dist);
      for (const { p, dx, dy, dz, dist } of near) {
        extras.push({
          kind: 'players',
          dx,
          dy,
          dz,
          dist,
          hint: 'none',
          colour: p.colour,
          letter: (p.name.trim()[0] ?? '?').toUpperCase(),
          // In 10° steps: a turn redraws, a twitch does not.
          yaw: Math.round(p.yaw / YAW_STEP) * YAW_STEP,
        });
      }
    }
    if (this.isShown('respawn') && s.respawn) {
      const dx = s.respawn[0] - this.feet.x;
      const dy = s.respawn[1] - this.feet.y;
      const dz = s.respawn[2] - this.feet.z;
      extras.push({ kind: 'respawn', dx, dy, dz, dist: Math.hypot(dx, dy, dz), hint: 'none' });
    }
    if (this.isShown('marks')) {
      // Nearest first, like the scan's entries (the view's limit takes the first).
      const marks: RadarEntry[] = s.marks.map((m) => {
        const dx = m.x - this.feet.x;
        const dy = m.y - this.feet.y;
        const dz = m.z - this.feet.z;
        const mark = m.symbol ? { mark: m.symbol } : {};
        return { kind: 'marks', dx, dy, dz, dist: Math.hypot(dx, dy, dz), hint: 'none', ...mark };
      });
      extras.push(...marks.sort((a, b) => a.dist - b.dist));
    }
    const target = s.context.target;
    this.pulse = 0;
    if (target && this.isShown('target')) {
      const dx = target.x - this.feet.x;
      const dy = target.y - this.feet.y;
      const dz = target.z - this.feet.z;
      const flat = Math.hypot(dx, dz);
      extras.push({ kind: 'target', dx, dy, dz, dist: Math.hypot(dx, dy, dz), hint: 'none' });
      // The pulse (plan 6.13) is driven by the step and redraws only while the target is
      // drawn within a shown view's zoom; as a rim arrow it stands still.
      const reach = Math.max(s.circle ? this.zooms.circle : 0, this.map ? this.zooms.map : 0);
      if (flat <= reach) {
        this.pulse = Math.floor(s.step / MAP_TARGET_PULSE_STEPS) % MAP_TARGET_PULSE_PHASES;
      }
    }
    // The warning edge follows the feet within a cell's steps, so it is part of the key.
    const warn = borderWarning(
      { x: s.x, z: s.z },
      s.context.spawn,
      s.dev.ring ?? s.context.playerRing,
    );
    const key =
      extras.map((e) => `${e.kind}:${e.dx}:${e.dz}:${e.yaw ?? ''}:${e.colour ?? ''}`).join(';') +
      (warn ? `|${Math.round(warn.dist)}:${Math.round(warn.angle * 20)}` : '') +
      `|${s.zones.map((b) => `${b.from[0]},${b.from[2]},${b.to[0]},${b.to[2]}`).join(';')}${s.bare ? '|bare' : ''}` +
      `|${this.pulse}`;
    if (this.fullScan && scan === this.lastScanned && key === this.extrasKey) return this.fullScan;
    if (key !== this.extrasKey) {
      this.extrasKey = key;
      this.circleDraws.invalidate();
      this.mapDraws.invalidate();
    }
    this.lastScanned = scan;
    this.fullScan = { entries: [...scan.entries, ...extras], beyond: scan.beyond };
    return this.fullScan;
  }

  private lastScanned: RadarScan | null = null;
  /** The target's pulse phase of this step (0 while it is not drawn within a view). */
  private pulse = 0;

  /** Whether a layer is not hidden at this step. */
  private isShown(key: string): boolean {
    return this.states.some((l) => l.key === key && l.state !== 'hidden');
  }

  /** A view's overlays: the borders of its drawn layers, the warning edge (circle), self. */
  private overlays(layers: readonly MapLayer[], s: RadarStep, circle: boolean): MapOverlays {
    const ring = s.dev.ring ?? s.context.playerRing;
    const borders = layers.some((l) => l.key === 'borders');
    return {
      spawn: { dx: s.context.spawn.x - this.feet.x, dz: s.context.spawn.z - this.feet.z },
      borders: borders ? shownBorders(ring) : [],
      warning: circle && borders ? borderWarning({ x: s.x, z: s.z }, s.context.spawn, ring) : null,
      self: layers.some((l) => l.key === 'self'),
      pulse: this.pulse / MAP_TARGET_PULSE_PHASES,
      bare: s.bare,
      veils: s.veils ?? [],
      zones: layers.some((l) => l.key === 'zones')
        ? s.zones.map((b) => ({
            x0: Math.min(b.from[0], b.to[0]) - this.feet.x,
            z0: Math.min(b.from[2], b.to[2]) - this.feet.z,
            x1: Math.max(b.from[0], b.to[0]) - this.feet.x,
            z1: Math.max(b.from[2], b.to[2]) - this.feet.z,
          }))
        : [],
    };
  }

  /** Marks the scan stale when the feet cell or the loaded chunks around changed. */
  private watch(s: RadarStep): void {
    const fx = Math.floor(s.x);
    const fy = Math.floor(s.y);
    const fz = Math.floor(s.z);
    if (fx !== this.feet.x || fy !== this.feet.y || fz !== this.feet.z) {
      this.feet = { x: fx, y: fy, z: fz };
      this.scans.invalidate();
    }
    if (s.world !== this.world) {
      this.world = s.world;
      if (
        !this.index ||
        this.index.seed !== s.world.seed ||
        JSON.stringify(this.index.gen) !== JSON.stringify(s.world.gen)
      ) {
        this.index = new VeinIndex(s.world.seed, s.world.gen);
        this.places = new PlaceIndex(s.world.seed, s.world.gen);
      }
      this.chunkCount = -1;
      this.scans.invalidate();
    }
    // Chunks load and drop in frames: only a change of the count is looked at closer.
    if (s.world.chunkCount !== this.chunkCount) {
      this.chunkCount = s.world.chunkCount;
      const signature = this.signatureAround(s.world, fx, fz);
      if (signature !== this.chunkSignature) {
        this.chunkSignature = signature;
        this.scans.invalidate();
      }
    }
  }

  private signatureAround(world: World, x: number, z: number): number {
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    let signature = 0;
    for (let dz = -WATCH_CHUNKS; dz <= WATCH_CHUNKS; dz++) {
      for (let dx = -WATCH_CHUNKS; dx <= WATCH_CHUNKS; dx++) {
        if (world.hasChunk(cx + dx, cz + dz))
          signature = (signature * 31 + (dx + 64) * 131 + dz + 64) | 0;
      }
    }
    return signature;
  }

  private runScan(s: RadarStep): void {
    const index = this.index;
    const radii = this.radii;
    if (!index || !radii) return;
    const start = performance.now();
    const scan = scanRadar({
      index,
      x: this.feet.x,
      y: this.feet.y,
      z: this.feet.z,
      probe: worldProbe(s.world),
      kinds: this.kinds(),
      perKind: RADAR_MAP_PER_KIND,
      radius: radii.ore,
      farRadius: Math.max(RADAR_FAR_RADIUS, radii.ore),
      places: this.places,
      placesPerKind: RADAR_MAP_PLACES,
      placeRadius: radii.place,
      placeFarRadius: Math.max(RADAR_PLACE_FAR_RADIUS, radii.place),
      chests: worldChestProbe(s.world),
      camps: campPlanner(s.world.seed, s.world.gen),
      campsPerKind: RADAR_MAP_CAMPS,
    });
    this.scanMs = performance.now() - start;
    this.onTiming?.('scan', this.scanMs);
    this.scans.done(s.step);
    if (sameScan(scan, this.scan)) return;
    this.scan = scan;
    this.circleDraws.invalidate();
    this.mapDraws.invalidate();
  }

  private drawCircle(scan: RadarScan, s: RadarStep): void {
    const layers = viewLayers(this.states, 'circle', this.focus);
    const shown = viewScan(scan, layers, 'circle', this.zooms.circle);
    const overlays = this.overlays(layers, s, true);
    this.circleOverlays = overlays;
    const spots = this.circle.draw(shown, s.yaw, layers, this.zooms.circle, s.symbolSize, overlays);
    const entries: RadarCircleEntry[] = [];
    shown.entries.forEach((e, i) => {
      const spot = spots[i];
      if (spot) entries.push({ ...e, screen: { x: spot.x, y: spot.y }, size: spot.size });
    });
    this.circleEntries = entries;
    this.circleBeyond = shown.beyond;
  }

  /** The layers of the scan and the legend: every layer that is not hidden. */
  kinds(): readonly MapLayer[] {
    return shownLayers(this.states);
  }

  /** Each layer's state at the last step. */
  get layerStates(): readonly LayerState[] {
    return this.states;
  }

  /** The circle's focus at the last step (after the dev override). */
  get focusKey(): string | null {
    return this.focus;
  }

  /** The zoom radii of the last step. */
  get zoomRadii(): { circle: number; map: number } {
    return this.zooms;
  }

  /** The last full scan (the Map tab's, with the map context's entries), or null. */
  get lastScan(): RadarScan | null {
    return this.fullScan ?? this.scan;
  }

  /** The circle's last overlays (the warning edge, its borders). */
  get circleOverlay(): MapOverlays {
    return this.circleOverlays;
  }

  get scanCount(): number {
    return this.scans.count;
  }

  get drawCount(): number {
    return this.circleDraws.count;
  }

  get mapDrawCount(): number {
    return this.mapDraws.count;
  }

  /** The circle's last drawing: its drawn entries (with screen spots) and rim arrows. */
  circleState(): { entries: RadarCircleEntry[]; beyond: RadarBeyond[] } {
    return { entries: this.circleEntries, beyond: this.circleBeyond };
  }

  /** The F3 row (Map 1a): zooms, layers, hidden layers, scan and draw times. */
  debugText(): string {
    const hidden = this.states.filter((l) => l.state === 'hidden').length;
    return radarDebugText(
      this.zooms.circle,
      this.zooms.map,
      MAP_LAYERS.length,
      hidden,
      this.scanMs,
      this.drawMs + (this.map ? this.mapDrawMs : 0),
    );
  }
}

/** Every layer hidden: the state before the first step. */
function layerStatesNone(): LayerState[] {
  return MAP_LAYERS.map((l) => ({ key: l.key, state: 'hidden', on: l.default }));
}
