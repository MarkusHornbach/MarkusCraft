// Drawing pieces shared by the radar circle and the Map tab: symbols, hints, arrows. By code.
import type { RadarEntry } from '../radar/scan';
import { GUARDED_FRAME, type MapLayer } from '../radar/layers/catalogue';

export function css(colour: number): string {
  return `#${colour.toString(16).padStart(6, '0')}`;
}

/**
 * A kind's symbol centred at (x, y): a dot, a diamond, a hollow square (shaft), a
 * downward triangle (cave), a filled square with a dark band (chest; a guarded chest with
 * a red frame around it) or three red claw strokes on a dark disc (camp), each with a rim,
 * so the shape alone tells them apart.
 */
export function drawSymbol(
  ctx: CanvasRenderingContext2D,
  layer: MapLayer,
  x: number,
  y: number,
  r: number,
  entry: Pick<RadarEntry, 'guarded' | 'mark'> = {},
): void {
  const kind = layer.symbol;
  const guarded = entry.guarded === true;
  ctx.beginPath();
  if (entry.mark) {
    drawMark(ctx, entry.mark, x, y, r, css(kind.colour), css(kind.rim));
    return;
  }
  if (kind.shape === 'flag' || kind.shape === 'pennant') {
    drawFlag(ctx, x, y, r, css(kind.colour), css(kind.rim), kind.shape === 'pennant');
    return;
  }
  if (kind.shape === 'flame') {
    drawFlame(ctx, x, y, r, css(kind.colour), css(kind.rim));
    return;
  }
  if (kind.shape === 'zone') {
    // The legend's sample of a protected area: a translucent square with a bold outline.
    ctx.rect(x - r, y - r * 0.8, r * 2, r * 1.6);
    ctx.fillStyle = zoneFill(kind.colour);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = css(kind.colour);
    ctx.stroke();
    return;
  }
  if (kind.shape === 'target') {
    drawTarget(ctx, x, y, r, css(kind.colour), css(kind.rim), -1);
    return;
  }
  if (kind.shape === 'ears' || kind.shape === 'antler' || kind.shape === 'paw') {
    drawAnimalCamp(ctx, kind.shape, x, y, r, css(kind.colour), css(kind.rim));
    return;
  }
  if (kind.shape === 'player') {
    drawArrow(ctx, x, y, 0, r * 1.4, css(kind.colour), css(kind.rim));
    return;
  }
  if (kind.shape === 'border') {
    // The legend's sample of a ring border: two dashes, amber and red, on a dark line.
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.moveTo(x - r * 1.4, y + r * 0.6);
    ctx.lineTo(x + r * 1.4, y - r * 0.6);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x - r * 1.4, y + r * 0.6);
    ctx.lineTo(x - r * 0.2, y + r * 0.09);
    ctx.strokeStyle = css(kind.colour);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + r * 0.3, y - r * 0.13);
    ctx.lineTo(x + r * 1.4, y - r * 0.6);
    ctx.strokeStyle = css(kind.rim);
    ctx.stroke();
    return;
  }
  if (kind.shape === 'camp') {
    ctx.arc(x, y, r * 1.15, 0, Math.PI * 2);
    ctx.fillStyle = css(kind.rim);
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = css(kind.colour);
    ctx.stroke();
    // Three slanted strokes, a claw's rake.
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.5, r * 0.32);
    ctx.strokeStyle = css(kind.colour);
    for (const o of [-0.5, 0, 0.5]) {
      ctx.beginPath();
      ctx.moveTo(x + (o - 0.25) * r, y - 0.7 * r);
      ctx.lineTo(x + (o + 0.25) * r, y + 0.7 * r);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
    return;
  }
  if (kind.shape === 'square') {
    // Hollow: a thick frame in the kind's colour between two thin rims.
    const d = r * 1.05;
    const w = Math.max(2, r * 0.55);
    ctx.rect(x - d, y - d, 2 * d, 2 * d);
    ctx.lineWidth = w + 2.5;
    ctx.strokeStyle = css(kind.rim);
    ctx.stroke();
    ctx.lineWidth = w;
    ctx.strokeStyle = css(kind.colour);
    ctx.stroke();
    return;
  }
  if (kind.shape === 'chest') {
    // Filled with a dark band across the middle (a lid line): never hollow like a shaft.
    const d = r * 1.05;
    ctx.rect(x - d, y - d, 2 * d, 2 * d);
    ctx.fillStyle = css(kind.colour);
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = css(kind.rim);
    ctx.stroke();
    ctx.fillStyle = css(kind.rim);
    ctx.fillRect(x - d, y - Math.max(1, d * 0.22), 2 * d, Math.max(2, d * 0.44));
    if (guarded) {
      const g = d + Math.max(2, r * 0.45);
      ctx.beginPath();
      ctx.rect(x - g, y - g, 2 * g, 2 * g);
      ctx.lineWidth = Math.max(1.5, r * 0.35);
      ctx.strokeStyle = css(GUARDED_FRAME);
      ctx.stroke();
    }
    return;
  }
  if (kind.shape === 'dot') {
    ctx.arc(x, y, r, 0, Math.PI * 2);
  } else if (kind.shape === 'triangle') {
    const d = r * 1.35;
    ctx.moveTo(x - d, y - d * 0.7);
    ctx.lineTo(x + d, y - d * 0.7);
    ctx.lineTo(x, y + d);
    ctx.closePath();
  } else {
    const d = r * 1.3;
    ctx.moveTo(x, y - d);
    ctx.lineTo(x + d, y);
    ctx.lineTo(x, y + d);
    ctx.lineTo(x - d, y);
    ctx.closePath();
  }
  ctx.fillStyle = css(kind.colour);
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = css(kind.rim);
  ctx.stroke();
}

