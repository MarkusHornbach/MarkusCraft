// Debug overlay (F3): live numbers about the player, the world, the renderer and the room.
import type { NetDebug } from '../game/multiplayer';
import { setText } from './devElements';

export interface DebugInfo {
  fps: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  chunkX: number;
  chunkZ: number;
  loaded: number;
  pending: number;
  /** Chunk jobs done since the world was opened. */
  jobs: { generate: number; light: number; mesh: number };
  /** Chunk work per frame and frames over the last ten seconds (see `PerfStats`). */
  chunkWorkAvgMs: number;
  chunkWorkMaxMs: number;
  frames: number;
  longFrames: number;
  /** Light of the cell of the player's eye, or null where nothing is lit. */
  light: { sky: number; block: number } | null;
  drawCalls: number;
  triangles: number;
  seed: number;
  /** The world's generator: "Generator 2 · balanced · few" or "Generator 1". */
  generator: string;
  /** Adventure: "Chapter 3 · Task 2/4 done · Level 4 · 160/240 XP"; null in Creative. */
  progress: string | null;
  /** "14 / 20 · breath 100 %" in Adventure with health on (Phase 9 part B), else null. */
  health: string | null;
  /** With the radar: "zoom 48 / 48 · 6 layers · 2 hidden · scan 0.6 ms · draw 0.1 ms" or "off"; else null. */
  radar: string | null;
  /** "3 chests · 1.2 kB" (· "1 dropped"); null while the world has no block states. */
  chests: string | null;
  /** "7 / 32 · camps 3 awake" while a creature sim exists (Phase 9A1), else null. */
  creatures: string | null;
  time: number;
  mode: string;
  onGround: boolean;
  inWater: boolean;
  target: string | null;
  /** The room, or null in single-player. */
  net: NetDebug | null;
}

const ROWS = [
  'fps',
  'position',
  'facing',
  'chunk',
  'chunks',
  'jobs',
  'work',
  'frames',
  'light',
  'render',
  'seed',
  'generator',
  'progress',
  'health',
  'radar',
  'chests',
  'creatures',
  'time',
  'mode',
  'target',
  'room',
  'roundTrip',
  'link',
  'signal',
  'traffic',
] as const;
type Row = (typeof ROWS)[number];

const NET_ROWS: readonly Row[] = ['room', 'roundTrip', 'link', 'signal', 'traffic'];

const LABELS: Record<Row, string> = {
  fps: 'FPS',
  position: 'Position',
  facing: 'Facing',
  chunk: 'Chunk',
  chunks: 'Chunks',
  jobs: 'Jobs',
  work: 'Chunk work',
  frames: 'Frames',
  light: 'Light',
  render: 'Render',
  seed: 'Seed',
  generator: 'World',
  progress: 'Progress',
  health: 'Health',
  radar: 'Radar',
  chests: 'Chests',
  creatures: 'Creatures',
  time: 'Time',
  mode: 'Mode',
  target: 'Target',
  room: 'Room',
  roundTrip: 'Round trip',
  link: 'Link',
  signal: 'Signaling',
  traffic: 'Traffic',
};

const COMPASS = [
  'north',
  'north-west',
  'west',
  'south-west',
  'south',
  'south-east',
  'east',
  'north-east',
];

/** Compass name for a yaw angle (0 = north = -Z, positive turns towards west). */
export function facingName(yaw: number): string {
  const index = Math.round(yaw / (Math.PI / 4));
  return COMPASS[((index % 8) + 8) % 8];
}

/** Name of the part of the day for a time in [0, 1). */
export function timeName(t: number): string {
  if (t < 0.04 || t >= 0.96) return 'sunrise';
  if (t < 0.2) return 'morning';
  if (t < 0.3) return 'noon';
  if (t < 0.46) return 'afternoon';
  if (t < 0.54) return 'sunset';
  return 'night';
}