/**
 * An animal camp (Map 1b): a light disc with the species' mark in the rim colour, a pair of
 * long rounded ears (Tufthop), a forked antler (Bramblebuck) or a paw (any later species).
 */
export function drawAnimalCamp(
  ctx: CanvasRenderingContext2D,
  shape: 'ears' | 'antler' | 'paw',
  x: number,
  y: number,
  r: number,
  fill: string,
  rim: string,
): void {
  const d = r * 1.15;
  ctx.beginPath();
  ctx.arc(x, y, d, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = rim;
  ctx.stroke();
  ctx.fillStyle = rim;
  ctx.strokeStyle = rim;
  if (shape === 'ears') {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(
        x + side * d * 0.32,
        y - d * 0.05,
        d * 0.2,
        d * 0.62,
        side * 0.28,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    return;
  }
  if (shape === 'antler') {
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.5, d * 0.2);
    ctx.beginPath();
    ctx.moveTo(x, y + d * 0.7);
    ctx.lineTo(x, y);
    ctx.moveTo(x, y + d * 0.1);
    ctx.lineTo(x - d * 0.55, y - d * 0.6);
    ctx.moveTo(x, y + d * 0.1);
    ctx.lineTo(x + d * 0.55, y - d * 0.6);
    ctx.moveTo(x - d * 0.3, y - d * 0.25);
    ctx.lineTo(x - d * 0.62, y - d * 0.05);
    ctx.moveTo(x + d * 0.3, y - d * 0.25);
    ctx.lineTo(x + d * 0.62, y - d * 0.05);
    ctx.stroke();
    ctx.lineCap = 'butt';
    return;
  }
  ctx.beginPath();
  ctx.arc(x, y + d * 0.25, d * 0.32, 0, Math.PI * 2);
  ctx.fill();
  for (const [ox, oy] of [
    [-0.45, -0.25],
    [0, -0.5],
    [0.45, -0.25],
  ]) {
    ctx.beginPath();
    ctx.arc(x + ox * d, y + oy * d, d * 0.15, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * A flag on a pole centred near (x, y) (the spawn, Map 1b): a dark pole with a foot and a
 * pennant to the right, filled with `fill` and rimmed with `rim`.
 */
/**
 * The bound campfire (Camp 1b): a small teardrop flame with an inner light core over two
 * crossed logs, rimmed so it reads on any ground.
 */
export function drawFlame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fill: string,
  rim: string,
): void {
  const top = y - r * 1.3;
  const base = y + r * 0.45;
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.bezierCurveTo(
    x + r * 0.35,
    y - r * 0.5,
    x + r * 0.8,
    y - r * 0.1,
    x + r * 0.6,
    base - r * 0.2,
  );
  ctx.quadraticCurveTo(x, base + r * 0.35, x - r * 0.6, base - r * 0.2);
  ctx.bezierCurveTo(x - r * 0.8, y - r * 0.1, x - r * 0.35, y - r * 0.5, x, top);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = rim;
  ctx.stroke();
  // The bright core.
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.05, r * 0.2, r * 0.35, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe9a0';
  ctx.fill();
  // Two crossed logs under it.
  ctx.lineWidth = 2;
  ctx.strokeStyle = rim;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.8, y + r * 0.75);
  ctx.lineTo(x + r * 0.8, y + r * 0.25);
  ctx.moveTo(x + r * 0.8, y + r * 0.75);
  ctx.lineTo(x - r * 0.8, y + r * 0.25);
  ctx.stroke();
}

/**
 * A task's target (Map 1b): a flag in the tracker's colour inside a ring, and a second ring
 * that grows and fades with `pulse` (0 … 1; negative: none, as in the legend).
 */
export function drawTarget(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fill: string,
  rim: string,
  pulse: number,
): void {
  const rings: [number, number][] = [[r * 1.7, 1]];
  if (pulse >= 0) rings.push([r * (1.9 + 1.4 * pulse), 1 - pulse]);
  for (const [radius, alpha] of rings) {
    ctx.globalAlpha = alpha;
    for (const [colour, w] of [
      ['rgba(0, 0, 0, 0.75)', 4],
      [fill, 2],
    ] as const) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.lineWidth = w;
      ctx.strokeStyle = colour;
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.beginPath();
  drawFlag(ctx, x + r * 0.25, y, r * 0.9, fill, rim);
}

/** A rim arrow's distance ("240"), on a dark outline beside the arrow, towards the centre. */
export function drawRimDistance(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  dist: number,
  font: number,
  colour: string,
): void {
  const text = `${Math.round(dist)}`;
  ctx.font = `700 ${Math.round(font)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tx = x - Math.sin(angle) * font * 1.6;
  const ty = y + Math.cos(angle) * font * 1.6;
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.strokeText(text, tx, ty);
  ctx.fillStyle = colour;
  ctx.fillText(text, tx, ty);
  ctx.textAlign = 'start';
}

export function drawFlag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  fill: string,
  rim: string,
  banner = false,
): void {
  // A thin shape: drawn larger than a disc of the same radius to weigh the same.
  const r = size * 1.35;
  const px = x - r * 0.6;
  const top = y - r * 1.2;
  const foot = y + r * 1.1;
  ctx.lineCap = 'round';
  // The pole and its foot: light over a dark rim, seen on dark and light ground alike.
  const width = Math.max(2, r * 0.28);
  for (const [colour, w] of [
    [rim, width + 2],
    [fill, width],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(px, foot);
    ctx.lineTo(px, top);
    ctx.moveTo(px - r * 0.5, foot);
    ctx.lineTo(px + r * 0.5, foot);
    ctx.lineWidth = w;
    ctx.strokeStyle = colour;
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(px, top);
  if (banner) {
    // Kit 1b's story mark: a swallow-tailed banner, unlike the spawn's triangle.
    ctx.lineTo(px + r * 1.6, top);
    ctx.lineTo(px + r * 1.1, top + r * 0.5);
    ctx.lineTo(px + r * 1.6, top + r);
  } else {
    ctx.lineTo(px + r * 1.6, top + r * 0.5);
  }
  ctx.lineTo(px, top + r);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = rim;
  ctx.stroke();
}

/** A protected area's translucent fill (Kit 1b). */
export function zoneFill(colour: number): string {
  return `rgba(${(colour >> 16) & 255}, ${(colour >> 8) & 255}, ${colour & 255}, 0.28)`;
}

/**
 * Another player (Map 1b): an arrow in the look colour at (x, y) pointing in `angle`
 * (radians, 0 up, clockwise), with `letter` beside it on a dark rim (none if empty).
 */
export function drawPlayer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  colour: number,
  letter: string,
  font: number,
): void {
  drawArrow(ctx, x, y, angle, r * 1.4, css(colour), 'rgba(0, 0, 0, 0.85)');
  if (letter === '' || font <= 0) return;
  ctx.font = `700 ${Math.round(font)}px system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.strokeText(letter, x + r * 1.5, y - r * 0.6);
  ctx.fillStyle = css(colour);
  ctx.fillText(letter, x + r * 1.5, y - r * 0.6);
  ctx.textAlign = 'start';
}

/** A hint label ("5↓"), upright, beside a symbol; kept inside `bounds` (a circle or a box). */
export function drawHint(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  fit: (x: number, width: number) => number,
): void {
  if (text === '') return;
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  const width = ctx.measureText(text).width;
  const left = fit(x + size * 0.6, width);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.strokeText(text, left, y);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, left, y);
}

/** A small arrow at (x, y) pointing in direction `angle` (radians, 0 = up, clockwise). */
export function drawArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  size: number,
  fill: string,
  rim: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.7, size * 0.7);
  ctx.lineTo(0, size * 0.3);
  ctx.lineTo(-size * 0.7, size * 0.7);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = rim;
  ctx.stroke();
  ctx.restore();
}

/** Sizes a canvas to a CSS size at up to twice the device pixels; returns the scale. */
export function fitCanvas(canvas: HTMLCanvasElement, width: number, height: number): number {
  const scale = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  return scale;
}

/**
 * The dark diagonal hatch where no chunk is loaded (Map 1a): lines every `MAP_HATCH_PX` CSS
 * px over the map's background colour, drawn once per canvas size.
 */
export function hatchCanvas(size: number, scale: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(size * scale);
  canvas.height = Math.round(size * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = '#10141c';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(150, 160, 180, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let d = -size; d < size; d += MAP_HATCH_PX) {
    ctx.moveTo(d, size);
    ctx.lineTo(d + size, 0);
  }
  ctx.stroke();
  return canvas;
}

/** The spacing of the "not loaded" hatch (CSS px). */
export const MAP_HATCH_PX = 6;

/** A legend row's symbol; a toggled-off layer's is struck through. */
export function drawLegendSymbol(
  canvas: HTMLCanvasElement,
  layer: MapLayer,
  struck: boolean,
): void {
  const scale = fitCanvas(canvas, 16, 16);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, 16, 16);
  drawSymbol(ctx, layer, 8, 8, 5);
  if (!struck) return;
  ctx.beginPath();
  ctx.moveTo(1, 15);
  ctx.lineTo(15, 1);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
}