/** The F3 row "Chests": chests with items, the size of all states, dropped states. */
export function chestsRow(filled: number, bytes: number, dropped: number): string {
  const size = bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} kB`;
  const count = `${filled} ${filled === 1 ? 'chest' : 'chests'}`;
  return `${count} · ${size}${dropped > 0 ? ` · ${dropped} dropped` : ''}`;
}

/** The F3 row "Creatures": active creatures, the cap and the awake camps (Phase 9A1). */
export function creaturesRow(active: number, cap: number, awakeCamps: number): string {
  return `${active} / ${cap} · camps ${awakeCamps} awake`;
}

/** A guest's creature row (Phase 9A2): the host's creatures it knows. */
export function guestCreaturesRow(known: number): string {
  return `${known} (host)`;
}

/** The network rows of the overlay as text; single-player shows "off" in the first. */
export function netRows(
  net: NetDebug | null,
): Record<'room' | 'roundTrip' | 'link' | 'signal' | 'traffic', string> {
  if (!net) return { room: 'off', roundTrip: '–', link: '–', signal: '–', traffic: '–' };
  const code = net.roomCode ?? '–';
  const players = `${net.players} ${net.players === 1 ? 'player' : 'players'}`;
  const ms = (rtt: number | null): string => (rtt === null ? '–' : `${Math.round(rtt)} ms`);
  const roundTrip =
    net.role === 'guest'
      ? ms(net.rtt[0]?.rttMs ?? null)
      : net.rtt.length === 0
        ? 'no guests'
        : net.rtt.map((r) => `${r.name} ${ms(r.rttMs)}`).join(', ');
  const kb = (bytes: number): string => (bytes / 1024).toFixed(1);
  const r = net.rates;
  return {
    room: `${net.role}, ${net.status}, code ${code}, ${players}`,
    roundTrip,
    link: net.links.length === 0 ? '–' : [...new Set(net.links)].join(', '),
    signal: net.signal,
    traffic:
      `in ${r.inMsgs.toFixed(0)} msg/s ${kb(r.inBytes)} kB/s, ` +
      `out ${r.outMsgs.toFixed(0)} msg/s ${kb(r.outBytes)} kB/s`,
  };
}

export class DebugOverlay {
  readonly element: HTMLElement;
  private readonly values = new Map<Row, HTMLElement>();
  private readonly lines = new Map<Row, HTMLElement>();
  private shown = false;

  constructor(parent: HTMLElement) {
    this.element = document.createElement('div');
    this.element.className = 'debug-overlay';
    for (const row of ROWS) {
      const line = document.createElement('div');
      const label = document.createElement('span');
      label.className = 'debug-label';
      setText(label, `${LABELS[row]}: `);
      const value = document.createElement('span');
      value.dataset.debug = row;
      line.append(label, value);
      this.element.appendChild(line);
      this.values.set(row, value);
      this.lines.set(row, line);
      if (
        NET_ROWS.includes(row) ||
        row === 'progress' ||
        row === 'health' ||
        row === 'radar' ||
        row === 'chests' ||
        row === 'creatures'
      ) {
        line.hidden = true;
      }
    }
    parent.appendChild(this.element);
  }

  get visible(): boolean {
    return this.shown;
  }

  toggle(): void {
    this.setVisible(!this.shown);
  }

  setVisible(visible: boolean): void {
    this.shown = visible;
    this.element.classList.toggle('visible', visible);
  }

  update(info: DebugInfo): void {
    if (!this.shown) return;
    const degrees = (radians: number): string => ((radians * 180) / Math.PI).toFixed(1);
    this.set('fps', info.fps.toFixed(0));
    this.set('position', `${info.x.toFixed(2)} / ${info.y.toFixed(2)} / ${info.z.toFixed(2)}`);
    this.set(
      'facing',
      `${facingName(info.yaw)} (yaw ${degrees(info.yaw)}°, pitch ${degrees(info.pitch)}°)`,
    );
    this.set('chunk', `${info.chunkX} / ${info.chunkZ}`);
    this.set('chunks', `${info.loaded} loaded, ${info.pending} pending`);
    this.set(
      'jobs',
      `${info.jobs.generate} generated, ${info.jobs.light} lit, ${info.jobs.mesh} meshed`,
    );
    this.set(
      'work',
      `avg ${info.chunkWorkAvgMs.toFixed(1)} ms, max ${info.chunkWorkMaxMs.toFixed(1)} ms per frame`,
    );
    this.set('frames', `${info.frames} in 10 s, ${info.longFrames} long`);
    this.set('light', info.light ? `sky ${info.light.sky}, block ${info.light.block}` : 'none');
    this.set('render', `${info.drawCalls} draw calls, ${info.triangles} triangles`);
    this.set('seed', String(info.seed));
    this.set('generator', info.generator);
    // The progress row only in Adventure worlds.
    const progressLine = this.lines.get('progress');
    if (progressLine && progressLine.hidden !== (info.progress === null)) {
      progressLine.hidden = info.progress === null;
    }
    this.set('progress', info.progress ?? '');
    const healthLine = this.lines.get('health');
    if (healthLine && healthLine.hidden !== (info.health === null)) {
      healthLine.hidden = info.health === null;
    }
    this.set('health', info.health ?? '');
    const radarLine = this.lines.get('radar');
    if (radarLine && radarLine.hidden !== (info.radar === null))
      radarLine.hidden = info.radar === null;
    this.set('radar', info.radar ?? '');
    const chestsLine = this.lines.get('chests');
    if (chestsLine && chestsLine.hidden !== (info.chests === null)) {
      chestsLine.hidden = info.chests === null;
    }
    this.set('chests', info.chests ?? '');
    const creaturesLine = this.lines.get('creatures');
    if (creaturesLine && creaturesLine.hidden !== (info.creatures === null)) {
      creaturesLine.hidden = info.creatures === null;
    }
    this.set('creatures', info.creatures ?? '');
    this.set('time', `${info.time.toFixed(3)} (${timeName(info.time)})`);
    const detail = info.inWater ? ', in water' : info.onGround ? ', on ground' : '';
    this.set('mode', `${info.mode}${detail}`);
    this.set('target', info.target ?? 'none');
    const net = netRows(info.net);
    // The network rows are shown only in a room: single-player keeps its short overlay.
    for (const row of NET_ROWS) {
      const line = this.lines.get(row);
      if (line && line.hidden !== (info.net === null)) line.hidden = info.net === null;
    }
    this.set('room', net.room);
    this.set('roundTrip', net.roundTrip);
    this.set('link', net.link);
    this.set('signal', net.signal);
    this.set('traffic', net.traffic);
  }

  private set(row: Row, text: string): void {
    const element = this.values.get(row);
    // Skipping unchanged text avoids needless DOM work every frame.
    if (element && element.textContent !== text) setText(element, text);
  }
}

/** The F3 row "Health" (Phase 9 part B): "14 / 20 · breath 100 %". */
export function healthRow(health: number, max: number, breath: number): string {
  return `${health} / ${max} · breath ${Math.round(breath * 100)} %`;
}