/**
 * Story 3 H5: a story mark that is no pennant, in the marks' colours: a gabled house with its
 * door, a standing stone with a question mark, the timbered mouth of a mine.
 */
function drawMark(
  ctx: CanvasRenderingContext2D,
  mark: NonNullable<RadarEntry['mark']>,
  x: number,
  y: number,
  r: number,
  fill: string,
  rim: string,
): void {
  const poly = (points: readonly (readonly [number, number])[]): void => {
    ctx.beginPath();
    points.forEach(([px, py], i) =>
      i === 0 ? ctx.moveTo(x + px * r, y + py * r) : ctx.lineTo(x + px * r, y + py * r),
    );
    ctx.closePath();
  };
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = rim;
  ctx.fillStyle = fill;
  if (mark === 'house') {
    poly([
      [0, -1.2],
      [1.25, -0.1],
      [0.85, -0.1],
      [0.85, 1],
      [-0.85, 1],
      [-0.85, -0.1],
      [-1.25, -0.1],
    ]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = rim;
    ctx.fillRect(x - r * 0.25, y + r * 0.25, r * 0.5, r * 0.75);
  } else if (mark === 'riddle') {
    ctx.beginPath();
    ctx.moveTo(x - r * 0.85, y + r * 1.1);
    ctx.lineTo(x - r * 0.85, y - r * 0.4);
    ctx.arc(x, y - r * 0.4, r * 0.85, Math.PI, 0);
    ctx.lineTo(x + r * 0.85, y + r * 1.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = rim;
    ctx.font = `800 ${Math.max(8, Math.round(r * 1.7))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', x, y + r * 0.05);
  } else {
    poly([
      [-0.85, -0.95],
      [0.85, -0.95],
      [1.2, 1],
      [-1.2, 1],
    ]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = rim;
    poly([
      [-0.42, -0.4],
      [0.42, -0.4],
      [0.6, 1],
      [-0.6, 1],
    ]);
    ctx.fill();
  }
  ctx.restore();
}
